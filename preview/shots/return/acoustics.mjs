// The pressure wave follows the real notices, including retreat and re-entry.
// Each effect is an edited stereo recording, independent of the score bus.
export const pressureClips=['rail-1','rail-2','rail-3','rail-4',
  'sounder-1','sounder-2','sounder-3','break-1','break-2']
// The chosen dry takes. The final spoken summons has no serial number.
// The counter remains a live element in the written notice.
export const spoken=['./score/voices/01-Meow-O.wav','./score/voices/02-Mister-Skeleton.wav','./score/voices/03-system.wav']
const level=[.54,.70,.80]
// File length (including the natural breath) plus one 24 Hz update.
// Keep the timing the same with the master muted or the files unavailable.
export const reading=[0,...[6.66,5.32,5.718].map(t=>t+1/24)]
export function speaking(amb){
  return !!amb.speech&&amb.voices.has(amb.speech.voice)
}
// A change of mode retires the source. On retreat filter the direct path
// before the diffuse tail, then retire the source below audibility.
export function leaveSpeech(amb,retreat=false){
  amb.sounding?.silence(!retreat)
  if(speaking(amb)){
    const v=amb.speech.voice
    if(retreat){
      const t=amb.context.currentTime
      v.gain.gain.setTargetAtTime(0,t,.118)
      v.source.stop(t+.82)
      amb.receding=v
    }else amb.stop(v)
  }
  amb.speech=amb.waitLine=amb.nextLine=null
}
export function advanceSpeech(amb,dt,distance=0){
  if(distance>.09){
    amb.waitLine=amb.nextLine=null
    amb.sounding?.distance(distance)
  }
  const live=amb.speech,wait=amb.waitLine
  if(!(live||wait)||dt<=0||amb.paused||amb.handed)return
  if(live){
    const c=amb.context
    live.stall=c.state!=='running'||live.clock===c.currentTime?live.stall+dt:0
    live.clock=c.currentTime
    if(live.stall>.65)leaveSpeech(amb)
  }else if(wait){
    // A cold decoder may be a few ticks behind. Don't start a whole line
    // after the player has left or an outage has lasted most of the cue.
    wait.elapsed+=dt
    if(wait.elapsed>.85)amb.waitLine=null
    else if(amb.context.state==='running'&&amb.buffers['line-'+wait.rank])say(amb,wait.rank,false)
  }
}
function say(amb,rank,retry=true){
  if(!spoken[rank-1]||amb.quiet||amb.paused||amb.handed||!amb.engaged||!amb.context)return
  if(speaking(amb)){
    // A quick retreat and re-entry must not restart a syllable, double
    // a line or play a stale, queued warning after the pilot has left.
    if(amb.speech.rank!==rank)amb.nextLine=rank
    return
  }
  if(amb.voices.has(amb.receding))amb.stop(amb.receding)
  amb.receding=null
  const pan=[0,-.238,.216,-.038][rank]
  const voice=amb.play('line-'+rank,level[rank-1],pan,1,0,0,null,amb.sounding?.feed??amb.effects??amb.master)
  if(!voice){
    if(retry)amb.waitLine={rank,elapsed:0}
    return
  }
  amb.sounding?.place(rank)
  amb.waitLine=null
  amb.speech={rank,voice,clock:amb.context.currentTime,stall:0}
  voice.source.addEventListener('ended',()=>{
    if(amb.speech?.voice!==voice)return
    const next=amb.nextLine
    amb.nextLine=amb.speech=null
    if(next)say(amb,next)
  },{once:true})
}
export function tread(heel,body,survey,onStreet,fallback){
 if(!onStreet)return 'wood'
 const at=Number.isFinite(body.at)?body.at:fallback
 // Use the rail, not walk(), which is offset onto the shop paving. This
 // check also works across the inversion and when the two walkers straddle
 // a crossover. A room off the deck cannot inherit its track address.
 if(survey&&Number.isFinite(at)){
  const {p,r,u,v}=survey.rail(at),local=heel.clone().sub(p)
  if(Math.abs(local.dot(r))<1.025&&Math.abs(local.dot(u))<.13&&Math.abs(local.dot(v))<.43)return 'rail'
 }
 const {x,y,z}=heel
 if(x < -10.4&&x > -14.02&&y>1.913&&y<2.125&&-z>17.97&&-z<44.03)return 'stone'
 return 'wood'
}
export function pulse(amb,id,rank=0){
 if(id==='cancel'||id==='sounder'){
  for(const v of amb.foam??[])if(amb.voices.has(v))amb.stop(v)
  amb.foam=[];amb.nextLine=amb.waitLine=null
  if(id==='cancel')return
 }
 if(amb.quiet||amb.paused||amb.handed||!amb.engaged||!amb.context)return
 const plays=(name,level,pan,pitch,travel,offset=0)=>{
  const v=amb.play(name,level,pan,pitch,offset,0,null,amb.effects??amb.master)
  if(v&&travel){
   const now=amb.context.currentTime
   v.pan.setValueAtTime(pan,now)
   v.pan.linearRampToValueAtTime(-pan*.61,now+travel*.55)
   v.pan.linearRampToValueAtTime(0,now+travel)
  }
  if(id==='sounder'&&v)amb.foam.push(v)
  return v
 }
 if(id==='sounder'){
  const i=rank-1
  const v=plays('sounder-'+rank,[.388,.452,.592][i],[.47,-.52,.41][i],1,[1.69,1.6,2.25][i])
  say(amb,rank)
  return v
 }
 if(id==='break'){
   // Both local cues have a quiet lead-in (45 / 60 ms). Keep the
   // short attack ramp but land the transient against the wardrobe.
   if(rank===3)return plays('break-2',.36,-.047,.783,.19,.049)
   return plays('break-'+rank,rank===2?.38:.296,rank===2?.21:-.19,1,.253,rank===2?.049:.034)
 }
}
