// Dimensions travel with the actual running gear. Right-handed Y-up.
// A separate endless cable drives the centre grip between the track ropes.
import {Vector3 as V} from 'three'
const turn=2*Math.PI
function running(t){
  const w=((t+7.09)%36)/18
  const x=Math.min(1,Math.max(0,(Math.min(w,2-w)-.046)/.908))
  return .049+.902*x*x*x*(10+x*(6*x-15))
}
const primitive=x=>.5*(x*Math.hypot(1,x)+Math.asinh(x))
function rope(m){
  const a=new V(...m.a),b=new V(...m.b)
  const h=b.clone().sub(a)
  h.y=0
  const length=h.length(),k=8*m.sag/length,d=(b.y-a.y-4*m.sag)/length
  h.normalize()
  const axis=new V(h.z,0,-h.x),ref=primitive(d)
  const arc=x=>(primitive(d+k*x)-ref)*length/k
  function normal(x){
    const slope=Math.atan(d+k*x)
    const cos=Math.cos(slope)
    return {slope,cos,normal:h.clone().multiplyScalar(-Math.sin(slope)).setY(cos)}
  }
  function place(p,x){
    p.lerpVectors(a,b,x)
    p.y-=4*m.sag*x*(1-x)
  }
  return {axis,arc,normal,place,length}
}
const solutions=new WeakMap()
export function postbag(obj,m,t){
  if(!solutions.has(m))solutions.set(m,rope(m))
  const {axis,arc,normal,place,length}=solutions.get(m)
  const u=running(t)
  const p=obj.position
  let angle=0
  if(m.part==='winch'){
    place(p,m.param)
    p.y+=m.grip
    p.addScaledVector(normal(m.param).normal,m.rim)
    angle=-arc(u)/m.rim
  }else{
    const {cos,slope,normal:N}=normal(u)
    const x=m.part==='wheel'?u+m.param*cos/length:u
    place(p,x)
    p.addScaledVector(N,m.radius)
    if(m.part==='wheel')angle=arc(x)/m.radius
    else if(m.part==='truck')angle=-slope
    else{
      const s=t-.278
      const acceleration=(running(s+.09)+running(s-.09)-2*running(s))*length/.0081
      angle=.021*Math.sin(turn*16*t/36+.56)+.011*Math.sin(turn*19*t/36)+Math.atan2(acceleration,9.81)
      p.addScaledVector(N,-.374)
    }
  }
  obj.quaternion.setFromAxisAngle(axis,angle)
}
