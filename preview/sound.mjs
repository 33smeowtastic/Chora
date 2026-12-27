import {Gate} from './transit.mjs'
import {axis as readerAxis} from './shots/crossing/reader.mjs'
import {Sounding} from './shots/return/resonance.mjs'
import {pressureClips,spoken,tread,pulse} from './shots/return/acoustics.mjs'
import {between,vec} from './city.mjs'
import {strike,bellSeat} from './landing-bell.mjs'
import {Lullaby,Boundary,atVat,conserve,soundBytes} from './lullaby.mjs'

const atmos=['deep','market','clock','vat','lift','canopy']
const extra=new Map(pressureClips.map(k=>[k,new URL('./score/close/'+k+'.mp3',import.meta.url)]))
for(const [i,src]of spoken.entries())if(src)extra.set('line-'+(i+1),new URL(src,import.meta.url))
const ones=['arrival','door-close','door-open','mirror',...['wood','stone'].flatMap(k=>[1,2,3,4].map(n=>'step-'+k+'-'+n))]
// A cold start can put the first heel on the track before the long loops
// finish decoding. Keep each file in one queue, even on a metered connection.
const rails=pressureClips.filter(name=>name.startsWith('rail-'))
const lines=spoken.map((_,i)=>'line-'+(i+1))
const clips=[...new Set([...rails,'step-wood-1','step-stone-1',...lines,...atmos,...ones,...extra.keys()])]
function sole(buffers,floor,index){
  const prefix=floor==='rail'?'rail-':'step-'+floor+'-'
  // Same heel, opposite heel, then the other walker. Never switch surface.
  for(const mask of [0,1,2,3]){
    const key=prefix+((index^mask)+1)
    if(buffers[key])return key
  }
}
const inside=(d,a,b,width=7)=>between(d,a-width,a)-between(d,b,b+width)
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi))
const top=Gate.exit, water=Gate.cross, crest=1.52
const doorStart=Gate.cage+.106, doorEnd=Gate.rise-.163
const full=.82
const volumeKey=channel=>'chora.volume.'+channel
function storedVolume(channel){
  try{
    const raw=localStorage.getItem(volumeKey(channel))
    if(raw?.trim()&&Number.isFinite(+raw))return clamp(Math.round(+raw),0,100)
  }catch{} // Private or blocked storage still has in-memory settings.
  return 100
}
// The mix is calibrated at 100%. Apply user trims after the spatial sends
// and the room compressor. Turning one slider never ducks the other one.
function slide(c,param,to){
  const now=c.currentTime
  if(param.cancelAndHoldAtTime)param.cancelAndHoldAtTime(now)
  else{
    const held=param.value
    param.cancelScheduledValues(now)
    param.setValueAtTime(held,now)
  }
  if(c.state==='running')param.linearRampToValueAtTime(to,now+.026)
  else param.setValueAtTime(to,now)
}

// Integrate the same nonuniform clock as journey.mjs, once per sound device.
// The independent clock also works for a caller supplying pure survey seconds.
function liftClock(rate){
  const start=48,n=1536,ds=(top-start)/n,seconds=new Float64Array(n+1)
  for(let i=n-1;i>=0;i--){
    const speed=clamp(rate(start+(i+.5)*ds),.03,4)
    seconds[i]=seconds[i+1]+ds/speed
  }
  function from(t){
    if(t<=start)return seconds[0]+start-t
    if(t>=top)return top-t
    const k=(t-start)/ds,i=Math.min(n-1,Math.floor(k))
    return seconds[i]+(k-i)*(seconds[i+1]-seconds[i])
  }
  const crestTime=from(water)
  return t=>from(t)-crestTime
}

// Blender coordinates, metres. Camera right and the back of the listener
// rotate together through a climb, free look, reversal or ceiling traverse.
function bearing(cam,point){
  const delta=point.sub(cam.p),range=Math.max(.95,delta.length())
  const pan=delta.dot(vec([1,0,0]).applyQuaternion(cam.q))/range
  const rear=Math.max(0,delta.dot(vec([0,-1,0]).applyQuaternion(cam.q))/range)
  return {range,pan,rear}
}
function field(shot,d,time,still,motion=0,rest=0){
  const {cam,height,open,woman}=shot
  const t=time??0
  // The door latches before the travelling lens reaches its clear panel.
  // Muffle the panorama only as the listener crosses the shell in either direction.
  const distance=Math.hypot(cam.p.x+45.2,cam.p.z+23.63)
  const cabin=between(t,60.91,64.21),closed=(1-open)*(1-between(distance,1.325,2.151))
  const sky=between(t,water-.219,water+.94)
  const rim=inside(t,water-.174,water+.206,.55)
  const load=still?0:Math.sqrt(clamp(Math.abs(motion)/7.98,0,1))
  const shade=inside(d,18.38,44.38)
  const gravity=vec([0,0,1]).applyQuaternion(woman.q).y
  const sheer=1-gravity*gravity
  const skywalk=inside(d,78,106,10)
  // A branch address spans the approach and the way out. Keep the opening
  // audible from both doors, damping the ravine only *inside* the room.
  const hall=shot.room==='hall'?inside(d,47.21,51.73,1.31):0
  const cellar=atVat(shot,shot.room==='vat'?inside(d,134.61,137.34,3.65):0)
  const room=Math.max(hall,cellar)
  const air=(.429-.151*shade+.067*sheer+.039*skywalk+.038*(shot.gravity??0))*(1-.53*room)
  const local=(gain,point,width,reach,extra={})=>{
    const {pan,range,rear}=bearing(cam,vec(point))
    const falloff=1/Math.hypot(1,range/reach)
    return {level:gain*falloff*(1-.118*rear),pan:width*pan,
      cut:Math.max(1700,15750-7880*rear-6120*between(range,2.5,18)),...extra}
  }
  // Blend levels at fixed bearings. Moving a single sound source from the
  // wall through the ceiling would make it pass through the listener's head.
  const together=rows=>{
    let power=0,pan=0,cut=0
    for(const a of rows){
      const w=a.level*a.level
      power+=w;pan+=a.pan*w;cut+=a.cut*w
    }
    return power?{level:Math.sqrt(power),pan:pan/power,cut:cut/power}:{level:0,pan:0,cut:12000}
  }
  const first=inside(d,49.3,67,10),press=inside(d,71,80,10),span=inside(d,88,105.2,11)
  const axis=clamp(cam.p.x,-4.49,14.23)
  const waterWall=local(1,[5,-9,32],.128,30)
  const quay=d>158?d-186.643084:d
  // The centre plates of the paired counterweights are .945 m below
  // their beam. Every metre paid out moves them a metre the other way.
  const bank=sign=>{
    const x=local(.254*load,[-48.27,25.48+sign*1.431,32.56-height],.86,4.6)
    x.level*=1-between(Math.abs(cam.p.y-32.56+height),.45,6.43)
    return x
  }
  return {
    deep:{level:air*(1-sky)*(1-.19*cabin-.37*closed)*(1-.054*rest),
      pan:waterWall.pan,cut:14500-11300*closed-1830*rim-8700*room},
    market:local((.658+.04*rest)*shade*(1-hall),[-15.4,clamp(1.1-cam.p.z,19.45,41.72),3.95],.48,10),
    clock:together([
      local(.526*first*(1-.87*hall),[-14.35,57.62,7.18],.54,13),
      local(.552*hall,[-15.84,50.44,4.15],.64,5.6),
      local(.384*press,[-14.55,52.54,15.1],.56,11),
      local(.298*span,[axis,40.53,17.96],.57,7.2),
      local(.24*span,[4.45,47.1,14.56],.44,8.3)
    ]),
    vat:together([
      local(.586*inside(d,108,131,13)*(1-cellar),[23.65,39.32,4.6],.49,13),
      local(.485*cellar,[23.809,43.332,.17],.55,6.4)
    ]),
    lift:local(((.152*inside(quay,-4,3,9)+.042*cabin)*(1-.71*closed)+.497*load)*(1-sky),
      [-47.51,25.17,1.314+height],.332,8.5,
      {rate:.641+(motion<0?.326:.452)*load,cut:4720+8080*load-3740*rim,
        banks:[bank(-1),bank(1)]}),
    // The cabin becomes quiet above the surface. Leave dry air in the
    // gap between the arrival chime and the guest opening the doors.
    canopy:{level:sky*(.032+.068*between(t,water+.48,water+1.64))}
  }
}

