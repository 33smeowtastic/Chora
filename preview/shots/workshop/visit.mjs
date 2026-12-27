/** A room in the city, one traveller, one lens. The coach and the other
 * travellers stay in the world while the cat goes through the door. */
import {MathUtils,Vector3,Quaternion} from 'three'
import {stage,mixSample} from '../director.mjs'
import {along,walk,atEye,inspection,duration,pickExhibit,nearest,levelRoom} from './cabinets.mjs'
import {plugins} from './catalog.mjs'
import {entrance,followDoor} from './aisle.mjs'
import {visitorControls} from './visit-ui.mjs'
const {clamp,lerp,smoothstep:ramp}=MathUtils
const axis=new Vector3(0,1,0)
const {turn:turnLimit,pivot,threshold}=stage
const inside=threshold+1
// Integral of a smoothstep velocity, meeting the path at unit speed.
// This shapes only the time spent coming to rest for a choice, and the
// first steps after an explicit exit. Actor and lens keep one timebase.
function fromRest(frames,width){
  if(frames<=0)return 0
  if(frames>=width)return frames-width*.5
  const u=frames/width
  return width*u*u*u*(1-.5*u)
}
const held={ArrowUp:'KeyW',ArrowLeft:'KeyA',ArrowDown:'KeyS',ArrowRight:'KeyD'}
const alongKey=k=>['KeyW','KeyS','KeyA','KeyD'].includes(k)
const plug=k=>plugins[+k.replace(/^Digit|^Numpad/,'')-1]
const mixFace=(a,b,u)=>new Quaternion().fromArray(a).slerp(new Quaternion().fromArray(b),u).normalize()
const smooth=u=>ramp(u,0,1)
// Look over the traveller instead of dissolving her as the camera moves.
// Both directions use exactly the same arc. Reserve space for ear tips and
// hair at the point where the entire silhouette has slipped below the gate.
const cross=.713
const bow=u=>6.75*u*u*(1-u)
function clearance(a,b,actor){
  const take=mixSample(a,b,cross)
  const lower=new Vector3(0,1,-12/take.mm).applyQuaternion(new Quaternion().fromArray(take.q))
  const ear=new Vector3().fromArray(actor)
  ear.y+=1.063
  const depth=ear.sub(new Vector3().fromArray(take.p)).dot(lower)
  // A free look can start pointed at the floor. Cap the boom beneath the
  // lintel and take the residual as pitch; do not graze the hanging lamp.
  const lift=(depth+.157)/Math.max(.24,lower.y)/bow(cross)
  const limit=4.391-Math.max(a.p[1],b.p[1])
  const height=clamp(lift,.24,Math.max(.24,limit))
  const pitch=clamp((lift-height)*.64,0,.216)
  return {height,pitch}
}
export class WorkshopVisit{
  constructor(options){
    Object.assign(this,options)
    this.held=new Set()
    this.controls=visitorControls(this)
    this.reset()
  }
  get active(){return this.mode!=='street'}
  get viewing(){return this.mode==='look'||this.mode==='free'}
  reset(){
    this.cancelInput()
    this.n=stage.threshold
    this.mode='street'
    this.city.dataset.roomMode=this.mode
    this.look=stage.left
    this.wantLook=this.look
    this.lean=0
    this.wantsExit=false
    this.braking=null
    this.focus=null
    this.demo=0
    this.eyeView=null
    this.current=null
    this.entry=null
    this.transition=null
    this.controls.toggle(false)
  }
  enter(turn,d=stage.workshop.at,speed=0){
    if(this.active)return
    this.reset()
    this.controls.toggle(true)
    this.elapsed=0
    this.controls.update('entry',null,this.held)
    this.offset=d-stage.workshop.at
    this.fromSpeed=speed
    this.streetAt=d
    const arrival=this.director.previous
    const landing=this.director.sample(stage.threshold)
    this.entry=arrival&&!(arrival.n>=threshold-1.3&&arrival.n<=threshold+.001&&this.director.approach>.98)
      ?{source:arrival,landing}:null
    // If E was pressed late or from the far side, carry the actual lens
    // into the turn. Nothing may jump to the registered doorway position.
    this.aisle=entrance(threshold,this.entry?.source??landing,n=>this.director.sample(n),this.director.sample(inside).indoor[0])
    this.startTurn=turn
    this.director.approach=0
    this.initial=null
    this.mode='entry'
    this.canvas.focus({preventScroll:true})
  }
  leave(){
    if(!this.active||this.mode==='exit')return
    if(!this.viewing){
      if(this.transition?.plugin)this.transition.cancel=true
      this.wantsExit=true
      return
    }
    this.cancelInput()
    this.detent(1)
    this.wantsExit=false
    this.focus=null
    if(this.mode==='free'){
      this.rejoin(true)
      return
    }
    this.reverseStart=this.current||this.director.sample(this.look)
    this.startAt=this.look
    this.extra=(turnLimit-this.startAt)*.82
    this.timeOut=0
    this.n=turnLimit
    this.mode='exit'
    this.canvas.focus({preventScroll:true})
  }
  press(key,strength){
    if(strength==null)this.held.add(key)
    else this.padKeys.set(key,strength)
    if((key==='KeyW'||key==='KeyS')&&this.mode==='look')this.eye()
  }
  tap(key){this.press(key);this.short={key,left:.19}}
  release(key,fromPad=false){
    if(!fromPad)this.held.delete(held[key]||key)
    else this.padKeys.delete(key)
  }
  strength(key){return this.held.has(key)?1:this.padKeys.get(key)||0}
  cancelInput(){
    this.controls.reset?.()
    this.padKeys??=new Map()
    this.padKeys.clear();this.held.clear();this.short=null;this.pace=0
  }
  key(e){
    if(e.isComposing||e.keyCode===229||e.metaKey||e.ctrlKey||e.altKey||e.code==='Tab')return false
    if((e.code==='Space'||e.code==='Enter')&&e.target?.closest?.('a,button'))return false
    if(e.repeat)return true
    const k=held[e.code]||e.code
    if(k==='Escape'||k==='KeyR'){this.leave();return true}
    if(!this.viewing)return true
    if(alongKey(k))this.press(k)
    else if(['KeyF','KeyV'].includes(k))this.eye()
    else if(k==='KeyE'||k==='KeyB')this.inspect(this.aim())
    else if(plug(k))this.inspect(plug(k))
    return true
  }
  drag(dx,dy){
    const gain=1/Math.max(340,innerHeight)
    if(this.mode==='look'){
      this.wantLook=clamp(this.wantLook-dx*gain*115,stage.left,turnLimit)
      this.lean=clamp(this.lean+dy*gain*.83,-.21,.26)
    }
    if(this.mode==='free'){
      this.eyeView.ry+=dx*gain*1.63
      this.eyeView.rx=clamp(this.eyeView.rx+dy*gain*1.4,-1.025,1.166)
    }
  }
  pick(x,y){return this.viewing?pickExhibit(this.world,x,y):null}
  aim(){return this.viewing?nearest(this.world.camera):null}
  travel(mode,from,to,finish,seconds){
    this.mode=mode
    const desk=mode==='inspect'||mode==='retrace'
    const returning=mode==='retreat'||mode==='retrace'
    const unseen=desk&&!!this.eyeView
    const actor=this.director.sample(this.look).indoor
    // The physical displays are all above head height. Leave the cat
    // in front of a real third-person close-up, including the margin under
    // a side panel. Only walking through her eyes needs a visibility gate.
    const arch=desk?{height:unseen?.069:.236,pitch:0}:clearance(returning?to:from,returning?from:to,actor)
    const span=Math.max(seconds??duration(from,to),unseen?.91:1.18+arch.height*.41)
    this.transition={from,to,t:0,seconds:span,finish,returning,unseen,desk,...arch}
  }
  eye(){
    if(!this.viewing)return
    if(this.mode==='free'){this.rejoin(false);return}
    const from=this.current||this.director.sample(this.look)
    const c=this.eyeView=along(from)
    // The sightline comes from the standing cat's eyes on the aisle floor.
    Object.assign(c,{u:-.385,depth:3.02,h:.931,rx:.131})
    const target=atEye(from,c)
    this.travel('forward',from,target,()=>{this.mode='free'},1.28)
  }
  rejoin(andLeave){
    const from=this.current
    const target=this.director.sample(this.look)
    this.travel('retreat',from,target,()=>{
      this.eyeView=null;this.mode='look'
      if(andLeave)this.wantsExit=true
    })
  }
  inspect(plugin){
    if(!plugin||!this.viewing)return
    const from=this.current||this.director.sample(this.look)
    const side=['meow','shell'].includes(plugin.id)?'left':'right'
    const next=inspection(from,plugin,this.world.camera.aspect,side)
    this.cancelInput()
    const before=this.mode
    this.focus=plugin
    this.detent(1)
    this.travel('inspect',from,next,tr=>{
      if(tr.cancel){this.focus=null;this.travel('retrace',next,from,()=>this.mode=before);return}
      this.mode='reading';this.selection={from,next,before}
      this.demo=0;this.showItem({plugin,side})
    })
    this.transition.plugin=plugin
  }
  closeCard(){
    if(this.mode!=='reading')return
    const {from,next,before}=this.selection
    this.focus=null
    this.travel('retrace',next,from,()=>this.mode=before)
  }
  advance(dt){
    if(!this.active)return
    const {held:h}=this
    const axis=this.strength('KeyD')-this.strength('KeyA')
    const move=this.strength('KeyW')-this.strength('KeyS')
    if(this.short&&(this.short.left-=dt)<0){this.release(this.short.key);this.short=null}
    this.elapsed=(this.elapsed||0)+dt
    if(this.transition){
      const tr=this.transition
      tr.t=Math.min(1,tr.t+dt/tr.seconds)
      if(tr.t===1){
        this.current=tr.to
        this.transition=null;tr.finish(tr)
      }
    }else if(this.mode==='entry'){
      const approach=stage.left-stage.threshold+7
      this.n=stage.left-fromRest(approach-this.elapsed*24,14)
      // If the traveller is already beside the sill, step diagonally
      // towards it. Avoid correcting a few centimetres with two U turns.
      const arrive=(this.n-stage.threshold)/30
      this.streetAt=stage.workshop.at+this.offset*(1-smooth(arrive))
      if(this.n>=stage.left){this.mode='look';this.look=this.wantLook=stage.left}
    }else if(this.mode==='look'){
      // The traveller looks first. Releasing the key or drag leaves this
      // particular framing in place for as long as the visitor wants.
      if(axis)this.wantLook=clamp(this.wantLook+dt*axis*24,stage.left,turnLimit)
      const error=this.wantLook-this.look
      this.look+=clamp(error*(1-Math.exp(-dt*16)),-dt*30,dt*30)
      if(Math.abs(error)<.012)this.look=this.wantLook
      this.n=this.look
    }else if(this.mode==='free'){
      const c=this.eyeView
      c.ry-=axis*dt*1.43
      this.pace+=clamp(move*1.28-this.pace,-dt*5.06,dt*5.06)
      walk(c,dt*this.pace)
    }else if(this.mode==='reading')this.demo=Math.min(1,this.demo+dt/2.92)
    else if(this.mode==='exit'){
      // A leftward hold can be eighty degrees from the return. Give that
      // head turn time and match the original outward speed at the sill.
      this.timeOut+=24*dt
      const length=pivot-turnLimit
      const span=length+this.extra
      const departing=fromRest(this.timeOut,10)
      const u=clamp(departing/span,0,1)
      const c=Math.min(1.89,span/length)
      const blend=u+(c-1)*u*u*(u-1)
      this.n=Math.min(stage.outside,turnLimit+length*blend+Math.max(0,departing-span))
      if(this.n===stage.outside){
        this.director.returned=true
        this.reset();this.exit()
        this.canvas.focus({preventScroll:true})
        return
      }
    }
    if(this.wantsExit&&this.viewing)this.leave()
    this.controls.update(this.mode,this.aim(),h)
  }
  pose(shot){
    const {director,mode,n}=this
    const v=shot.woman
    const reg=director.sample(Math.max(inside,n))
    if(!this.initial){
      this.initial={d:v.d,p:v.p.toArray(),q:v.q.toArray(),base:director.sample(inside).indoor[7]}
    }
    let take=director.sample(n),hiding=false
    let actor=reg.indoor
    if(mode==='entry'){
      const w=ramp(n,stage.threshold,603)
      if(this.entry&&w<1){
        const {source,landing}=this.entry
        const offset=mixSample(source,landing,w)
        take.p=take.p.map((v,i)=>v+offset.p[i]-landing.p[i])
        const dq=new Quaternion().fromArray(landing.q).invert().multiply(new Quaternion().fromArray(take.q))
        take.q=new Quaternion().fromArray(offset.q).multiply(dq).normalize().toArray()
        for(const f of ['mm','focus','near','blur'])take[f]=Math.max(.039,take[f]+offset[f]-landing[f])
      }
      followDoor(take,this.aisle,n,actor[0])
      if(n<inside)actor=null
      else if((this.startTurn||this.offset)&&n<597){
        const facing=ramp(n,stage.threshold,591)
        const sign=this.initial.q[1]<0?-1:1
        const source=sign<0?this.initial.q.map(x=>-x):this.initial.q
        const bound=this.director.sample(591).indoor.slice(3,7)
        const heading=this.startTurn>.01?mixFace(source,bound,facing).toArray():actor.slice(3,7)
        const progress=(n-stage.threshold)/30
        const ease=smooth(progress)
        const begun=1-ramp(n,stage.threshold,576)
        actor=actor.slice()
        actor[2]-=this.offset*(1-ease)
        if(this.offset){
          const bend=progress*(1-progress)*(1-progress)
          const prior=clamp(this.fromSpeed,-1.15,1.15)*.415
          actor[2]-=bend*prior
          actor[7]+=Math.abs(this.offset)*ease*(1-ease)
          const lateral=(6*progress*(1-progress)*this.offset-prior*(1-progress)*(1-3*progress))*.8
          actor[8]=Math.hypot(actor[8],lateral,this.fromSpeed*begun)
        }
        actor.splice(3,4,...heading)
      }
    }else if(mode==='exit'&&n<=pivot){
      // Looking left needn't force the full rightward tour on the way out.
      // The same half-turn of the traveller leads both departures.
      const x=ramp(n,turnLimit,pivot)
      const actual=this.reverseStart
      const back=this.director.sample(turnLimit)
      const basis=mixFace(actual.q,back.q,x)
      const delta=new Quaternion().fromArray(back.q).invert().multiply(new Quaternion().fromArray(take.q))
      take.q=basis.multiply(delta).toArray()
      take.p=take.p.map((v,i)=>v+(actual.p[i]-back.p[i])*(1-x))
      for(const f of ['mm','focus','near','blur'])take[f]+=(actual[f]-back[f])*(1-x)
    }else if(mode==='look'){
      if(this.lean)take.q=new Quaternion().fromArray(take.q).multiply(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),this.lean)).toArray()
    }else if(mode==='free'){
      take=atEye(take,this.eyeView);hiding=true
    }else if(mode==='reading'){
      take={...this.selection.next};hiding=this.selection.before==='free'
    }
    if(this.transition){
      const {from,to,t}=this.transition,k=smooth(t)
      take=mixSample(from,to,k)
      const {returning,unseen,height,pitch,desk}=this.transition
      const through=returning?1-k:k
      take.p[1]+=(desk?Math.sin(Math.PI*through):bow(through))*height
      if(pitch)take.q=new Quaternion().fromArray(take.q).multiply(
        new Quaternion().setFromAxisAngle(new Vector3(1,0,0),pitch*bow(through))).normalize().toArray()
      hiding=unseen||!desk&&through>cross
    }
    if(actor){
      // Do not mutate Company.walkers[0].p, the mileage reference for
      // the rest of the party on the street.
      v.p=v.p.clone().fromArray(actor)
      v.q.fromArray(actor,3).normalize()
      v.v=new Vector3(0,0,-1).applyQuaternion(v.q)
      v.u=axis.clone()
      v.speed=actor[8]
      v.d=this.initial.d+actor[7]-this.initial.base
      v.steps=null;v.crossing=0;v.atelier=true
      v.hide=hiding
    }
    const exit=n>pivot
    const walk=actor?.[9]??0
    shot.atelier={time:exit?27.1+walk:walk,walk,exit,actor:!hiding,
      feature:this.focus?.id||'particles',demo:mode==='reading'?{id:this.focus.id,progress:this.demo}:null}
    shot.roomMark=mode==='exit'&&n<pivot?
      lerp(this.startAt,pivot,clamp(this.timeOut/(pivot-turnLimit+this.extra),0,1)):n
    shot.roomHold=mode==='look'&&!this.padKeys.size&&!this.held.size&&Math.abs(this.wantLook-this.look)<.15
    shot.roomDeparture=mode==='exit'?n:null
    this.current=take
    this.city.dataset.roomMode=mode
    return this.transition||mode==='reading'?levelRoom(take):take
  }
}
