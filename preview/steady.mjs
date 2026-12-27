/** All poses are in the same Y-up metre system as the exported city. */
import * as T from 'three'
import {portico,tracks,rate} from './shots/shots.mjs'
const openingTime=(portico.walk-tracks[0].first)/rate
import {camera,mixCam} from './tracks.mjs'
import {between,ease} from './city.mjs'
const Y=new T.Vector3(0,1,0), F=new T.Vector3(0,0,-1)
const {clamp,lerp}=T.MathUtils
export const titleMark=6.337
export function firstLook(aspect,drift=0){
  const tall=1-between(aspect,.56,1.39)
  const travel=(1-tall)*ease(drift)
  // Begin inside the long curve of the rail. The outer cap used to
  // overlap the cat's back until the dolly had almost finished moving.
  // Walk towards the group while the distant bottle holds its bearing.
  const station=new T.Vector3(2.114-tall*.125-.313*travel,1.246+tall*.339+.091*travel,-.871-tall*.626-.623*travel)
  const short=tall*(1-between(globalThis.innerHeight||900,560,765))
  const to=new T.Vector3(.996-tall*13.937+.192*travel,11.265-tall*5.768-6.595*short-.61*travel,-32)
  const extra=Math.min(6,Math.max(0.,aspect-1.79)*4)
  return camera(station,to,Y,63.43+extra+tall*18.191-1.69*travel)
}
export class Threshold{
  constructor(){this.open(false)}
  open(on=true){
    this.elapsed=0;this.active=on;this.dolly=0;this.skip=0;this.interrupted=false;this.release=null;this.reunion=null
  }
  // The camera and the two actors stop on different marks. Keep their
  // clocks separate at hand-back. Only player input starts the departure.
  resumeFrom({lens,local}){
    this.open()
    this.elapsed=(lens-tracks[0].first)/rate
    this.reunion={age:.033+local/rate,leaving:0}
  }
  get arriving(){return this.active&&!this.reunion}
  get returnAge(){
    if(this.reunion)return lerp(this.reunion.age,8.65,1-(1-this.dolly)**2)
  }
  follow(dt,intent,reduced){
    if(!this.active)return
    if(this.reunion){
      if(intent||reduced)this.interrupted=true
      if(!this.interrupted)return
      this.reunion.leaving+=dt
      this.dolly=clamp(this.reunion.leaving/(reduced?.55:1.55),0,1)
      this.elapsed+=dt
      if(this.dolly>=1)this.open(false)
      return
    }
    this.elapsed+=dt
    if(intent||reduced)this.interrupted=true
    if(this.interrupted){
      this.skip=Math.min(1,this.skip+dt/(reduced?.22:.56))
      const toGo=Math.max(.01,openingTime-this.elapsed)
      this.release??=Math.min(reduced?.52:1.74,Math.max(toGo,.32))
      this.dolly=Math.min(1,this.dolly+dt/this.release)
    }
    if(this.elapsed>=openingTime||this.dolly>=1)this.active=false
  }
  draw(cam,aspect,dt,intent,reduced){
    if(!this.active)return
    this.elapsed+=dt
    if(intent||reduced)this.interrupted=true
    if(this.interrupted)this.skip=Math.min(1,this.skip+dt/(reduced?.22:.56))
    if(this.elapsed>=3.95||this.interrupted)this.dolly=Math.min(1,this.dolly+dt/(reduced?.526:this.interrupted?1.78:3.30))
    if(this.dolly<1){
      const w=ease(this.dolly)
      const pose=mixCam(firstLook(aspect,this.elapsed/4.63),cam,w)
      pose.p.y+=.144*Math.sin(w*Math.PI)
      Object.assign(cam,pose)
    }
    if(this.elapsed>=8.65||this.interrupted&&this.dolly>=1&&this.skip>=1)this.active=false
  }
}
const right=new T.Vector3(),tmp=new T.Vector3(),eye=new T.Vector3(),aim=new T.Vector3()
const ramp=(w,a,b)=>Math.min(1,Math.max(0,(w-a)/(b-a)))
const angle=(a,b,Y)=>Math.atan2(tmp.copy(a).cross(b).dot(Y),a.dot(b))
const radians=x=>Math.atan2(Math.sin(x),Math.cos(x))
// Free inspection rotates around the lead. Neither a change of walking
// direction nor the one-time crane move can take over the user's bearing.
// The pole travels parallel to the surface as gravity rolls over.
export class Steady{
  constructor(){
    this.join=0;this.initial=true;this.hoist=0
    this.flat=new T.Vector3()
    this.up=Y.clone()
  }
  reset(){this.join=0;this.initial=true;this.hoist=0}
  snap(state){
    if(!state)return
    this.initial=false
    this.flat.fromArray(state.forward)
    this.up.fromArray(state.up)
    this.length=state.boom;this.join=state.join
    this.base=state.base;this.pitch=state.pitch;this.hoist=state.hoist??0
  }
  state(){
    if(this.initial)return null
    return {forward:this.flat.toArray(),up:this.up.toArray(),boom:this.length,join:this.join,base:this.base,pitch:this.pitch,hoist:this.hoist}
  }
  walk(shot,lens,world,dt,aspect,view,reduced){
    if(!lens.free&&this.initial)return
    const cam=shot.cam
    const u=shot.woman.u
    // A stable mid-chest target. Interpolate to the eye only when the user
    // explicitly requests first person. The free camera never changes FOV
    // because of a bend, a queue, a flight of steps, or an about-face.
    const anchor=aim.copy(shot.woman.p).addScaledVector(u,lerp(1.145,1.252,view))
    const current=F.clone().applyQuaternion(cam.q)
    const backing=anchor.clone().sub(cam.p)
    const from=backing.length()
    const plane=from>.4&&view<.7?backing.normalize():current
    const yaw=plane.clone().projectOnPlane(u).normalize()
    if(yaw.lengthSq()<.2)yaw.copy(shot.woman.v)
    if(this.initial){
      this.initial=false
      this.up.copy(u);this.flat.copy(yaw)
      this.pitch=Math.asin(clamp(plane.dot(u),-.88,.877))
      this.base=lens.x;this.length=from
    }else{
      const rot=new T.Quaternion().setFromUnitVectors(this.up,u)
      this.flat.applyQuaternion(rot).projectOnPlane(u).normalize()
      this.up.copy(u)
    }
    if(lens.free){
      this.join=Math.min(1,this.join+dt*(reduced?.78:1.085))
      this.flat.applyAxisAngle(u,radians(lens.x-this.base));this.base=lens.x
      const tilt=lens.y-lerp(.211,0,view)
      this.pitch+=clamp(tilt-this.pitch,-dt*.891,dt*.891)
    }else{
      this.base=lens.x
      const diff=angle(this.flat,yaw,u)
      const goal=Math.asin(clamp(plane.dot(u),-.88,.877))
      // Settle the boom before releasing the director's off-centre gaze.
      // Blending both rotations at full gain used to double the return rate.
      const rate=(reduced?.536:.761)*dt
      const correction=1-Math.exp(-dt*5.41)
      this.flat.applyAxisAngle(u,clamp(diff*correction,-rate,rate))
      this.pitch+=clamp((goal-this.pitch)*correction,-rate*.76,rate*.76)
      const far=Math.max(Math.abs(diff),Math.abs(goal-this.pitch))
      if(far<.14||this.join<.52)this.join=Math.max(0,this.join-dt*(reduced?.759:.972))
      if(this.join<=0){this.reset();return}
    }
    const blend=ease(this.join)
    // Never pitch the boom through the deck to look at an upper storefront.
    const requested=lerp(3.973,3.24,between(aspect,.51,1.31))*(1-ease(view))
    right.copy(this.flat).cross(u).normalize()
    // If a trailing traveller crosses the line of sight, look over the
    // obstruction. Use signed depth, so a passer on the far side has no say.
    let target=0
    for(const m of shot.party){
      const delta=m.p.clone().addScaledVector(m.u,1.253).sub(anchor)
      const back=-delta.dot(this.flat)
      const shadow=between(back,.102,.642)*(1-between(back,requested-.28,requested+.47))
      const margin=1-between(Math.abs(delta.dot(right)),.222,.654)
      target=Math.max(target,.87*shadow*margin)
    }
    target*=1-between(Math.abs(this.pitch+.221),.061,.531)
    this.hoist+=clamp((target-this.hoist)*(1-Math.exp(-dt*7.1)),-dt*.908,dt*1.139)
    anchor.addScaledVector(u,.114*this.hoist)
    const tilt=this.pitch-Math.atan2(.894*this.hoist,Math.max(1.6,requested))
    const boomAngle=clamp(tilt,-1.175,Math.atan(.554/Math.max(.21,requested)))
    const dir=tmp.copy(this.flat).applyAxisAngle(right,boomAngle)
    const requestedEye=eye.copy(anchor).addScaledVector(dir,-requested)
    const crossing=world.sectors.test(anchor,requestedEye)
    const safe=Math.min(requested,Math.max(.0,crossing-.197))
    const recover=Math.min(safe,this.length+dt*2.15)
    this.length=from<.08&&view>.95?0:recover
    // Feed the lens the untravelled part of the actual unobstructed boom.
    // It can still be extending for a while after the player releases V.
    shot.eyeRecovery=blend*between(safe-this.length,.018,1.73)
    const position=anchor.clone().addScaledVector(dir,-this.length)
    if(shot.eyeTransit&&shot.party.length){
      // The normal hoist anticipates a clear sight line to the lead. While
      // shortening the arm, keep the actual eye clear of a passing crown too.
      const m=shot.party[0],off=m.p.clone().sub(anchor)
      const pass=between(-off.dot(this.flat),.32,.89)*(1.-between(Math.abs(off.dot(right)),.105,.665))
      const arc=between(this.length,.27,.91)*(1.-between(this.length,1.98,3.22))
      const rise=pass*arc*between(view,0,.24)*.872
      if(rise>0){
        const top=position.clone().addScaledVector(u,rise)
        position.addScaledVector(u,Math.min(rise,Math.max(0,world.sectors.test(position,top)-.14)))
      }
    }
    const increase=tilt-boomAngle
    const look=this.flat.clone().applyAxisAngle(right,boomAngle+increase*.815)
    const free=camera(position,position.clone().add(look),u,lerp(62,65,view))
    const pose=mixCam(cam,free,blend)
    const cutoff=cam.near||.039
    pose.near=lerp(cutoff,.039,blend)
    if(blend>.015&&view<.82){
      const depth=world.sectors.test(anchor,pose.p)-.088
      const gap=anchor.distanceTo(pose.p)
      const easeIn=cutoff>.05?blend:1
      if(gap>depth&&gap>.1){
        pose.p.lerpVectors(anchor,pose.p,lerp(1,clamp(depth/gap,0,1),easeIn))
        pose.near=Math.max(.039,Math.min(pose.near,anchor.distanceTo(pose.p)-.49))
      }
    }
    Object.assign(cam,pose)
    // Do not stare into the back of a head when the rail runs under an arch.
    if(anchor.distanceToSquared(cam.p)<.366)shot.woman.hide=true
    for(const m of shot.party)if(m.p.clone().addScaledVector(m.u,1.18).distanceToSquared(cam.p)<.491)m.hide=true
  }
}