// Isolated, short pieces of the existing OGG loops. All have lead-in
// before impact and a shaped release. [clip,offset,hold,release,highpass,rate]
const fragments={
  // A short tooth and its housing, cut from sounds already in the lift's bank.
  pin:['break-1',.032,.024,.017,570,1],
  spring:['break-2',.139,.023,.018,570,1],
  hub:['door-open',.402,.070,.082,460,1.66],
  pawl:['door-close',1.182,.118,.062,355,1.05],
  rim:['door-open',.921,.098,.055,218,.93],
  chain:['clock',5.599,.199,.079,665,.914],
  foil:['clock',14.595,.189,.071,742,1.09],
  bearing:['clock',9.035,.135,.042,377,1.047],
  paper:['market',5.033,.235,.117,1159,.893],
  cup:['market',1.425,.338,.165,604,.903],
  gauge:['market',13.536,.321,.119,534,1.131],
  tap:['market',9.006,.131,.068,473,.903],
  bead:['vat',14.431,.379,.125,616,.892],
  drain:['vat',7.746,.486,.137,541,1.045],
  seep:['deep',17.309,.359,.161,427,1.16],
  spar:['deep',25.006,.454,.27,376,.919],
  spool:['lift',6.382,.437,.134,328,1.094],
  bell:['arrival',.018,.47,.186,519,1.751]
}
// Independent shop and bridge emitters. Each record is anchored at a visible
// mechanism, package, or water outlet. Some can be heard across the ravine.
const anchors=[
  [[2.42,4.33,4.85],7.7,.329,['chain','spool','spar']],
  [[-11.71,2.2,2.77],10.6,.316,['bearing','foil','rim']],
  [[8.91,-1.25,4.91],7.7,.329,['drain','seep','bead']],
  [[-15,19.41,3.18],5.1,.277,['bearing','foil']],
  [[-14.338,23.342,2.704],4.3,.213,['paper','tap']],
  [[-15.04,24.89,3.16],4.8,.245,['gauge','cup']],
  [[-14.079,38.827,2.44],4.8,.234,['cup','paper','tap']],
  [[-15.84,50.44,4.15],4.9,.316,['bearing','foil','tap']],
  [[-18.74,51.36,3.92],4.3,.242,['paper','foil','paper']],
  [[-14.35,57.62,7.18],7.6,.362,['chain','spool','bearing']],
  [[-14.55,52.54,15.1],8.5,.397,['paper','chain','tap']],
  [[-4.49,40.53,17.96],8.8,.312,['rim','bearing','tap']],
  [[4.45,47.1,14.56],7.5,.333,['tap','spool','gauge']],
  [[11.11,40.53,17.96],7.6,.292,['bearing','rim','foil']],
  [[23.65,39.32,4.6],9.5,.267,['drain','foil','bead']],
  [[23.809,43.332,.17],5.4,.212,['cup','bead','seep']],
  [[13.9,22.88,-1.7],11.5,.257,['seep','spar','drain']]
]
const collars=[3.71,7.42,11.13,14.84,18.55,22.26,25.97,30.11,31.219]
const shoes=[.251,2.378]
// Only the local embedded tree borrows this input. The two environments share
// a sample clock and one fade, even when the walk stops drawing behind the tree.
class Landing {
  constructor(c,volume){
    this.clock=c
    this.volume=volume
    this.input=c.createGain()
    this.input.gain.value=0
    this.input.connect(c.destination)
    this.air=c.createGain()
    this.air.gain.value=.72*this.volume.effects/100
    this.air.connect(this.input)
    this.upper=false
  }
  music(media){
    this.media=media
    this.song=this.clock.createGain()
    this.song.gain.value=.012
    // Keep the player's volume control independent of both the opening
    // phrase and the crossing. A drag must not restart either envelope.
    this.songLevel=this.clock.createGain()
    this.songLevel.gain.value=this.volume.music/100
    this.song.connect(this.songLevel)
    this.songLevel.connect(this.input)
    return this.song
  }
  adjust(channel){
    if(channel==='effects')slide(this.clock,this.air.gain,.72*this.volume.effects/100)
    else if(this.songLevel)slide(this.clock,this.songLevel.gain,this.volume.music/100)
  }
  // The first attack of the tree's own recording is 3.14 s into the file,
  // well after the wind has crossed over. Let just that note grow out of the
  // air. Resume by media time and hold its level when turning back early.
  prelude(open){
    if(!this.song)return
    const now=this.clock.currentTime,g=this.song.gain,held=g.value
    g.cancelScheduledValues(now)
    g.setValueAtTime(held,now)
    if(!open)return
    const at=this.media.currentTime||0
    const level=t=>.012+.988*between(t,3.07,6.97)
    g.linearRampToValueAtTime(level(at+.15),now+.15)
    for(let i=0;i<=39;i++){
      const t=3.07+i*.1
      if(t>at+.15)g.linearRampToValueAtTime(level(t),now+t-at)
    }
  }
  // The iframe normally closes both sources on departure. Keep them alive
  // until their fade has finished, including a fast departure and re-entry.
  hold(phase,close){
    if(!close){this.close=null;return false}
    if(phase==='departing'||phase==='docked'||phase==='arriving'){
      if(this.upper||this.moving){this.close=close;return true}
    }
    return false
  }
  release(){
    const close=this.close
    this.close=null
    close?.()
  }
  mute(){
    clearTimeout(this.timer)
    this.upper=this.moving=false
    this.prelude(false)
    const now=this.clock.currentTime,g=this.input.gain
    g.cancelScheduledValues(now)
    g.setValueAtTime(0,now)
    this.release()
  }
  cross(city,upper,retire){
    if(upper===this.upper)return upper||this.moving
    clearTimeout(this.timer)
    this.upper=upper;this.moving=true
    this.prelude(upper)
    const now=this.clock.currentTime,tree=this.input.gain
    const a=city.value/full,b=tree.value,r=Math.hypot(a,b)
    const end=upper?Math.PI/2:0,start=r>1e-5?Math.atan2(b,a):end
    // On the way back the doors move for about four seconds before the
    // cabin descends. Keep the upper music alive across that whole motion.
    const seconds=upper?2.6:4.6
    for(const gain of [city,tree]){
      const held=gain.value
      gain.cancelScheduledValues(now)
      gain.setValueAtTime(held,now)
    }
    // Equal power, eased at both ends. Use short connected ramps so a return
    // during the first second can turn back from the actual audible levels.
    for(let i=1;i<=48;i++){
      const x=i/48,ease=x*x*(3-2*x),angle=start+(end-start)*ease
      const radius=r+(1-r)*ease,at=now+seconds*x
      city.linearRampToValueAtTime(upper&&i===48?0:full*radius*Math.cos(angle),at)
      tree.linearRampToValueAtTime(radius*Math.sin(angle),at)
    }
    const done=()=>{
      const left=now+seconds-this.clock.currentTime
      if(left>0){this.timer=setTimeout(done,Math.max(24,1000*left));return}
      this.moving=false
      if(upper)retire()
      else this.release()
    }
    this.timer=setTimeout(done,1000*seconds)
    return true
  }
}

