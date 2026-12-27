// One physical threshold. The player can stop at the table, inspect any
// reel or turn back early. There is no free-running clock on the street.
import {MathUtils,Quaternion,Vector3} from 'three'
import {applyFolio,folioStep,stops} from './stride.mjs'
const {clamp,lerp}=MathUtils
const clock={sill:1383,table:1555,return:1603,street:1729}
const {sill,table,street}=clock
const a=new Quaternion(),b=new Quaternion(),point=new Vector3()
// A second visit starts on the departure camera. Both approved camera
// paths share exactly the same boot marks but have different clocks.
function footTime(f,back,leaving){
  if(back===leaving)return f
  const mirror=stops.go+stops.land-f
  return leaving?Math.max(stops.exit,mirror):Math.min(stops.settle,mirror)
}
const height=4.28
const span=3.364
const scale=height/span
const depth=f=>clamp(folioStep(f).folioStep.s*scale,0,height)
export class WallVisit {
  constructor(){this.clear()}
  clear(){this.n=sill;this.departed=false;this.active=false;this.reverse=false;this.leaving=false;this.turn=null}
  attach(meridian,foot){
    this.room=meridian
    this.foot=foot
  }
  read(n=this.n){
    const i=Math.floor(n),f=n-i
    const x=this.foot[i],y=this.foot[Math.min(i+1,street)]
    if(!x||!y)throw Error('Unregistered threshold '+n)
    if(!f)return x
    const c=x.map((v,j)=>lerp(v,y[j],f))
    for(const j of [4,13]){
      a.fromArray(x,j).slerp(b.fromArray(y,j),f).normalize().toArray(c,j)
    }
    return c
  }
  enter(){
    if(!this.active){
      this.n=this.departed?street:sill
      this.reverse=this.departed
    }
    this.active=true
  }
  restore(at){
    this.clear()
    this.active=this.room.at>0
    if(at>=height-.001)this.n=table
    else for(let i=sill;i<table;i++)if(depth(this.read(i)[0])>=at){this.n=i;break}
  }
  step(dt){
    const m=this.room
    if(!this.active||!m.way||!dt)return
    const inward=m.way>0
    if(inward&&this.n>=table&&this.n<=clock.return){
      this.n=table;m.way=m.v=0;m.at=height;return
    }
    if(!inward&&this.n===table){
      this.n=clock.return;this.reverse=this.leaving=true
      this.turn=null
    }
    // If the player changes course inside the doorway, plant both boots
    // before moving back over the sill. A held key must not restart the turn.
    if(this.leaving===inward){
      const f=this.read()[0]
      const prior=folioStep(footTime(f,this.reverse,this.leaving),0,this.turn)
      const target=folioStep(footTime(f,this.reverse,!inward))
      this.leaving=!inward
      const from=prior.folioStep.angle,to=target.folioStep.angle
      this.turn=prior.folioStep.s>.00001&&Math.abs(to-from)>.025?[from,to,0,5]:null
    }
    if(this.turn){
      const duration=clamp(.25+.22*Math.abs(this.turn[0]-this.turn[1]),.29,.94)
      this.turn[2]=Math.min(1,this.turn[2]+dt/duration)
      m.v=0
      if(this.turn[2]<1)return
      this.turn=null
    }
    const limit=this.reverse?(inward?clock.return:street):(inward?table:sill)
    const dir=this.reverse?-m.way:m.way
    this.n+=dir*Math.min(dt*24,Math.abs(limit-this.n))
    const at=depth(this.read()[0])
    m.v=(at-m.at)/dt;m.at=at
    if(Math.abs(this.n-limit)>1e-6)return
    if(inward){this.n=table;m.way=m.v=0;m.at=height;return}
    const forward=this.reverse,next=m.then
    m.reset()
    this.departed=forward
    next?.()
  }
  pose(shot){
    const values=this.read()
    const {woman,man,courier}=shot
    const f=values[0]
    const frame=footTime(f,this.reverse,this.leaving)
    applyFolio(woman,frame,this.turn)
    // Blend to the live companions at *both* street endpoints. Their
    // street yaw, wheel phase and walked distance belong to this journey.
    const follow=MathUtils.smoothstep(Math.min(f-stops.enter,stops.resume-f),0,21)
    if(man){
      man.p.lerp(point.fromArray(values,1),follow)
      man.q.slerp(a.fromArray(values,4).normalize(),follow)
      man.u.set(0,1,0).applyQuaternion(man.q)
      man.v.set(0,0,-1).applyQuaternion(man.q)
      man.d+=(values[8]-this.foot[sill][8])*follow
      man.speed=this.turn?0:values[9]*follow
    }
    if(courier){
      courier.p.lerp(point.fromArray(values,10),follow)
      courier.q.slerp(a.fromArray(values,13).normalize(),follow)
    }
    shot.room='folio';shot.roomAt=this.room.at
    shot.deskTravel=this.n
  }
}
