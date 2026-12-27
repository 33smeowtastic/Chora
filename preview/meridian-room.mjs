// The relay hatch under the clock uses the wall's local gravity.
// The rail guide remains on its driving rack at the landing.
import {Vector3,MathUtils} from 'three'
import {camera,face,mixCam} from './tracks.mjs'
import {between} from './city.mjs'
import {atelier,dialStop} from './stalls-catalog.mjs'
const {clamp,lerp}=MathUtils
const vertical=new Vector3(0,0,1),toward=new Vector3(-1,0,0)
const stop=4.28
export class Meridian {
  constructor(){this.reset()}
  mount(walk){this.wall=walk}
  reset(){this.way=0;this.at=0;this.v=0;this.turn=0;this.then=null;this.wall?.clear()}
  restore(at){this.at=clamp(Number(at)||0,0,stop);this.turn=1;this.wall?.restore(this.at)}
  get active(){return this.at>0||this.way!==0}
  get exploring(){return this.wall?this.active&&this.way===0:this.at>=dialStop&&this.way>=0}
  get point(){return atelier.at}
  enter(){this.wall?.enter();this.way=1;this.then=null}
  out(after=null){if(this.way!==-1||after)this.then=after;this.way=-1}
  step(dt,back,w){
    if(!this.active)return
    if(back)this.out()
    else if(w&&this.at<stop)this.enter()
    if(this.wall)return this.wall.step(dt)
    const left=this.way>0?stop-this.at:this.at
    const target=this.way*Math.min(1.268,Math.sqrt(Math.max(0,4.96*left)))
    this.v+=clamp(target-this.v,-dt*3.48,dt*3.48)
    this.at=clamp(this.at+this.v*dt,0,stop)
    if(this.at>=stop-.001&&this.way>0){this.at=stop;this.v=this.way=0}
    if(this.at<=.001&&this.way<0&&this.v<=0){
      const next=this.then
      this.reset()
      next?.()
    }
  }
  shoot(shot,aspect){
    if(!this.active)return
    if(this.wall?.active&&(aspect>=1.38||shot.cue)){this.wall.pose(shot);return}
    shot.room='folio';shot.roomAt=this.at
    const t=this.at,k=between(t,.0,1.39)
    for(const [i,b] of [shot.woman,...shot.party].entries()){
      const lag=i?.814:0
      const x=clamp(t-lag,0,stop)
      const foot=b.p.clone()
      // The hatch turns through a gap in the rail, then rises onto wood.
      const weight=between(t,0,i?2.41:1.046)
      const station=i?Math.min(.629,x):x
      const depth=i?lerp(-9.73,-10.266,between(station,0,.629)):-9.706-station*.973
      const z=i?7.843:9.041-.483*between(t,2.918,4.28)
      foot.lerp(new Vector3(depth,z,-58.994+.114*between(-depth,10.734,11.315)),weight)
      b.p=foot
      b.v.lerp(toward,weight).normalize()
      b.u.lerp(vertical,weight).normalize()
      b.q.slerp(face(foot,toward,vertical),between(t,0,i?1.281:.509))
      b.d+=station
      b.speed=Math.abs(this.v)*(!i||x<.629?1:0)
    }
    const tall=1.-between(aspect,.56,1.43)
    const inside=between(t,.665,stop)
    const p=new Vector3(lerp(-6.61,-12.792+.278*tall,inside),lerp(9.982,9.158,inside),lerp(-57.17,-57.303,k))
    const aim=new Vector3(-14.792,9.04,-57.397)
    const cam=camera(p,aim,vertical,lerp(61.16,58.29+8.94*tall,inside)+19.5*between(t,.142,1.61)*(1.-between(t,2.15,3.07)))
    const m=between(t,0,1.934)
    const eye=mixCam(shot.cam,cam,m)
    const trim=clamp(-10.712-p.x,0,1)
    // Only cut away the nearby balustrade from outside. When the pupil
    // has gone through, resume a normal short optical near.
    const inner=lerp(2.741,.035,between(t,1.117,1.914))
    shot.near=eye.near=lerp(shot.cam.near||.04,inner,m)
    shot.cam=eye
    shot.section=(shot.section||0)*(1.-between(t,.74,1.768))
    if(trim>.1)shot.hallRail=false
  }
}
