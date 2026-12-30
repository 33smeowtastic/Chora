/** Manual switches on the surveyed railway. A held arrow keeps its
 * original movement until the player explicitly chooses a different way. */
import {Vector3} from 'three'
import {Gate,Forward,Origin} from './transit.mjs'

// Track directions of increasing mileage at the two stationary ends.
const streetRail=new Vector3(-1,0,0),liftRail=Forward.clone().negate()
const sight=new Vector3()

export function direction(pad,keys,atStation=false){
  if(pad?.direction)return pad.direction
  const down=(code,arrow)=>keys.has('Key'+code)||keys.has('Arrow'+arrow)
  const up=down('W','Up'),back=down('S','Down')
  // During a quick reversal a second key can arrive one frame before
  // the first is released. This is an active brake, not hands off.
  if(atStation&&(up||back)){
    if(up&&back)return 'brake'
    return up?'up':'down'
  }
  const across=pad?.lateral()&&(Number(down('D','Right'))-Number(down('A','Left')))
  if(across)return across<0?'left':'right'
  const along=Number(up)-Number(back)
  return along?(along<0?'down':'up'):''
}

// A switch may only change before the trailing party and camera occupy
// the diverging paths. Use the same physical clearance as the map and Q.
export function junction(rail,d,party){
  if(Math.abs(rail.to(d,0))<2.34)return 'fork'
  const branch=rail.offer(d)
  if(!branch)return ''
  if(d<=rail.clearance(branch,party,1))return 'outbound'
  if(d>=rail.clearance(branch,party,-1))return 'inbound'
  return ''
}

export function approachAt(t,tram=0){
  if(tram||t>Gate.aboard&&t<Gate.land)return 'tram'
  return t>=Gate.sill?'gate':t>=Gate.land?'platform':'entry'
}

// Survey.elevate puts both travellers 16 cm or more inside the 2.094 m
// half-deck here, on the two respective approaches. Gate.aboard / land are
// the deck centre marks, well after stepping aboard. Gate.sill is outside the
// 1.728 m lift cabin. Keep its return mark separate from the inward crossing.
export const boarding=Object.freeze({outbound:46.29,inbound:59.49,cabin:61.08})

// Brake only in the last 0.156 s of the survey. At a comb this is after
// the winch is still. Sample the remaining distance at the same 120 Hz as
// Passage so a 16 Hz display does not run past the stop at walking speed.
export function advanceTo(clock,time,dt,back,end,power=1){
  const sign=back?-1:1
  const gap=(end-time)*sign
  if(!power||gap<=0||gap>=dt+.15625)return clock.step(time,dt,back,gap<=0?0:power)
  while(dt>1e-7){
    const step=Math.min(dt,1/120)
    const limit=Math.sqrt(6.4*Math.max(0,(end-time)*sign))
    time=clock.step(time,step,back,Math.min(power,limit))
    dt-=step
  }
  return time
}

// The drum liner in Basin III is a continuous casting at radius 2.219 m,
// 28.004–30.556 m high, covering +/-144 degrees of the shaft. Only an
// inward eye inside the liner can skip a second view of the upper shore.
// Use the worst forward and vertical components over the full frustum.
// The wall must be reached before the far tangent plane in every ray.
const wallRight=new Vector3(),wallUp=new Vector3(),offset=new Vector3()
export function behindReader({cam,near},aspect){
  // Narrow viewports add vertical field in World.expose. Leave them live.
  if(!(aspect>=1.568&&cam.fov>0&&cam.fov<90)||near>.25)return false
  offset.subVectors(cam.p,Origin)
  if(Math.hypot(offset.x,offset.z)>.65)return false
  const h=Math.tan(cam.fov*Math.PI/360),w=h*aspect
  const forward=sight.set(0,0,-1).applyQuaternion(cam.q)
  const right=wallRight.set(1,0,0).applyQuaternion(cam.q)
  const up=wallUp.set(0,1,0).applyQuaternion(cam.q)
  const depth=forward.dot(Forward)-Math.abs(right.dot(Forward))*w-Math.abs(up.dot(Forward))*h
  if(depth<=0)return false
  const slope=Math.abs(forward.y)+w*Math.abs(right.y)+h*Math.abs(up.y)
  return Math.abs(cam.p.y-29.28)+(2.24-offset.dot(Forward))*slope/depth<1.24
}

// Seat the window at the centre of the reader. Travel along the same
// spline in both directions. A ready receiver never acquires a dwell.
export function throughMirror(clock,time,dt,blocked){
  const stop=Gate.below
  if(blocked&&time>=stop){
    // A late disconnect or a reversal above the arch cannot replay it.
    clock.rate=0
    return time
  }
  if(time+dt<stop-.5||(!blocked&&(clock.rate>=1||time>stop+.42)))
    return clock.step(time,dt,false)
  while(dt>1e-7){
    const h=Math.min(dt,1/120)
    // v^2 = 2 a d. Coast down for up to a second, gather gently on release.
    const power=blocked?Math.max(0,Math.sqrt(2*(stop-time))-h):Math.max(0,clock.rate)+1.56*h
    time=clock.step(time,h,false,Math.min(1,power))
    if(blocked&&time>=stop-.5/120**2){
      clock.rate=0
      return stop
    }
    dt-=h
  }
  return time
}

