/** Optical moves are parametrised by the travelled distance. Only the first
 * crane move is latched. All other marks read equally in either direction. */
import * as T from 'three'
import {between,ease} from './city.mjs'
import {camera,mixCam} from './tracks.mjs'
const {clamp,lerp}=T.MathUtils
const windowOf=(x,a,b,c,e)=>between(x,a,b)*(1-between(x,c,e))
const Y=new T.Vector3(0,1,0),X=new T.Vector3(1,0,0)
const bankTurn=d=>windowOf(d,119.02,120.76,128.46,130.02)
const instrument=new T.Vector3(-18.94,4.23,-52.89)
const principal=a=>Math.atan2(Math.sin(a),Math.cos(a))
// Project the standing section onto the same piece of the gallery while
// the eye is leaving it. In sectionEdge() the apparent depth of a Z plane
// on a ray scales as (plane.z - eye.z) / (ledge.z - eye.z). The upper
// corner uses the leftmost actor and the .359 m clearance above the shoes.
function holdGallery(shot,standing,cam,view,source){
  const shore=shot.bridgeSlab,start=-43.51-9.18*source
  const hold=shot.bridgeEye*between(shore,.64,.78)*between(source,.01,.12)*(1-between(view,.28,.46))
  if(!hold||!shot.section||start-standing.p.z<.12)return
  const ledge=new T.Vector3(19,8.2,-46.9)
  const relative=pose=>{
    const ray=new T.Vector3(0,0,-1).applyQuaternion(pose.q)
    const right=X.clone().applyQuaternion(pose.q)
    let first=Infinity,depth=0
    for(const actor of [shot.woman,...shot.party]){
      const offset=actor.p.clone().sub(pose.p)
      const z=Math.max(.064,offset.dot(ray))
      const x=offset.dot(right)/z
      if(x<first){first=x;depth=z}
    }
    return (depth-.359)/Math.max(.25,ledge.clone().sub(pose.p).dot(ray))
  }
  const divisor=1/shot.section-(1-shore)*relative(standing)
  if(divisor<.12)return
  ledge.z=standing.p.z+(start-standing.p.z)*shore/divisor
  const cross=(start-standing.p.z)/(ledge.z-standing.p.z)
  const edge=cross+(1-shore)*(relative(standing)-relative(cam))/shore
  const plane=cam.p.z+(ledge.z-cam.p.z)*edge
  shot.returnArc=lerp(shot.returnArc,clamp((-43.51-plane)/9.18,0,1),hold)
}
export class Lenses {
  constructor(track,state={}){
    this.track=track
    this.seen=!!state.seen
    this.live=!!state.live
    this.reveals=Number(state.reveals)||0
    this.reveal=state.reveal??0
    this.free=!!state.free
    this.pan=state.pan??0
    this.tilt=state.tilt??0
    this.x=state.x??0
    this.y=state.y??0
    this.expansion=state.expansion??null
  }
  state(){
    const {seen,live,reveals,reveal,free,pan,tilt,x,y,expansion}=this
    return {seen,live,reveals,reveal,free,pan,tilt,x,y,expansion}
  }
  neutral(){
    this.x=principal(this.x)
    this.pan=this.tilt=0
  }
  toggle(){
    this.free=!this.free
    if(!this.free)this.neutral()
    else {this.pan=this.x;this.tilt=this.y}
    return this.free
  }
  look(dx,dy,aspect){
    const portrait=1-between(aspect,.55,1.19)
    const a=lerp(.243,.105,portrait),b=lerp(.124,.145,portrait)
    const lag=this.placid?.049:.086
    this.pan=this.free?clamp(this.pan+dx,this.x-lag,this.x+lag):clamp(this.pan+dx,-a,a)
    this.tilt=this.free?clamp(clamp(this.tilt+dy,this.y-lag,this.y+lag),-.886,1.156):clamp(this.tilt+dy,-b,b)
  }
  get moving(){return Math.abs(this.pan-this.x)+Math.abs(this.tilt-this.y)>.001}
  offset(cam,dt,time,top,orbiting=false){
    const speed=this.placid?.614:1.018
    const beforeX=this.x,beforeY=this.y
    for(const [n,target,rate] of [['x',this.pan,speed],['y',this.tilt,speed*.776]]){
      const delta=target-this[n]
      this[n]+=clamp(delta*(1-Math.exp(-dt*(this.free?20:8.1))),-dt*rate,dt*rate)
      if(Math.abs(delta)<.00001)this[n]=target
    }
    // Limit the combined diagonal orbit as well as its components.
    const gain=dt*speed/Math.max(.000001,Math.hypot(this.x-beforeX,this.y-beforeY))
    if(gain<1){this.x=lerp(beforeX,this.x,gain);this.y=lerp(beforeY,this.y,gain)}
    // Meet the observer at a shared ray on the water. During a return the
    // same range opens out gently behind the first ring of the lift.
    const k=time==null?1:1-between(time,71.72,75.17)
    if(!orbiting)cam.q.multiply(new T.Quaternion().setFromEuler(new T.Euler(this.y*k,this.x*k,0,'YXZ')))
  }
  // Looking back down the track adds up to a half turn to a manual V.
  // Keep the normal forward action short and release that extra yaw gently.
  changeView(view,first,turn,dt,aspect,d=0){
    const span=windowOf(d,116,121.1,128.3,132.41)
    const pivot=ease(turn)
    const clear=(.486+.294*pivot*bankTurn(d))*span
    const duration=.767+(aspect>=1.145&&!this.free ? Math.max(.535*pivot,clear) : 0)
    const step=dt/duration
    return view+clamp(Number(first)-view,-step,step)
  }
  firstWall(d,speed,dt,reduced,view,directing){
    this.placid=reduced
    // The passage through the clockmaker has the same chainage as the
    // stair. A visit inside must not spend the first exterior reveal.
    const visible=directing&&!this.free&&!reduced&&view<.12&&!this.track.branch(d)
    if(!this.seen&&visible&&d>=48.24&&d<=61.9&&speed>.037)this.live=true
    if(this.live&&(speed<-.06||d<47.79||d>78.16||!visible))this.live=false
    const v=this.live?windowOf(d,48.24,54.39,72.65,77.86):0
    this.reveal+=clamp(v-this.reveal,-dt*.72,dt*.79)
    if(this.live&&!this.seen&&this.reveal>.48){
      this.seen=true
      this.reveals++
    }
  }
  // The dolly follows the outside of the pair of quarter bends. Its sight
  // is normal to the plane of the walk. The local gravity vector is image
  // vertical: as the boots round the curve, the town rolls underneath them.
  meridian(cam,d,wide) {
    const mix=windowOf(d,46.7,54.25,73.84,80.42)
    if(mix<=0)return cam
    const s=this.track.s
    const {p,v,u}=s.walk(d,.105,1.072)
    const cross=v.clone().cross(u).normalize()
    const spread=this.reveal
    const shoulder=3.121+.533*spread+.074*wide
    const high=1.573+.182*wide+.113*spread
    const behind=.857-.687*spread+.552*wide
    const focus=p.clone().addScaledVector(v,.115-.423*wide)
    const side=focus.clone().addScaledVector(cross,shoulder).addScaledVector(u,high).addScaledVector(v,-behind)
    const a=cam.p.clone().sub(focus),b=side.clone().sub(focus)
    const radius=lerp(a.length(),b.length(),mix)
    const stroke=new T.Quaternion().setFromUnitVectors(a.normalize(),b.normalize())
    const eye=a.applyQuaternion(new T.Quaternion().slerp(stroke,mix)).multiplyScalar(radius).add(focus)
    const sight=camera(eye,focus,u,63.6+12.4*spread+3.3*wide)
    const q=cam.q.clone().slerp(sight.q,mix*(1.154-.154*mix))
    const approach=windowOf(d,48.42,50.11,50.58,53.17)
    if(approach>0)q.multiply(new T.Quaternion().setFromAxisAngle(X,-.077*approach))
    const vfov=lerp(cam.fov,sight.fov,mix)
    return {p:eye,q,fov:vfov}
  }
  corridor(r,wide){
    const x=r.at,hall=r.id==='hall'
    const enter=hall?windowOf(x,.36,3.22,16.981,19.1):windowOf(x,10.5,14.7,22.97,28.05)
    const dist=lerp(3.73+wide*.27,2.67,enter)
    const centring=hall?.406*windowOf(x,7.115,8.201,9.136,10.79):0
    const {p,u}=r.walk(x-dist,lerp(.32,.236,enter)-centring,lerp(2.12+wide*.21,2.107,enter))
    const aim=r.walk(x+lerp(1.159,.462,enter),-.121,lerp(1.174,1.247,enter))
    if(hall)aim.p.lerp(instrument,.284*windowOf(x,6.4,8.59,9.52,11.21))
    else aim.p.addScaledVector(aim.r,-.538*windowOf(x,15.42,17.62,18.5,21.148))
    const fov=60.44+enter*7.38+wide*1.52
    return camera(p,aim.p,u,fov)
  }
  platform(cam,d,t,wide,aspect=16/9){
    // Look over the queue at the last turn, while the first pair takes
    // two places under the glass roof. Ease back onto the boarding dolly.
    const x=this.track.s.nearest(0,d)
    const f=wide*windowOf(x,-6.397,-1.057,2.42,5.631)*(t==null?1:1-between(t,this.track.s.base,43.731))
    if(f>0){
      cam.p.y+=1.202*f
      cam.q.multiply(new T.Quaternion().setFromAxisAngle(X,-.188*f))
      cam.fov+=4.71*f
    }
    return cam
  }
  // Follow the open side of the bend. On the narrow galleries a high
  // head threads the group outside the projection of the lead traveller.
  balance(cam,d,wide,room){
    let lift=0,side=0,closer=0
    if(room){
      const x=room.at
      if(room.id==='hall'){
        lift=.477*windowOf(x,.21,1.92,6.51,8.165)+.545*windowOf(x,15.45,17.05,19.86,22.93)
        side=.594*windowOf(x,.68,2.79,6.48,8.06)-.224*windowOf(x,15.61,16.86,18.16,21.78)
      }else{
        lift=1.03*windowOf(x,.05,4.7,9.9,14.82)+1.12*windowOf(x,32.84,37.26,41.3,45.77)
        side=-.961*windowOf(x,.61,4.776,11.118,15.15)-.623*windowOf(x,33.84,37.23,39.52,42.71)
        closer=.47*windowOf(x,.26,4.54,10.61,14.6)+.5*windowOf(x,33,37.64,41.29,46.28)
      }
    }else{
      const crest=windowOf(d,12.34,14.57,15.92,18.86)+windowOf(d,79.3,81.47,82.7,84.2)+windowOf(d,87.38,91.12,96.82,100.32)
      const wharf=windowOf(d,131,135.82,140.76,145.62)
      lift=(.477*crest+1.28*wharf)*wide
      closer=.663*wharf*wide
      side=.716*crest*wide
    }
    if(lift>0||side||closer){
      const a=this.track.at(d,0,0,1.18)
      const delta=new T.Vector3(side,0,-closer).applyQuaternion(cam.q).addScaledVector(a.u,lift)
      const focus=new T.Vector3(0,0,-1).applyQuaternion(cam.q)
      const goal=focus.clone().multiplyScalar(a.p.distanceTo(cam.p)+.58).sub(delta).normalize()
      cam.p.add(delta)
      cam.q.premultiply(new T.Quaternion().setFromUnitVectors(focus,goal))
    }
    return cam
  }
  third(d,wide){
    const {s}=this.track
    let cam=s.follow(d)
    const home=s.nearest(0,d)
    const market=windowOf(d,15.52,22.27,40.13,45.81)
    const arch=windowOf(d,51.22,56.13,75,80)+windowOf(d,103.2,108,126.61,132)
    // Make room for the foreshortened procession. The rise is greatest
    // where a backwards dolly would otherwise enter the lower arch.
    const restrict=Math.max(windowOf(home,-11.6,-7.52,.71,6.07),
      windowOf(d,13.14,17.5,21.7,25.5)*.91,windowOf(d,78.3,83.71,93.67,98.22)*.79)
    const queue=wide*(1-restrict)
    if(queue>0){
      const {p,u}=s.walk(d-lerp(7.646,5.47,arch),lerp(.47,-.45,arch),lerp(2.84,2.195,arch))
      const target=s.walk(d+.16,-.384*market,1.14)
      cam=mixCam(cam,camera(p,target.p,u,59.75+2.31*arch),queue)
      // Clear the projection of the first companion at the inside bend.
      // Slide along the far lip of the window after passing the lamp.
      const sweep=wide*windowOf(home,1.944,5.657,9.338,14.415)
      if(sweep>0){
        const k=home-6.
        const eye=new T.Vector3(2.815-.384*k,3.541,-5.849-clamp(.781*k,-.373,7.23))
        const to=s.walk(d+.19,-.047,1.438)
        cam=mixCam(cam,camera(eye,to.p,u,61.092),sweep)
      }
    }
    // Leave more space for suspended facades in the top half of the frame.
    const lift=-.032+.052*windowOf(d,76,82,102,106)+.022*market+.032*windowOf(home,-6,-3,1.46,6.8)
    cam.q.multiply(new T.Quaternion().setFromAxisAngle(X,lift))
    cam=this.meridian(cam,d,wide)
    const room=this.track.branch(d,0,7.6)
    if(room){
      const x=room.at
      const a=windowOf(x,0,2.76,room.length+.49,room.length+6.5)
      if(a>0)cam=mixCam(cam,this.corridor(room,wide),a)
    }
    cam=this.platform(this.balance(cam,d,wide,room),d,null,wide)
    return cam
  }
  walk(shot,d,view,dt,speed,company,reduced,directing=true){
    this.firstWall(d,speed,dt,reduced,view,directing)
    // Adding a second companion puts a second head on the lead's line.
    // Ease out to the group mark as soon as that lane becomes occupied.
    const wide=company.n>1?1:0
    if(this.expansion==null)this.expansion=wide
    this.expansion+=clamp(wide-this.expansion,-dt*.782,dt*.782)
    // Full-width score owns the dolly. The old rig remains necessary for
    // free/side cameras, narrower windows and seams into unscored routes.
    const standing=shot.scored?this.track.s.follow(d):this.third(d,ease(this.expansion))
    shot.standing=shot.cam=standing
    if(view>0&&!shot.eyeTransit)this.enterEye(shot,d,view,company)
  }
  // In the last few centimetres the observer enters the actor.
  // Use the local vertical and the composed camera, including free look.
  settleEye(shot){
    const {cam,woman,party}=shot
    const room=(actor,lo,hi)=>{
      const delta=cam.p.clone().sub(actor.p)
      const h=clamp(delta.dot(actor.u),lo,hi)
      return delta.addScaledVector(actor.u,-h).lengthSq()
    }
    woman.hide=room(woman,.16,.91)<(this.free ? .152 : .38)
    for(const member of party)member.hide=room(member,.13,2.13)<.191
  }
  // The incoming lens must already be composed for the full party. Framing
  // their entire silhouettes from a moving eye reopens the angle of view
  // just as the observer passes the taller traveller.
  enterEye(shot,d,view,company){
    const standing=shot.cam
    const {p,u,v,q,x}=shot.woman
    const eye=p.clone().addScaledVector(u,.63)
    eye.addScaledVector(new T.Vector3(0,0,-1).applyQuaternion(q),.081)
    const sign=company.turn>.5?-1:1
    const fp=this.track.at(d,sign*1.37,x*.72,.736)
    // During a pivot, ride the turn instead of switching the target to
    // the far end of the rail as soon as the key direction changes.
    const facing=camera(eye,fp.p,u,62.71)
    const blend=windowOf(company.turn,0,.27,.73,1)
    facing.q.slerp(q,blend)
    // Both ends can be almost exactly opposed during a simultaneous
    // about-face and change of person. Interpolate the residual framing
    // without the boot turn, then follow its signed local yaw. A shortest
    // arc of the two complete rotations can otherwise flip by half a turn.
    const weight=ease(view)
    const yaw=ease(company.turn)*Math.PI
    const lean=facing.q.clone().multiply(new T.Quaternion().setFromAxisAngle(Y,-yaw))
    const cam=mixCam(standing,{...facing,q:lean},weight)
    if(shot.eyeTransit)cam.near=lerp(standing.near||.039,.039,weight)
    const hump=windowOf(view,.049,.487,.682,1)
    if(hump>0){
      const right=v.clone().cross(u).normalize()
      const room=this.track.branch(d,0,7)
      const confined=room?windowOf(room.at,0,3.12,room.length+.51,room.length+5.1):0
      const curved=windowOf(d,79,84,91,97)
      const windowSill=this.expansion*windowOf(d,2.15,3.31,4.65,5.82)
      const ceiling=lerp(lerp(.641,.41,curved),.104,confined)-windowSill*.233
      const side=lerp(lerp(.423,.131,curved),.147,confined)-windowSill*.249
      const pass=shot.eyeTransit?(1.-confined):0
      const reach=between(standing.p.distanceTo(eye),2.4,8.9)
      let lift=windowOf(view,.074,.53,.75,1)*(.787+.45*reach)
      if(pass&&shot.party.length){
        // If the shoulder would pass through a hat, ease over the crown.
        // Gauge the entire chord, not the changing side of the current eye.
        const front=shot.party[0]
        const chord=standing.p.clone().sub(eye).projectOnPlane(u)
        const off=front.p.clone().sub(eye).projectOnPlane(u)
        const leg=clamp(off.dot(chord)/Math.max(.001,chord.lengthSq()),0,1)
        const beside=off.addScaledVector(chord,-leg).addScaledVector(right,-side*windowOf(leg,.02,.262,.65,.95))
        const over=(1.-between(beside.length(),.26,.693))*between(leg,.029,.097)
        lift+=(.805+.331*reach)*over*windowOf(view,.21,.61,.805,1)
      }
      cam.p.addScaledVector(u,lerp(ceiling*hump,lift,pass)).addScaledVector(right,side*hump)
      if(room?.id==='hall'){
        // The corner of the fitting cupboard is inside a straight chord
        // between the two marks. Carry the head around it on the aisle.
        const through=windowOf(room.at,4.9,6.93,14.61,16.78)
        if(through>0){
          const f=ease(view)
          const position=room.walk(room.at-2.67*(1-f),lerp(.236-.406*windowOf(room.at,7.115,8.201,9.136,10.79),x,f)+.065*hump,
            lerp(2.107,1.254,f)+.117*hump).p
          position.addScaledVector(new T.Vector3(0,0,-1).applyQuaternion(q),.081*f)
          cam.p.lerp(position,through*windowOf(view,0,.12,.885,1))
        }
      }
    }
    if(shot.eyeTransit&&!this.free&&shot.bridgeSlab){
      const shoulder=standing.p.clone().sub(eye)
      const span=windowOf(d,116,121.1,128.3,132.41)*between(shoulder.length(),7.5,11.7)
      if(span){
        // Stay with the bridge until the track leads into the eye.
        // Both sight lines live on the local bank, including the roll.
        const k=weight,oldRay=new T.Vector3(0,0,-1).applyQuaternion(standing.q)
        const forward=new T.Vector3(0,0,-1).applyQuaternion(lean)
        const foot=p.clone().addScaledVector(u,.81)
        const reach=foot.sub(standing.p).dot(oldRay)
        const start=standing.p.clone().addScaledVector(oldRay,reach)
        const end=eye.clone().addScaledVector(forward,4.84)
        const up=Y.clone().applyQuaternion(standing.q).lerp(Y.clone().applyQuaternion(lean),k).normalize()
        cam.p.addScaledVector(v,-.214*reach*4*k*(1-k)*span)
        const aim=camera(cam.p,start.lerp(end,k),up,cam.fov)
        cam.q.slerp(aim.q,span)
        shot.bridgeEye=span
      }
    }
    const turn=weight*(1-.54*(shot.bridgeEye||0)*(1-weight))
    if(yaw){
      cam.q.multiply(new T.Quaternion().setFromAxisAngle(Y,yaw*turn))
    }
    // In a return turn the aperture crosses the lower rail and the high
    // gallery at different depths. Carry the eye above the outside post,
    // looking down the track until the near edge leaves the frame.
    const source=shot.returnArc
    const across=shot.bridgeEye&&bankTurn(d)*shot.bridgeEye*ease(company.turn)
    if(across){
      const hump=4*weight*(1-weight)
      const advance=weight+.15*hump
      const point=standing.p.clone().lerp(eye,weight)
      point.z=lerp(standing.p.z,eye.z,advance)
      point.x+=1.96*hump
      point.y+=2.9*hump
      // Measure the section on the same 9.18 m bank as sectionAt(). Ease
      // its lip clear on the short side and preserve the standing plane
      // at both endpoints, even when the user releases the turn early.
      if(shot.returnArc){
        const leave=lerp(between(view,.28,.52),1,between(shot.returnArc,.356,.673))
        shot.returnArc*=1-advance*across*leave
      }
      cam.p.lerp(point,across)
      cam.near=lerp(cam.near,.039,.53*hump*across)
      const back=camera(eye,this.track.at(d,-1.37,x*.72,.736).p,u,cam.fov)
      const over=standing.q.clone().multiply(new T.Quaternion().setFromAxisAngle(Y,-.384))
        .multiply(new T.Quaternion().setFromAxisAngle(X,-.105))
      const bearing=standing.q.clone().slerp(over,between(view,.03,.604))
        .slerp(back.q,between(view,.514,1))
      // Blend only the offset from a completed pivot. The signed yaw
      // belongs to the actor; at mid-turn a second slerp would add it twice.
      const reverse=cam.q.clone().multiply(new T.Quaternion().setFromAxisAngle(Y,(Math.PI-yaw)*turn))
      const correction=reverse.invert().multiply(bearing)
      const partial=between(view,.84,1)*(1-between(company.turn,.93,1))
      cam.q.multiply(new T.Quaternion().slerp(correction,across*(1-partial)))
    }
    if(shot.bridgeEye&&source&&view<.46)holdGallery(shot,standing,cam,view,source)
    shot.cam=cam
  }
}