export class Ambience {
  constructor({sharedClock=false,travelRate=()=>1}={}){
    this.remaining=liftClock(travelRate)
    this.volume={music:storedVolume('music'),effects:storedVolume('effects')}
    this.buffers={};this.buses={};this.steps=[];this.voices=new Set()
    this.quiet=false;this.active=true;this.context=null
    this.engaged=false;this.shared=sharedClock
    this.failures=0;this.retryAt=0
    this.pageHidden=false;this.frozen=false;this.handed=false;this.ashore=false;this.silent=false
    this.cooldown=Array(6).fill(-1);this.bell=-10
    document.addEventListener('visibilitychange',()=>this.listen())
    window.addEventListener('online',()=>{
      this.retryAt=0
      if(this.canLoad)this.start(true).catch(()=>{})
      else if(this.score)this.score.retryAt=0
    })
    for(const [target,key,off,on] of [[window,'pageHidden','pagehide','pageshow'],[document,'frozen','freeze','resume']]){
      target.addEventListener(off,()=>{this[key]=true;this.listen()})
      target.addEventListener(on,()=>{this[key]=false;this.listen()})
    }
  }

  setVolume(channel,percent){
    if(channel!=='music'&&channel!=='effects'||!Number.isFinite(+percent))return
    const value=clamp(Math.round(+percent),0,100)
    if(value===this.volume[channel])return value
    this.volume[channel]=value
    try{localStorage.setItem(volumeKey(channel),String(value))}catch{}
    const c=this.context,level=value/100
    if(c){
      if(channel==='music')slide(c,this.music.gain,level)
      else{
        if(!value)this.silenceReader()
        slide(c,this.effects.gain,level)
        slide(c,this.roomEffects.gain,level)
        slide(c,this.controls.gain,.65*full*level)
      }
      this.bank?.adjust(channel)
    }
    return value
  }

  releaseLanding(){
    this.observer?.disconnect()
    this.approach?.disconnect()
    this.observer=this.approach=null
    if(!this.bank&&!this.ashore&&!this.handed&&!this.silent)return
    this.bank?.mute()
    this.bank?.input.disconnect()
    this.bank=null
    this.ashore=this.handed=this.silent=false
    this.listen()
  }
  landing(){
    this.releaseLanding()
    return this.bank=new Landing(this.context,this.volume)
  }

