/** One route in both directions. On the straight end tracks the rigid car,
 * its wheel bogies and both noses meet the fixed combs to within two cm.
 * Distances are measured, not a percentage of the enclosing harbour. */
import * as T from 'three'
import {between,vec,ease} from './city.mjs'
const U=new T.Vector3(0,1,0),V=T.Vector3,Q=T.Quaternion
const {lerp,clamp}=T.MathUtils
const orient=(p,to)=>new Q().setFromRotationMatrix(new T.Matrix4().lookAt(p,to,U))
const look=(dir)=>orient(new V(),dir)
const a2=Math.PI*2
const face=(f,g,k)=>look(f).slerp(look(g),k)
const engage=48.75,stop=57.76
// Both feet are aboard between the combs. At the lift sill both travellers
// still stand outside the 1.728 m cabin radius, before the first jamb.
export const Gate=Object.freeze({step:44,aboard:engage-.213,engage,stop,land:stop+.182,sill:60.50,cage:62.85,rise:64.32,
  glass:68.8,first:70.55,below:73.91,cross:75.778,dock:79.4,door:80.93,exit:83.52})
export const Horizon={position:[-.45,1.4595,24.7],target:[-.45,5.35,0],fov:42}
export const Origin=new V(-45.2,0,-23.63)
export const Forward=new V(10,0,6.5).normalize()
const West=new V(-1,0,0)
const heading=v=>Math.atan2(-v.z,v.x)
function setup(line){
  const {first,overrun,axle,rows}=line.pier
  const samples=rows.map(([d,x,y,z])=>({d,p:vec([x,y,z])}))
  const D=samples.at(-1).d
  const along=d=>{
    if(d<=0)return samples[0].p.clone().addScaledVector(West,d)
    if(d>=D)return samples.at(-1).p.clone().addScaledVector(Forward,D-d)
    let l=0,h=samples.length-1
    while(h-l>1){let j=(l+h)>>1;if(samples[j].d<d)l=j;else h=j}
    return samples[l].p.clone().lerp(samples[h].p,(d-samples[l].d)/(samples[h].d-samples[l].d))
  }
  function frame(s,mid=false){
    const w=mid?axle:.19
    const a=along(s-w),b=along(s+w)
    const p=mid?a.clone().lerp(b,.5):along(s)
    const v=b.sub(a).normalize()
    v.y=0;v.normalize()
    const r=v.clone().cross(U)
    return {p,v,r}
  }
  return {first,last:D-overrun,axle,frame,D}
}
export function attachTender(world){
  const road=world.survey.tram
  const parts=world.moving.filter(m=>m.m.kind==='tender')
  for(const v of parts)v.yaw=heading(road.frame(road.first+v.m.wheel).v)
  return shot=>{
    for(const {m,obj,yaw} of parts){
      const f=road.frame((shot.apron??road.first)+m.wheel,!m.wheel)
      obj.position.copy(f.p)
      obj.rotation.y=heading(f.v)-yaw
    }
  }
}
export function spline(points,x){
  if(x<=points[0][0])return points[0].slice(1)
  if(x>=points.at(-1)[0])return points.at(-1).slice(1)
  let i=points.findIndex(q=>q[0]>=x)
  const b=points[i-1],c=points[i],a=points[Math.max(0,i-2)],d=points[Math.min(points.length-1,i+1)]
  const span=c[0]-b[0],k=(x-b[0])/span
  return b.slice(1).map((value,j)=>{
    const l=j+1
    const m=(c[l]-a[l])/(c[0]-a[0])*(i===1?0:1)
    const n=(d[l]-b[l])/(d[0]-b[0])*(i===points.length-1?0:1)
    return lerp(value,c[l],ease(k))+span*k*(1-k)*((1-k)*m-k*n)
  })
}
const heights=[[64.32,0],[66.29,3.4],[69.17,12.663],[72.36,23.718],[73.91,28.04],[75.02,29.645],[75.778,30.428],[76.936,31.78],[78.49,33.879],[79.4,34.34]]
export const ascent=t=>spline(heights,t)[0]
export const tramTime=t=>{
  // A limited-acceleration winch. Straight middle section at constant speed.
  const k=clamp((t-Gate.engage)/(Gate.stop-Gate.engage),0,1),w=.193
  const rise=x=>x*x*x/w/w*(1.-.5*x/w)
  return (k<w?rise(k):k>1-w?1.-w-rise(1.-k):k-.5*w)/(1-w)
}
export function lineUp(survey){
  survey.tram=setup(survey.line)
  survey.landing=Horizon
  survey.port=survey.getPose(Horizon)
  survey.dock=Horizon
  survey.top=Gate.exit
}
const seal=76.6
// At the lower gate the staff changes sides when the passengers reverse.
// The first walker makes room during her stride. Both recover their exact
// marks before the lift or the rail car moves. Blend through a mid-trip turn.
const towardCat=new V(Forward.z,0,-Forward.x)
function passageOffset(t,man,reverse){
  if(t<=58.82||t>=62.35)return 0
  // With a stopped car a passenger may turn back at the sill. Stagger
  // the turn so the lamp passes outside the other traveller's sleeve.
  const turn=reverse>0&&reverse<1?between(t,59.44,60.16)*(1-between(t,61.21,61.95))*
    Math.sin(Math.PI*Math.sqrt(reverse))**2:0
  const boarding=man
    ?.030*between(t,60.31,60.94)*(1-between(t,61.15,61.75))
    :.095*between(t,59.05,59.60)*(1-between(t,60.80,61.60))
  const leaving=man
    ?.224*between(t,60.31,60.99)*(1-between(t,61.10,62.35))
    :.383*between(t,58.82,60.23)*(1-between(t,60.89,62.065))
  return lerp(boarding,leaving,reverse)+(man?-.025:.143)*turn
}
// Point the leading foot into the first step out. The staff changes sides
// on the return, so its bearer squares back up just past the jamb.
function leavingYaw(t,man){
  if(!man)return .307*between(t,61.19,61.41)*(1-between(t,61.84,62.24))
  return .180*between(t,61.16,61.46)*(1-between(t,61.89,62.41))
    -.138*between(t,60.17,60.44)*(1-between(t,60.66,60.91))
}
function stand(road,t,k,man,base,reverse){
  const {first,last,D,frame}=road
  const home=frame(first),arrive=frame(last)
  const board=between(t,Gate.step,Gate.aboard)
  const walk=between(t,Gate.land,Gate.cage-(man?.174:.359))
  const p0=man?-.254:.259,lateral=man?-.499:.488
  const platform=frame(lerp(first,last,k),true)
  let p=platform.p.clone().addScaledVector(platform.v,p0).addScaledVector(platform.r,lateral)
  let q=look(platform.v),run=0,travel=0
  const a=home.p.clone().addScaledVector(home.v,p0).addScaledVector(home.r,lateral)
  const entrance=a.distanceTo(base.p)
  const shelf=arrive.p.clone().addScaledVector(arrive.v,p0).addScaledVector(arrive.r,lateral)
  // Stagger the passengers along the view through the open entrance.
  // Leave the rear window between them for the move inside the car.
  const trunk=Origin.clone().addScaledVector(Forward,man?-.912:.191).addScaledVector(arrive.r,man?-.425:.254)
  const total=shelf.distanceTo(trunk)
  if(t<Gate.engage){
    const sec=Gate.aboard-Gate.step
    const x=clamp((t-Gate.step)/sec,0,1),initial=base.speed*sec/entrance
    const step=board+x*(1-x)*(1-x)*initial
    p=base.p.clone().lerp(a,step)
    q=base.q.clone().slerp(q,between(x,0,.346))
    travel=step*entrance
    run=(6*x*(1-x)+initial*(1-x)*(1-3*x))*entrance/sec
  }else{
    travel=entrance+walk*total
    if(t>=Gate.stop){
      const start=Gate.land,end=Gate.cage-(man?.174:.359)
      const x=clamp((t-start)/(end-start),0,1)
      run=6*x*(1-x)*total/(end-start)
      p=shelf.clone().lerp(trunk,walk)
      p.addScaledVector(arrive.r,(man?.127:-.103)*Math.sin(Math.PI*walk))
      p.addScaledVector(towardCat,passageOffset(t,man,reverse))
    }
  }
  const begin=Gate.cage-(man?.186:.389)
  const turn=between(t,begin,begin+.961)
  const angle=-Math.PI*lerp(turn,1,reverse)+leavingYaw(t,man)*reverse
  q.multiply(new Q().setFromAxisAngle(U,angle))
  return {p,q,speed:Math.max(0,run),d:(base.d+travel)*(reverse>.5?-1:1),u:U}
}
// Car floor coordinates are the only animated datum during translation.
// The entrance pupil passes between two fanlight uprights before rising.
const lens=[
  [60.37,7.18,2.638,-.185,.109,1.439,-.143,53.36],
  [62.95,5.461,2.536,-2.302,.174,1.363,.037,51.69],
  [64.225,3.856,2.573,-3.409,.117,1.344,.169,51.58],
  [66.19,.193,2.35,-4.506,.026,1.263,.13,57.89],
  [67.81,-.326,1.609,-3.286,.171,1.391,.216,60.45],
  [68.58,-.036,1.671,-2.475,.645,1.469,.292,64.35],
  [69.01,.031,1.72,-1.943,.864,1.542,.157,66.55],
  [69.64,.165,1.67,-1.094,1.802,1.632,-.126,69.62],
  [70.58,.32,1.57,-.183,3.344,1.154,-1.64,70.24],
  [71.98,.412,1.561,.129,6.048,.335,-2.819,69.31],
  [73.6,.341,1.588,.299,7.98,.812,.67,63.86],
  [75.28,.253,1.576,.237,8.643,3.286,5.622,59.5],
  [76.66,.238,1.537,.205,8.619,3.332,5.615,58.046],
  [78.87,.288,1.494,.225,8.668,3.009,5.646,57.798],
  [79.4,.288,1.494,.225,8.668,3.009,5.646,57.798],
  [80.86,.476,1.521,.309,8.861,2.884,5.758,52.13]]
