/** The three arrangements of Crooked Lullaby use a single sample counter.
 * They run at native speed even when a part is inaudible or the walker stops.
 * No calls here start or resume a device. The lift owns that shared clock. */
const parts=['home','flip','vat']
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{x=clamp(x);return x*x*(3-2*x)}
const between=(x,a,b)=>ease((x-a)/(b-a))
const unity=.181
// Integrated loudness of the original stereo files, in the same order as parts.
// Match the arrangements to -14 LUFS before the common music send.
const trim=[-17.5,-17.8,-16.8].map(lufs=>10**((-14-lufs)/20))
const bars=128 // 64 four-beat bars, nominally 120 bpm
const original=6208876
const frameRate=48000
const intro=1105,pad=451

export function conserve(){
  const link=globalThis.navigator?.connection
  return !!link&&(link.saveData||['slow-2g','2g','3g'].includes(link.effectiveType)||
    link.downlink>0&&link.downlink<2.5)
}

// Abort a stalled connection, never one that is still delivering the score.
export async function soundBytes(url,timeout,priority){
  const stop=new AbortController()
  let timer
  const arm=ms=>{clearTimeout(timer);timer=setTimeout(()=>stop.abort(),ms)}
  arm(timeout)
  try{
    const r=await fetch(url,{signal:stop.signal,priority})
    if(!r.ok)throw Error('Recording unavailable')
    if(!r.body?.pipeThrough||typeof TransformStream!=='function'){
      arm(180000)
      return await r.arrayBuffer()
    }
    arm(timeout)
    const meter=new TransformStream({transform(chunk,controller){
      if(chunk.byteLength)arm(timeout)
      controller.enqueue(chunk)
    }})
    return await new Response(r.body.pipeThrough(meter)).arrayBuffer()
  }finally{clearTimeout(timer)}
}

/** Leave the original pickup intact. The first traversal plays the opening
 * normally. Overlap the natural release with the same pickup at the next
 * downbeat, then loop to the sample immediately following the overlap.
 * This runs on decoded PCM only, before source.start acquires the buffer. */
function prepare(name,buffer){
  const sr=buffer.sampleRate
  const frames=n=>Math.round(n*sr/frameRate)
  const over=buffer.length-frames(original)
  // Some decoders leave the MPEG encoder delay and/or tail padding in place.
  // Do not gate on amplitude: the vat arrangement begins with a plucked note.
  const lead=[intro,intro+pad].some(n=>Math.abs(over-frames(n))<=4)?frames(intro):0
  if(![0,pad,intro,intro+pad].some(n=>Math.abs(over-frames(n))<=4))throw Error('Unexpected recording length')
  const period=sr*bars
  const seam=Math.min(frames(original),buffer.length-lead)-period
  for(let i=0;i<buffer.numberOfChannels;i++){
    const s=buffer.getChannelData(i)
    // The home and inverted masters have a faint isolated click at .087s
    // and .003s before their first notes. The vat has a real pickup at zero.
    const early=name==='vat'?.004:.199,fade=name==='vat'?0:.103
    for(let j=0;j<Math.floor(early*sr);j++)s[lead+j]*=between(j/sr,fade,early)
    for(let j=0;j<seam;j++){
      const k=lead+j,t=j/(seam-1)
      s[k+period]=s[k+period]*(1-ease(t))+s[k]
    }
  }
  return {buffer,lead,period,seam}
}

/** Sample-accurate join for a missing or delayed arrangement. The loop
 * includes its tail, so after the first lap the smallest read index is seam. */
function cursor(elapsed,{lead,period,seam}){
  return lead+(elapsed<seam?elapsed:seam+(elapsed-seam)%period)
}