  // Keep the canopy while the embedded tree is waiting for a gesture or a
  // slow audio load. Start the handoff only when it actually starts playing.
  watch(frame){
    this.observer?.disconnect()
    this.approach?.disconnect()
    const doc=frame.contentDocument
    const tree=doc?.querySelector('.experience'),button=doc?.querySelector('.audio-toggle'),scene=doc?.querySelector('#scene')
    if(!tree||!button)return
    // The only impact is the moving hull touching the lake. An orbit or
    // viewport change on the opposite bank must never cue a splash.
    let previous
    const sync=()=>{
      const phase=tree.dataset.liftState
      const muted=button.getAttribute('aria-pressed')==='false'
      if(previous!==phase){
        previous=phase
      }
      // A return from a branch can take several seconds just to face the lift.
      // Keep the shared graph until the observer actually hands back the view.
      const returning=phase==='departing'&&this.ashore
      const ashore=phase==='explore'||returning
      const silent=(ashore||phase==='departing')&&muted
      const hand=silent||ashore&&(tree.classList.contains('audio-playing')||returning&&this.bank?.upper===true)
      if(ashore===this.ashore&&hand===this.handed&&silent===this.silent)return
      this.silent=silent
      if(silent)this.hush()
      this.ashore=ashore;this.handed=hand
      this.listen()
    }
    this.observer=new MutationObserver(sync)
    this.observer.observe(tree,{attributeFilter:['class','data-lift-state']})
    this.observer.observe(button,{attributeFilter:['aria-pressed']})
    sync()
  }
  // The preview owns the foreground while its own sound is on. This
  // fader is independent of the user's mute and of either world bus.
  film(playing){
    this.showingFilm=!!playing
    if(!this.presentation)return
    const level=this.presentation.gain,now=this.context.currentTime
    level.cancelScheduledValues(now)
    level.setTargetAtTime(playing?0:1,now,playing?.023:.16)
  }
  get paused(){return this.quiet||!this.active||document.hidden||this.pageHidden||this.frozen||this.silent}
  get canLoad(){return this.engaged&&!this.paused&&!this.handed&&!this.ashore}
  recover(){
    if(this.canLoad&&this.context?.state==='running')this.start().catch(()=>{})
  }
  listen(){
    const c=this.context
    if(!c)return
    clearTimeout(this.rest)
    const now=c.currentTime,level=this.master.gain,current=level.value
    if(this.engaged&&!this.canLoad)this.rejoin=true
    if(this.paused||this.handed)this.silenceReader()
    if(this.paused||!this.engaged){
      level.cancelScheduledValues(now)
      this.bank?.mute()
      // A mute is a gain change. A page going away is a clock change.
      if(!this.shared||document.hidden||this.pageHidden||this.frozen){
        level.setValueAtTime(0,now)
        c.suspend().catch(()=>{})
      }else{
        level.setValueAtTime(current,now)
        level.linearRampToValueAtTime(0,now+.009)
      }
      return
    }
    const mixing=this.bank?.cross(level,this.handed,()=>this.hush())
    if(!mixing)level.cancelScheduledValues(now)
    if(this.handed){
      if(mixing)return
      // Fallback for a tree with an independent audio device.
      level.setTargetAtTime(0,now,.116)
      const retire=()=>{
        if(!this.handed)return
        const tail=now+1-c.currentTime
        if(tail>.002){
          this.rest=setTimeout(retire,Math.max(24,1000*tail))
          return
        }
        this.hush()
        level.setValueAtTime(0,c.currentTime)
        if(!this.shared)c.suspend().catch(()=>{})
      }
      this.rest=setTimeout(retire,1000)
      return
    }
    if(!mixing){
      if(c.state!=='running')level.setValueAtTime(0,now)
      const waiting=this.ashore&&!this.bank
      level.setTargetAtTime(waiting?.48:full,now,waiting?.34:.045)
    }
    c.resume().then(()=>{
      if(this.rejoin&&this.canLoad){
        this.rejoin=false
        this.recover()
      }
    }).catch(()=>{})
  }
  // Set up one silent graph in parallel with the city download. Fetch no
  // sound clips and connect no sources until the first trusted interaction.
  prime(){
    const Context=window.AudioContext||window.webkitAudioContext
    if(!this.context&&Context){
      let c
      try{c=new Context({sampleRate:48000,latencyHint:'interactive'})}
      catch(e){
        if(e.name!=='NotSupportedError'&&e.name!=='RangeError')throw e
        c=new Context({latencyHint:'interactive'})
      }
      this.context=c
      const master=this.master=c.createGain()
      const presentation=this.presentation=c.createGain()
      presentation.gain.value=this.showingFilm?0:1
      master.gain.value=0;master.connect(presentation).connect(c.destination)
      const compression=this.compression=c.createDynamicsCompressor()
      compression.threshold.value=-14;compression.ratio.value=4
      const low=()=>{const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=19000;f.Q.value=-2.7;return f}
      const [a,b]=this.pressureFilters=[low(),low()]
      const plenum=this.plenum=c.createBiquadFilter(),shell=this.shell=c.createBiquadFilter()
      plenum.type='highshelf';plenum.frequency.value=647;plenum.gain.value=0
      shell.type='lowshelf';shell.frequency.value=228;shell.gain.value=0
      const edge=this.edge=new Boundary(c,master)
      // The ceiling lowpass simulates the room, not the score. Keep the
      // inverted arrangement's treble and share only the last pressure stage.
      const curtains=this.curtains=c.createGain()
      curtains.gain.value=this.reading?.55:1
      const room=this.roomEffects=c.createGain(),dry=this.effects=c.createGain(),music=this.music=c.createGain()
      room.gain.value=dry.gain.value=this.volume.effects/100
      music.gain.value=this.volume.music/100
      compression.connect(a).connect(b).connect(plenum).connect(shell).connect(curtains).connect(room).connect(edge.input)
      dry.connect(master)
      music.connect(edge.input)
      const bed=this.bed=c.createGain()
      bed.connect(compression)
      this.score=new Lullaby(c,music,bed.gain,()=>this.canLoad)
      this.sounding=new Sounding(c,dry)
      // Return a little of the water and cable sound through two cavities.
      // These paths have no feedback. The 18 and 34 metre round trips reach
      // opposite ears. An empty street can never start a synthetic bass note.
      this.depth=c.createGain();this.depth.gain.value=0
      this.depth.connect(bed)
      this.echo=c.createGain()
      for(const [f,q,t,p] of [[81,1.14,.052,-.59],[164,1.53,.098,.58]]){
        const sub=c.createBiquadFilter(),delay=c.createDelay(.14),ear=c.createStereoPanner()
        sub.type='bandpass';sub.frequency.value=f;sub.Q.value=q
        delay.delayTime.value=t;ear.pan.value=p
        this.echo.connect(sub).connect(delay).connect(ear).connect(this.depth)
      }
      const controls=this.controls=c.createGain()
      controls.gain.value=.65*full*this.volume.effects/100;controls.connect(c.destination)
      const fx=this.fx=c.createGain()
      fx.gain.value=.65;fx.connect(compression)
    }
  }
  async start(force=false){
    if(this.quiet||!(window.AudioContext||window.webkitAudioContext))return
    this.prime()
    if(!this.engaged){
      this.engaged=true
      this.listen()
    }else if(this.context.state!=='running'&&!this.paused&&!this.handed)this.listen()
    if(!this.canLoad)return
    this.score.start(force)?.catch(()=>{})
    if(this.loading||!force&&performance.now()<this.retryAt)return
    const missing=clips.filter(k=>!this.buffers[k])
    if(!missing.length)return
    clearTimeout(this.retry)
    if(this.vorbis==null)this.vorbis=!!document.createElement('audio').canPlayType('audio/ogg; codecs="vorbis"')
    const worker=async()=>{
      let first
      while(missing.length&&this.canLoad){
        try{await this.load(missing.shift())}catch(e){first??=e}
      }
      if(first)throw first
    }
    const jobs=conserve()?[worker(),worker()]:missing.map(name=>this.load(name))
    this.loading=Promise.allSettled(jobs).then(results=>{
      this.loading=null
      if(!this.canLoad){this.retryAt=0;return}
      const failed=results.find(r=>r.status==='rejected')
      if(!failed){this.retryAt=this.failures=0;return}
      this.failures++
      const delay=Math.min(64000,8000*2**(this.failures-1))
      this.retryAt=performance.now()+delay
      if(this.failures<=2)this.retry=setTimeout(()=>this.recover(),delay+1)
      if(this.failures===1)throw failed.reason
    })
    return this.loading
  }
  async recording(name,ogg){
    const file=ogg?'/assets/audio/'+name+'.ogg':new URL('./score/room/'+name+'.mp3',import.meta.url)
    const data=await soundBytes(file,12400)
    try{
      return await this.context.decodeAudioData(data)
    }catch(e){
      // Some WebViews can play Vorbis in media elements but cannot decode
      // it into Web Audio. A network outage must not double the requests.
      if(!ogg)throw e
      this.vorbis=false
      if(!this.canLoad)throw e
      return this.recording(name,false)
    }
  }
  async load(name){
    const c=this.context
    this.buffers[name]=extra.has(name)
      ?await c.decodeAudioData(await soundBytes(extra.get(name),12400,rails.includes(name)?'high':undefined))
      :await this.recording(name,this.vorbis)
    if(!atmos.includes(name))return
    const loop=c.createBufferSource(),gain=c.createGain()
    const bus=this.buses[name]={loop,gain}
    loop.buffer=this.buffers[name];loop.loop=true
    gain.gain.value=0;gain.connect(this.bed)
    let tail=loop
    if(name!=='canopy'){
      const filter=bus.filter=c.createBiquadFilter()
      filter.type='lowpass';filter.Q.value=-3
      tail=tail.connect(filter).connect(bus.stereo=c.createStereoPanner())
    }
    if(name==='deep'||name==='lift')gain.connect(this.echo)
    if(name==='lift'){
      // Two short, differently coloured reflections. No additional source
      // clock or independently looping motor at the counterweight.
      bus.banks=[0,1].map(i=>{
        const band=c.createBiquadFilter(),lag=c.createDelay(.03)
        const ear=c.createStereoPanner(),amp=c.createGain()
        band.type='bandpass';band.frequency.value=i?731:404;band.Q.value=1.16
        lag.delayTime.value=i?.0197:.0128
        amp.gain.value=0
        loop.connect(band).connect(lag).connect(ear).connect(amp).connect(this.bed)
        return {volume:amp.gain,pan:ear.pan}
      })
    }
    tail.connect(gain);loop.start()
    if(this.levels)this.adjust(name)
  }
  adjust(name,snap=false){
    const bus=this.buses[name],{loop,gain,stereo,filter,last}=bus
    const target=this.levels[name],now=this.context.currentTime
    const move=(param,key,decay)=>{
      if(snap)param.setValueAtTime(target[key],now)
      else if(target[key]!==last?.[key])param.setTargetAtTime(target[key],now,decay)
    }
    move(gain.gain,'level',this.prev==null?.192:.084)
    if(stereo)move(stereo.pan,'pan',.056)
    if(filter)move(filter.frequency,'cut',.055)
    if(target.rate)move(loop.playbackRate,'rate',.141)
    if(bus.banks)for(const [i,bank] of bus.banks.entries()){
      const dest=target.banks[i],old=last?.banks[i]
      for(const [param,key] of [[bank.volume,'level'],[bank.pan,'pan']]){
        if(snap)param.setValueAtTime(dest[key],now)
        else if(old?.[key]!==dest[key])param.setTargetAtTime(dest[key],now,.065)
      }
    }
    bus.last=target
  }
  hush(){
    // Stop pending transients as well. Otherwise skipping a passage can
    // freeze the arrival chime in mid-note and replay it on a later visit.
    this.steps=[]
    for(const voice of this.voices){
      const now=this.context.currentTime
      voice.gain.gain.cancelScheduledValues(now)
      voice.gain.gain.setTargetAtTime(0,now,.002)
      voice.source.stop(now+.011)
    }
    this.voices.clear()
    this.speech=this.nextLine=this.waitLine=null
    this.sounding?.silence(true)
    this.sounding?.release(.012)
    this.wave=this.chime=null
    this.rollAt=undefined
    this.shaft=undefined
    this.stationary=undefined
    this.due=undefined
  }
  toggle(){
    this.quiet=!this.quiet
    if(this.quiet){
      this.hush()
      this.listen()
    }else{
      this.mixAt=0
      if(this.mutedPose){
        // A listener can travel a whole district while muted. Reposition
        // under the silent master instead of fading the previous room back in.
        this.levels=field(...this.mutedPose)
        this.pressure(this.mutedPose[0],this.mutedPose[2],true)
        for(const name in this.buses)this.adjust(name,true)
        this.mutedPose=null
      }
      if(this.context?.state==='running')this.listen()
      this.start(true).catch(()=>{})
    }
  }
  // The map, wardrobe and other in-world panels stop the walk. The three
  // musicians share the same live bar while the street recedes behind them.
  browse(open){
    this.reading=open
    if(this.curtains)this.curtains.gain.setTargetAtTime(open?.55:1,this.context.currentTime,open?.117:.18)
  }
  suspend(value){this.active=!value;this.listen()}