function camera(s,t,apron,h){
  const {tram}=s
  const a=tram.frame(apron,true)
  const x=between(t,Gate.step,Gate.engage),z=between(t,Gate.stop,62.061)
  const y=between(t,49.,54.83)*(1.-between(t,55.,59.14))
  const stand=a.p.clone().addScaledVector(a.v,-4.238-.7*y+3.89*z)
                 .addScaledVector(a.r,2.456+2.171*y+.69*z).addScaledVector(U,1.765+3.634*y+.562*z)
  const aim=a.p.clone().addScaledVector(a.v,.643+2.281*y+4.172*z).addScaledVector(U,1.127+1.116*y+1.213*z)
  const tow={p:stand,q:orient(stand,aim),fov:57.69+6.88*y}
  if(x<1){
    const old=s.ride[0].cam
    tow.p.lerp(old.p,1-x)
    tow.q.slerp(old.q,1-x)
    tow.fov=lerp(old.fov,tow.fov,x)
  }
  if(t<60.37)return tow
  const [x0,y0,z0,x1,y1,z1,fov]=spline(lens,t)
  const car=Origin.clone().addScaledVector(U,h)
  const p=car.clone().add(new V(x0,y0,z0))
  const to=car.clone().add(new V(x1,y1,z1))
  const q=orient(p,to)
  const cut=between(t,60.37,62.39)
  if(cut<1)return {p:tow.p.lerp(p,cut),q:tow.q.slerp(q,cut),fov:lerp(tow.fov,fov,cut)}
  const exit=between(t,Gate.door-.127,Gate.exit),end=s.getPose(s.landing??Horizon)
  p.lerp(end.p,exit)
  p.y+=.019*Math.sin(Math.PI*8*exit)*Math.sin(Math.PI*exit)
  q.slerp(end.q,exit)
  return {p,q,fov:lerp(fov,end.fov,exit)}
}
export function crossing(s,t,reverse){
  const k=tramTime(t),tram=s.tram
  const apron=lerp(tram.first,tram.last,k),height=ascent(t)
  const open=1-between(t,Gate.cage+.106,Gate.rise-.163)+between(t,Gate.dock+.064,Gate.door)
  const woman=stand(tram,t,k,false,s.ride[0].woman,reverse),man=stand(tram,t,k,true,s.ride[0].man,reverse)
  for(const p of [woman,man])p.p.y+=height
  return {apron,woman,man,cam:camera(s,t,apron,height),height,open,passing:k}
}
