/** One blocking pass for both the interactive duet and the opening dolly.
 * All distances are in metres on the walking surface. No global "up" is
 * assumed here: the partners may be standing partway round a return bend. */
import {Vector3 as V, Quaternion as Q, MathUtils} from 'three'
import {footboard} from './platform.mjs'

export const DUET_SECONDS=6.8
const {smoothstep:S,clamp,lerp}=MathUtils
const up=new V(0,1,0),half=new Q(0,1,0,0)
const yaw=angle=>new Q().setFromAxisAngle(up,angle)
const smooth=(t,a,b,c,d)=>S(t,a,b)-S(t,c,d)
const arc=x=>Math.atan2(Math.sin(x),Math.cos(x))

// Each ankle takes its own set of short steps. Plant on the median of
// the stance interval, then carry the sole to the next mark in the air.
// The same marks are retraced when taking leave of the other passenger.
function block(person,at,t,cat){
  const pose=at(t)
  person.p=pose.p
  person.q=pose.q
  person.x=pose.x
  person.at=pose.at
  person.u=pose.u
  person.steps={}
  const cadence=cat?.174:.244
  for(const side of [1,-1]){
    const phase=(t-.065)/(2*cadence)+(side===1?.5:0)
    const key=t-(phase-Math.floor(phase))*2*cadence
    const a=at(key),b=at(key+2*cadence)
    const travel=a.p.distanceTo(b.p)
    const turn=a.q.angleTo(b.q)
    const height=cat?Math.min(.043,.17*travel+.034*turn):Math.min(.061,.18*travel+.065*turn)
    if(height<.0001)continue
    const u=clamp(((t-key)/cadence-.39)/1.22,0,1)
    person.steps[side]={a,b,k:u*u*(3-2*u),lift:height*Math.sin(Math.PI*u)**2}
  }
}

function measured(rail,start,delta,x){
  const at=rail.ahead(start,delta)
  const h=footboard(rail.s.nearest(0,at))+.005*(1-S(at,12.5,18.37)+S(at,42.5,49))
  const {p,u}=rail.at(start,delta,x,h)
  return {p,u,x,at}
}

function blocking(shot,rail){
  const a={...shot.woman},b={...shot.man}
  const gap=rail.to(b.at,a.at)
  const sample=(cat,f)=>{
    const body=cat?a:b
    return measured(rail,body.at,(cat?-1:1)*gap*f,lerp(body.x,cat?b.x:a.x,f))
  }
  // The market widens and the inner arc shortens. Find the two marks by
  // chord length in the actual surveyed walk, including both branches.
  let shrink=0
  const marks=k=>[sample(true,.59*k),sample(false,.41*k)]
  for(let i=0;i<3;i++){
    const [A,B]=marks(shrink)
    const r=A.p.distanceTo(B.p)
    shrink=clamp(1-(1-shrink)*.921/Math.max(.1,r),-.14,.68)
  }
  const [A,B]=marks(shrink)
  return cat=>{
    const m=cat?a:b,finish=cat?A:B,partner=cat?B:A
    const base=u=>new Q().setFromUnitVectors(m.u,u).multiply(m.q)
    const local=partner.p.clone().sub(finish.p).applyQuaternion(base(finish.u).invert())
    // Make room beside the left knee for the joined hands on the inner
    // curve. Turn the whole planted stance out a little on steep steps.
    const curve=S(1-A.u.dot(B.u),.001,.015)
    const step=S(Math.abs(A.p.clone().sub(B.p).dot(B.u)),.14,.36)
    const angle=arc(Math.atan2(-local.x,-local.z)+(cat?.676:-.674-.145*curve-.073*step))
    return (t,w)=>{
      const turn=w*S(t,cat?.092:.165,cat?1.035:1.195)
      const advance=w*S(t,cat?.514:.402,cat?1.758:1.625)
      const p=advance?sample(cat,(cat?.59:.41)*shrink*advance):{p:m.p,q:m.q,u:m.u,x:m.x,at:m.at}
      return {...p,q:base(p.u).multiply(yaw(turn*angle))}
    }
  }
}

