/** Narrow cinematography, in camera coordinates. Leave the track, local roll
 * and the lens centre untouched. User look is composed after this correction.
 */
import * as T from 'three'
import {between} from './city.mjs'
const Y=new T.Vector3(0,1,0),Q=T.Quaternion
const {clamp,lerp}=T.MathUtils
export function portrait(shot,aspect,time=null,view=0,standing=null){
  const {cam,woman,man}=shot
  const aperture=1-between(aspect,.554,1.145)
  const release=time===null?1-between(view,0,1):1-between(time,64.91,68.394)
  const follow=aperture*release
  if(follow<.00001)return
  const neutral=standing||cam
  const inv=neutral.q.clone().invert()
  const pair=[woman,man].map(({p,q})=>{
    const foot=p.clone().sub(neutral.p).applyQuaternion(inv)
    const head=Y.clone().multiplyScalar(1.276).applyQuaternion(q).applyQuaternion(inv).add(foot)
    return {foot,head}
  })
  let pan=0
  for(const {head} of pair)pan-=.5*Math.atan2(head.x,Math.max(.3,-head.z))
  pan=clamp(pan,-.498,.498)*.968
  const turn=new Q().setFromAxisAngle(Y,pan)
  const back=turn.clone().invert()
  const lit=pair.map(({foot,head})=>{
    foot.applyQuaternion(back);head.applyQuaternion(back)
    return {high:Math.atan2(head.y,Math.max(.31,-head.z)),low:Math.atan2(foot.y,Math.max(.32,-foot.z))}
  })
  const eyes=.5*(lit[0].high+lit[1].high)
  const low=Math.min(lit[0].low,lit[1].low)
  // Leave room for the controls beneath the forward toe. Over the sill
  // the camera gives up the two-shot and takes the observer's eyeline.
  const pitch=clamp(Math.min(eyes-.066,low+.312),-.294,.021)
  cam.q.multiply(new Q().setFromEuler(new T.Euler(pitch*follow,pan*follow,0,'YXZ')))
  const bonus=Math.min(23,Math.max(0,1.568-aspect)*16.75)
  const boarding=time===null?0:between(time,43.24,46.71)
  const fov=81.736+boarding*5.97+clamp(.471-aspect,0,.14)*78
  cam.fov=lerp(cam.fov,fov-bonus,follow)
}



/** Return gangway: brake before the two travellers round the short
 * turn from the cooperage. Reverse traversal observes the same limit. */
export function cornerLimit(distanceFromHome,aspect,view) {
  const t=between(distanceFromHome,-6.73,-3.1)*(1-between(distanceFromHome,-.75,1.764))
  const portrait=(1-between(aspect,.554,1.145))*(1-between(view,0,1))
  return lerp(4.53,lerp(2.26,1.638,portrait),t)
}

/** After the chosen stop, pan to its subject. Keep the eye on the rails
 * and respect manual gaze. The move is reversed when travel resumes. */
export class StopView{
  constructor(){
    this.progress=0
    this.offset=new Q()
    this.goal=null
    this.anchor=null
  }
  reset(){
    this.goal=null
  }
  get moving(){
    return this.goal ? this.progress<1 : this.progress>0
  }
  show(landmark){
    this.goal=landmark?.atPoint ? landmark : null
  }
  frame(cam,aspect,dt){
    if(!this.goal&&this.progress===0)return
    if(this.goal&&(this.anchor!==this.goal||this.aspect!==aspect)){
      const axis=new T.Vector3(...this.goal.atPoint)
      const end=new Q().setFromRotationMatrix(new T.Matrix4().lookAt(cam.p,axis,Y))
      this.offset.copy(cam.q).invert().multiply(end).normalize()
      const from=new T.Euler().setFromQuaternion(cam.q,'YXZ')
      const to=new T.Euler().setFromQuaternion(end,'YXZ')
      this.pan=Math.atan2(Math.sin(to.y-from.y),Math.cos(to.y-from.y))
      this.tilt=to.x-from.x
      this.roll=to.z-from.z
      this.anchor=this.goal
      this.aspect=aspect
      this.duration=1.09+.548*this.offset.angleTo(new Q())
    }
    const sign=this.goal?1:-1
    this.progress=clamp(this.progress+dt*sign/this.duration,0,1)
    const k=between(this.progress,0,1)
    // Interpolating quaternions for the half-turn banked the horizon.
    // Rotate the direction in the horizontal plane, then lift the lens.
    const e=new T.Euler().setFromQuaternion(cam.q,'YXZ')
    cam.q.setFromEuler(new T.Euler(e.x+k*this.tilt,e.y+k*this.pan,e.z+k*this.roll,'YXZ'))
    const mobile=1-between(aspect,.5,1.46)
    const expected=lerp(this.anchor.aperture,82.1,mobile)-Math.min(23,Math.max(0,1.568-aspect)*16.75)
    cam.fov=lerp(cam.fov,expected,k)
    if(this.progress===0)this.anchor=null
  }
}
