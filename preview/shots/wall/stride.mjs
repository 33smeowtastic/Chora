// Local gravity on the wall is +Z. These steps clear the rail, the
// sill and the desk. Reverse the order of treads, never the walker.
const home=[-9.706,9.460685797813248,-58.995],atDesk=[-13.07,8.85,-58.882]
const startD=59.40875954365632
const extent=home[0]-atDesk[0],half=Math.PI*.5,root2=Math.SQRT1_2
const clamp=t=>Math.max(0,Math.min(1,t))
const smooth=t=>t*t*(3-2*t)
const ramp=(s,a,b)=>smooth(clamp((s-a)/(b-a)))
const mixing=(a,b,t)=>a+(b-a)*t
const gaze=Math.atan2(14.206+atDesk[0],9.159-atDesk[1])
export const stops=Object.freeze({enter:856,go:869,settle:944,turn:981,exit:1005,land:1080,resume:1093})
function guide(s){
  const t=clamp(s/.973),u=clamp((s-2.479)/(extent-2.479))
  const y=home[1]+(9.041-home[1])*t*(1+t-t*t)+(atDesk[1]-9.041)*smooth(u)
  const slope=(9.041-home[1])*(1+2*t-3*t*t)/.973+(atDesk[1]-9.041)*6*u*(1-u)/(extent-2.479)
  const z=home[2]+.088*(ramp(s,.850,1.088)-ramp(s,1.088,1.382))
    +.026*(ramp(s,1.446,1.645)-ramp(s,1.715,1.81))
    +.073*(ramp(s,1.722,1.91)-ramp(s,1.913,2.157))
    -.014*ramp(s,2.067,2.193)+.022*(ramp(s,2.175,2.336)-ramp(s,2.366,2.527))
    +.103*ramp(s,2.466,2.826)+.024*ramp(s,2.866,3.145)
  return {p:[home[0]-s,y,z],angle:Math.atan2(1,slope)}
}
// Smooth the two ramps of the distance clock. Integrating smoothstep gives
// velocity, acceleration and position continuous through brake and hold.
const L=new Float64Array(3365)
let previous=home
for(let i=1;i<L.length;i++){
  const p=guide(i*.001).p
  L[i]=L[i-1]+Math.hypot(p[0]-previous[0],p[1]-previous[1],p[2]-previous[2])
  previous=p
}
function station(m){
  if(m<=0)return 0
  if(m>=L.at(-1))return extent
  let i=0,j=L.length-1
  while(j>i+1){const k=(i+j)>>1;if(L[k]<m)i=k;else j=k}
  return .001*(i+(m-L[i])/(L[j]-L[i]))
}
function profile(t){
  const a=.112,b=.209
  const integral=x=>x*x*x*(1-.5*x)
  const gain=L.at(-1)/(1-.5*(a+b))
  if(t<a)return [a*gain*integral(t/a),gain*smooth(t/a)]
  if(t>1-b)return [L.at(-1)-b*gain*integral((1-t)/b),gain*smooth((1-t)/b)]
  return [(t-.5*a)*gain,gain]
}
function heading(s,away){
  const a=guide(s).angle
  const t=ramp(s,3.084,extent)
  return mixing(away?a-Math.PI:a,away?-half:gaze,t)
}
export function folioStep(frame,streetAngle=0,turn=null){
  const f=Math.min(stops.resume,Math.max(stops.enter,frame))
  const away=f>=stops.turn
  const k=clamp(away?(stops.land-f)/(stops.land-stops.exit):(f-stops.go)/(stops.settle-stops.go))
  const [m,velocity]=profile(k)
  const s=station(m),p=guide(s).p
  let angle=heading(s,away),pivot
  if(turn)pivot=turn
  else if(f<stops.go)pivot=[streetAngle,heading(0,false),(f-stops.enter)/(stops.go-stops.enter),3]
  else if(f>=stops.turn&&f<stops.exit)pivot=[gaze,-half,(f-stops.turn)/(stops.exit-stops.turn),5]
  else if(f>stops.land)pivot=[heading(0,true),streetAngle>Math.PI*.5?streetAngle-2*Math.PI:streetAngle,(f-stops.land)/(stops.resume-stops.land),3]
  if(pivot)angle=mixing(pivot[0],pivot[1],smooth(pivot[2]))
  const x=root2*Math.cos(angle*.5),y=root2*Math.sin(angle*.5)
  return {f,p,q:[x,y,y,x],d:startD+m,speed:velocity*24/(stops.settle-stops.go),
    folioStep:{s,angle,pivot,away}}
}
export function applyFolio(a,f,turn=null){
  if(f<stops.enter||f>stops.resume)return null
  // The same door is reachable in either direction along the rail.
  const streetAngle=Math.max(0,Math.min(Math.PI,2*Math.atan2(a.q.y,a.q.w)))
  const b=folioStep(f,streetAngle,turn)
  a.p.fromArray(b.p);a.q.fromArray(b.q)
  a.u.set(0,0,1);a.v.set(0,0,-1).applyQuaternion(a.q)
  a.d+=b.d-startD;a.speed=turn?0:b.speed;a.folioStep=b.folioStep
  // An empty step map asks createGait to invoke both IK chains at rest.
  // Targets are supplied in fitFolio, after the walk clip and trot.
  a.steps={}
  return b
}
// Coordinates surveyed across the traffic side and both jambs. The thin
// rail, sill and threshold peak near -58.873, -58.896 and -58.897 respectively.
// Alternate real plants on and between them. Both boots meet at the ends.
const marks=[
 [9.706,5],[9.887,7],[10.132,7],[10.368,7],[10.547,7],[10.789,130],
 [11.066,7],[11.187,7],[11.485,25],[11.617,107],[11.858,-10],[12.06,13],
 [12.266,-10],[12.463,106],[12.815,118],[12.984,118],[13.07,118]
].map(([x,h])=>[x+home[0],-59+.001*h])
const paths=[1,-1].map(side=>marks.filter((a,i)=>i===0||i===marks.length-1||i%2===(side===1?1:0)))
const ankle=(s,z,angle,side,scale)=>{
  const p=guide(s).p,c=Math.cos(angle),u=Math.sin(angle)
  const x=scale*(side===1?.074:-.068)
  const f=s===0||s===marks.at(-1)[0]?-.01*side*scale:0
  return [p[0]-x*c-f*u,p[1]-x*u+f*c,z,angle+.054*side]
}
function pivotFoot(step,side,scale){
  const [a,b,t,count]=step.pivot
  let fraction=0,rise=0
  for(let i=side===(a>b?-1:1)?0:1;i<count;i+=2){
    const k=clamp(t*count-i)
    fraction=mixing(fraction,clamp((i+1)/(count-1)),smooth(k))
    rise+=Math.sin(Math.PI*k)**2
  }
  const turn=mixing(a,b,fraction)
  const foot=ankle(step.s,guide(step.s).p[2]+.029*rise,turn,side,scale)
  const widen=side*Math.sin(Math.PI*fraction)
  foot[0]-=.023*widen*Math.cos(turn)
  foot[1]-=.023*widen*Math.sin(turn)
  foot[3]+=.084*widen
  return foot
}
function strideFoot(step,side,scale){
  const {s,away}=step
  const path=paths[side===1?0:1]
  let j=1
  while(j<path.length-1&&s>path[j][0])j++
  const [a,h]=path[j-1],[b,k]=path[j]
  const hold=Math.min(.046,(b-a)*.176)
  const phase=clamp((s-a-hold)/(b-a-2*hold)),u=smooth(phase)
  const start=ankle(a,h,heading(a,away),side,scale),end=ankle(b,k,heading(b,away),side,scale)
  const target=start.map((v,i)=>mixing(v,end[i],u))
  const delta=k-h
  const hop=Math.sin(phase*Math.PI)**2
  const clears=(x)=>a<x+home[0]&&b>x+home[0]
  if(clears(10.789))target[2]+=.144*(ramp(phase,0,.397)-ramp(phase,.615,1))+.012*hop
  else if(clears(11.617))target[2]+=.113*(ramp(phase,0,.274)-ramp(phase,.538,1))+.014*hop
  else if(clears(12.463))target[2]=mixing(h,k,ramp(phase,0,.436))+.028*hop
  else if(delta>.04)target[2]=mixing(h,k,ramp(phase,.04,.725))+.029*hop
  else if(delta<-.04)target[2]=mixing(h,k,ramp(phase,.285,.96))+.029*hop
  else target[2]+=.047*hop
  return target
}
export function fitFolio(leg,v,scale){
  const step=v.folioStep
  // The GLB counter-scales each boot against its thigh. readLeg has already
  // measured the true segment lengths. Resolve that cancelling pair before
  // put() reads the rotated parent as a unit basis. Otherwise an identical
  // footprint rocks through the rail as the native walk phase changes.
  leg.hip.getWorldQuaternion(leg.Qh)
  leg.knee.getWorldQuaternion(leg.Qk)
  leg.ankle.scale.multiply(leg.hip.scale)
  leg.hip.scale.setScalar(1)
  // Tail00 belongs to the native greetingBones save/restore set. Only add
  // the lift to this bone once per pose. Tail01…14 retain their mixer curl.
  if(leg.side===1){
    const x=-v.p.x+(step.away?.228:-.228)
    const lift=(a,b)=>ramp(x,a-.259,a)-ramp(x,b,b+.286)
    const amount=.389*lift(10.682,10.934)+.293*lift(11.521,11.73)+.294*lift(12.366,12.554)
    if(amount)leg.hip.parent.getObjectByName('Tail00').rotateX(amount)
  }
  const [x,y,z,yaw]=(step.pivot?pivotFoot:strideFoot)(step,leg.side,scale)
  const c=Math.cos(step.angle),s=Math.sin(step.angle)
  leg.a.x=(-(x-v.p.x)*c-(y-v.p.y)*s)/scale
  leg.a.z=(-(x-v.p.x)*s+(y-v.p.y)*c)/scale
  leg.a.y=.062+(z-v.p.z)/scale
  leg.Qa.set(0,Math.sin((yaw-step.angle)*.5),0,Math.cos((yaw-step.angle)*.5))
  return 0
}