  // Six beds and up to three music arrangements share the device.
  get capacity(){return 14-(this.score?.available??0)}

  boundary(severity=0,impact=false,age,beat=0,tide=0){
    if(!this.edge)return
    // Let the pressure tail overlap the Watcher's first breath. The rest of
    // the cue (including the silence after impact) has its own native mix.
    if(impact)this.sounding?.release(.345)
    else if(age==null&&!this.paused&&this.engaged&&!this.handed){
      const s=this.speech,head=this.context.currentTime-(s?.voice.origin??0)
      const talking=s&&head<s.voice.source.buffer.duration-[0,.22,.23,.64][s.rank]
      this.sounding?.pressure(severity,beat,tide,talking)
      // Only the horn breathes through the system's natural pause. Keep
      // the existing pressure duck and both ends of the sentence intact.
      if(s?.rank===3&&head>1.80&&head<2.47&&this.sounding)this.sounding.talking=false
    }
    this.edge.approach(severity,impact,age)
  }

  cue(id,rank=0){return pulse(this,id,rank)}
  play(name,volume,pan=0,pitch=1,offset=0,delay=0,band=null,out=this.fx){
    const c=this.context,b=typeof name==='string'?this.buffers[name]:name
    if(!b||!c||this.paused||this.handed||c.state!=='running'||this.voices.size>=this.capacity||offset>=b.duration)return
    const source=c.createBufferSource(),gain=c.createGain(),stereo=c.createStereoPanner()
    const at=c.currentTime+delay
    gain.gain.value=offset?0:volume
    if(offset)gain.gain.setTargetAtTime(volume,at,.009)
    stereo.pan.value=clamp(pan,-.82,.82)
    source.buffer=b;source.playbackRate.value=pitch
    let tail=source,position
    if(band){
      const high=c.createBiquadFilter(),low=c.createBiquadFilter()
      high.type='highpass';high.frequency.value=band[0];high.Q.value=-3
      low.type='lowpass';low.frequency.value=band[1];low.Q.value=-3
      tail=tail.connect(high).connect(low)
      if(band[2])tail=tail.connect(position=c.createGain())
    }
    tail.connect(gain).connect(stereo).connect(out)
    const voice={source,gain,origin:at-offset/pitch,pan:stereo.pan,level:position?.gain}
    this.voices.add(voice)
    source.onended=()=>{
      source.disconnect();gain.disconnect();stereo.disconnect()
      this.voices.delete(voice)
      if(this.wave===voice)this.wave=null
      if(this.chime===voice)this.chime=null
    }
    source.start(at,offset)
    return voice
  }
  stop(voice){
    if(!voice)return
    const now=this.context.currentTime
    voice.gain.gain.setTargetAtTime(0,now,.009)
    voice.source.stop(now+.055)
  }

