// Horizontal entrance bearing, measured from the normal of the doorway.
// A walking approach and a tap from rest can begin on different bearings.
// Use the actual starting composition; never steer back to the side of the
// arch to meet an earlier mark. Pitch, focus and the turn inside stay live.
function bearing([x,y,z,w]){
  return Math.atan2(1-2*(x*x+y*y),2*(x*z+y*w))
}
const door=-37.4956
const framing=(o,x)=>Math.atan2(o.p[2]-door,o.p[0]-x)-bearing(o.q)
const fade=u=>u*u*(3-2*u)
export function entrance(start,from,at,approachX){
  const a=bearing(from.q)
  if(Math.abs(a)>.72)return null
  const end=a<-.018?676:659
  const b=at(end),angle=bearing(b.q)
  const delta=angle-a
  const slope=(angle-bearing(at(end-1).q))*(end-start)
  const tangent=Math.sign(delta)*Math.min(2.6*Math.abs(delta),Math.max(0,Math.sign(delta)*slope))
  return {start,end,a,delta,tangent,first:framing(from,approachX),last:framing(b,b.indoor[0])}
}
export function followDoor(take,entry,n,headX){
  if(!entry||n>=entry.end)return
  const {start,end,a,delta,tangent,first,last}=entry
  const s=Math.max(0,(n-start)/(end-start)),u=fade(s)
  const phi=a+delta*u+tangent*s*s*(s-1)
  const arc=(bearing(take.q)-phi)*.5
  const sn=Math.sin(arc),cs=Math.cos(arc),[x,y,z,w]=take.q
  take.q=[x*cs+z*sn,y*cs+w*sn,z*cs-x*sn,w*cs-y*sn]
  // Dolly laterally as the distance closes. The reveal remains on the
  // same side of the frame all the way past the upright and the lamp.
  const zAim=door+(take.p[0]-headX)*Math.tan(phi+first+(last-first)*u)
  take.p[2]+=(zAim-take.p[2])*fade(Math.min(1,(end-n)/15))
}
