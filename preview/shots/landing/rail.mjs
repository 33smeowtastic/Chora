// Workshop coordinates, metres, Z up. The rigid body is centred on the
// chord between the two trucks. This is the distance parameter used in
// transit.mjs, not the chord length or a percentage of camera time.
import {samples,stops} from './line.mjs'
import {p,Z,group} from '../street/metal.mjs'
export {stops}
export const length=samples.at(-1)[0]
function point(s){
  let l=0,r=samples.length-1
  while(r-l>1){
    const j=(l+r)>>1
    if(samples[j][0]<s)l=j
    else r=j
  }
  const a=samples[l],b=samples[r],t=(s-a[0])/(b[0]-a[0])
  return p(a[1]+t*(b[1]-a[1]),a[2]+t*(b[2]-a[2]),a[3]+t*(b[3]-a[3]))
}
export function frame(s,mid=false){
  const w=mid?stops.axle:.19
  const a=point(s-w),b=point(s+w)
  const u=b.clone().sub(a)
  u.z=0
  u.normalize()
  return {o:mid?a.lerp(b,.5):point(s),u,v:Z.clone().cross(u),yaw:Math.atan2(u.y,u.x)}
}
export function route(s,side=0,h=0){
  const {o,v}=frame(s)
  return o.addScaledVector(v,side).addScaledVector(Z,h)
}
export function seat(root,name,s){
  const {o,yaw}=frame(s)
  const base=group(root,name,o)
  base.rotation.y=yaw
  return base
}
export function ramp(x,a,b){
  const k=Math.min(1,Math.max(0,(x-a)/(b-a)))
  return k*k*(3-2*k)
}
export function travel(shot){
  const s=shot?.apron
  return Number.isFinite(s)?Math.max(stops.first,Math.min(stops.last,s)):stops.first
}
// Drive by absolute distance. At rest, on retrace and after a seek these
// transforms are reproducible. The editable source samples the same list.
export function linkage(){
  const moves=[]
  function drive(o,kind,set){
    o.userData.landingDrive=kind
    moves.push(set)
  }
  return {drive,visit:s=>{for(const set of moves)set(s)}}
}
