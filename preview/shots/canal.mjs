/** The survey runs round one closed walk. Each optional indoor passage
 * has two valid images of its doorway. Neither is chosen by a movie clock.
 * Fractions and distances below refer to the approved continuous splines. */
import {MathUtils} from 'three'
import {WallVisit} from './wall/visit.mjs'
const {clamp,lerp,smoothstep:ease}=MathUtils
const home=3800,duet=2154,release=2326,desk=1383,walk=1729
const upslope=3801,dock=4733,open=4779,exit=4878,back=4902,ground=5934
function index(value,lo,hi,read,sign=1){
  if(sign*(value-read(lo))<=0)return lo
  if(sign*(value-read(hi))>=0)return hi
  while(hi-lo>1){
    const m=(lo+hi)>>1
    if(sign*(value-read(m))>0)lo=m
    else hi=m
  }
  const a=read(lo),b=read(hi)
  return lo+(value-a)/(b-a)
}
export class Canal{
  constructor(book,registration,mix){
    this.book=book
    this.mix=mix
    this.wall=new WallVisit()
    this.read=n=>book.data[n-24]
    this.take=n=>book.sample(n)
    this.d=n=>this.read(n).d
    for(const [i,metres] of registration)this.read(i).d=metres
    this.steps=Object.fromEntries(registration.map(([i,,foot])=>[i,foot]))
    this.platform=this.d(duet)
    this.seq=n=>n===home||n===ground?40.55:this.read(n).seq
    this.reset()
  }
  connect(room){
    this.wall.attach(room,this.steps)
    room.mount(this.wall)
  }
  reset(){
    this.liftSide=null
    this.homeward=false
    this.sill=0
    this.wall.clear()
    this.held=false
    this.release=0
    this.rejoin=null
    this.handTime=null
    this.handFrom=null
    this.branch=false
  }
  connection(rail,d){
    // The film takes the veranda. A traveller who stays on the south
    // boardwalk sees the free main path throughout the divergent stretch.
    this.branch=rail.routes.some(r=>r.id==='veranda'&&r.enabled)
    if(this.branch)return 1
    return 1-ease(d,119.65,127.54)*(1-ease(d,146.46,153.44))
  }
  locate(d){
    const read=this.d
    if(d<64)return index(d,1047,desk,read)
    if(d===64)return this.wall.departed?walk:desk
    if(d<this.platform)return index(d,walk,duet,read)
    if(d===this.platform)return this.held?release:duet
    return index(d,release,home,read)
  }
  // Keeping the distance clock local also avoids advancing the camera as
  // a user pauses between the shelf and the first step back onto the wall.
  stepSpeed(rail,d,dt){
    if(!dt||!this.wall.departed||d<64||d>76.8)return null
    const n=this.locate(d)
    const next=this.take(n+dt*24)
    return Math.max(0,rail.to(d,next.d)/dt)
  }
  street(d,dt,invite,portrait=false){
    if(this.wall.active)return this.take(this.wall.n)
    if(this.liftSide!==null){
      this.homeward=this.liftSide
      this.sill=0
      this.liftSide=null
    }
    if(d>1.2&&d<this.d(home)-1.2)this.homeward=false
    if(d<this.book.origin||d>this.d(home)-1.3){
      const wrapped=d>this.d(home)-1.3
      let seat=this.take(home)
      if(this.homeward){
        this.sill=Math.min(13,this.sill+dt*24)
        const returning=this.take(ground+this.sill)
        seat=wrapped?this.mix(seat,returning,ease(d,this.d(home)-1.3,this.d(home))):returning
        // On the optional walk back towards the opening, finish the return
        // before homeward resets above. Never retain a screen orientation
        // in this state: a handheld can rotate anywhere along the sill.
        if(portrait&&!wrapped&&d>0)seat=this.mix(returning,this.take(home),ease(d,0,1.2))
      }
      if(!wrapped){
        const opening=this.take(209)
        return this.mix(seat,opening,ease(d,0,this.book.origin))
      }
      if(this.homeward){
        const w=ease(d,this.d(home)-1.3,this.d(home))
        return this.mix(this.take(this.locate(d)),seat,w)
      }
    }
    if(d<60||d>78)this.wall.departed=false
    const take=this.take(this.locate(d))
    if(this.wall.departed&&d<64){
      const x=this.take(walk)
      x.p[1]+=d-64
      return this.mix(take,x,ease(d,60,64))
    }
    if(!this.wall.departed&&d>64&&d<69.8){
      // Walk past a closed desk without entering. Keep the street depth on
      // a long lens as the traveller rolls over the crown of the street.
      const x=this.take(desk)
      x.p[1]+=d-64
      x.d=d
      const weight=ease(d,64,69.8)
      const placed=this.mix(x,take,weight)
      placed.n=take.n
      return placed
    }
    const off=d-this.platform
    if(Math.abs(off)>3.45){this.held=false;this.release=0;this.rejoin=null;this.handFrom=null}
    const paired=Math.abs(off)<.72&&invite?.t>=0
    if(paired&&(this.handTime===null||invite.t<this.handTime)){
      // On a second invitation the lens is still at the end of the last
      // gesture. From short of the mark it is still on the approach.
      // Keep the normal first invitation exactly on the authored curve.
      const eye=this.book.previous
      this.handFrom=eye&&(this.held||off< -1e-6)?{eye,off}:null
    }
    this.handTime=paired?invite.t:null
    if(paired){
      this.held=true
      this.rejoin=null
      this.release=clamp(invite.t*24,0,release-duet)
    }else if(this.held)this.release=Math.min(this.release+24*dt,release-duet)
    if(!this.held&&off<=0)return take
    if(this.held&&this.release>=release-duet){
      // A visitor can move as soon as the hands part. The last nine
      // positions of the fulcrum used to give way to a mileage already
      // several steps ahead. Translate the last pose with the traveller
      // and give the lens back over the first metre and a half of walking.
      this.rejoin??=off
      if(off>0){
        if(Math.abs(this.rejoin)<1e-6)return take
        const offset=Math.max(0,this.rejoin)
        const weight=(1-ease(off-offset,0,1.53))*(1-ease(off,.72,3.45))
        if(!weight)return take
        const end=this.take(release)
        end.p[0]+=off
        end.d=d
        return this.mix(take,end,weight)
      }
    }
    if(Math.abs(off)<3.45){
      const entered=this.take(duet)
      const wanted=this.held?this.take(duet+this.release):entered
      // A small stop tolerance is a translation along this straight rail.
      // Do not orbit a wrist while the hands move.
      const f=1-ease(Math.abs(off),.72,3.45)
      const x=this.mix(take,wanted,f)
      x.p=x.p.map((v,i)=>v+(i===0?off*f:0))
      if(paired)x.near=wanted.near
      if(this.handFrom){
        // Release keeps counting after an early cancellation. Translate
        // the starting eye too, so a quick exit never leaves the pair behind.
        const weight=ease(this.release/24,0,1.6)
        if(weight<1){
          const {eye,off:start}=this.handFrom
          const p=eye.p.slice()
          p[0]+=off-start
          return this.mix({...eye,p},x,weight)
        }
        this.handFrom=null
      }
      return x
    }
    return take
  }
  // Match the destination's actual 3D observer after the doorway. Keep the
  // surveyed car, its camera and the underwater rays in their original frame.
  // Only the embedded tree receives this pose. On a partial reversal use
  // the very same forward table until we have actually reached the summit.
  upperObserver(cam,time,survey,door,top){
    if(time<=door||!survey.landing||this.liftSide===null)return cam
    const returning=this.liftSide
    const terminal=this.read(returning?back:exit)
    const sill=this.take(returning?index(door,back,ground,this.seq,-1):index(door,open,exit,this.seq))
    const aim=survey.getPose(survey.landing)
    const end=cam.q.clone().fromArray(terminal.q).normalize()
    const span=end.angleTo(cam.q.clone().fromArray(sill.q).normalize())
    const travel=ease(time,door,top)
    const look=span<1e-5?travel:ease(1-end.angleTo(cam.q)/span,0,1)
    const offset=aim.p.sub(cam.p.clone().fromArray(terminal.p))
    const turn=aim.q.multiply(end.invert())
    const fov=360/Math.PI*Math.atan(12/terminal.mm)
    return {p:cam.p.clone().addScaledVector(offset,travel),
      q:cam.q.clone().identity().slerp(turn,look).multiply(cam.q).normalize(),
      fov:cam.fov+(survey.landing.fov-fov)*travel}
  }
  lift(time,down,dt,phase){
    // A reversal before the summit retraces the same optical path.
    // At the shared summit the return arc can safely take over.
    if(this.liftSide===null||time>=83.515)this.liftSide=!!down
    if(this.liftSide){
      const n=index(time,back,ground,this.seq,-1)
      return this.take(n)
    }
    if(time>=79.39999){
      if(phase==='docked'){
        const here=this.sill
        this.sill=Math.min(open-dock,here+dt*24)
        return this.take(dock+here)
      }
      return this.take(index(time,open,exit,this.seq))
    }
    this.sill=0
    return this.take(index(time,home,dock,this.seq))
  }
}