  // All the spatial sends share one acoustic pressure curve. The hoist
  // leaves the narrow band on the crest, opening on the tree ambience.
  pressure(shot,time,snap=false){
    const c=this.context
    if(!c)return
    const now=c.currentTime
    const g=clamp(shot.gravity||0,0,1)
    const squeeze=time==null?0:between(time,water-.503,water-.121)*(1-between(time,water-.117,water-.011))
    const low=Math.pow(2,-g*3.343-3.23*squeeze)
    const cutoff=18420*low
    if(!snap&&Math.abs(this.cutoff-cutoff)<.73)return
    this.cutoff=cutoff
    const tau=time==null?.136:.023
    const tune=(param,v)=>snap?param.setValueAtTime(v,now):param.setTargetAtTime(v,now,tau)
    for(const [i,filter] of this.pressureFilters.entries()){
      tune(filter.frequency,Math.min(21900,cutoff*(i?1.537:1)))
    }
    tune(this.plenum.gain,-1.17*g-4.4*squeeze)
    tune(this.shell.gain,1.71*g+1.87*squeeze)
    tune(this.depth.gain,.338*g+.204*squeeze)
  }
  pulse(hz,peak,duration,pan,gap=0,to=hz,dry=false){
    const c=this.context
    if(!c||!this.engaged||this.quiet||this.handed||(!dry&&this.paused)||document.hidden||this.voices.size>=this.capacity)return
    const when=c.currentTime+gap
    const source=c.createOscillator(),gain=c.createGain(),stereo=c.createStereoPanner()
    source.type='sine'
    source.frequency.setValueAtTime(hz,when)
    source.frequency.exponentialRampToValueAtTime(to,when+duration)
    gain.gain.setValueAtTime(0,when)
    gain.gain.linearRampToValueAtTime(peak,when+.004)
    gain.gain.exponentialRampToValueAtTime(.00001,when+duration)
    stereo.pan.value=clamp(pan,-1,1)
    source.connect(gain).connect(stereo).connect(dry?this.controls:this.fx)
    const voice={source,gain,origin:when}
    this.voices.add(voice)
    source.onended=()=>{stereo.disconnect();source.disconnect();gain.disconnect();this.voices.delete(voice)}
    source.start(when);source.stop(when+duration+.008)
  }
  detent(index){
    if(this.quiet||document.hidden||!this.context||!this.engaged||this.handed)return
    if(this.context.currentTime-(this.lastControl??-1)<.045)return
    this.lastControl=this.context.currentTime
    const hz=[[540,1180],[740,1560],[940,1980]][index]??[740,1560]
    this.pulse(hz[0],.048,.093,0,0,hz[0],true)
    this.pulse(hz[1],.02,.057,0,.002,hz[1],true)
  }
  fragment(kind,gain,pan,scale=1,delay=0,cut=11000,track=false){
    // Leave four transient slots for a latch, a crest and direct impacts.
    if(gain<.016||this.voices.size>=this.capacity-4)return
    const [name,offset,hold,tail,hp,base]=fragments[kind]
    const pitch=base*scale
    const voice=this.play(name,gain,pan,pitch,offset,delay,[hp,cut,track])
    if(voice){
      const at=this.context.currentTime+delay+hold/pitch
      const release=tail/pitch
      voice.gain.gain.setTargetAtTime(0,at,release/4.65)
      voice.source.stop(at+release)
    }
    return voice
  }

  // Small mechanical work remains audible when the footfalls die away.
  // Choose a fixed point in space, not a random pan in headphone space.
  details(shot,d,now,rest){
    for(const v of this.voices){
      if(!v.anchor)continue
      const {pan,range,rear}=bearing(shot.cam,vec(v.anchor))
      const gain=(1-.19*rear)/Math.hypot(1,range/v.radius)
      v.pan.setTargetAtTime(.78*pan,now,.047)
      v.level.setTargetAtTime(gain,now,.074)
    }
    if(now<(this.due??=now+1.37))return
    const n=this.serial=(this.serial??0)+1
    const variation=.5+.5*Math.sin(n*41.773+d*.074)
    this.due=now+2.8+variation*2.85+1.62*(1-rest)
    const available=[]
    for(const [point,radius,gain,sounds] of anchors){
      const {range,pan,rear}=bearing(shot.cam,vec(point))
      if(range>radius*1.49)continue
      if(shot.room==='hall'&&d>47.21&&d<51.73&&range>5.1)continue
      if(shot.room==='vat'&&d>134.61&&d<137.34&&range>4.2)continue
      const weight=(point===this.recent ? .47 : 1)/Math.hypot(1,range/radius)
      available.push({point,radius,gain,sounds,weight,range,pan,rear})
    }
    if(!available.length)return
    const total=available.reduce((s,a)=>s+a.weight,0)
    let seek=((n*.61803399+.24)%1)*total
    const item=available.find(a=>(seek-=a.weight)<=0)||available[0]
    const {point,radius,gain,sounds,range,pan,rear}=item
    this.recent=point
    const volume=gain*(.59+.39*rest)*(.83+.19*variation)
    const kind=sounds[Math.floor((n*.377+.651)%1*sounds.length)]
    const v=this.fragment(kind,volume,.78*pan,.921+.172*variation,range/343,12400-5720*rear-3220*between(range,1,9),true)
    if(v){
      v.anchor=point;v.radius=radius
      // Position gain is independent of the fragment envelope.
      v.level.setValueAtTime((1-.19*rear)/Math.hypot(1,range/radius),now)
    }
  }

  courier(shot,now){
    const bot=shot.courier
    if(!bot)return
    const {pan,range,rear}=bearing(shot.cam,bot.p.clone())
    const joint=Math.floor(bot.d/1.552)
    const rolling=Math.abs(bot.speed)>.18
    const k=(1-.17*rear)/Math.hypot(1,range/5.3)
    if(rolling&&joint!==this.wheel&&now-(this.tap??-1)>.186){
      const kind=joint%2?'rim':'bearing'
      this.fragment(kind,(joint%2?.134:.189)*k,.84*pan,1.13+.054*Math.sin(joint*1.32),range/343,5950)
      this.tap=now
    }
    if(rolling&&!this.rolling&&now-(this.lastHello??-10)>8.1){
      this.fragment('bell',.152*k,.76*pan,1,range/343,6320)
      this.lastHello=now
    }
    this.wheel=joint;this.rolling=rolling
  }