// In flight the character stays on the rails. Measure the listener against
// the 16 staves, floor and ceiling of the actual tasting room (studio/cellar).
export function atVat(shot,onFoot){
  if(shot.room!=='vat')return 0
  if(!shot.listener)return onFoot
  const {x,y,z}=shot.listenerEye||shot.cam.p
  const dx=x-24.782,dz=z+45.68
  const sector=Math.PI/8
  const angle=Math.round(Math.atan2(dz,dx)/sector)*sector
  const radius=dx*Math.cos(angle)+dz*Math.sin(angle)
  const air=between(radius,6.57,5.08)*between(y,-1.21,-.565)*between(y,3.04,2.31)
  return onFoot+(air-onFoot)*shot.listener
}
function door(shot,d){
  if(Number.isFinite(shot.vatMix))return clamp(shot.vatMix)
  if(shot.room!=='vat')return atVat(shot,0)
  // From the two threshold stones through the doorway to the inside landing.
  // The fallback is the same conversion from the authored street address.
  const x=shot.roomAt??((d-127.54)*41.58577564/18.92)
  return atVat(shot,between(x,13.9787,15.54)*(1-between(x,21.53,23.0651)))
}

export class Lullaby {
  constructor(c,destination,ambience,eligible=()=>true){
    this.ctx=c
    this.eligible=eligible
    this.ambience=ambience
    this.bus=c.createGain()
    this.bus.gain.value=unity
    this.bus.connect(destination)
    this.tracks=Object.create(null)
    this.staged=new Map()
    this.epoch=null
    this.weights=[1,0,0]
    this.available=0
    // The exterior veranda has its own ambient loop. The inaccessible
    // tasting room is a separate score, not a street download.
    this.requested=new Set(['home','flip'])
    this.sky=this.airSpace=1
    this.retryAt=0
    this.outages=0
  }

  // Ambient OGGs, the first frame and controls never depend on this promise.
  // A slow track can join at its correct sample, even many loops later.
  start(force=false){
    if(this.pending)return this.pending
    if(this.available===this.requested.size||!this.eligible()||(!force&&performance.now()<this.retryAt))return
    this.started=true
    clearTimeout(this.retry)
    this.retryAt=performance.now()+15000
    const want=[...this.requested].filter(k=>!this.tracks[k])
    const serial=conserve()
    if(serial)this.queue=want
    let late=serial,watch
    const fetchPart=async name=>{
      const url=new URL('./score/'+name+'.mp3',import.meta.url)
      const data=await soundBytes(url.href,12500,serial&&!this.available?'auto':'low')
      const buffer=await this.ctx.decodeAudioData(data)
      this.staged.set(name,prepare(name,buffer))
      if(late)this.join()
      else if(!watch)watch=setTimeout(()=>{
        late=true
        this.join()
      },740)
    }
    const next=async()=>{
      while(want.length&&this.eligible()){
        // The view may have changed while the preceding part was loading.
        want.sort((a,b)=>this.weights[parts.indexOf(b)]-this.weights[parts.indexOf(a)])
        await fetchPart(want.shift()).catch(()=>{})
      }
    }
    this.pending=(serial?next():Promise.allSettled(want.map(fetchPart))).then(()=>{
      clearTimeout(watch)
      this.join()
      if(!this.eligible()){this.retryAt=0;return}
      if(this.available<this.requested.size&&this.outages<2){
        const delay=[5500,23500][this.outages++]
        this.retry=setTimeout(()=>{
          if(this.ctx.state==='running'&&this.eligible())this.start(true)?.catch(()=>{})
          else this.retryAt=0
        },delay)
      }
    }).finally(()=>{this.pending=this.queue=null})
    return this.pending
  }

