import * as T from 'three'
import {guards,screened} from './curtain.mjs'
import {FlightHull} from './flight-hull.mjs'

/** A change of gravity, zoom, aspect or eye position is part of the frustum.
 * Hold a superset for several frames by expanding its six tested half spaces
 * by the maximum distance to the old eye times the permitted angular change.
 * As with clipping, even a single protruding corner retains the entire group.
 */
// Local axes of the vertical room are X out of the door, Y along the
// drawers and Z up from the floor. Only drop the lake if *every* ray enters
// the recess and heads below the open skylight. An expanded NDC rectangle
// also contains the temporal AA jitter at the smallest supported sizes.
const direction=new T.Vector3()
export function belowSkylight(camera){
  const p=camera.position
  if(p.x< -13.19||p.x> -10.42||p.y<7.54||p.y>10.7||p.z< -58.82||p.z> -55.62)return false
  for(const i of [-1.024,1.024])for(const j of [-1.024,1.024]){
    direction.set(i,j,.5).applyMatrix4(camera.projectionMatrixInverse)
    const scale=-direction.z
    direction.applyQuaternion(camera.quaternion)
    if(direction.x>=0||direction.z>=-.009*scale)return false
    const t=(-13.361-p.x)/direction.x
    const y=p.y+t*direction.y,z=p.z+t*direction.z
    if(t*scale<=camera.near+.02||y<7.54||y>10.7||z< -58.86||z> -55.9)return false
  }
  return true
}
// World-space room envelope including the outer shell. Keep mixed districts
// or any feature that merely touches it. Projection and depth range stay put.
const roomPlanes=[
  new T.Plane(new T.Vector3(1,0,0),16.2),
  new T.Plane(new T.Vector3(0,1,0),-7.24),new T.Plane(new T.Vector3(0,-1,0),11),
  new T.Plane(new T.Vector3(0,0,1),59.2),new T.Plane(new T.Vector3(0,0,-1),-55.32)
]
const SHIFT=.364,SWEEP=.041
const outside=(side,a,k,pad)=>{
  for(let i=0;i<side.length;i++){
    const {normal:n,constant}=side[i]
    if(constant+pad+n.x*a[k+(n.x<0?0:3)]+n.y*a[k+(n.y<0?1:4)]+n.z*a[k+(n.z<0?2:5)]<0)return true
  }
  return false
}
// Preserve original opaque tie-breaking, including coplanar decals.
// Only boxes nearer than the current winner need plane tests.
function originalOrder(a,side,p){
 let best=380*380
 for(let k=0;k<a.length;k+=8){
   const x=Math.max(Math.abs(a[k]-p.x),Math.abs(a[k+3]-p.x))
   const z=Math.max(Math.abs(a[k+2]-p.z),Math.abs(a[k+5]-p.z))
   if(x*x+z*z>=best)continue
   const y=Math.max(Math.abs(a[k+1]-p.y),Math.abs(a[k+4]-p.y))
   const d=x*x+y*y+z*z
   if(d<best&&!outside(side,a,k,SHIFT+.008+.054*Math.sqrt(d)))best=d
 }
 return 1+Math.floor(Math.sqrt(best)*.75)
}
class Cluster {
  constructor(mesh,all,pack,sieve){
    this.mesh=mesh
    this.all=all
    // The sun uses the complete street before the first crop. Keep the
    // same WebGL element buffer for the eye, with an immutable CPU source.
    mesh.geometry.index.setUsage(T.DynamicDrawUsage)
    this.pack=pack
    this.sieve=sieve||pack
    this.keep=new Uint8Array(this.sieve.length/8)
    this.keep.fill(1)
    this.open=false
    this.count=all.length
  }
  reveal(){
    if(!this.open){this.mesh.visible=true;return}
    this.keep.fill(1)
    this.mesh.visible=true
    const index=this.mesh.geometry.index
    index.array=this.all
    index.clearUpdateRanges()
    index.needsUpdate=true
    this.mesh.geometry.setDrawRange(0,this.all.length)
    this.open=false
    this.count=this.all.length
  }
  select(side,p,cones,angle,sort,shift){
    const {mesh,sieve:a,keep,all}=this,geo=mesh.geometry
    const bound=geo.boundingSphere
    const reach=bound.center.distanceTo(p)+bound.radius
    const margin=bound.radius+shift+.002+reach*angle
    const planes=this.planes??=[]
    planes.length=0
    for(const plane of side){
      const at=plane.distanceToPoint(bound.center)
      if(at < -margin){mesh.visible=false;return}
      if(at<margin)planes.push(plane)
    }
    let change=false,n=0,dirty=0
    for(let k=0,i=0;k<a.length;k+=8,i++){
      const x=Math.max(Math.abs(a[k]-p.x),Math.abs(a[k+3]-p.x))
      const y=Math.max(Math.abs(a[k+1]-p.y),Math.abs(a[k+4]-p.y))
      const z=Math.max(Math.abs(a[k+2]-p.z),Math.abs(a[k+5]-p.z))
      const dist=Math.sqrt(x*x+y*y+z*z)
      const include=(planes.length&&outside(planes,a,k,shift+.008+angle*dist))||
        (cones.length&&a[k+7]-a[k+6]>=54&&screened(cones,a,k,dist))?0:1
      if(keep[i]!==include){
        if(!change)dirty=n
        change=true;keep[i]=include
      }
      if(include)n+=a[k+7]-a[k+6]
    }
    mesh.visible=!!n
    if(n&&this.sorted!==sort.epoch){
      this.sorted=sort.epoch
      mesh.renderOrder=originalOrder(this.pack,sort.planes,sort.eye)
    }
    if(!n){this.count=0;return}
    if(!change&&n===this.count)return
    this.count=n
    if(!this.open){
      dirty=0
      this.open=true
      // Same type and length as the already bound index. Subsequent
      // writes use the dirty prefix below rather than a second bufferData.
      geo.index.array=new all.constructor(all.length)
    }
    const dst=geo.index.array
    let pos=0,start=-1
    for(let i=0;i<=keep.length;i++) {
      if(keep[i]){
        if(start<0)start=a[i*8+6]
      }else if(start>=0){
        const end=a[i*8-1]
        if(pos+end-start>dirty){
          const offset=Math.max(0,dirty-pos)
          dst.set(all.subarray(start+offset,end),pos+offset)
        }
        pos+=end-start
        start=-1
      }
    }
    if(dirty<n){
      // A pending upload may be waiting for a frustum-culled district.
      let end=n
      for(const r of geo.index.updateRanges){
        dirty=Math.min(dirty,r.start)
        end=Math.max(end,r.start+r.count)
      }
      geo.index.clearUpdateRanges()
      geo.index.addUpdateRange(dirty,end-dirty)
      geo.index.needsUpdate=true
    }
    geo.setDrawRange(0,n)
  }
}
export class Vestibule {
  constructor(){
    this.air=new FlightHull()
    this.items=[]
    this.panels=[]
    this.order={eye:new T.Vector3(Infinity,0,0),planes:new T.Frustum().planes,epoch:0,near:Infinity}
    this.clip=new T.Frustum()
    this.project=new T.Matrix4()
    this.side=new T.Frustum().planes
    this.location=new T.Vector3(Infinity,0,0)
  }
  register(mesh,tile){
    this.air.add(tile)
    if(tile.panels)this.panels.push(...tile.panels)
    if(tile.pack)this.items.push(new Cluster(mesh,tile.ix,tile.pack,tile.sieve))
  }
  // Test the free-camera boom against the original static triangles.
  // In particular, never depend on which triangles were visible last frame.
  test(base,eye) {
    const f=eye.clone().sub(base)
    const length=f.length()
    if(length<.075)return 1e5
    const ray=new T.Ray(base,f.divideScalar(length))
    const box=new T.Box3(),p=new T.Vector3(),A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3()
    let nearest=this.restricted?.(ray,length)??1e5
    for(const {mesh,all,pack:r} of this.items){
      const g=mesh.geometry,b=g.boundingSphere
      if(base.distanceToSquared(b.center)>(b.radius+length)**2)continue
      const v=g.attributes.position.array
      for(let k=0;k<r.length;k+=8){
        box.min.fromArray(r,k)
        box.max.fromArray(r,k+3)
        if(!box.containsPoint(base)){
          if(!ray.intersectBox(box,p)||p.distanceToSquared(base)>Math.min(length+.27,nearest)**2)continue
        }
        for(let t=r[k+6];t<r[k+7];t+=3){
          A.fromArray(v,all[t]*3)
          B.fromArray(v,all[t+1]*3)
          C.fromArray(v,all[t+2]*3)
          if(ray.intersectTriangle(A,B,C,false,p)){
            const d=p.distanceTo(base)
            if(d<nearest)nearest=d
          }
        }
      }
    }
    return nearest
  }
  draw(camera,world,aboard=false,sheltered=false) {
    if(globalThis.__bakingRadiance)return
    camera.updateMatrixWorld()
    this.clip.setFromProjectionMatrix(this.project.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const sort=this.order
    const changed=!(camera.near>=sort.near&&sort.eye.distanceToSquared(camera.position)<SHIFT*SHIFT&&
      this.clip.planes.every((p,i)=>p.normal.distanceToSquared(sort.planes[i].normal)<.054*.054))
    if(changed){
      sort.epoch++
      sort.eye.copy(camera.position)
      sort.near=camera.near
      for(let i=0;i<6;i++)sort.planes[i].copy(this.clip.planes[i])
    }
    const gate=world?.u.sectionGate.value.w>.001||!world?.cityDepth
    const {width=256,height=256}=world?.renderer.domElement||{}
    // A moving car has a smaller reusable cone. Expand every bound by
    // the exact same limits that license reuse. Keep alpha sort independent.
    const shift=aboard?.268:SHIFT,sweep=aboard?.013:SWEEP
    const angle=sweep+1.01/Math.max(1,Math.min(width,height))
    if(this.sheltered===sheltered&&this.aboard===aboard&&this.gate===gate&&this.w===width&&this.h===height&&this.far===camera.far&&
      camera.near>=this.nearest&&camera.near<=this.furthest&&this.location.distanceToSquared(camera.position)<shift*shift &&
      this.clip.planes.every((p,i)=>p.normal.distanceToSquared(this.side[i].normal)<sweep*sweep)){
      if(changed)for(const it of this.items)if(it.mesh.visible){
        it.mesh.renderOrder=originalOrder(it.pack,sort.planes,sort.eye)
        it.sorted=sort.epoch
      }
      return
    }
    this.aboard=aboard;this.gate=gate;this.w=width;this.h=height;this.far=camera.far
    // The travelling lens trims the rail on nearly every frame. Cache a
    // superset for a short range of stops. The true projection and the
    // independent opaque draw order still use the current stop.
    const span=aboard?.14:.36
    this.nearest=Math.max(camera.near*.5,camera.near-span)
    this.furthest=camera.near+span
    for(let i=0;i<6;i++)this.side[i].copy(this.clip.planes[i])
    // WebGL perspective near plane. The far and side planes do not move
    // with the stop. Use the closest end even if the next step is backwards.
    this.side[5].constant+=camera.near-this.nearest
    this.location.copy(camera.position)
    const cones=gate?[]:guards(this.panels,camera,shift+.002,angle,width,height,this.nearest,this.furthest)
    this.sheltered=sheltered
    const sides=sheltered?this.side.concat(roomPlanes):this.side
    for(const c of this.items)c.select(sides,this.location,cones,angle,sort,shift)
  }
}