  // The ram and lower rail stop at the glass. Sound only the guides that
  // physically pass a collar before the upper world takes over.
  travel(shot,time,now){
    const before=this.shaft
    const h=shot.height
    this.shaft=time==null?undefined:{h,now}
    if(!before||time==null)return 0
    const dh=h-before.h,dt=now-before.now
    if(!dh||dt<=0||dt>.275||Math.abs(dh)>1.06)return 0
    const motion=dh/dt
    if(Math.abs(motion)<.23||this.paused||this.handed)return motion
    for(const [i,offset] of shoes.entries()){
      for(const z of collars){
        const u=(z-offset-before.h)/dh
        if(u<=0||u>1)continue
        const {range,pan}=bearing(shot.cam,vec([-47.51,25.17,z]))
        const load=.515+.485*between(Math.abs(motion),.3,7.75)
        const level=(i?.164:.125)*load*(1-.52*inside(time,65.41,65.56,.18))/Math.hypot(1,range/5.9)
        const rate=(motion<0?.892:.974)+.055*Math.sin(z*2.21+i)
        this.fragment(i?'pawl':'rim',level,.72*pan,rate,range/343,i?6240:3870)
      }
    }
    return motion
  }

  stopRoll(){
    for(const voice of this.voices)if(voice.roll){
      voice.roll=false
      voice.gain.gain.cancelScheduledValues(this.context.currentTime)
      this.stop(voice)
    }
    this.rollAt=undefined
  }

  // Latch, running rollers and final catch are three different contacts.
  // A slow traverse adds more overlapping portions of the middle run while
  // the pitch of each catch stays tied to its own metal housing.
  doors(shot,t,prev,reverse,now,dt){
    if(t>Gate.dock||prev>Gate.dock){
      const k=x=>doorEnd+(x-Gate.dock-.064)*(doorStart-doorEnd)/(Gate.door-Gate.dock-.064)
      t=k(t);prev=k(prev);reverse=!reverse
    }
    const start=reverse?doorEnd:doorStart,end=reverse?doorStart:doorEnd
    const direction=reverse?-1:1
    const leaving=(t-start)*direction>=0&&(prev-start)*direction<0
    const arriving=(t-end)*direction>=0&&(prev-end)*direction<0
    const rolling=t>doorStart&&t<doorEnd
    if(!rolling&&!leaving&&!arriving)return
    const name=reverse?'door-open':'door-close'
    const {pan,range}=bearing(shot.cam,vec([-43.67,22.607,1.22+shot.height]))
    const side=.558*pan-.09
    if(arriving){
      this.stopRoll()
      const offset=reverse?.927:1.006
      this.play(name,.422,side,reverse?.986:1,offset,range/343)
      return
    }
    if(leaving){
      const latch=this.play(name,.403,side,reverse?.98:1)
      if(latch){
        latch.gain.gain.setTargetAtTime(0,now+.092,.02)
        latch.source.stop(now+.199)
      }
    }
    if(!rolling||now<this.rollAt)return
    const pace=dt>0?clamp(Math.abs(t-prev)/dt,.02,1.1):1
    const progress=clamp(Math.abs(t-start)/(doorEnd-doorStart),0,1)
    const offset=(reverse?.142:.134)+.401*progress+.019*Math.sin(13.7*progress)
    const rate=.782+.221*pace
    const level=(reverse?.384:.363)*(.38+.62*Math.sqrt(pace))
    const roll=this.play(name,0,side,rate,offset)
    if(!roll)return
    roll.roll=true
    const envelope=roll.gain.gain
    envelope.setTargetAtTime(level,now,.028)
    envelope.setTargetAtTime(0,now+.168,.041)
    roll.source.stop(now+.349)
    this.rollAt=now+.15
  }

  silenceReader(){
    if(this.inspection)this.inspection.silent=true
    for(const v of this.readerVoices??[])if(this.voices?.has(v)){
      // A withdrawal can beat the delayed impact of either latch contact.
      v.gain.gain.cancelScheduledValues(this.context.currentTime)
      this.stop(v)
    }
    this.readerVoices=null
  }

  // The dial shows the receiver's actual advance, after the approach has
  // settled. The cam can keep turning indefinitely with the glass at rest.
  inspect(shot,t,now){
    let held=this.inspection
    if(shot.calm&&!shot.down&&shot.seal!=null&&shot.seal<1&&t===Gate.below){
      if(!held?.silent)this.silenceReader()
      this.inspection??={silent:true,tooth:-1}
      return
    }
    if(shot.down||shot.calm||!Number.isFinite(shot.readArc)||shot.seal==null||t<Gate.below){
      this.silenceReader()
      this.inspection=null
      return
    }
    if(shot.seal>=1){
      if(!held)return
      const release=!held.silent&&held.tooth>=0
      this.silenceReader()
      this.inspection=null
      if(release)this.readerVoices=[
        this.fragment('pawl',.155,.018,.892,.045,4800),
        this.fragment('rim',.083,-.04,1.09,.143,3570)
      ]
      return
    }
    if(t!==Gate.below){this.silenceReader();this.inspection=null;return}
    if(!held)held=this.inspection={tooth:-1,last:-1,silent:false}
    const arc=clamp(shot.readArc,0,1)
    // Twenty cuts in the glass. Allow the last hundredth of a percent
    // for the exponential approach to a mark, e.g. a hold at exactly 95%.
    const tooth=arc<.006?-1:Math.min(19,Math.floor(arc*20+.002))
    const advanced=tooth>held.tooth
    held.tooth=Math.max(tooth,held.tooth)
    if(held.silent||this.volume?.effects===0){
      held.silent=this.volume?.effects===0
      held.last=now
      return
    }
    // Merge a fast sweep into a handful of strokes. Never enqueue skipped
    // teeth, including after a slow frame, a mute or a hidden tab.
    if(!advanced||now-held.last<.127)return
    held.last=now
    const cam=shot.cam
    const side=cam?bearing(cam,cam.p.clone().fromArray(readerAxis.origin)).pan:0
    const pan=.46*side+.12*Math.sin(arc*2*Math.PI)
    const rate=.84+.46*arc
    held.odd=!held.odd
    this.readerVoices=[
      this.fragment(held.odd?'pin':'spring',held.odd?.34:.275,pan,rate,0,3710),
      this.fragment('hub',.076,pan,rate,0,3080)
    ]
  }

