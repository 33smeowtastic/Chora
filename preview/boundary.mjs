import {restoreLedger,summon} from './archons.mjs'
import {Watcher} from './watcher/index.mjs'
import {waterLevel} from './waterline.mjs'
import {pairedHands} from './duet.mjs'
import {reading,speaking,advanceSpeech,leaveSpeech} from './shots/return/acoustics.mjs'
import {Currents} from './shots/return/current.mjs'
import {reprise,smooth,inscription,crossing,hush,impact,finish} from './shots/return/reprise.mjs'
export {waterLevel}

export const warnings=[
  '',
  '<span>哦，尊贵的客人，</span><span>为了您的人身安全，</span><span>穿越边界请搭乘电梯哦。</span>',
  '<span>警告：未识别到通行口令，</span><span>请遵守法则，自行返回。</span>',
  '<span>检测到边界异常。</span><span><strong class="ordinal" aria-label="待应答">······</strong> 号守望者，</span><span>请速往拦截。</span>'
]
export const translations=[
  '',
  'Dear guest, for your safety, please take the lift across the boundary.',
  'Warning. No Seal detected. Please observe the rules and turn back.',
  'Boundary breach detected. The Watcher ······, intercept immediately.'
]
export const names={
  void:'<b lang="el">ΚΕΝΩΜΑ</b><small>（Kenoma）</small><i>·</i> 无间',
  home:'<b lang="el">χώρα</b><small>（Chora）</small> <i>·</i> 培养皿'
}
export function decide(level,read,gap,dt,push,held=0,minimum=4.5){
 const age=level?read+Math.min(.063,Math.max(0,dt)):0
 if(gap>=16.48)return {level:0,read:0,cross:false,held:0,approaching:false}
 let next=level
 if(level===3&&gap>=2.61)next=2
 if(next===2&&gap>=5.88)next=1
 const acting=dt>0&&push===true
 const ready=age>=Math.max(4.5,minimum)-1e-8
 if(next===level&&acting){
   if(!level&&gap<16)next=1
   else if(level===1&&ready&&gap<5.53)next=2
   else if(level===2&&ready&&gap<2.26)next=3
 }
 // Near the last 26 mm, a single control tick can be longer than the
 // remaining flight. Ignore a stray tap there. Releasing always cancels it.
 const rising=acting&&next===3?held+Math.min(.063,dt):0
 const approaching=level===3&&ready&&rising>=.15-1e-8
 return {level:next,read:next===level?age:0,held:rising,approaching,cross:approaching&&gap<=0}
}
export class Boundary{
  constructor(amb,announce=()=>{},revealReady=()=>true){
    this.revealReady=revealReady
    this.amb=amb
    this.announce=announce
    this.root=document.getElementById('boundary')
    this.edict=document.getElementById('edict')
    this.currents=new Currents(this.root)
    this.panel=document.getElementById('first-light')
    this.inVoid=false;this.level=0;this.ticket=null
    this.tide=0
    this.vigil=new Watcher(this.root)
    this.skipButton=document.getElementById('exit-watch')
    this.skipButton.onclick=()=>this.skip()
    restoreLedger()
  }
  set(key,value){this.root.style.setProperty('--'+key,value)}
  step(k){
    // Altitude governs permission to cross. Only the high-water mark of
    // this visit can issue a line, ring a warning or request a serial.
    this.level=k
    if(k&&k<=(this.peak??0))return
    this.peak=this.written=k
    this.noticeAge=this.retreat=0
    this.crest=null
    if(k){
      this.amb.cue?.('sounder',k)
      if(!this.vigil.ready)this.prepare()
    }else{
      this.amb.cue?.('cancel')
      leaveSpeech(this.amb,true)
    }
    this.root.dataset.step=String(k)
    this.edict.innerHTML=warnings[k]
    if(k){
      const en=document.createElement('small')
      en.lang='en';en.textContent=translations[k]
      this.edict.append(en)
    }
    if(!k){
      this.vigil?.release()
      // If the crossing beat the reply, deliver the receipt after the
      // return, without ever making the visitor wait at the waterline.
      if(this.ticket!==this.late)this.ticket?.stop()
      this.ticket=null
      delete this.root.dataset.archon
    }
    if(k===3){
      // Resolve the Italian weight before either brief title fault.
      document.fonts?.load('700 16px "Manrope Clarity"').catch(()=>{})
      if(!this.ticket){
        const ticket=this.ticket={}
        ticket.stop=summon(value=>{
          ticket.value=value
          if(this.ticket===ticket){
            this.root.dataset.archon=value
            this.mark()
          }
          this.receipt()
        })
      }
      this.mark()
    }
  }
  receipt(){
    if(!this.late?.value||this.inVoid||this.level)return
    this.announce(this.late.value+' 号守望者已抵达 · The Watcher '+this.late.value+' has arrived',3100)
    this.late=null
  }
  mark(){
    const focus=this.edict.querySelector('.ordinal')
    if(focus&&this.ticket?.value){
      focus.removeAttribute('aria-label')
      focus.textContent=this.ticket.value
      const line=this.edict.querySelector('small[lang=en]')
      if(line)line.textContent=translations[3].replace('······',this.ticket.value)
      this.ticket.shown=performance.now()
    }
  }
  title(name){
    if(name===this.root.dataset.title)return
    this.root.dataset.title=name
  }
  // Reuse the native camera, gesture and opening type. All three methods
  // are no-ops on the first visit and for ordinary, non-story travel.
  replay(threshold){
    if(!this.inVoid||!this.returned||!this.reprise)return false
    this.opening=threshold
    threshold.elapsed=(this.reprise.lens-24)/24
    threshold.skip=0;threshold.dolly=0;threshold.interrupted=false
    return true
  }
  get actorAge(){
    if(this.inVoid&&this.returned&&this.opening&&this.reprise)return .033+this.reprise.local/24
  }
  inscribe(frontispiece,firstTitle,age,weight,shot){
    const stage=this.inVoid&&this.returned&&this.reprise
    if(!stage)return frontispiece(firstTitle?age:-1,weight,shot)
    if(stage.hold||!Number.isFinite(shot.headline))shot.headline=stage.hold?1:smooth(0,1.4,(stage.lens-24)/24)
    shot.headline*=stage.ink
    shot.scythe=stage.costume
    shot.interrupt=this.calm||this.skipped?null:stage
    // The approved release blends the two adjacent poses at fractional
    // marks. Keep the first lift of the fingers at N6918, after the blade.
    if(stage.local>=132&&stage.local<149&&shot.prelude&&shot.woman&&shot.man){
      const f=Math.floor(stage.local),u=stage.local-f
      const contact=i=>pairedHands({woman:shot.woman,man:shot.man},.033+i/24,weight).prelude.reach
      shot.prelude.reach=contact(f)*(1-u)+contact(f+1)*u
    }
    this.wording??=inscription(this.panel)
    this.wording(stage)
    frontispiece(Math.max(0,age),weight,shot)
  }
  clear(){
    if(this.inVoid||this.root.hidden)return
    this.heldRise=0;this.read=0;this.step(0);this.root.hidden=true;this.receipt()
    delete this.root.dataset.take
    this.tide=0
    delete this.root.dataset.gap
    this.currents.clear()
    this.set('well-ink',0);this.set('line',1)
    this.edict.style.opacity=''
    this.amb.boundary(0,false)
  }
  prepare(){
    return this.vigil.prepare()
  }
  leave(){
    if(this.inVoid)return
    leaveSpeech(this.amb)
    this.vigil.release()
    this.clear()
  }
  approach(eye,clock,dt,calm,push,flight,cam){
    const surface=waterLevel(eye,clock)
    const gap=surface-eye.y
    if(this.peak){
      // Measure departure from the actual eye's highest point. Waves
      // passing a stationary listener cannot issue or dismiss a message.
      this.crest=Math.max(this.crest??eye.y,eye.y)
      this.retreat=Math.max(this.retreat,this.crest-eye.y)
      this.noticeAge+=Math.min(.063,Math.max(0,dt))
    }
    advanceSpeech(this.amb,dt,this.retreat)
    const minimum=speaking(this.amb)?Infinity:reading[this.level]
    const next=decide(this.level,this.read??0,gap,dt,push,this.heldRise??0,minimum)
    if(next.level&&next.level!==this.level&&next.level<=this.peak){
      // A band already cleared on the way up carries its reading time.
      // Turning back does not impose several silent waits. The highest
      // band still observes the full original minimum and active push.
      next.read=next.level<this.peak?reading[next.level]:this.noticeAge
    }
    if(flight){
      // Spread the last metres over the remaining words. This only limits
      // positive velocity commanded by the player. No position is advanced.
      const left=reading[next.level]-next.read,depth=32-eye.y
      const target=[0,5.46,2.20,-.018][next.level]
      flight.noticeSpeed=left>.09&&depth<9.72?Math.max(.075,(depth-target)/left):Infinity
    }
    this.read=next.read;this.heldRise=next.held
    if(!next.level){this.clear();return false}
    this.root.hidden=false
    this.root.dataset.gap=gap.toFixed(3)
    this.step(next.level)
    this.crest??=eye.y
    // A start near the crest still has to read each notice in sequence.
    // Clamp the pilot as well as the drawn sample, or the pilot can pass
    // above the wave before the camera has permission to do so.
    if(gap<.026&&!next.approaching){
      eye.y=surface-.026
      if(flight)flight.eye.y=Math.min(flight.eye.y,eye.y)
    }
    const f=smooth(10.,.04,gap)
    if(gap<9.98)this.tide+=dt*(.68+.51*f)
    const beat=calm?.58:Math.pow(.5-.5*Math.cos(this.tide*2*Math.PI),2)
    const fall=smooth(10.,9.19,gap)
    if(cam&&this.level===3&&!calm)this.currents.prepare()
    const {ink,line}=this.currents.approach(eye,this.level===3&&!calm?cam:null,
      Math.max(next.approaching?0:.026,gap),this.read,push,dt)
    const visible=1-smooth(.18,3.87,this.retreat)
    if(!visible&&this.written){
      this.written=0
      this.edict.innerHTML=''
      this.root.dataset.step='0'
    }
    this.edict.style.opacity=String(visible*(this.written===1?smooth(0,.25,this.noticeAge+dt):1))
    this.set('line',line*(this.written>1?smooth(0,.25,this.noticeAge+dt*.5):1))
    this.set('night',fall*(.552+.448*f))
    this.set('fire',fall*(.183+.817*f)*(.284+.713*beat)*(1-ink))
    this.set('well-ink',ink)
    this.set('veil',0)
    // Duck on the first line, not at the later change of lighting.
    // Pressure tracks the swimmer and relaxes if they come back down.
    const wash=.345+.272*smooth(15.8,5.53,gap)+.228*smooth(5.53,2.26,gap)+.155*smooth(2.26,0,gap)
    // At the edge of the field both the spectral veil and the pressure
    // recede. A stationary pilot retains the location's acoustics.
    const ebb=smooth(16.48,14.6,gap)
    this.lastBeat=beat
    const entry=this.peak===1?smooth(0,.57,this.noticeAge+dt):1
    this.amb.boundary(wash*ebb*entry,false,undefined,beat,this.tide)
    this.amb.sounding?.siren?.(fall*(.37+.63*f),beat,this.tide,ink)
    return next.cross
  }
  seize(calm){
    this.late?.stop()
    this.late=this.ticket&&(!this.ticket.shown||performance.now()-this.ticket.shown<624)?this.ticket:null
    this.inVoid=true;this.returned=false;this.calm=calm
    this.edict.replaceChildren();this.root.dataset.step='eye'
    this.set('night',0);this.set('fire',0);this.set('veil',0)
    this.amb.cue?.('cancel')
    // Carry the filtered city through the data layers and any cold start.
    this.amb.boundary(1,false,undefined,this.lastBeat??0,this.tide)
    this.reprise=null;this.opening=null
    this.skipped=false;this.elapsed=0;this.waited=0
    this.lead=this.currents.pose?(hush-crossing)/24:0
    this.skipButton.hidden=false
    this.skipButton.classList.toggle('subtle',!matchMedia('(pointer:coarse)').matches)
    this.waiting=true
    if(!this.vigil.ready&&!this.vigil.error)this.prepare()
    this.paint()
  }
  begin(){
    // The A cut runs on the same master bus as the two realms. Never
    // create a new AudioContext when sound is off.
    if(!this.vigil.ready)return false
    // The impacts in Hush A crest 16 dB above the street. Trim the
    // whole cue by 4.5 dB, preserving the original attack and release.
    const master=this.amb.quiet?null:(this.amb.effects??this.amb.master)
    if(master&&master!==this.destination){
      this.warningBus?.disconnect()
      this.destination=master
      this.warningBus=master.context.createGain()
      this.warningBus.gain.value=Math.pow(10,-4.5/20)
      this.warningBus.connect(master)
    }
    const out=master?this.warningBus:null
    if(!this.vigil.start(out,this.calm,false))return false
    this.amb.boundary(1,true)
    this.root.dataset.take='hush-a'
    return true
  }
  skip(){
    if(!this.inVoid||this.elapsed>=impact)return
    if(this.waiting||!this.vigil.active)this.amb.boundary(1,true)
    this.skipped=true;this.waiting=false;this.lead=0
    this.vigil.skip()
    this.elapsed=impact
    this.paint()
  }
  paint(){
    const t=this.elapsed
    const n=hush+24*(t-this.lead)
    const previous=this.reprise?.sound
    // If a failed or late load misses the leading edge, omit that whole
    // interruption. Never show a red title over an unavailable costume.
    const state=this.reprise=reprise(n,this.calm||this.skipped,()=>this.canShow??=this.revealReady())
    if(!state?.onset)this.canShow=undefined
    // Submit the real scene before starting the click. A first-use draw can
    // take longer than an audio block. Never fire a superseded exposure.
    if(state?.sound&&state.sound!==previous)queueMicrotask(()=>{
      if(this.reprise?.flash===state.flash)this.amb.cue?.('break',state.flash)
    })
    this.set('cover',state?.black??0)
    if(state){
      this.vigil.hide();this.skipButton.hidden=true
      this.title(state.truth?'void':'home')
    }else if(this.vigil.active)this.vigil.draw(t)
    // At crossing the nine layers carry through the first Watcher frames.
    // Only the actual impact closes the eye.
    if(this.currents.pose)this.currents.paint(n)
    this.set('well-ink',this.waiting&&this.currents.pose?1:0)
    this.root.dataset.elapsed=t.toFixed(4)
  }
  tick(dt,home){
    let step=Math.max(0,Math.min(.18,dt))
    if(this.waiting){
      if(this.lead>0){
        const advance=Math.min(this.lead,step)
        this.lead-=advance;step-=advance
        if(this.lead>1e-8){this.paint();return true}
        this.lead=0
      }
      this.waited+=step
      if(this.begin()){this.waiting=false;step=0}
      else if(!this.vigil.error&&this.waited<3)return true
      else this.waiting=false
    }
    if(!this.skipped&&!this.vigil.active){
      this.root.dataset.take='missing'
      this.skip()
    }
    // Audio leads through impact. A slow first city draw must not spend the
    // wake-up, any flash or the hand release while the screen is black.
    // Keep the same pace on time. Pausing or hiding still stops both clocks.
    const heard=this.vigil.time(this.elapsed,step)
    this.elapsed=this.reprise?Math.min(heard,this.elapsed+Math.min(step,.063))
      :Math.min(heard,impact+.041)
    this.amb.boundary(1-smooth(impact,9.85,this.elapsed),false,this.elapsed)
    this.paint()
    if(!this.returned&&this.reprise){
      this.returned=true
      this.retireCurrents=true
      home()
    }else if(this.retireCurrents){
      // Release the hidden data layers after the first closed-eye frame,
      // so their WebGL context never delays a visible scene or input.
      this.retireCurrents=false
      this.currents.clear()
    }
    if(this.elapsed<finish-1e-8)return true
    // Hand the exact lens and stance to the street. Nothing masks a
    // discontinuity here. The map and controls are already live at rest.
    this.opening?.resumeFrom(this.reprise)
    this.opening=null;this.wording?.(null);this.reprise=null
    this.title('');this.inVoid=false
    this.set('cover',0);this.clear();delete this.root.dataset.elapsed
    return false
  }
}