  join(){
    const c=this.ctx
    if(!this.staged.size||c.state==='closed')return
    const sr=c.sampleRate
    // One future integer sample for the whole batch, regardless of decode order.
    const frame=Math.ceil(c.currentTime*sr)+Math.ceil(sr*.079)
    this.epoch??=frame
    this.mixFrame=frame
    for(const [name,audio] of this.staged){
      const source=c.createBufferSource()
      const gain=c.createGain()
      gain.gain.value=0
      source.buffer=audio.buffer
      source.loopStart=(audio.lead+audio.seam)/sr
      source.loopEnd=(audio.lead+audio.period+audio.seam)/sr
      source.loop=true
      source.connect(gain).connect(this.bus)
      const offset=cursor(frame-this.epoch,audio)
      source.start(frame/sr,offset/sr)
      this.tracks[name]={source,gain:gain.gain,frame,offset}
      this.available++
    }
    this.staged.clear()
    this.balance(frame/sr,.116)
  }

  // Follow the actual lift, including braking or reversing midway. The city
  // recedes over the full ascent but keeps its former, shorter return below
  // the lake. Anchor each reversal where the car stopped, at the current mix.
  passage(time,gate){
    if(time==null||time<=gate.rise){this.leg=null;this.airSpace=1;return 1}
    const {cross,rise}=gate
    if(time>=cross){
      if(this.leg?.at!==cross)this.leg={at:cross,start:cross,down:true,level:0,air:0}
      this.airSpace=0
      return 0
    }
    let leg=this.leg??={at:rise,start:rise,down:false,level:1,air:1}
    if(time===leg.at)return this.sky
    const down=time<leg.at
    if(leg.down!==down)leg=this.leg={down,start:leg.at,level:this.sky,air:this.airSpace}
    leg.at=time
    const {start,level,air}=leg
    if(down){
      const gap=start===cross?.36:0
      const far=between(time,Math.max(start-2.56,rise),start-gap)
      this.airSpace=1-(1-air)*far
      return 1-(1-level)*far
    }
    // Preserve the approved hoist, air and water levels. A bright musical
    // attack near the surface used to cut through at 24% even on a long climb.
    // Taper just the music to 4%, then close at the first splash sample.
    const progress=between(time,start,cross)
    const lip=1-between(time,Math.max(cross-.31,start),cross)
    this.airSpace=air*(1-.76*progress)*lip
    const depth=between(time,Math.max(start,rise+.38*(cross-rise)),cross)
    return level*(1-(.76+.20*depth)*progress)*lip
  }

  pose(shot,d,time,gate){
    // This is the same night factor used by the sky and city materials.
    // The side wall and the orrery are still upright musically. Only the
    // inverted half of the arc hands over, in either walking direction.
    const g=shot.room==='folio'?0:between(shot.gravity??0,.5,1)
    const v=time==null?door(shot,d):0
    if(time==null&&(shot.room==='vat'||v>0)&&!this.requested.has('vat')){
      this.requested.add('vat')
      // Only a real interior approach can call for it. Join the same audio
      // epoch after the first gesture, even after a long or failed transfer.
      if(this.queue)this.queue.push('vat')
      else if(this.started)Promise.resolve(this.pending).then(()=>this.start(true)).catch(()=>{})
    }
    const sky=this.passage(time,gate)
    if(this.sky>0&&sky===0)this.splashAt=this.ctx.currentTime+.008
    if(this.g===g&&this.v===v&&this.sky===sky)return
    this.g=g;this.v=v;this.sky=sky
    const up=g*Math.PI*.5,room=v*Math.PI*.5
    const street=v===1?0:Math.cos(room)
    this.weights=[g===1?0:street*Math.cos(up),street*Math.sin(up),Math.sin(room)]
    this.balance(this.ctx.currentTime,time==null?.112:sky===0?.0015:.046)
  }

