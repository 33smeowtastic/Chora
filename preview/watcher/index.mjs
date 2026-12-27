/** 守望者 · hush A. The city's transport is the only driver. No independent
 * animation loop, audio device, microphone or internet resource is opened.
 * Times are seconds in the original performance. The hard cut is at 8.40,
 * the reverberation lasts to 10, then Chora's return continues on that clock. */
import {watchSize} from '../shots/portrait/watch.mjs'
const cut=8.40, duration=10
const hidden=()=>document.hidden
const step=(from,to,t)=>{
  const u=Math.max(0,Math.min(1,(t-from)/(to-from)))
  return u*u*(3-2*u)
}

// Match the approved player's sound-to-screen offset. Ignore old timestamps
// after sleep, when a newly resumed output device has not consumed a block.
function audible(c){
  const stamp=c.getOutputTimestamp?.()
  const delta=stamp?performance.now()-stamp.performanceTime:Infinity
  return stamp?.contextTime>0&&stamp.performanceTime>0&&Math.abs(delta)<110?
    Math.min(c.currentTime,stamp.contextTime+delta*.001+.011):c.currentTime
}

export class Watcher {
  constructor(root){
    this.root=root
    this.ready=false
    this.active=false
    this.audio=null
    this.quiet={matches:false}
  }
  // Carry the existing, unmodified performance mix through a flight, even
  // when a visitor takes over early and then flies back into town.
  async track(){
    if(!this.bed){
      this.bed=import('./hush-a.mjs').then(({makeApparition})=>makeApparition(this.quiet).sound())
        .catch(error=>{this.audioError=error;this.bed=null;return null})
    }
    return this.bed
  }
  // A WebGL context creation or resize can stall the first notice.
  // Reserve the detached viewport under the city loader. Do not build
  // the actor, run an animation or allocate its render passes here.
  reserve(){
    if(this.spare||this.gl)return
    const view=document.createElement('canvas')
    const gate=watchSize(innerWidth,innerHeight)
    view.width=gate.w;view.height=gate.h
    try{
      const gl=view.getContext('webgl2',{powerPreference:'low-power',alpha:false,
        depth:false,stencil:false,antialias:false,preserveDrawingBuffer:true})
      if(gl)this.spare=gl
    }catch{ /* Try again when an actual pilot reaches the boundary. */ }
  }
  prepare(){
    if(this.ready)return Promise.resolve(true)
    if(this.pending)return this.pending
    const job=this.job=new AbortController()
    this.error=null
    this.audioError=null
    this.pending=this.load(job.signal).catch(error=>{
      if(!job.signal.aborted){
        this.error=error
        this.release()
      }
      return false
    }).finally(()=>{if(this.job===job)this.pending=null})
    return this.pending
  }
  async load(signal){
    const {makeApparition}=await import('./hush-a.mjs')
    if(signal.aborted)return false
    const sheet=this.sheet=document.createElement('div')
    sheet.setAttribute('aria-hidden','true')
    sheet.hidden=true
    sheet.style.cssText='position:absolute;inset:0;background:#000;pointer-events:none'
    if(this.spare?.isContextLost())this.spare=null
    this.reserve()
    if(!this.spare)throw Error('守望者需要 WebGL 2')
    this.gl=this.spare
    this.spare=null
    const canvas=this.canvas=this.gl.canvas
    canvas.dataset.watcher='A'
    canvas.style.cssText='display:block;width:100%;height:100%'
    sheet.append(canvas)
    // The window onto the city is never reconfigured. This surface is kept
    // detached until the attempted crossing, and destroyed on leaving it.
    canvas.addEventListener('webglcontextlost',()=>{
      this.ready=false
      this.error=Error('守望者画布已释放')
      if(this.active)this.canvas.style.visibility='hidden'
      else this.release()
    },{signal})
    const scene=makeApparition(this.quiet)
    // Missing Web Audio support should still reveal the same scene. Muting
    // is handled separately by the city's gain and never silences preparation.
    const soundtrack=this.track()
    const [film,audio]=await Promise.all([scene.prepare(canvas,signal),soundtrack])
    if(signal.aborted)return false
    if(this.gl.isContextLost())throw Error('守望者画布已释放')
    this.film=film
    this.audio=audio
    this.ready=true
    return true
  }
  // Null output defaults to seekable capture. Explicit manual=false gives
  // silent visitors the same focus / visibility pauses as audible playback.
  // For capture, attach .audio after prepare() to the same timeline.
  start(destination=null,calm=false,manual=destination==null){
    if(!this.ready||this.gl.isContextLost())return false
    this.stop()
    this.quiet.matches=!!calm
    this.manual=manual
    this.destination=manual?null:destination
    this.active=true
    this.parked=false
    this.waking=false
    this.stalled=0
    this.clockSample=null
    this.stamp=0
    this.painted=-1
    this.root.prepend(this.sheet)
    this.sheet.hidden=false
    this.draw(0)
    if(manual)return true
    const life=this.life=new AbortController()
    const listen=(target,name,fn)=>target.addEventListener(name,fn,{signal:life.signal})
    const pause=()=>{
      if(this.parked)return
      this.parked=true
      this.silence(0)
    }
    const resume=()=>{
      if(!this.parked||hidden())return
      this.parked=false
      this.waking=true
    }
    // Background reasons can overlap. For example, becoming visible
    // alone cannot resume a window that has not regained focus.
    const reasons=new Set()
    const block=(key,held)=>{
      if(held)reasons.add(key)
      else reasons.delete(key)
      if(reasons.size)pause()
      else resume()
    }
    listen(document,'visibilitychange',()=>block('hidden',hidden()))
    for(const [target,off,on] of [[window,'pagehide','pageshow'],
       [window,'blur','focus'],[document,'freeze','resume']]){
      listen(target,off,()=>block(off,true))
      listen(target,on,()=>block(off,false))
    }
    if(hidden())block('hidden',true)
    else this.play(0)
    return true
  }
  play(offset){
    const c=this.destination?.context
    if(!this.audio||!c||c.state!=='running'||offset>=duration)return
    const source=c.createBufferSource(),fader=c.createGain()
    source.buffer=this.audio
    source.connect(fader).connect(this.destination)
    const at=c.currentTime+(offset>0?.013:.045)
    if(offset>0){
      fader.gain.setValueAtTime(0,at)
      fader.gain.linearRampToValueAtTime(1,at+.007)
    }
    source.onended=()=>{source.disconnect();fader.disconnect()}
    source.start(at,offset)
    this.zero=at-offset
    this.voice={source,fader}
  }
  silence(fade){
    const v=this.voice
    this.voice=null
    this.zero=null
    if(!v)return
    const {source,fader}=v,c=fader.context
    const now=c.currentTime
    if(fade&&c.state==='running'){
      const level=fader.gain.value
      fader.gain.cancelScheduledValues(now)
      fader.gain.setValueAtTime(level,now)
      fader.gain.linearRampToValueAtTime(0,now+fade)
      source.stop(now+fade)
    }else{
      source.stop()
      source.disconnect();fader.disconnect()
    }
  }
  // Do not cap elapsed time at the end of the buffer. The return titles
  // must keep moving even in a silent tab or with a sleeping audio device.
  time(elapsed,dt){
    const advance=Math.max(0,dt)
    if(!this.active||this.manual)return elapsed+advance
    if(this.parked||hidden())return elapsed
    const delta=this.waking?0:advance
    this.waking=false
    const c=this.destination?.context
    if(!c||!this.audio)return elapsed+delta
    // A few muted devices report running before their first hardware block.
    // Keep time if the device never starts and rejoin at the current sample.
    this.stalled=c.state==='running'&&c.currentTime===this.clockSample?this.stalled+delta:0
    this.clockSample=c.state==='running'?c.currentTime:null
    const rolling=c.state==='running'&&this.stalled<.28
    if(rolling&&this.zero==null&&elapsed<duration)this.play(elapsed)
    if(!rolling&&this.zero!=null)this.silence(0)
    this.stamp=this.zero==null?elapsed+delta:Math.max(elapsed,audible(c)-this.zero)
    return this.stamp
  }
  draw(t){
    if(!this.active||!this.ready||this.parked)return
    let sample=Math.min(cut,Math.max(0,t))
    if(this.quiet.matches){
      // Quiet mode keeps the original reduced aberration and blink, with a
      // black interval in place of the rush and a hold on the last gaze.
      const shutter=1-step(4.66,4.83,t)+step(5.36,5.65,t)
      this.canvas.style.opacity=String(shutter)
      if(t>=4.83&&t<5.36)return
      if(t>=7.48&&t<cut)sample=7.48
    }else if(this.canvas.style.opacity)this.canvas.style.opacity=''
    const w=innerWidth,h=innerHeight
    if(sample===this.painted&&this.w===w&&this.h===h)return
    this.w=w;this.h=h
    this.film.draw(sample,0,0,w,h)
    this.painted=sample
  }
  hide(){
    if(this.sheet)this.sheet.hidden=true
  }
  skip(){
    this.stop(.05)
    this.hide()
  }
  stop(fade=0){
    this.active=false
    this.life?.abort()
    this.life=null
    this.silence(fade)
    this.destination=null
  }
  release(){
    this.job?.abort()
    this.job=null
    this.pending=null
    this.stop()
    this.sheet?.remove()
    this.ready=false
    if(this.gl&&!this.gl.isContextLost())this.gl.getExtension('WEBGL_lose_context')?.loseContext()
    this.gl=this.sheet=this.canvas=this.film=this.audio=null
  }
}
