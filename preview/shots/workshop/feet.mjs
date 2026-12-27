import {fitVisitor as support} from './steps.mjs'
const ramp=(x,a,b)=>{
  const k=Math.max(0,Math.min(1,(x-a)/(b-a)))
  return k*k*(3-2*k)
}
// Place the lifted paw slightly farther from the pivot. In a 90° or 180°
// turn the initial and final footprints stay unchanged. Only intermediate
// planted footprints widen. Match entry.mjs's cubic and alternating phases.
function toeRoom(leg,v,inside){
  const yaw=2*Math.atan2(v.q.y,v.q.w)
  const from=inside?Math.atan2(1,-.84/1.63):yaw<0?-Math.PI/2:0
  const progress=(yaw-from)/(inside?-Math.PI:Math.PI/2)
  if(progress<=1e-7||progress>=1-1e-7)return
  const count=inside?5:3
  const u=(.5-Math.sin(Math.asin(1-2*progress)/3))*count
  let planted=0
  for(let i=leg.side===(inside?-1:1)?0:1;i<count;i+=2){
    planted+=(Math.min(1,(i+1)/(count-1))-planted)*ramp(u,i,i+1)
  }
  const arc=leg.side*Math.sin(Math.PI*planted)
  const a=(inside?.099:.078)*arc
  leg.a.x+=(inside?.051:.037)*arc
  leg.Qa.premultiply(leg.Qa.clone().set(0,Math.sin(a),0,Math.cos(a)))
}
export function fitVisitor(leg,v,scale){
  const x=-v.p.x
  if(leg.side===1&&v.q.y<0){
    // The tail reaches the lower edge after the hind paw has descended.
    // Only Tail00 is part of createGait's native save/restore list.
    const lift=.47*(ramp(x,13.83,14.119)-ramp(x,14.786,15.093))
    if(lift)leg.hip.parent.getObjectByName('Tail00').rotateX(lift)
  }
  // Cancel the GLB's uniform thigh/boot scale pair for the IK basis.
  // Native link lengths have already been measured from their live transforms.
  leg.hip.getWorldQuaternion(leg.Qh)
  leg.knee.getWorldQuaternion(leg.Qk)
  leg.ankle.scale.multiply(leg.hip.scale)
  leg.hip.scale.setScalar(1)
  if(Math.abs(x-12.07)<1e-6||Math.abs(x-18.57)<1e-6)toeRoom(leg,v,x>15)
  const lift=support(leg,v,scale)
  // Protection outside the stepped contact patch. Measure the lowest
  // projected corner in current yaw/pitch rather than forcing a flat swing.
  if(x<14.08||x>15.99){
    const floor=x>15.99?2.27625:2.0007+.00305*ramp(x,12.18,12.51)
    const q=leg.Qa
    const m=2*(q.x*q.y+q.z*q.w),n=1-2*(q.x*q.x+q.z*q.z),k=2*(q.y*q.z-q.x*q.w)
    const sole=.062*n+.047*Math.abs(m)+Math.max(.054*k,-.092*k)
    leg.a.y=Math.max(leg.a.y,sole+(floor-v.p.y)/scale)
  }
  return lift||1e-8
}