  balance(at,tau){
    if(!this.available)return
    // An already decoded interior stem still follows the clock. Never use
    // it to fill silence in the street when a slow connection loses both
    // outdoor arrangements. Keep full ambience until one of them arrives.
    const when=Math.max(at,this.mixFrame/this.ctx.sampleRate)
    const floor=parts.findIndex(name=>this.tracks[name]&&(name!=='vat'||this.v>0))
    const levelOfSpace=floor<0?0:this.airSpace
    // Keep the timber, glass and spot sounds at their original levels.
    // Thin only the continuous noise bed while music is actually present.
    if(this.space!==levelOfSpace&&this.ambience){
      this.space=levelOfSpace
      this.ambience.setTargetAtTime(1-.406*levelOfSpace,when,.201)
    }
    const w=this.weights.slice()
    for(let i=0;i<w.length;i++)if(!this.tracks[parts[i]]){
      if(floor>=0)w[floor]=Math.hypot(w[floor],w[i])
      w[i]=0
    }
    for(let i=0;i<parts.length;i++){
      const part=this.tracks[parts[i]]
      if(!part)continue
      const level=this.sky*w[i]*trim[i]
      if(level===part.level)continue
      part.level=level
      part.gain.setTargetAtTime(level,when,tau)
      // The rising splash starts at the end of this 8 ms de-click. Cancel
      // that zero if the player reverses before the sound can start.
      if(part.stopAt>when)part.gain.cancelScheduledValues(when+.0001)
      if(this.sky===0){
        part.stopAt=Math.max(when,this.splashAt??0)
        part.gain.setValueAtTime(0,part.stopAt)
      }else part.stopAt=0
    }
  }
}

export class Boundary {
  constructor(c,out){
    this.ctx=c
    this.input=c.createBiquadFilter()
    this.input.type='highshelf';this.input.frequency.value=1460;this.input.gain.value=0
    this.bass=c.createBiquadFilter()
    this.bass.type='lowshelf';this.bass.frequency.value=174;this.bass.gain.value=0
    this.gate=c.createGain()
    // Two zero-gain shelves and unity trim are transparent in normal play.
    // The shared downstream send includes both the city and all score stems.
    this.veil=c.createBiquadFilter()
    this.veil.type='highshelf';this.veil.frequency.value=612;this.veil.gain.value=0
    this.trim=c.createGain()
    this.input.connect(this.bass).connect(this.veil).connect(this.trim).connect(this.gate).connect(out)
    this.severity=0
  }
  approach(severity,impact,age){
    const now=this.ctx.currentTime
    // The visitor may have skipped, lost focus or been waiting for the
    // eye. Key the return to the cut we actually presented.
    if(this.closing&&age>=9.79){
      const start=now+Math.max(0,9.83-age)
      const level=this.gate.gain
      level.cancelScheduledValues(now)
      level.setValueAtTime(0,start)
      // Rejoin the running stems over the whole title, both faults and the
      // release. The very first movement after waking is still quiet.
      for(const [t,v] of [[.41,.006],[1.29,.076],[2.68,.228],[4.53,.512],[6.72,.838],[8.08,.985],[8.77,1]])
        level.linearRampToValueAtTime(v,start+t)
      this.closing=false
    }
    const s=Math.min(1,Math.max(0,severity||0))
    if(s!==this.severity){
      this.severity=s
      const release=s?.19:.38
      this.input.gain.setTargetAtTime(-16.4*s,now,release)
      this.veil.gain.setTargetAtTime(-10.3*s*s,now,release)
      this.bass.gain.setTargetAtTime(2.2*s,now,release)
      this.trim.gain.setTargetAtTime(Math.pow(10,-10.8*s/20),now,release)
    }
    const hit=!!impact&&!this.held
    this.held=!!impact
    if(!hit)return
    // Keep the three playheads in phase under the independent A master.
    // The flutter, chant, silence and impact all belong to that recording.
    const gain=this.gate.gain
    gain.cancelScheduledValues(now)
    gain.setValueAtTime(gain.value,now)
    // Only start closing once Hush A is on the destination. Overlap the
    // first breath, leaving the intentional silences inside the cue intact.
    const from=gain.value
    for(const [dt,a] of [[.086,.93],[.186,.66],[.283,.31],[.395,.077],[.484,0]])
      gain.linearRampToValueAtTime(from*a,now+dt)
    this.closing=true
  }
}
