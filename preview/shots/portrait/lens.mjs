// A second composition on the same spatial rail. No shot timers, crop,
// independent zoom state or look-ahead. Manual look and zoom come last.
import {Vector3,Quaternion,MathUtils} from 'three'
import {marks} from './marks.mjs'
const {smoothstep:ease,lerp,clamp}=MathUtils
const rad=Math.PI/180,ref=390/844
const at=(i,j)=>marks[i][j]||0
const width=i=>at(i+1,0)-at(i,0)
const field=Symbol('portrait')
// Nonuniform shape-preserving Hermite. A change of direction flattens
// only the control which actually turns. Clock speed still comes from
// the traveller. Derivatives are shared between adjacent intervals.
const tangent=marks.map((_,i)=>{
  const slopes=[0,0,0,0,0,0]
  if(i>0&&i<marks.length-1){
    const a=width(i-1),b=width(i)
    for(let k=0;k<6;k++){
      const j=k+1,x=(at(i,j)-at(i-1,j))/a,y=(at(i+1,j)-at(i,j))/b
      if(x*y>0)slopes[k]=3*(a+b)/((2*b+a)/x+(b+2*a)/y)
    }
  }
  return slopes
})
export function measure(n){
  let a=0,b=marks.length-1
  while(b-a>1){
    const i=(a+b)>>1
    if(marks[i][0]>n)b=i
    else a=i
  }
  const span=width(a),t=clamp((n-at(a,0))/span,0,1)
  const s=t*t*(3-2*t),r=t*(1-t)*span
  const cue=new Array(6)
  for(let k=0;k<6;k++){
    cue[k]=lerp(at(a,k+1),at(b,k+1),s)+r*((1-t)*tangent[a][k]-t*tangent[b][k])
  }
  return cue
}
const read=o=>o[field]||measure(o.n)
const blend=(a,b,t)=>a.map((x,i)=>lerp(x,b[i],t))
// Some branches (a shop bypass and the home corner) interpolate between
// nonadjacent authored positions. Blend the marks, never the in-between
// timeline; it can contain a whole indoor visit or another city block.
export function combine(a,b,t,out){
  if(a[field]||b[field]||Math.abs(a.n-b.n)>1.001)out[field]=blend(read(a),read(b),t)
}
// The short lane between the lift and the title is a player choice.
// Both directions use the same physical distances, including a stop
// or reversal midway. Blend this change with an interrupted overture.
export function turnCorner(sample,d,origin){
  const lane=read(sample).slice()
  const end=1-ease(d,4.95,origin)
  const room=ease(d,0,1.54)*end
  lane[0]-=4.45*room
  lane[1]-=5.6*ease(d,.4,3.5)*end
  lane[2]+=3*room
  sample[field]=lane
}
const left=new Vector3(),rise=new Vector3(),back=new Vector3()
const inv=new Quaternion(),pose=new Quaternion(),pan=new Quaternion(),tilt=new Quaternion()
const X=new Vector3(1,0,0),Y=new Vector3(0,1,0),up=new Vector3()
const smooth=x=>ease(x,0,1)
const angle=mm=>2*Math.atan(12/mm)/rad
const dim=(aspect,y)=>Math.min(23,Math.max(0,1.568-aspect)*16.75)*(1-ease(y,26,32.14))
// The canopy and the detail panel remain physical constraints on tablets.
// Fit horizontal room with the film angle; relax the move on wider frames.
const strength=aspect=>1-ease(aspect,.8,1.38)
// Cases and the first-person lens are optional. A geometric correction
// follows the same progress in either direction, even on cancellation.
function inside(mark,visit){
  const tr=visit.transition
  if(visit.mode==='entry'&&visit.entry&&visit.n<603)
    return blend(read(visit.entry.source),mark,ease(visit.n,567,603))
  if(visit.mode==='exit'&&visit.n<826&&visit.reverseStart){
    const start=measure(visit.startAt),basis=measure(798)
    const tail=1-ease(visit.n,798,826)
    const cue=mark.map((x,i)=>x+(start[i]-basis[i])*tail)
    // Leaving from the first cabinet sweeps across the open Door.L.
    // Ease further inside along the optical axis until clear of the
    // leading stile. No change to the right-hand exit or the near plane.
    const leftExit=1-ease(visit.startAt,741,757)
    const clear=leftExit*ease(visit.n,798,807.5)*(1-ease(visit.n,807.5,826))
    cue[5]-=.245*clear
    cue[2]+=4.2*clear
    return cue
  }
  const desk=tr?.desk||visit.mode==='reading'
  const free=visit.mode==='free'||tr?.unseen||visit.selection?.before==='free'&&visit.mode==='reading'
  const manual=[0,0,80,0,0,0]
  if(desk){
    const leaf=tr?(tr.returning?tr.from:tr.to):visit.selection.next
    const v=left.fromArray(leaf.at).sub(back.fromArray(leaf.p))
      .applyQuaternion(inv.fromArray(leaf.q).normalize().invert())
    const yaw=-Math.atan2(v.x,-v.z)
    const pitch=Math.atan2(v.y,Math.hypot(v.z,v.x))
    // The dial cabinet stands on the far wall. Its larger optical
    // distance is shared by the incoming and outgoing inspection.
    const total=leaf.focus>3?72:79
    const steep=Math.atan(.4*Math.tan(total*rad/2))
    const card=[yaw/rad,(pitch-steep)/rad,total,0,0,0]
    return tr?blend(free?manual:mark,card,smooth(tr.returning?1-tr.t:tr.t)):card
  }
  if(tr)return blend(mark,manual,smooth(tr.returning?1-tr.t:tr.t))
  return free?manual:mark
}
// The upper renderer holds a real observer. Its fit is the same as the
// integrated tree's overviewFieldOfView, including a device rotation.
export const upperAngle=aspect=>clamp(Math.atan(11.85/(24.7*Math.max(.1,aspect)))*2/rad,42,112)
const daylight=seq=>ease(seq,79.4,83.52)
export function throughGlass(pose,cam,time,aspect,width){
  if(aspect>=1.38)return
  pose.fov=cam.fov+dim(aspect,cam.p.y)
  pose.shiftY=width<700?.04*ease(time,80.93,83.52):0
}
export function composePortrait(o,aspect,visit=null,time=null){
  if(aspect>=1.38)return o
  const k=strength(aspect)
  const cue=visit?.active?inside(read(o),visit):read(o)
  const [yaw,pitch,wide,x,y,z]=cue
  const p=o.p.slice()
  pose.fromArray(o.q).normalize()
  if(x||y||z){
    const move=back.set(x,y,z).applyQuaternion(pose).multiplyScalar(k)
    p[0]+=move.x;p[1]+=move.y;p[2]+=move.z
  }
  if(yaw||pitch){
    // In the upright street, turn about gravity. On the wall and the
    // inverted walk the camera's own local vertical carries the roll.
    up.copy(Y).applyQuaternion(pose)
    const flat=Math.abs(up.y)
    if(flat>.85){
      rise.set(0,Math.sign(up.y),0)
      up.lerp(rise,ease(flat,.85,.979)).normalize()
    }
    pan.setFromAxisAngle(up,yaw*k*rad)
    tilt.setFromAxisAngle(X,pitch*k*rad)
    pose.premultiply(pan).multiply(tilt).normalize()
  }
  const bonus=dim(aspect,p[1])
  const slack=clamp((ref-aspect)*69,-5.3,9)
  let total=lerp(angle(o.mm)+bonus,wide+slack,k)
  if(time!==null&&time>79.4)total=lerp(total,upperAngle(aspect),daylight(time))
  const optic=total-bonus
  const mm=12/Math.tan(optic*rad/2)
  const axis=o.key??[.48,.45,.53,.60]
  const key=[
    lerp(axis[0],.5,k),lerp(axis[1],.474,k),axis[2],axis[3]
  ]
  return {...o,p,q:pose.toArray(),mm,key,focus:o.focus+z*k,
    referenceMM:12/Math.tan(total*rad/2)}
}
