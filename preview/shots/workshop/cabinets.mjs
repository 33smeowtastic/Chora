/** Positions and viewing corridors are expressed in the original room.
 * Positive u is up the street, positive depth goes through the front door. */
import {Vector3,Quaternion,Euler,MathUtils,Raycaster} from 'three'
import {cabinets} from '../shots.mjs'
import {plugins} from './catalog.mjs'
const {clamp,lerp}=MathUtils
const eye=new Vector3(),pupil=new Vector3(),q=new Quaternion(),axes=new Euler(0,0,0,'YXZ')
const localZ=new Vector3(0,0,1),counterRoll=new Quaternion()
// Only a visitor-initiated close-up or a return to follow uses this lens.
// Remove bank about the current viewing ray. Retain the original pose for
// the controller so a subsequent gesture keeps its duration and endpoints.
export function levelRoom(sample){
  q.fromArray(sample.q).normalize()
  const rightY=2*(q.x*q.y+q.z*q.w),upY=1-2*(q.x*q.x+q.z*q.z)
  const bank=Math.atan2(rightY,upY)
  return {...sample,q:q.multiply(counterRoll.setFromAxisAngle(localZ,-bank)).toArray()}
}
export function along(o){
  axes.setFromQuaternion(q.fromArray(o.q),'YXZ')
  return {u:-o.p[2]-36.425,depth:-o.p[0]-15.55,h:o.p[1]-2.275,rx:axes.x,ry:axes.y}
}
export function walk(c,step){
  const x=c.u,y=c.depth
  c.u=clamp(x+step*Math.cos(c.ry),-1.13,1.13)
  c.depth=clamp(y+step*Math.sin(c.ry),1.38,4.08)
  return Math.hypot(x-c.u,y-c.depth)
}
export function atEye(o,c){
  const p=[-15.55-c.depth,2.275+c.h,-36.425-c.u]
  q.setFromEuler(axes.set(c.rx,c.ry,0,'YXZ'))
  const at=eye.set(0,0,-1.54).applyQuaternion(q).add(pupil.fromArray(p)).toArray()
  return {...o,p,at,q:q.toArray(),near:.039,mm:24.15,focus:1.54,blur:1.35}
}
export function nearest(camera){
  let item,best=-Infinity
  camera.getWorldDirection(eye)
  for(const plugin of plugins){
    const vector=pupil.fromArray(cabinets[plugin.id].at).sub(camera.position)
    const score=vector.normalize().dot(eye)
    if(score>best){item=plugin;best=score}
  }
  return best>.595?item:null
}
const ray=new Raycaster()
export function pickExhibit(world,x,y){
  const bounds=world.renderer.domElement.getBoundingClientRect()
  if(!bounds.width||!bounds.height)return null
  ray.setFromCamera({x:(x-bounds.left)*2/bounds.width-1,y:1-(y-bounds.top)*2/bounds.height},world.camera)
  const hits=ray.intersectObjects(Array.from(world.workshop.exhibits.values()),true)
  for(const hit of hits){
    let obj=hit.object
    if(!obj.visible||hit.distance>7)continue
    do{
      const tag=obj.userData?.exhibit
      if(tag)return plugins.find(v=>v.id===tag)
    }while(obj=obj.parent)
  }
  return null
}
/** Keep the selected object inside the glass. The paper opens in the
 * margin of the actual projection without moving any of the five cases. */
export function inspection(o,plugin,aspect,side){
  const view=cabinets[plugin.id],a={...o,...view,mm:view.mm*clamp(aspect/1.73,.81,1)}
  const ratio=Math.min(.46,Math.max(284,Math.min(416,innerWidth*.25))/innerWidth+.04)
  const yaw=Math.atan(ratio*aspect*12/a.mm)*(side==='left'?1:-1)
  // The fifth cabinet bears its Chinese name on the lower half of the
  // metal plaque. Keep the full plate inside the gate on the left-card UI.
  const maker=plugin.id==='shell'
  if(maker)a.p=[view.p[0]-.172,view.p[1]-.042,view.p[2]]
  q.fromArray(view.q)
  if(maker){
    axes.setFromQuaternion(q,'YXZ')
    axes.x-=.031;axes.y-=.080;axes.z=0
    q.setFromEuler(axes)
  }
  a.q=q.multiply(new Quaternion().setFromAxisAngle(new Vector3(0,1,0),yaw)).toArray()
  return a
}
export function duration(a,b){
  const arc=q.fromArray(a.q).angleTo(new Quaternion().fromArray(b.q))
  return clamp(.38+.82*arc+.18*eye.fromArray(a.p).distanceTo(pupil.fromArray(b.p)),.72,3.1)
}
