/** Replay only the approved local acting over the live gait. Absolute
 * roomMark is fractional, in 24 Hz master frames. Never tie the response
 * to the age of the page or drive a visitor's root from a recorded pose. */
import {Quaternion,Vector3,MathUtils} from 'three'
import {clips,samples} from './atelier-clips.mjs'
import {departure,faceTime} from './reaction.mjs'

const {smoothstep,clamp}=MathUtils
const decoded=[]
function curve(id){
  if(Array.isArray(id))return [id[0]*1e-7]
  if(!decoded[id]){
    let total=0
    decoded[id]=Float64Array.from(samples[id],x=>(total+=x)*1e-7)
  }
  return decoded[id]
}

function bind(root,[name,key,columns]){
  const bone=root.getObjectByName(name)
  if(!bone?.isBone)throw Error('Missing actor control '+name)
  const property=bone[key]
  const channels=columns.map(curve)
  const a=[],b=[]
  const saved=property.clone(),rotation=key==='quaternion'
  const left=rotation?new Quaternion():new Vector3(),right=left.clone()
  const target=left.clone()
  let dirty=false
  function write(w){
    saved.copy(property)
    dirty=true
    if(rotation)property.slerp(target,w)
    else property.lerp(target,w)
  }
  return {
    restore(){if(dirty){property.copy(saved);dirty=false}},
    fade(w){write(w)},
    sample(f,u,w){
      for(let i=0;i<channels.length;i++){
        const c=channels[i]
        a[i]=c[f]??c[0]
        b[i]=c[f+1]??a[i]
      }
      left.fromArray(a)
      right.fromArray(b)
      if(rotation)target.copy(left).slerp(right,u).normalize()
      else target.copy(left).lerp(right,u)
      write(w)
    }
  }
}
export function roomActing(root){
  let controls,previous,gesture
  function trace(clip){
    const {id,from,to,lead,release,tracks}=clip
    const links=tracks.map(v=>bind(root,v))
    let strength=0
    return {
      restore(){if(strength>0)for(const link of links)link.restore()},
      perform(mark,hold,dt,live,leaving){
        // A hand-operated look holds the direction of attention. Blink,
        // smile, breathing, and each delayed tail link keep their own time.
        if(!live){strength=0;return}
        if(!Number.isFinite(mark)||(hold&&id!=='look')){
          strength=Math.max(0,strength-dt/.26)
          if(strength>0)for(const link of links)link.fade(strength)
          return
        }
        // Only the departing face follows the new reading of the gesture.
        // Holding a cabinet and the R7 source clips retain their own clocks.
        const retime=id==='face'&&Number.isFinite(leaving)
        if(retime)mark=leaving
        const w=smoothstep(mark,from-lead,from)-smoothstep(mark,to,to+release)
        strength=w
        if(!w)return
        const x=clamp(retime?faceTime(mark):mark,from,to)-from,f=Math.floor(x)
        for(let i=0;i<links.length;i++){
          if(hold&&tracks[i][1]!=='quaternion')continue
          links[i].sample(f,x-f,w)
        }
      }
    }
  }
  return {
    restore(){
      gesture?.restore()
      if(controls)for(const c of controls)c.restore()
    },
    perform(v,shot,now){
      const dt=now-previous
      previous=now
      const live=v.atelier&&shot.atelier?.actor!==false&&!shot.prelude&&!shot.calm&&!v.hide
      if(!controls){
        if(!live||!Number.isFinite(shot.roomMark))return
        controls=clips.map(trace)
        gesture=departure(root)
      }
      for(const c of controls)c.perform(shot.roomMark,shot.roomHold,dt>=0&&dt<=.3?dt:1,live,shot.roomDeparture)
      if(live&&!shot.roomHold)gesture.play(shot.roomDeparture)
    }
  }
}
