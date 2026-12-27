// A display's vertices are already oriented by the exporter. Apply only the
// world-space delta from the neutral pose, even on seek or reverse playback.
const {sin,cos,sqrt,exp,floor}=Math

function tilt(now){
  // The same knife-edge period and settling rate as the filmed balance.
  // The escapement gives a small fresh impulse every nine seconds.
  const t0=now-18.57
  const t=t0-9.25*floor(t0/9.25+.25)
  const release=(sqrt(t*t+.0225)+t)*.5
  const end=Math.min(1,(t+2.3125)*2,(6.9375-t)*2)
  return .0041+.09*exp(-.616*release-2.095*(release-t))*sin(4.143*t-1.516)*end*end*(3-2*end)
}

export function bench(obj,m,start,now){
  const n=m.axis
  let angle
  switch(m.rule){
    case 'pan':{
      // Rodrigues at the hanger. The load and all three cords travel with
      // the pin, while gravity keeps the pan level. Both arms are signed.
      const a=tilt(now),s=sin(a),c=cos(a)-1,l=m.lever
      obj.position.set(
        start.x+c*l[0]+s*(n[1]*l[2]-n[2]*l[1]),
        start.y+c*l[1]+s*(n[2]*l[0]-n[0]*l[2]),
        start.z+c*l[2]+s*(n[0]*l[1]-n[1]*l[0]))
      return
    }
    case 'beam':angle=tilt(now);break
    case 'spin':angle=now*m.speed;break
    case 'sign':angle=.044*sin(1.87*now+m.phase)+.018*sin(3.83*now+m.phase*1.55);break
    case 'lamp':angle=.037*sin(2.11*now+m.phase)+.011*sin(3.23*now+.37*m.phase);break
    default:return
  }
  const s=sin(.5*angle)
  obj.quaternion.set(n[0]*s,n[1]*s,n[2]*s,cos(.5*angle))
}