export class Station {
  constructor(){this.start();this.last=''}
  start(returning=false,tram=0){
    this.cancel()
    this.returning=this.back=returning
    this.streetAhead=false
    this.braking=false
    this.tram=tram
  }
  // A blur or a released finger clears input, never the vehicle's trip
  // or the traveller's bearing on the far platform.
  cancel(){
    this.align=false
    this.held=false
    this.steer=0
    this.tap=0
  }
  // Only a fresh press at an actual fork chooses a path. An uninterrupted
  // walk along the street never steals the player's existing direction.
  choose(raw,place,right=1){
    if(this.last===raw)return
    this.last=raw
    this.steer=0
    if(this.held)this.align=this.held=false
    if(!raw)return
    if(place==='fork'){
      if(raw==='up')this.align=this.held=true
      if(raw==='right')this.steer=1
      if(raw==='left')this.steer=-1
      return
    }
    if(!place||raw!=='left'&&raw!=='right')return
    // At an ordinary fork a press away from the junction must not
    // drive back towards it. Q and the route picker stay independent.
    const toward=place==='outbound'?1:-1
    if((raw==='right'?right:-right)!==toward)return
    this.steer=toward
    return (raw==='left')===(this.steer===1)
  }
  // The same stop can face opposite ways after a full descent and a
  // mid-ride reversal. Use the presented view, not the journey direction.
  // Keep the choice through a held stick, stride or nearly side-on view.
  look(time,q,held){
    const tangent=time>=Gate.land?liftRail:streetRail
    if(!this.tram&&!held&&!this.tap){
      const dot=sight.set(0,0,-1).applyQuaternion(q).dot(tangent)
      if(Math.abs(dot)>.32)this.streetAhead=dot<0
    }
    return tangent
  }
  axis(raw,value){
    if(raw==='brake')return 0
    const sign=raw==='up'||raw==='left'?1:raw==='down'||raw==='right'?-1:Math.sign(value)
    return (this.streetAhead?-1:1)*sign*(Math.abs(value)||1)
  }
  // Capture intent at the input event as well as during a held step.
  // Even a reversal released between draws must stop the previous stride.
  // Only the direction survives release, never any extra walking power.
  aim(raw,value=0,guided=false){
    if(this.tram)return 0
    const input=guided?1:this.axis(raw,value)
    if(input||raw==='brake'){
      this.tap=0
      this.braking=!input
      if(input)this.back=input<0
    }
    return input
  }
  nudge(raw,delta){
    if(!this.tram)this.tap=this.aim(raw,delta)/1.58
  }
  inCabin(time){
    // The automatic descent stays in its own phase through the cabin
    // and hands back on foot only at Gate.sill, outside this boundary.
    return !this.tram&&time>=boarding.cabin
  }
  move(clock,time,base,dt,raw,axis,guided=false){
    if(this.tram){
      const back=this.tram<0
      const end=back?Gate.aboard:Gate.land
      const next=guided?clock.step(time,dt,back):advanceTo(clock,time,dt,back,end)
      if(back?next>Gate.aboard:next<Gate.land)return next
      this.start(back)
      // A requested walk to the lift carries the camera through the
      // landing. A manual walk waits here for the next fresh press.
      if(guided)return next
      clock.rate=0
      return end
    }
    // A guided trip always goes to the lift. Manual input follows the view.
    const requested=this.aim(raw,axis,guided)||Math.sign(this.tap)
    const power=Math.min(1,Math.abs(requested))
    // The lift takes over a moving clock. Never brake at the outside sill
    // on the way in or skip the final footsteps between the jambs.
    const next=this.back?advanceTo(clock,time,dt,true,base,power):clock.step(time,dt,false,power)
    // Test the actual step, including the last few cm after release.
    // Standing still on the car after arrival never boards it again.
    const crossing=time<=Gate.aboard&&next>=boarding.outbound&&next>time?1:
      time>=Gate.land&&next<=boarding.inbound&&next<time?-1:0
    // The eased stop can carry the feet over a seam after the player
    // has already pressed the opposite direction. Stop on the last safe
    // point, then let the regular pivot finish. A plain release still coasts.
    const contact=crossing||(next>=boarding.cabin&&next>time?1:0)
    if(contact&&(this.braking||this.back!==(contact<0))){
      clock.rate=0
      return time
    }
    if(crossing){
      // Commit on contact, then walk the remaining deck to the original
      // marks before the winch moves. No snap to the centre of the car.
      this.start(crossing<0,crossing)
      return next
    }
    if(this.tap&&(next-time)*this.tap>0){
      const sign=Math.sign(this.tap)
      this.tap=sign*Math.max(0,Math.abs(this.tap)-Math.abs(next-time))
    }
    if(next<=base){
      if(clock.rate<0)clock.rate=0
      if(this.tap<0)this.tap=0
      return base
    }
    return next
  }
}