  carriage(shot,t,prev,reverse,now){
    const turning=reverse!==this.reverse
    const dt=now-this.lastCar
    this.lastCar=now
    // A heavily loaded display integrates at most 63 ms of travel per
    // frame. Only the prediction is adjusted. Never jump in a playing clip.
    if(dt>0&&dt<.24){
      const pace=clamp(.063/dt,.4,1)
      this.flow=(this.flow??pace)*.85+.15*pace
    }
    if(turning){
      this.stopRoll()
      if(this.chime?.origin>now)this.stop(this.chime)
    }
    if(t===prev||reverse&&t<water){
      // A stopped motor makes no new event.
      if(t<water&&this.wave&&this.rising){this.stop(this.wave);this.wave=null}
      if(t===prev){
        if(this.rollAt!=null)this.stopRoll()
        return
      }
    }
    this.doors(shot,t,prev,reverse,now,dt)
    if((prev<strike&&t>=strike||prev>strike&&t<=strike)&&now-(this.quayBell??-10)>.84){
      const {pan,range}=bearing(shot.cam,vec(bellSeat))
      this.play('arrival',.218/Math.hypot(1,range/6.2),pan,1.237,0,range/343,[242,7560])
      this.quayBell=now
    }
    if((!reverse&&prev<water&&t>=water||reverse&&prev>water&&t<=water)&&now-(this.impact??-5)>1.23){
      this.stop(this.wave)
      this.impact=now;this.rising=!reverse
      const onset=reverse?0:Math.max(0,(this.score?.splashAt??0)-this.context.currentTime)
      this.wave=this.play('mirror',reverse?.526:.613,0,reverse?.965:1,crest-.063,onset)
      if(this.wave){
        const tail=this.wave.gain.gain
        tail.setTargetAtTime(0,now+.168,.258)
        this.wave.source.stop(now+1.59)
      }
    }
    // The initial sling preload is a few centimetres. A change of mind
    // during the closing stroke must not ring the arrival bell.
    if(shot.height>.52)this.leftPlatform=true
    const dock=reverse?this.leftPlatform&&prev>Gate.rise&&t<=Gate.rise:prev<Gate.dock&&t>=Gate.dock
    if(t<=Gate.rise)this.leftPlatform=false
    if(dock&&now-this.bell>2.35){
      this.bell=now
      // Optical transfer precedes the physical brake by 361 ms.
      this.chime=this.play('arrival',reverse?.283:.336,0,reverse?.927:1,0,reverse?0:.407)
    }
  }

  foot(body,cam,i,d,street,now){
    const speed=Math.abs(body.speed),stride=i?1.048:.94
    const last=this.steps[i]
    const dir=Math.sign(body.d-(last?.d??body.d))
    // The man's GLB starts .179 cycles into his gait. A backwards stride
    // touches down at the other edge of the .522-cycle support interval.
    const phase=2*(body.d/stride+(i?.179:0)+(dir<0?-.522:0))
    const lead=.018+.5*clamp(now-(last?.now??now),1/120,.138)
    const anticipate=2*dir*speed*lead/stride // heel onset plus half a display frame
    const k=dir<0?Math.ceil(phase+anticipate):Math.floor(phase+anticipate)
    this.steps[i]={d:body.d,k,dir,now}
    if(!last||dir!==last.dir||speed<.21||dir*(k-last.k)<=0||now-this.cooldown[i]<.055)return
    this.cooldown[i]=now
    const side=k&1
    const heel=vec([(side?-1:1)*(i?.087:.081),dir*.173,0]).applyQuaternion(body.q).add(body.p)
    const floor=tread(heel,body,this.survey,street,i?d-.875:d)
    const {pan,range}=bearing(cam,heel)
    const weight=.933+.087*Math.sin(.71*k+i)+.064*Math.sin(1.304*k)
    // Preserve the contact timing of the two gaits. Let the heel resonate
    // at rest and shorten its prominence as the joint and sole sounds stack.
    const present=this.score?.available>0
    const focus=present?(1.039-.235*between(speed,1.21,2.93))*(i?.883:1):1.26
    const level=(i>1?.066:i?.19:.264)*(.72+.32*between(speed,.22,1.71))*weight*focus/Math.hypot(1,range/6.55)
    const impact=sole(this.buffers,floor,(i?2:0)+side)
    if(!impact)return // No sample on this surface yet. Never replay a stale step.
    const hit=this.play(impact,level*(floor==='rail'?1.073:1),.84*pan,1+.031*Math.sin(k*.73))
    // Sprinting can put both sets of long room tails over the voice budget.
    // Fade the late reflections, keeping every new sole impact.
    if(hit&&speed>3.18){
      hit.gain.gain.setTargetAtTime(0,now+.424,.018)
      hit.source.stop(now+.53)
    }
  }

  next(shot,d,time,reversing){
    const ctx=this.context,prev=this.prev
    this.prev=time
    if(this.inspection?.silent&&(shot.down||shot.seal==null||shot.seal>=1||time!==Gate.below))this.inspection=null
    this.score?.pose(shot,d,time,Gate)
    if(this.quiet){this.mutedPose=[shot,d,time,false];return}
    if(!ctx||!this.engaged)return
    const now=ctx.currentTime,street=time==null
    if(!street)this.due=undefined
    if(street){this.flow=undefined;this.leftPlatform=false}
    const motion=this.travel(shot,time,now)
    if(!street||Math.abs((this.lastAddress??d)-d)>.001)this.stationary=undefined
    this.lastAddress=d
    const rest=street?between(now-(this.stationary??=now),.33,1.34):0
    this.pressure(shot,time)
    if(now>=this.mixAt||this.mixAt==null||time===top||street!==(prev==null)){
      this.mixAt=now+(street?.063:.031)
      this.levels=field(shot,d,time,!street&&time===prev,motion,rest)
      for(const name in this.buses)this.adjust(name)
      if(street&&!this.paused&&!this.handed&&ctx.state==='running')this.details(shot,d,now,rest)
    }
    if(this.paused||this.handed)return
    if(ctx.state!=='running'){
      if(reversing&&prev>=water&&time>water-.12)this.prev=prev
      return
    }
    if(this.inspection||this.readerVoices||shot.readArc!=null)this.inspect(shot,time,now)
    if(!street&&prev!=null){
      // Passage brakes before it turns. Its control can request the opposite
      // direction while the slide is still winding forward or standing still.
      reversing=time===prev?(this.reverse??reversing):time<prev
      this.carriage(shot,time,prev,reversing,now)
    }
    if(street!==(prev==null)||reversing!==this.reverse)this.steps=[]
    this.reverse=reversing
    this.foot(shot.woman,shot.cam,0,d,street,now)
    if(!shot.party||shot.party.length)this.foot(shot.man,shot.cam,1,d,street,now)
    for(let i=1;i<(shot.party?.length||0);i++)this.foot(shot.party[i],shot.cam,i+1,d,street,now)
    if(street)this.courier(shot,now)
  }
}