export function duetPose(shot,age,weight=1,rail){
  const a=shot.woman,b=shot.man
  if(!rail||!(age>=0&&age<DUET_SECONDS&&weight>0)||!a||!b||a.hide||b.hide||shot.onLift)return shot
  const place=blocking(shot,rail),w=clamp(weight,0,1)
  // Weight is the smoothstep of the 680 ms release clock. Recover its
  // phase for each touchdown so cancelling takes actual steps back.
  const elapsed=.68*(.5+Math.sin(Math.asin(1-2*w)/3))
  const anticipate=smooth(elapsed,0,.16,.52,.68)
  const fade=key=>lerp(w,1-S(elapsed+key-age,0,.68),anticipate)
  for(const cat of [true,false]){
    const at=place(cat)
    block(cat?a:b,key=>at(Math.min(key,DUET_SECONDS-key),fade(key)),age,cat)
  }
  shot.duet=age
  return pairedHands(shot,age,w,true)
}

// Start already turning towards each other. The dolly catches the last
// step, invitation and answer, and rejoins the unmodified walk on its mark.
export function openingSteps(shot,t,w){
  const a={...shot.woman},b={...shot.man}
  const v=a.v??new V(0,0,-1).applyQuaternion(a.q)
  const side=new V(1,0,0).applyQuaternion(a.q)
  block(shot.woman,k=>{
    const stand=w*(.64+.36*S(k,-.19,1.214))*(1-S(k,7.085,8.509))
    const back=.524*stand
    const turn=w*(.55+.45*S(k,-.17,1.12))*(1-S(k,6.935,8.215))
    return {p:a.p.clone().addScaledVector(v,-back).addScaledVector(side,-.031*stand),
      q:a.q.clone().multiply(yaw(-1.988*turn)),at:a.at-back,x:a.x-.031*stand,u:a.u}
  },t,true)
  block(shot.man,k=>({...b,q:b.q.clone().multiply(yaw(-.112*w*smooth(k,-.71,1.05,6.69,7.92)))}),t,false)
}

// The upper-body score is independent of route placement. Recorded roots
// can therefore be played through the very same IK for the Blender take.
export function pairedHands(shot,age,weight=1,interactive=false){
  const {woman:a,man:b}=shot
  const t=interactive?age:.738*age+.557
  const w=clamp(weight,0,1)
  const cue=(lo,hi,out,end)=>smooth(t,lo,hi,out,end)
  const answer=w*cue(.29,1.25,5.02,5.91)
  const look=w*cue(.46,1.19,5.08,5.95)
  const first=cue(1.16,1.89,1.94,2.30)
  const touch=cue(1.98,2.565,4.727,5.146)
  const contact=S(w,.55,1)
  const reach=contact*(.61*first+touch)
  const invite=contact*cue(.74,2.13,5.885,6.482)
  const close=contact*cue(2.158,2.63,4.63,5.06)
  const dip=cue(2.5,2.88,2.975,3.557)
  const draw=cue(2.93,3.55,3.646,4.145)
  const nod=cue(3.686,4.08,4.124,4.492)
  const returnPull=cue(4.092,4.492,4.574,4.965)
  const rise=cue(1.686,2.57,4.87,5.33)
  const bend=w*(.864*cue(.54,1.949,4.836,5.70)+.226*rise+
    .312*dip-.054*draw+.312*nod-.021*returnPull)
  // On a steep landing the higher partner has to kneel. Resolve this in
  // the local deck normal so it works on either side of the gravity bend.
  const level=b.p.clone().sub(a.p).dot(b.u)+4.65*(1-b.u.dot(a.u))
  const kneel=w*cue(1.19,2.281,4.801,5.541)*clamp(.026+level*(level>0?1.22:.64)+.04*S(level,.055,.09),-.14,.54)
  const palm=new V(-.187-.031*dip-.032*draw-.039*nod-.01*returnPull,
    .568-.144*dip+.123*draw-.128*nod+.044*returnPull+.004*Math.sin(t*5.22),
    .205+.051*dip-.019*draw+.051*nod-.007*returnPull)
  const clasp=palm.multiplyScalar(.87).applyQuaternion(a.q.clone().multiply(half)).add(a.p)
  const eyes=(body,x,y,z)=>new V(x,y,z).applyQuaternion(body.q).add(body.p)
  shot.prelude={t,w,answer,reach,invite,bend,look,clasp,close,dip,draw,nod,kneel,returnPull,
    first,glance:cue(1.34,1.86,2.176,2.874),reply:cue(3.316,3.717,3.76,4.025),
    catEyes:eyes(a,0,.697-.023*dip-.019*nod,-.054),boneEyes:eyes(b,-.227*bend,1.704-.411*bend-.87*kneel,-.116-.430*bend),
    glove:b.q.clone().multiply(yaw(.132*draw-.093*nod+.059*returnPull))
      .multiply(new Q(.4495,.787,.0036,.4225).normalize())}
  return shot
}
