/** Cameras, in metres. The rail, party, guide and controller remain the
 * same for all takes. Flight has its own translation and angular integrator. */
import * as T from 'three'
import {camera,mixCam} from './tracks.mjs'
import {between,ease} from './city.mjs'
import {waterLevel} from './waterline.mjs'
const {clamp,lerp}=T.MathUtils
const V=T.Vector3,Q=T.Quaternion,Y=new V(0,1,0),Z=new V(0,0,-1)
const span=(d,a,b,c,e)=>between(d,a,b)*(1-between(d,c,e))
const clone=c=>({p:c.p.clone(),q:c.q.clone(),fov:c.fov,near:c.near||.039})
const blend=(a,b,k)=>({...mixCam(a,b,k),near:lerp(a.near||.039,b.near||.039,k)})
// While handing a shot to a different dolly, coast out of the old one
// for a fraction of a second. The integral of 1 - smoothstep has unit
// initial slope and comes to rest without a kick. Keep the pick-up near
// the cleared track even after a dropped frame or a fast mouse gesture.
function carry(tr){
  const {from,tail}=tr
  if(!tail)return from
  const {pose,delta,span}=tail
  const x=Math.min(1,tr.t*tr.duration/span)
  const coast=(x-x*x*x*(1-.5*x))*span
  const lens=clone(from)
  const shift=from.p.clone().sub(pose.p).multiplyScalar(1/delta).clampLength(0,3.84)
  lens.p.addScaledVector(shift,coast)
  const angle=pose.q.angleTo(from.q)
  if(angle>.000001)lens.q.slerp(pose.q,-coast*Math.min(1/delta,.886/angle)).normalize()
  lens.fov+=coast*clamp((from.fov-pose.fov)/delta,-14,14)
  return lens
}
// Straight slerp looks beside the party when the eye moves from the
// corridor to a high lateral track. Interpolate their screen-space bearing
// as well, leaving the two end compositions intact.
export function trackSubject(a,b,k,subject,up,rail,lead){
  if(k<=0)return a
  if(k>=1)return b
  const lens=blend(a,b,k)
  if(lead)lens.p.addScaledVector(rail,lead*4*k*(1-k))
  const ray=pose=>subject.clone().sub(pose.p).normalize().applyQuaternion(pose.q.clone().invert())
  const to=subject.clone().sub(lens.p).normalize()
  const from=ray(a).lerp(ray(b),k).normalize().applyQuaternion(lens.q)
  lens.q.premultiply(new Q().setFromUnitVectors(from,to)).normalize()
  // Level the apparent vertical through the subject, including the
  // off-axis term of the perspective projection as the camera cranes.
  const inv=lens.q.clone().invert()
  const point=to.clone().applyQuaternion(inv)
  const line=up.clone().applyQuaternion(inv)
  const vertical=line.addScaledVector(point,-line.z/Math.min(-.031,point.z))
  const roll=Math.atan2(vertical.x,vertical.y)*between(4*k*(1-k),.041,.61)
  lens.q.multiply(new Q().setFromAxisAngle(Z,roll))
  return lens
}
const move=(x,y,t)=>x+clamp(y-x,-t,t)
const byTime=(t,v)=>1-Math.exp(-t*v)
const portraitFov=(aspect,y)=>Math.min(23,Math.max(0,1.568-aspect)*16.75)*(1-between(y,26,32.14))
const opt=(deg,f)=>2*Math.atan(Math.tan(deg*Math.PI/360)/f)*180/Math.PI
// Locked pair in v1. Heights include the ears and the ferrule of the staff.
const crown=(shot,m)=>m===shot.woman?1.05:2.32
const X=new V(1,0,0)
// The oblique bridge lens sees across the eaves. Its cut is parallel to
// the front rail, so the clearance along the central ray alone can lie
// inside an unlit store. Fly from the aisle beside the handrail instead.
function bridgeLaunch(air,eye,axis){
  if(eye.z>=-43.39||axis.z<.18)return null
  const p=eye.clone()
  for(const z of [-43.164,-42.928,-42.54]){
    for(const along of [.75,.31,0,-.47,1.22]){
      p.set(eye.x+axis.x*along,eye.y,z)
      if(!air.free(p,.324))continue
      const ahead=p.clone().addScaledVector(axis,.539)
      if(air.free(ahead,.202))return p.clone()
    }
  }
  return null
}
const shoulder=(cam,across,high,back,subject)=>{
  if(!(across||high||back))return cam
  const eye=cam.p.clone().add(new V(across,high,back).applyQuaternion(cam.q))
  const before=subject.clone().sub(cam.p).normalize(),after=subject.clone().sub(eye).normalize()
  return {...cam,p:eye,q:cam.q.clone().premultiply(new Q().setFromUnitVectors(before,after)).normalize()}
}
// Gently open the vertical frame at a crest. No feedback, so the framing is
// repeatable when walking backwards and does not hunt with the animation.
const positive=x=>x<=-.034?0:x>=.034?x:(x+.034)*(x+.034)/.136
function roomForTwo(shot,cam,aspect){
  const inv=cam.q.clone().invert()
  const bonus=portraitFov(aspect,cam.p.y)
  const base=(cam.fov+bonus)*Math.PI/360
  const half=Math.atan(Math.tan(base)*.779)
  let high=-Infinity,low=Infinity,left=Infinity,right=-Infinity
  const bearing=p=>{
    const angle=Math.atan2(p.x,-p.z)
    left=Math.min(left,angle);right=Math.max(right,angle)
  }
  for(const m of [shot.woman,...shot.party]){
    const p=m.p.clone().sub(cam.p)
    const a=p.clone().applyQuaternion(inv)
    const b=p.addScaledVector(m.u,crown(shot,m)).applyQuaternion(inv)
    if(a.z>-.3||b.z>-.3)return cam
    bearing(a);bearing(b)
    high=Math.max(high,Math.atan2(b.y,-b.z))
    low=Math.min(low,Math.atan2(a.y,-a.z))
    if(m!==shot.woman){
      // The train trails the boot print by 1.06 m at rest, 1.34 m
      // mid-stride. Follow the rail tangent, not the pose or step phase.
      const hem=m.v.clone().multiplyScalar(-1.31).addScaledVector(m.u,.049).applyQuaternion(inv).add(a)
      const crest=m.v.clone().multiplyScalar(-1.12).addScaledVector(m.u,2.19).applyQuaternion(inv).add(a)
      if(hem.z<-.3){low=Math.min(low,Math.atan2(hem.y,-hem.z));bearing(hem)}
      if(crest.z<-.3){high=Math.max(high,Math.atan2(crest.y,-crest.z));bearing(crest)}
    }
  }
  const centre=(high+low)*.5
  const drift=positive(high-half)-positive(-low-half)
  const pitch=clamp(drift,Math.max(-.17,Math.min(0,centre)),Math.min(.17,Math.max(0,centre)))
  const ask=Math.max(high-pitch,pitch-low)
  const needed=Math.max(base,Math.atan(Math.tan(Math.min(ask,1.09))/.779))
  const side=Math.atan(Math.tan(needed)*aspect*.854)
  const middle=(left+right)*.5
  const shift=positive(-left-side)-positive(right-side)
  const yaw=clamp(shift,Math.max(-.255,Math.min(0,-middle)),Math.min(.255,Math.max(0,-middle)))
  const flank=Math.max(-left-yaw,right+yaw)
  const delta=positive(Math.max(needed,Math.atan(Math.tan(Math.min(flank,1.09))/(aspect*.854)))-base)
  const q=cam.q.clone().multiply(new Q().setFromAxisAngle(Y,yaw)).multiply(new Q().setFromAxisAngle(X,pitch))
  return {...cam,q,fov:cam.fov+delta*360/Math.PI}
}
// Metres of the original walking survey. On each side of a crane return,
// leave the company enough distance to slow before the sight line rotates.
export function takeLimit(d,kind,rail,aspect,count,calm,view=0){
  if(kind!=='vista'&&kind!=='side'||view>=1)return 4.53
  const veranda=rail.routes.some(r=>r.id==='veranda'&&r.enabled)
  const direct=kind==='vista'&&count<2
  const quiet=calm?.709:1
  let limit=4.53
  // Ease into each mark from BOTH directions. v² = v₀² + 2 a s with
  // the last 0.39 m rounded. The real acceleration limit remains 5.337.
  const through=(start,end,v)=>{
    const s=Math.max(0,start-d,d-end)
    if(s<3.53)limit=Math.min(limit,quiet*Math.sqrt(v*v+7.31*s*s/(s+.39)))
  }
  if(direct){
    const slim=Math.min(1,Math.max(0,(1.45-aspect)/.84))
    through(48.63,50.24,1.629-.157*slim)
    through(77.9,79,2.128-.234*slim)
    through(100.94,102.25,1.33-.265*slim)
    if(veranda){
      through(123.19,124.12,3.106)
      through(126.16,126.71,.716-.077*slim)
      through(128.29,129.62,1.77)
      through(136.31,137.47,1.623)
      through(145.37,146.27,1.519)
    }else through(133.41,134.22,2.18)
  }else{
    through(1.58,5.74,2.492)
    through(83.1,90.73,3.69)
    if(veranda){
      through(127.82,137.86,1.637)
      through(145.55,146.03+count*.849,1.544)
    }else through(130.67,134.68+count*.61,2.891)
  }
  return limit+(4.53-limit)*view*view
}
export const names={follow:'导演跟随',vista:'翻转远景',side:'横版平拍',free:'自由视角',fly:'飞行视角'}
export const takeKeys={Digit1:'follow',Digit2:'vista',Digit3:'side',KeyG:'fly'}
function riseLimit(y,push=true){
  const depth=32-y
  const smooth=x=>(x=Math.min(1,Math.max(0,x)),x*x*(3-2*x))
  if(depth>=15.2)return 15.3
  if(depth>9.72){
    // An eased kinetic-energy ramp keeps the first deceleration continuous
    // for a held boost, without slowing normal exploration far from the lake.
    return Math.sqrt(.8**2+(15.3**2-.8**2)*smooth((depth-9.72)/(15.2-9.72)))
  }
  const cap=.44+.21*smooth((depth-2.49)/1.08)+.15*smooth((depth-5.76)/1.14)
  // Keep contact slide or residual thrust from entering the last interval
  // unannounced. The visitor still chooses whether to cross. A stationary
  // eye or retreat cannot issue the final summons.
  return push?cap:cap*smooth((depth-2.41)/.33)
}
function upward(dt,v){
 return dt>0&&v.y>.003&&v.y>.05*v.length()
}
export class RailCamera{
  constructor(){
    this.kind='follow'
    this.last=null
    this.previous=null
    this.landingAge=null
    this.head=null
    this.magnify=this.zoom=0
    this.flight=null
    this.returning=false
    this.down=new Set()
  }
  get flying(){return !!this.flight}
  get busy(){return !!this.transition||!!this.flight||Math.abs(this.zoom-this.magnify)>.002}
  snap(v){
    if(!v)return
    if(['follow','vista','side'].includes(v.kind))this.kind=v.kind
    this.magnify=v.magnify||0;this.zoom=v.zoom||0
  }
  state(){return {kind:this.kind,magnify:this.magnify,zoom:this.zoom}}
  teleport(style='follow'){
    this.flight=this.transition=this.last=null
    this.previous=null
    this.landingAge=null
    this.kind=style
    this.head=null
    this.down.clear()
    this.zoom=this.magnify=0
    this.returning=false
  }
  dial(delta){
    const upper=this.flying?1.41:1.119
    this.magnify=clamp(this.magnify-delta,-.496,upper)
  }
  easeTo(duration=1.49){
    if(this.last)this.transition={from:clone(this.last),t:0,duration}
  }
  select(kind,calm){
    if(this.kind===kind&&!this.flying)return
    if(this.flying)this.land(calm)
    else if(!this.returning){
      const shared=!this.transition&&this.kind!=='side'&&kind!=='side'
      this.easeTo(calm?2.72:1.941)
      if(this.transition){
        this.transition.shared=shared
        if(shared&&this.bridgeSlab>0)this.transition.span={
          section:this.section,bridgeSlab:this.bridgeSlab,returnArc:this.returnArc||0
        }
        if(this.previous&&this.interval>.002&&this.interval<.067)
          this.transition.tail={pose:this.previous,delta:this.interval,span:calm?.138:.179}
      }
    }
    this.kind=kind
  }
  depart(){
    if(!this.last||this.flight)return
    this.transition=null
    const origin=clone(this.last)
    if(this.framed)origin.near=this.framed.near
    const f=Z.clone().applyQuaternion(origin.q)
    // Lock a horizontal plane at the point of departure. On a wall or the
    // underside of the bridge, global Y would roll the eye back by 90°/180°.
    const right=new V(1,0,0).applyQuaternion(origin.q)
    const screenUp=Y.clone().applyQuaternion(origin.q)
    const up=(this.localUp||Y).clone().projectOnPlane(right)
    if(up.lengthSq()<.01||up.normalize().dot(screenUp)<.1)up.copy(screenUp)
    const basis=new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(
      right,up,right.clone().cross(up).normalize()))
    const yaw=0,pitch=Math.asin(clamp(f.dot(up),-1,1))
    this.flight={origin,basis,up,section:this.section,bridgeSlab:this.bridgeSlab,hallRail:this.hallRail,returnArc:this.returnArc,bendRail:this.bendRail,porch:this.porch,eye:origin.p.clone(),v:new V(),targetX:yaw,targetY:pitch,yaw,pitch}
    // Only the live handoff from the returning car can lend velocity.
    // Teleports, lapsed arrivals and other views keep normal controls.
    if(this.landingAge>.35&&this.previous&&this.interval>.001&&this.interval<.15){
      const incoming=origin.p.clone().sub(this.previous.p).divideScalar(this.interval)
      if(incoming.lengthSq()<1)this.flight.departure={incoming,age:0,wait:0}
    }
    this.landingAge=null
    this.heldZoom=this.magnify
    this.returning=false
  }
  panorama(point){
    if(!this.flight)return
    const g=this.flight
    const [p,target,fov]=point
    const look=camera(new V(...p),new V(...target),Y,fov)
    const f=Z.clone().applyQuaternion(look.q)
    const yaw=Math.atan2(-f.x,-f.z),pitch=Math.asin(f.y)
    g.released=true;g.opening=null;g.balcony=null;g.sweep=null;g.roll=0;g.departure=null;g.push=false
    Object.assign(g,{yaw,pitch,basis:new Q(),up:Y.clone(),targetX:yaw,targetY:pitch,clear:1,eye:look.p,v:new V(),fov})
    this.transition=null
    this.magnify=this.zoom=0
  }
  overlook(point,calm=false){
    const g=this.flight
    if(!g)return
    const from=clone(this.framed||this.last||g.origin)
    const shell={section:this.section,bendRail:this.bendRail,bridgeSlab:this.bridgeSlab,
      porch:this.porch,hallRail:this.hallRail,returnArc:this.returnArc}
    this.panorama(point)
    const goal=camera(new V(...point[0]),new V(...point[1]),Y,point[2])
    goal.near=.051
    g.overlook=goal.p.y
    const range=from.p.distanceTo(goal.p)
    if(range<.072&&from.q.angleTo(goal.q)<.024&&Math.abs(from.fov-goal.fov)<.9)return
    // The upright rail and the overlook are separated by two storeys.
    // Continue moving on both sides of the portal, without driving the
    // camera through the back of the wall or the maintenance catwalk.
    const folio=from.p.distanceToSquared(new V(-6.6576,8.7357,-53.7274))<.19*.19
      &&from.q.angleTo(new Q(.29482,.27106,.62017,.67454))<.18
    if(!folio||calm){
      // Other departure points can be behind a ceiling. Use the same
      // two live exposures as a blocked return, with matching focal drift.
      g.opening={air:{...from,...shell},elapsed:0,duration:calm?.82:1.216}
      return
    }
    const entry={p:new V(26.75,16.46,-25.1),q:goal.q.clone().slerp(from.q,.097),fov:64.18,near:.051}
    g.opening={air:{...clone(from),...shell},exit:from,elapsed:0,duration:1.278}
    g.eye.copy(entry.p)
    g.sweep={entry,goal,u:0,pose:entry}
    g.push=false
    g.overlook=undefined
    g.listener=0
  }
  takePilot(){
    // Take control at the last presented eye, even part-way through the
    // roll out of local gravity. Roll relaxes without a jump in bearing.
    const g=this.flight
    if(!g?.sweep)return
    const f=g.sweep.pose,e=new T.Euler().setFromQuaternion(f.q,'YXZ')
    g.eye.copy(f.p)
    g.pitch=g.targetY=e.x;g.yaw=g.targetX=e.y;g.roll=e.z
    g.fov=f.fov
    g.sweep=null
    g.overlook=g.eye.y
  }
  riseToOverlook(dt){
    const g=this.flight,s=g.sweep
    const u=s.u=Math.min(1,s.u+dt/2.314)
    // The distant eye is already moving on arrival. Its last derivative and
    // acceleration vanish together before the flight integrator takes over.
    const k=u+u*u*u*(4-7*u+3*u*u)
    g.eye.lerpVectors(s.entry.p,s.goal.p,k)
    const q=s.entry.q.clone().slerp(s.goal.q,k)
    const focus=lerp(s.entry.fov,s.goal.fov,k)
    s.pose={p:g.eye.clone(),q,fov:focus,near:.051}
    if(u===1){g.sweep=null;g.overlook=g.eye.y}
    return s.pose
  }
  land(calm){
    if(!this.flight)return
    const listener=this.flight.listener
    this.flight=null
    this.magnify=this.heldZoom
    this.down.clear()
    this.returning=true
    this.easeTo(calm?2.78:1.962)
    this.transition.air=clone(this.framed||this.last)
    this.transition.listener=listener
  }
  steer(dx,dy){
    if(Math.abs(dx)+Math.abs(dy)>.00001)this.takePilot()
    const f=this.flight
    if(!f)return
    const k=1/Math.max(.91,Math.exp(this.zoom))
    f.targetX=f.yaw+clamp(f.targetX-f.yaw+dx*k,-.101,.101)
    f.targetY=clamp(f.pitch+clamp(f.targetY-f.pitch+dy*k,-.101,.101),-1.479,1.479)
  }
  cruise(dt,keys,calm,air,clock=0){
    const o=this.flight
    const held=(...options)=>Number(options.some(k=>keys.has(k)||this.down.has(k)))
    const strafe=held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')
    const ahead=held('KeyW','ArrowUp')-held('KeyS','ArrowDown')
    const rise=held('KeyE','Space')-held('KeyQ')
    const boost=held('ShiftLeft','ShiftRight')
    if(o.sweep){
      if(!strafe&&!ahead&&!rise)return this.riseToOverlook(dt)
      this.takePilot()
    }
    const moveRate=(calm?.631:.971)*dt
    const dx=o.targetX-o.yaw,dy=o.targetY-o.pitch
    const gain=Math.min(byTime(dt,21.),moveRate/Math.max(.000001,Math.hypot(dx,dy)))
    o.pitch+=gain*dy
    o.yaw+=gain*dx
    if(o.roll)o.roll=move(o.roll,0,dt*(calm?.39:.628))
    const q=new Q().setFromEuler(new T.Euler(o.pitch,o.yaw,o.roll||0,'YXZ')).premultiply(o.basis)
    const v=new V(strafe,0,-ahead).applyQuaternion(q)
    v.addScaledVector(o.up,rise)
    const cap=(boost?15.3:4.192)*(calm?.778:1)*Math.min(1.,Math.exp(-.837*this.zoom))
    v.clampLength(0,1).multiplyScalar(cap)
    o.push=upward(dt,v)
    let response=byTime(dt,v.lengthSq()>0?9.372:16.4)
    const entry=o.departure
    if(entry){
      // No motion on G alone. Only a held forward command can continue
      // the existing push. A stop, reversal or boost cancels it immediately.
      if(!v.lengthSq()&&!entry.age){
        // A thumb can take an extra moment to reach the forward control.
        // Discard any incoming momentum as soon as there is no input.
        entry.incoming.set(0,0,0)
        entry.wait+=dt
        if(entry.wait>.23)o.departure=null
      }else if(ahead<=0||rise<0||boost||v.dot(entry.age?o.v:entry.incoming)<0||entry.age>=3.2){
        o.departure=null
      }else{
        if(!entry.age)o.v.copy(entry.incoming)
        const speed=o.v.length()
        // Match the slow drift at the sill, but avoid a long dead spot
        // when the previous frame already settled. Rates are metres/s².
        const accel=lerp(2,7.6,Math.max(1-between(speed,.21,.43),between(speed,.43,2.65)))
        const step=accel*dt/Math.max(.001,o.v.distanceTo(v))
        response=lerp(Math.min(step,response),response,between(entry.age,2.5,3.2))
        entry.age+=dt
      }
    }
    o.v.lerp(v,response)
    if(v.lengthSq()===0&&o.v.lengthSq()<1e-4)o.v.set(0,0,0)
    if(air&&!o.released&&(o.origin.near>.6||o.bridgeSlab>.013)&&(v.lengthSq()>0||Math.abs(dx)+Math.abs(dy)>.007)){
      o.released=true
      const axis=Z.clone().applyQuaternion(o.origin.q)
      const bridge=o.bridgeSlab>.013&&bridgeLaunch(air,o.origin.p,axis)
      if(bridge)o.balcony=bridge.clone()
      const aperture=bridge||air.release(o.origin.p,axis,o.origin.near)
      const travel=aperture.distanceTo(o.eye)
      if(travel>.143){
        o.opening={air:{...this.framed,section:this.section,bridgeSlab:this.bridgeSlab,hallRail:this.hallRail,returnArc:this.returnArc,bendRail:this.bendRail,porch:this.porch},from:aperture.clone(),elapsed:0}
        // Change lenses, retaining the same up, yaw, magnification and
        // visual axis. Leave the pilot on the visible side of a cut wall.
        o.eye.copy(aperture)
        o.fov=lerp(o.origin.fov,Math.max(o.origin.fov,75.6),between(travel,.14,o.origin.near*.857))
        o.clear=1
      }
    }
    const lastY=o.eye.y
    const upCap=lastY>16.8?Math.min(riseLimit(lastY,o.push),o.noticeSpeed??Infinity):Infinity
    if(o.v.y>upCap)o.v.y=upCap
    // Under local gravity, 'descend' from the eaves approaches the deck.
    // Keep roughly an arm's length of sight along the boards when diving.
    // Let the visitor skim narrow gaps again after clearing the balusters.
    const low=o.balcony&&o.up.y<-.91&&o.v.y>.01
      ?1.-between(Math.hypot(o.eye.x-o.balcony.x,o.eye.z-o.balcony.z),1.48,3.26):0
    if(air)o.contact=air.travel(o.eye,o.v,dt,.228+.456*low,upCap)
    else o.eye.addScaledVector(o.v,dt)
    o.eye.x=clamp(o.eye.x,-87.,91.);o.eye.z=clamp(o.eye.z,-117.,52.)
    o.eye.y=clamp(o.eye.y,-56.,32.14)
    // A crest moving over a stationary, retreating or blocked lens cannot
    // summon a guard. Neither can inertia carry that lens into the sky.
    o.push=o.push&&o.eye.y>lastY
    // The featured overlook already sits inside the first warning band.
    // A slight pull-back to reframe it has a small upward component. E or
    // Space is intentional immediately, so is a sustained upward flight.
    if(o.overlook!=null){
      o.overlook=Math.min(o.overlook,o.eye.y)
      if(rise>0||o.eye.y-o.overlook>.35||o.eye.y<15.41)o.overlook=null
      else o.push=false
    }
    if(!o.push&&o.eye.y>31.84)o.eye.y=Math.min(o.eye.y,waterLevel(o.eye,clock)-.026)
    // Holding G at a long-lens profile must not suddenly expose an occluding
    // column. Release that near plane as the user leaves the optical axis.
    const travelled=o.eye.distanceTo(o.origin.p)
    const moved=Math.max(travelled,o.origin.q.angleTo(q)*o.origin.near)
    o.clear=Math.max(o.clear||0,ease(Math.min(1,moved/Math.max(.62,o.origin.near*.794))))
    return {p:o.eye.clone(),q,fov:o.fov??o.origin.fov,near:lerp(o.origin.near,.051,o.clear)}
  }
  // Read the party's real stride, including the long single file in doorways.
  // The optical axis is perpendicular to travel. There is no orbital motion
  // from walking backwards, and there is no pitch down towards the paving.
  lateral(shot,d,track,aspect){
    const cast=[shot.woman,...shot.party]
    const reach=cast.at(-1).gap
    const centre=track.at(d,-.5*reach)
    const up=shot.woman.u.clone()
    const right=centre.r.clone().projectOnPlane(up)
    if(right.lengthSq()<.34)right.copy(shot.woman.v).cross(up)
    // Use a centred chord around the company through both tight turns,
    // independent of framerate, traversal direction and time spent paused.
    const arm=track.branch(d,2.41,reach+2.41)
    if(arm?.id==='veranda'){
      const at=arm.at-.5*reach
      const k=between(at,-1.90,-.26)*(1-between(at,arm.length-.67,arm.length+1.72))
      const a=track.at(d,-.5*reach-1.86).p,b=track.at(d,-.5*reach+1.86).p
      right.lerp(b.sub(a).cross(up).normalize(),k)
    }
    right.normalize()
    const run=up.clone().cross(right).normalize()
    const base=centre.p.clone()
    const indoors=arm?between(Math.min(arm.at+2.41,arm.length+reach+2.41-arm.at),.01,2.39):0
    if(indoors&&cast.length>=3){
      // In a dog-leg the middle traveller can be walking across the
      // others' sight lines. Keep a level lens, bias the horizontal
      // bearing toward a clear profile of BOTH ends of the procession.
      // Weighted candidates avoid switching axes at the corner.
      const line=cast.map(m=>{
        const p=m.p.clone().sub(base).addScaledVector(m.u,1.075)
        return [run.dot(p),right.dot(p)]
      })
      const far=2.63+reach*.961
      let weight=0,angle=0
      for(let i=-12;i<=12;i++){
        const a=i*.081,ca=Math.cos(a),sa=Math.sin(a)
        let error=.218*a*a,last=1e3
        for(const [x,y] of line){
          const v=(x*ca+y*sa)/Math.max(.453,1.-(y*ca-x*sa)/far)
          const loss=Math.max(0,.913-(last-v))
          error+=loss*loss
          last=v
        }
        const w=Math.exp(-11.83*error)
        weight+=w;angle+=a*w
      }
      if(weight>1e-13){
        right.applyAxisAngle(up,-angle*indoors/weight).normalize()
        run.crossVectors(up,right).normalize()
      }
    }
    if(cast.length===6&&this.kind==='vista'){
      // Keep both ends of the queue in profile as the quay curves.
      const yaw=arm?.id==='veranda'?0.17*span(arm.at,1.85,4.61,5.05,7.87):0.313*span(d,126.95,131.36,133.41,138.51)
      right.applyAxisAngle(up,-yaw)
      run.crossVectors(up,right).normalize()
    }
    let left=99,top=-99,bottom=99,last=-99,near=-99
    for(const rider of cast){
      const p=rider.p.clone().sub(base)
      for(const h of [0,crown(shot,rider)]){
        const x=p.clone().addScaledVector(rider.u,h)
        const s=run.dot(x),y=up.dot(x)
        left=Math.min(left,s);last=Math.max(last,s)
        top=Math.max(top,y);bottom=Math.min(bottom,y);near=Math.max(near,right.dot(x))
      }
    }
    let spanH=(top-bottom)*.5+.642,spanW=(last-left)*.5+.921
    const narrow=1-between(aspect,.61,1.36)
    // Reserve the long train on the left at phone widths. Keep this
    // bias through an about-face, so turning does not pan the camera.
    spanW+=.15*narrow
    const short=(1-between(globalThis.innerHeight||900,554,794))*narrow
    const framing=Math.max(spanH,spanW/(aspect*.912))*(1+.196*short)
    const distance=Math.max(5.1,framing*3.19+near*.787)
    let height=(top+bottom)*.5+(.035-.061*narrow-.213*short)*framing
    // An extended procession opens up the whole street above their heads.
    // Keep the lowest foot above the control row, including on a bank.
    let lift=Math.min(.484,Math.max(0,framing-spanH)*.583)*(1.-narrow)
    for(const rider of cast){
      const off=rider.p.clone().sub(base)
      const margin=.589*framing*(distance-right.dot(off))/(distance-near*.827)
      lift=Math.min(lift,up.dot(off)-height+margin)
    }
    height+=Math.max(0,lift)
    const focus=base.clone().addScaledVector(run,.5*(last+left)-.365*narrow).addScaledVector(up,height)
    const p=focus.clone().addScaledVector(right,distance)
    const fov=2*Math.atan(framing/Math.max(.14,distance-near*.827))*180/Math.PI
    const lens=camera(p,focus,up,fov-portraitFov(aspect,p.y))
    // In the profile view focus through the near parapet. Only change the
    // viewing frustum. Nothing in the world is hidden or moved for flight.
    lens.near=Math.max(.042,distance-Math.max(.978,near+.616))
    if(indoors>0)shot.section=indoors
    return lens
  }
  panoramaShot(shot,track,d,aspect,cam){
    // A long company needs a profile before and after the crane shot.
    // Keep the authored angle of view. Shorten the boom to recover the
    // angular size of the group without moving its visible near plane.
    const long=shot.party.length>=2
    if(long){
      const profile=this.lateral(shot,d,track,aspect)
      const lift=portraitFov(aspect,profile.p.y)
      const tan=f=>Math.tan((f+lift)*Math.PI/360)
      const shift=profile.near*(1-tan(profile.fov)/tan(cam.fov))*lerp(1,0.82,between(aspect,.61,1.58))
      profile.p.addScaledVector(Z.clone().applyQuaternion(profile.q),shift)
      profile.near=Math.max(.039,profile.near-shift)
      // Rise gently over the short posts on the outer return walk.
      if(shot.party.length===5&&!track.branch(d)){
        const rise=lerp(1.671,.461,between(aspect,.57,1.53))+.125*between(aspect,1.87,2.33)
        profile.p.y+=rise*span(d,131.55,135.49,139.2,143.1)
      }
      profile.fov=cam.fov
      cam=profile
    }
    const r=track.branch(d,5.12,5.12)
    const out=r?between(Math.max(r.start-d,d-r.end),0,5.12):1
    if(!out)return cam
    const hall=span(d,46.52,55.091,72.841,81.426)
    const bridge=span(d,99.377,107.867,126.81,136.08)
    if(Math.max(hall,bridge)<=0)return cam
    const on=bridge>0
    const k=(on?bridge:hall)*out
    const wide=1-between(aspect,.618,1.54)
    const count=shot.party.length
    const {p,u,v,r:normal}=track.at(d,0,0,0)
    const width=on?15.91+wide*2.811:6.871+wide*1.913
    const line=on?4.04:2.291
    const center=p.clone().addScaledVector(u,line).addScaledVector(v,-.423*count-(on?.757:.074))
    // Lift the crane just above the lip of the bottling walk. Its base
    // altitude, measured from the rail, is independent of group size.
    const rise=on?span(d,110.74,117.605,123.683,130.71):0
    const from=center.clone().addScaledVector(normal,width)
                  .addScaledVector(u,on?-.967+(3.986+1.319*wide)*rise:1.103)
                  .addScaledVector(v,on?1.641+.423*(count-1)+.353*rise:-.289)
    // Clear the upstream cable as the guide approaches the second wall.
    // Lift along the local vertical so the bridge keeps its natural roll.
    if(on)from.addScaledVector(u,1.15*span(d,112.86,116.04,118.53,120.98))
    const lens=camera(from,center,u,on?61.091+wide*5.88:65.41+wide*4.87)
    // The open bridge keeps the entire depth of the ravine. The first
    // roll uses the inside edge of the gallery, behind the return post.
    lens.near=on?.045:width-.793
    const subject=shot.woman.p.clone().addScaledVector(u,.866)
    if(count)subject.lerp(shot.party[0].p.clone().addScaledVector(shot.party[0].u,.83),.261)
    if(long&&shot.section)shot.section*=1-k
    const outCam=trackSubject(cam,lens,k,subject,u,v,!long&&on&&d<110?1.773+.966*wide+.267*Math.max(0,count-1):0)
    // Give the last walker a little room before and after the wall.
    if(!on&&count===5&&aspect<.565){
      const tail=span(d,50.5,54.16,56.3,60.17)+.812*span(d,64,65.41,67.3,70.95)
      const angle=.076*k*tail*(1-between(aspect,.402,.565))
      outCam.q.multiply(new Q().setFromAxisAngle(Y,angle))
    }
    return outCam
  }
  // Keep the lens on the open side of the bottle. The two bends in the
  // deck are too short to let the last few centimetres steer the camera.
  // A long chord sets the dolly heading while the actors walk the real arc.
  quay(shot,arm,cam,aspect,pivot){
    const x=arm.at
    const gate=span(x,-1.91,2.94,arm.length+2,arm.length+6.91)
    if(gate<=0)return cam
    const up=shot.woman.u
    const ahead=arm.walk(x+2.8).p.sub(arm.walk(x-4).p).projectOnPlane(up).normalize()
    const across=ahead.clone().cross(up).normalize()
    const narrow=1-between(aspect,.59,1.49)
    const city=span(x,14.8,19.6,25.1,31.2)
    const rise=span(x,.3,4.31,22.8,29.3)+1.85*span(x,30.29,33.3,36.6,39.7)
    const eye=pivot.clone().addScaledVector(ahead,-3.67+city*1.35+1.45*span(x,.6,5.21,7.9,10.93))
      .addScaledVector(across,2.85+city*1.43-1.37*span(x,1.4,4.91,7.83,11.26)).addScaledVector(up,1.21+city*.59+rise*1.7)
    // The main span crosses just above this return. Pass east of its lamps.
    eye.x+=1.04*span(x,2.3,5.04,7.44,10.4)
    const focus=pivot.clone().addScaledVector(ahead,.476).addScaledVector(up,.204+city*.438)
    // Plumb line over the hairpin. Traverse the clear space between the
    // lower lamp and the overhead truss while the stairs spiral below.
    // Use a constant swing per metre instead of chasing the deck tangent.
    const crane=span(x,1.56,3.45,8.28,9.88)
    if(crane>0){
      const h=(229-21.7*x)*Math.PI/180
      const arc=span(x,2.63,5.59,6.19,9.23)
      const radius=3.96-2.70*arc
      const anchor=arm.walk(x-.46,0,1.01).p
      eye.lerp(anchor.clone().add(new V(-Math.sin(h)*radius,2.84+.73*arc,Math.cos(h)*radius)),crane)
      focus.lerp(anchor,crane)
    }
    const notice=span(x,arm.door-5.12,arm.door-.5,arm.door+.5,arm.door+5.92)
    // The door board is at (20.505, .735, -41.403). Let it settle to
    // the right of the travellers at the stop, then look back out to town.
    eye.lerp(pivot.clone().add(new V(1.45-.52*narrow,2.39,3.92+.72*narrow)),notice)
    eye.y+=1.42*span(x,arm.door,14.62,16.71,20.43)
    eye.x+=2.35*span(x,16.03,18.6,20.6,23.47)
    // Rise clear of the striped awning before the return bend, easing the
    // pan ahead of the bridge so neither horn is cut by the valance.
    const shade=span(x,15.6,18.71,21.51,24.71)
    eye.x-=.444*shade
    eye.y+=.979*shade
    eye.z+=.905*shade
    focus.z+=.339*span(x,16.8,19.14,19.63,21.84)-.186*span(x,20.11,21.71,21.94,23.6)
    focus.lerp(pivot.clone().lerp(new V(20.505,.735,-41.403),.367-.19*narrow),notice)
    const fov=lerp(54.5+2.6*city,42.6,notice)+narrow*5.4
      +26.68*(1-between(aspect,.45,.93))*span(x,1.83,5.31,6.89,9.68)
    return blend(cam,camera(eye,focus,up,fov),gate)
  }
  notice(cam,arm,aspect){
    const x=arm.at-arm.door
    const mix=span(x,-3.64,-.48,.42,3.84)
    if(!mix)return cam
    const narrow=1-between(aspect,.61,1.44)
    const eye=new V(18.86+.094*x,1.257,-38.29-.031*x)
    const centre=new V(20.26+.235*narrow,.609,-41.48)
    // Rise over the near rail, then settle on the brass inscription.
    const out=blend(cam,camera(eye,centre,Y,43.2+7.2*narrow),mix)
    out.p.y+=.26*4*mix*(1-mix)
    // Hold the jamb while the party clears the nearest bridge lamp, then
    // bring the ears back in from below. Portrait already fills the frame.
    const mark=span(x,-1.69,.55,1.79,3.823)*between(aspect,.634,1.37)
    if(mark>0){
      out.p.addScaledVector(Z.clone().applyQuaternion(out.q),.44*mark)
      out.q.multiply(new Q().setFromAxisAngle(X,.02077*mark))
      out.fov-=2.23*mark
    }
    return out
  }
  // The observatory turns twice around the escapement. Use the profile
  // view's optical section on this oblique line too, so the back wall is
  // visible behind the pair without punching through a moving door jamb.
  gallery(shot,arm,cam,aspect,pivot){
    const x=arm.at
    const gate=span(x,-1.9,2.19,arm.length+2,arm.length+6.93)
    if(!gate)return cam
    const u=shot.woman.u
    const run=arm.walk(x+2.14).p.sub(arm.walk(x-3.21).p).projectOnPlane(u).normalize()
    const side=run.clone().cross(u).normalize()
    const eye=pivot.clone().addScaledVector(run,-2.45).addScaledVector(side,3.76).addScaledVector(u,1.104)
    const to=pivot.clone().addScaledVector(run,.364).addScaledVector(u,.22)
    const close=camera(eye,to,u,54)
    close.near=1.94
    shot.section=lerp(shot.section||0,1,gate)
    return blend(cam,close,gate)
  }
  // Trace arcs around the two shoulders of the first roll. A straight
  // interpolation passes too close to the back of the procession at both
  // ends and whips across the tails on leaving the wall. The centre of the
  // reveal still inherits the live/repeat lens from Lenses.firstWall.
  wallPass(shot,d,track,aspect,cam,opening=1){
    // Keep the brass rail below the guide's display. Project the plane from
    // the fixed track rather than from the guide's changing lead distance.
    const reveal=span(d,50.6,54.18,73.48,76.3)*opening
    if(reveal>0){
      shot.section=span(d,50.73,53.21,74.35,77.19)*opening
      shot.hallRail=true
      const centre=shot.woman.p.clone().addScaledVector(shot.woman.u,1.1)
      cam=shoulder(cam,0,.78*reveal,0,centre)
      // The track bends in a plane x=-10. Its widest sleepers end at
      // x=-8.71. Keep even the closest projected end behind the flat
      // optical near, then follow the surveyed edge in sectionAt().
      const target=cam.p.x+8.61
      cam.near=lerp(cam.near||.039,Math.max(.039,target),reveal)
    }
    const exit=d>70
    const weight=exit?span(d,72.8,75.2,78.45,81.4):span(d,44.7,48.7,52.73,55.14)
    if(!weight)return cam
    const p=track.at(d,0,0,1.11)
    const k=exit?between(d,73.8,80.16):between(d,46.18,54.64)
    const narrow=1-between(aspect,.54,1.38)
    const reach=exit?lerp(3.24,4.81,k):lerp(5.67,3.42,k)
    const angle=exit?lerp(.196,1.414,k):lerp(1.61,.174,k)
    const station=p.p.clone().addScaledVector(p.r,reach*Math.cos(angle))
      .addScaledVector(p.v,-reach*Math.sin(angle)).addScaledVector(p.u,exit?1.47-.61*k:.82+.64*k)
    const centre=p.p.clone().addScaledVector(p.v,exit?-.25+.48*k:.23-.48*k-.88*narrow)
    const fov=exit?64.37-8.77*k:lerp(57.3+9*narrow,shot.cam.fov,k)
    return blend(cam,camera(station,centre,p.u,fov),weight)
  }
  tracking(shot,d,track,aspect){
    const {woman,party}=shot
    const pivot=woman.p.clone().addScaledVector(woman.u,.774)
    if(party.length)pivot.lerp(party[0].p.clone().addScaledVector(party[0].u,1.198),.4)
    const room=track.branch(d,1.91,6.91)
    const first=span(d,9.43,13.62,16.24,22.58)
    const upside=span(d,76.51,83.1,99.1,107.41)
    const last=span(d,97.6,106.1,125.36,131.9)
    const coast=span(d,135.2,142.4,169.46,177.18)
    const across=1.63*first+1.16*upside+2.03*last+1.19*coast-1.13*span(d,106,111,114,118.5)
    const high=.15*first+.31*upside+.47*last+.15*coast
    const back=.21*first+.135*upside+.22*last+.13*coast
      +.81*span(d,3.14,7.22,48.51,54.37)+.82*span(d,75.34,77.41,180.81,184.76)
      +1.63*span(d,179.31,183.04,184.83,186.63)
      +.56*span(d,42.14,48.15,50.55,53.46)+.69*span(d,75.29,76.71,78.23,81.27)
    let cam=shoulder(shot.cam,across,high,back,pivot)
    // Drift inside the truss before the two rails converge below the
    // head of the guide. Clear the iron uprights without swallowing the
    // distant climbing span or losing the cat's silhouette on the bend.
    const divide=span(d,129.26,133.26,139.98,144.56)
    if(divide){
      const behind=shot.courier?shot.woman.p.clone().sub(shot.courier.p).dot(shot.woman.v):-1
      const reach=divide*(1.-between(behind,-.72,1.28))
      cam=shoulder(cam,1.04*reach,1.419*reach,-1.736*reach,pivot)
      cam.q.multiply(new Q().setFromAxisAngle(X,.104*reach))
      cam.fov+=2.76*reach
    }
    // The inner and outer walkers exchange screen sides here. Rise on
    // the short bend so the guide, ears and horns remain three separate
    // silhouettes while the perspective crosses their line.
    const climb=span(d,5.92,10.13,11.32,16.71)
    if(climb>0){
      const p=track.at(d,0,0,.05)
      const eye=p.p.clone().addScaledVector(p.v,-3.18)
        .addScaledVector(p.r,-.04+.77*(d-10.2)).addScaledVector(p.u,5.78)
      const to=p.p.clone().addScaledVector(p.v,.71).addScaledVector(p.u,1.13)
      cam=blend(cam,camera(eye,to,p.u,54.1),climb)
    }
    // Pull outside the narrow inverted eaves to separate the high crook
    // from the ears ahead. The distant balconies remain in the open half.
    const ribbon=span(d,84.478,89.74,101.6,105.7)
    if(ribbon>0){
      const p=track.at(d)
      const eye=p.p.clone().addScaledVector(p.v,-2.91).addScaledVector(p.r,3.27).addScaledVector(p.u,3.083)
      const to=p.p.clone().addScaledVector(p.v,.121).addScaledVector(p.u,1.24)
      const oblique=camera(eye,to,p.u,58.221)
      oblique.near=1.916
      shot.bridgeSlab=span(d,85.56,87.51,101.28,104.81)
      shot.section=span(d,85.37,87.35,102.68,105.7)
      cam=blend(cam,oblique,ribbon)
    }
    // The last few metres of the gallery already run along the wall.
    // Bring in the extra headroom before releasing the section at the exit.
    if(this.kind==='follow'){
      const opening=room?.id==='hall'?between(room.at-room.length,3.1,6.84):1
      if(opening>0)cam=this.wallPass(shot,d,track,aspect,cam,opening)
    }
    if(room?.id==='hall')cam=this.gallery(shot,room,cam,aspect,pivot)
    if(room?.id==='veranda')cam=this.quay(shot,room,cam,aspect,pivot)
    return cam
  }
  // One side dolly for the whole market and both bends. Its vertical is
  // attached to the party's shoes. The quay beyond stays world vertical.
  esplanade(shot,d,track,aspect,cam,wide,once){
    shot.bendRail=span(d,71.44,75.1,87.63,90.32)
    const front=span(d,12.18,18.34,75.03,82.04)
    const back=span(d,94.46,103.21,126.34,133.52)
    if(Math.max(front,back)<=0)return cam
    const indoor=track.branch(d,3.41,4.52)
    const stop=indoor?between(Math.max(indoor.start-d,d-indoor.end),.08,3.39):1
    const k=(front||back)*stop
    if(k<.0001)return cam
    const tall=1.-between(aspect,.64,1.46)
    const a=track.at(d)
    const up=shot.woman.u.clone().normalize()
    const along=a.v.clone().projectOnPlane(up).normalize()
    const right=along.clone().cross(up).normalize()
    // Extra space above a door for its sign. Pull away from the rail
    // before the turn; on repeat passages retain a shorter, even boom.
    const market=front?1-between(d,43.39,53.08):0
    const cliff=front?span(d,45.21,56.67,71.34,79.36):1
    const boom=front?(wide?1:once):wide?1:.624
    const under=between(d,56.39,64.93)
    const half=front?lerp(2.617,2.892,1-market)+cliff*(.86+(4.783-.551*under)*boom):3.115+2.434*boom
    const reach=front?8.6+cliff*(1.586+(4.341+4.683*under)*boom):8.7+6.2*boom
    const width=half*(1+(.273+.887*market)*tall)
    const height=market*1.268+(1-market)*(1.224+cliff*(front?.216+.143*boom:.127+.082*boom))-.098*tall
    const guide=shot.courier?.p
    const pace=guide?clamp(guide.clone().sub(shot.woman.p).dot(along)*.447,-1,1):1
    const shift=front?lerp(.157,.445,market)*pace-.583*market*tall:.125*pace
    const focus=shot.woman.p.clone().addScaledVector(along,shift+.213*tall*pace).addScaledVector(up,height)
    const p=focus.clone().addScaledVector(right,reach)
    // Swing the jib past the open flank of the house as the wall rolls.
    // Keep the vertical projected through the actor, with no horizon lock.
    const exit=back?span(d,123.11,126.98,129.34,133.26):0
    const sweep=front?cliff*(.303+.697*boom):span(d,100.72,112.83,120.87,129.18)
    if(front){
      const wideBend=span(d,45.11,54.21,57.32,63.72)
      p.addScaledVector(new V(0,2.41-7.831*under+.71*wideBend,-13.71+29.732*under+5.94*wideBend),sweep)
    }
    else {
      // Take the outer arc with the local vertical. Bringing the camera
      // over the inner shoulder sees past the parallel span and the kiln.
      const curve=between(d,109.65,117.77)
      const balcony=span(d,105.44,111.53,116.48,124.04)
      p.addScaledVector(up,lerp(1.253,3.515,curve)*sweep+1.491*exit+7.925*balcony)
      p.addScaledVector(along,lerp(8.37,17.91,curve)*sweep-5.787*span(d,101.22,108.76,111.49,117.312)+1.29*exit-4.08*balcony)
      p.addScaledVector(right,lerp(3.41,1.79,curve)*sweep)
    }
    const dist=p.distanceTo(focus)
    const fov=2*Math.atan(width*(front?1.:1.+.082*sweep)/dist)*180/Math.PI+3.3*tall
    const profile=camera(p,focus,up,fov)
    const meter=front?lerp(1.451+4.74*sweep,3.022,market):1.117+7.12*sweep+3.58*span(d,107.24,113.21,122.557,126.48)
    profile.near=Math.max(.04,dist-meter)
    if(front){
      shot.hallRail=d>42.4
      shot.section=Math.max(shot.section||0,span(d,44.37,51.35,80.32,81.88)*stop)
    }else{
      shot.bridgeSlab=k
      shot.returnArc=span(d,106.4,112.88,122.64,127.54)
      shot.section=Math.max(shot.section||0,k)
    }
    const point=shot.woman.p.clone().addScaledVector(up,.914)
    const out=trackSubject(cam,profile,k,point,up,along,0)
    // Settle the lens stop before the near corner of the rail curls
    // into the bottom of the frame. The last bar must reach its post.
    if(back&&d>127.53){
      const settle=between(d,127.53,130.49)
      out.near=lerp(out.near||.039,.039,settle)
      shot.section*=1.-settle
      shot.bridgeSlab*=1.-settle
    }
    return out
  }
  arrange(shot,d,track,aspect,view){
    if(view>=1)return
    const standard=shot.cam
    let goal
    if(this.kind==='side')goal=this.lateral(shot,d,track,aspect)
    else{
      goal=this.tracking(shot,d,track,aspect)
      // The level tracking head also covers the inverted viaduct.
      // Survey.bridge starts on the exact root lens, in either direction.
      const release=between(Math.abs(track.s.nearest(0,d)),.03,1.94)
      if(release>0){
        const framed=roomForTwo(shot,goal,aspect)
        goal=release>=1?framed:blend(goal,framed,release)
      }
      const arm=track.branch(d)
      // The unbuilt venue is scenery; never cut away to its lock.
      if(d>85.74&&d<109.87&&shot.courier){
        // v is the surveyed forward tangent. During an about-face only
        // the body quaternion turns. Follow the actual guide as it takes
        // the near end of the rail, not a key press or a change of speed.
        const behind=shot.woman.p.clone().sub(shot.courier.p).dot(shot.woman.v)
        const returning=between(behind,.33,3.05)
        if(returning>0){
          // The wide crane clears the guide sooner than the walking lens.
          const wide=this.kind==='vista'
          const lower=returning*span(d,85.74,90.13,wide?100.23:103.78,wide?104.11:109.87)
          const narrow=returning*span(d,87.58,91.31,102.58,105.62)*(1-between(aspect,.56,1.7))
          if(lower>0)goal.q.multiply(new Q().setFromAxisAngle(X,-.154*lower))
          if(narrow>0)goal.q.multiply(new Q().setFromAxisAngle(Y,.035*narrow))
          goal.fov+=8.2*lower+12*narrow
        }
      }
    }
    if(this.kind!=='side')goal=this.esplanade(shot,d,track,aspect,goal,this.kind==='vista',shot.reveal||0)
    if(shot.courier&&(d>76.82&&d<91.06||d>126&&d<149)){
      // When the guide changes ends the camera must give it space at the
      // foot of the frame. Meter its contact point, including in reverse.
      const behind=shot.woman.p.clone().sub(shot.courier.p).dot(shot.woman.v)
      const k=between(behind,.26,1.436)*Math.max(span(d,76.82,79.32,87.43,91.06),span(d,126,130.1,143.52,149))
      if(k>0){
        const g=shot.courier.p.clone().sub(goal.p).applyQuaternion(goal.q.clone().invert())
        const f=(goal.fov+portraitFov(aspect,goal.p.y))*Math.PI/360
        const pitch=clamp(positive(-Math.atan2(g.y-.088,-g.z)-Math.atan(Math.tan(f)*.79)),0,.204)
        const bearing=Math.atan2(Math.abs(g.x)+.417,-g.z)-Math.atan(Math.tan(f)*aspect*.87)
        const yaw=clamp(positive(bearing),0,.238)*-Math.sign(g.x)
        goal.q.multiply(new Q().setFromAxisAngle(Y,yaw*k)).multiply(new Q().setFromAxisAngle(X,-pitch*k))
        goal.fov+=k*30*Math.max(Math.abs(yaw),pitch)
        // The near side of the cab stands above the two wheels. Reserve
        // that full envelope even at the stop between two track segments.
        const sight=goal.q.clone().invert()
        const base=shot.courier.p.clone().sub(goal.p)
        const depth=-base.clone().applyQuaternion(sight).z
        const cap=-base.addScaledVector(shot.woman.u,1.11).applyQuaternion(sight).z
        const clearance=Math.max(.038,Math.min(depth,cap)-.596)
        const near=goal.near||.039
        goal.near=lerp(near,Math.min(near,clearance),between(behind,.26,1.436)*Math.min(1,k*3))
      }
    }
    // The optional lower path has a tight switchback under the viaduct.
    // Leave enough actual space behind the lens for the nearer companion
    // instead of letting roomForTwo zoom out to a fisheye then snap back.
    if(this.kind==='follow'&&aspect<1.38&&shot.turnout<1&&d>126&&d<147){
      const k=(1-between(aspect,.62,1.38))*span(d,126,130,141,147)
      const {woman,man}=shot
      const target=woman.p.clone().addScaledVector(woman.u,.86)
      target.lerp(man.p.clone().addScaledVector(man.u,1.145),.43)
      const front=Z.clone().applyQuaternion(goal.q)
      const rotor=new Q().setFromUnitVectors(front,target.sub(goal.p).normalize())
      goal.q.premultiply(new Q().slerp(rotor,k))
      front.copy(Z).applyQuaternion(goal.q)
      goal.p.addScaledVector(front,-1.32*k*span(d,128.8,132,137.7,141.2))
      const total=83-13*between(aspect,.45,1.22)
      goal.fov=lerp(goal.fov,total-portraitFov(aspect,goal.p.y),k)
    }
    shot.cam=view>0?blend(standard,goal,1.-ease(view)):goal
  }
  compose(shot,dt,keys,calm,aspect,time,sectors,clock){
    if(this.flight)shot.cam=this.cruise(dt,keys,calm,sectors?.air,clock)
    else if(time==null)this.localUp=shot.woman.u
    const size=shot.party.length
    if(this.last&&this.head!==null&&this.head!==size&&!this.transition&&!this.flight&&(this.kind==='side'||this.kind==='vista')){
      this.easeTo(calm?1.8:(this.kind==='side'?.932:1.534))
    }
    this.head=size
    const tr=this.transition
    if(tr){
      if(!tr.t){
        const dist=tr.from.p.distanceTo(shot.cam.p)
        const angle=tr.from.q.angleTo(shot.cam.q)
        // Follow and vista share one track between the two rolls. Blending
        // an identical dolly from a frozen frame would lag behind the
        // walkers and briefly uncover the foreground rail.
        if(tr.shared&&dist<.29&&angle<.061&&Math.abs(tr.from.fov-shot.cam.fov)<1.18)tr.t=1
        tr.duration=Math.max(tr.duration,Math.min(calm?4.31:3.551,angle*(calm?1.54:.974)),Math.min(3.81,dist/8))
        // A return from open air can lie on the opposite side of the
        // building. Test the *full* retained mesh, including culled cells.
        // Only a blocked or disorienting aerial return needs two lenses.
        if(tr.air){
          const blocked=dist>1.21&&sectors&&sectors.test(tr.from.p,shot.cam.p)<dist-.123
          if(blocked||dist>(calm?21.4:55.3)||angle>(calm?1.43:2.09)){
            tr.pair=true
            tr.duration=calm?1.269:.984
            this.zoom=this.magnify
          }
        }
      }
      tr.t=Math.min(1,tr.t+dt/tr.duration)
      const k=ease(tr.t)
      if(tr.pair)shot.handoff={air:tr.air,mix:k}
      else{
        shot.opticalChange=tr
        shot.opticalProgress=k
        shot.cam=blend(tr.t<1?carry(tr):tr.from,shot.cam,k)
      }
      if(tr.t>=1){this.transition=null;this.returning=false}
    }
    if(this.flight?.opening){
      const reveal=this.flight.opening
      reveal.elapsed+=dt
      const mix=ease(Math.min(1,reveal.elapsed/(reveal.duration??(calm?.953:.743))))
      if(mix>=1)this.flight.opening=null
      else{
        if(reveal.exit){
          const a=reveal.air,k=reveal.elapsed/reveal.duration
          a.p.copy(reveal.exit.p).addScaledVector(Z.clone().applyQuaternion(reveal.exit.q),-k*(.74+.59*k))
          a.fov=reveal.exit.fov+5.1*k*k
        }
        shot.handoff={air:reveal.air,mix}
      }
    }
    const pose=shot.cam
    // A long-lens side take can start outside the building. Hand off the
    // acoustics only as the pilot actually leaves the party's viewpoint.
    if(this.flight){
      const g=this.flight
      g.listener=Math.max(g.listener||0,between(g.eye.distanceTo(g.origin.p),.052,1.69))
      shot.listener=(g.opening?shot.handoff.mix:1)*g.listener
    }else if(tr?.air&&tr.listener){
      shot.listener=(1-ease(tr.t))*tr.listener
      if(tr.pair)shot.listenerEye=tr.air.p
    }
    if(this.flight){
      shot.section=(this.flight.section||0)*(1.-this.flight.clear)
      shot.bendRail=(this.flight.bendRail||0)*(1.-this.flight.clear)
      shot.bridgeSlab=(this.flight.bridgeSlab||0)*(1.-this.flight.clear)
      shot.hallRail=this.flight.hallRail
      shot.returnArc=this.flight.returnArc||0
      shot.porch=(this.flight.porch||0)*(1.-this.flight.clear)
    }
    else if(shot.section){
      // A vista and a following lens on the same arc both look through
      // the eave. Never close the wall between those two valid sections.
      if(tr?.span&&shot.bridgeSlab>0){
        const k=ease(tr.t)
        for(const key of ['section','bridgeSlab','returnArc'])
          shot[key]=lerp(tr.span[key],shot[key]||0,k)
      }else if(tr&&!tr.pair)shot.section*=between(tr.t,.61,.967)
      const t=shot.person||0
      const edge=-43.51-9.18*(shot.returnArc||0)-pose.p.z
      const clear=between(edge,.092,1.86)*(1.-between(t,.75,.98))
      shot.section*=lerp(1.-between(t,0,.24),clear,shot.bridgeEye||0)
    }
    if(shot.bendRail)shot.bendRail*=1.-between(shot.person||0,0,.24)
    this.bendRail=shot.bendRail||0
    this.section=shot.section||0
    this.hallRail=!!shot.hallRail
    this.returnArc=shot.returnArc||0
    this.porch=shot.porch||0
    this.bridgeSlab=shot.bridgeSlab||0
    // Track a real ride ending on foot, independently of the movie clock.
    if(time!=null)this.landingAge=0
    else if(this.landingAge!=null){
      this.landingAge+=dt
      if(this.landingAge>.76||this.kind!=='follow'||this.flight||tr||shot.eyeTransit||
          !(shot.cue?.mix>.98))this.landingAge=null
    }
    this.previous=time==null&&!this.flight&&!tr?.air?this.last:null
    this.interval=dt
    this.last=clone(pose)
    this.zoom=move(this.zoom,lerp(this.zoom,this.magnify,byTime(dt,calm?6.7:12.57)),dt*(calm?.656:1.287))
    if(Math.abs(this.zoom-this.magnify)<.001)this.zoom=this.magnify
    let factor=Math.exp(this.zoom*(time==null?1.:1-between(time,46.42,51.612)))
    if(Math.abs(factor-1)>.0001){
      const bonus=portraitFov(aspect,pose.p.y)
      const f=pose.fov+bonus
      const result=clamp(opt(f,factor),Math.min(12,f),Math.max(114,f))
      pose.fov=result-bonus
      factor=Math.tan(f*Math.PI/360)/Math.tan(result*Math.PI/360)
    }
    shot.near=pose.near||.039
    if(shot.near>.06&&!this.flight){
      const front=Z.clone().applyQuaternion(pose.q)
      // Keep the near traveller and the full hem in frame, even in a turn,
      // a diagonal look, or when the shot expands to a party of six.
      for(const m of [shot.woman,...shot.party]){
        const foot=m.p.clone().sub(pose.p).dot(front)
        const depth=foot+Math.min(0,crown(shot,m)*m.u.dot(front))
        const room=this.kind==='side'?.418:.49
        if(depth>0||shot.eyeTransit)shot.near=Math.max(.039,Math.min(shot.near,depth-room))
      }
    }
    this.framed={...clone(pose),near:shot.near}
    return factor
  }
}
