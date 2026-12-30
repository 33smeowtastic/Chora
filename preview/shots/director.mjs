/** The walk is reversible. Time is only a parameter for the overture and
 * the two walks through the door. Stopping on the street stops the camera. */
import {Canal} from './canal.mjs'
import {Gate} from '../transit.mjs'
import {lowerGate} from '../joy-passage.mjs'
import {Quaternion,MathUtils} from 'three'
import {tracks,marks,rate,portico} from './shots.mjs'
import {nearestDoor,workshop} from '../stalls-catalog.mjs'
import {trackSubject} from '../rail-camera.mjs'
import {combine,composePortrait,turnCorner} from './portrait/lens.mjs'
const {smoothstep:fade,clamp,lerp}=MathUtils
const numeric=['d','seq','n','mm','near','focus','blur','farBlur','bokeh','face','alpha']
const vectors=['p','at','light','fog','hue','key','edge','clip','lamp','indoor']
const first=marks.get('entry')
const {walk:start,threshold,outside,pass:bridge}=portico
const envelope=(v,[a,b,c,d])=>fade(v,a,b)*(1-fade(v,c,d))
const left=marks.get('intro'),door=marks.get('workshop'),link=marks.get('link')
const q1=new Quaternion(),q2=new Quaternion()
const west=lowerGate(16,14).address,south=lowerGate(16,0).address
const up={x:0,y:1,z:0}
// The scored pan used to overtake the traveller between the two lower
// doors. Keep the original framing on both thresholds and ease into the
// west turn. Follow the actual foot position, including stops and reversals.
// Apply this to a copy, after portrait framing, never to the recorded take.
function verandaPan(mark,d,aspect){
  const t=(d-west)/(south-west)
  if(t<=-.96||t>=1.24)return mark
  const narrow=1-fade(aspect,.8,1.38)
  const cross=envelope(t,[0,.48,.48,1-.1*narrow])
  const step=(t-1)*envelope(t,[.57,.94,1,1.24])
  const turn=envelope(t,[-.96,-.54,-.44,-.21])
  const yaw=-(.065+.024*narrow)*cross+.132*narrow*step-.055*(1-narrow)*turn
  if(Math.abs(yaw)<1e-7)return mark
  return pan(mark,yaw)
}
function pan(mark,yaw){
  return {...mark,q:q1.fromArray(mark.q).multiply(q2.setFromAxisAngle(up,yaw)).normalize().toArray()}
}
// A map jump can start on a stretch where the original pan is already
// faster than the walk. Ease only that departure. Use distance, not input
// or elapsed time. Stopping holds the shot, and reversing retraces it.
// Corrections vanish at the selected spot and at both ends of each span.
function departurePan(mark,start,d,aspect){
  const x=d-start.at,narrow=1-fade(aspect,.8,1.38)
  let yaw=0
  switch(start.id){
    case 'street':
      yaw=-(.071+.002*narrow)*envelope(x,[-5.62,-2.38,-2.08+.38*narrow,0])
        +narrow*(.025*envelope(x,[0,.87,2.4,3.9])+.008*x*envelope(x,[-.75,-.33,.22,.8]))
      break
    case 'gallery':
      yaw=(.021-.010*narrow)*x*envelope(x,[-5.1,-2.73,2.49,6.4])
      break
    case 'workshop':
      if(mark.bypass)yaw=(.016-.009*narrow)*x*envelope(x,[0,.24,2.48,6.1])
      break
    case 'inn-west':
      yaw=.022*x*envelope(x,[-.32,.45,2.27,3.85])
      break
    case 'inn-east':
      yaw=.004*narrow*x*envelope(x,[-1.4,-.57,.49,1.33])
      break
    case 'over':
      yaw=.0045*narrow*x*envelope(x,[-2.6,-.62,1.72,3.28])
  }
  return yaw?pan(mark,yaw):mark
}
const angle=mm=>360/Math.PI*Math.atan(12/mm)
export function mixSample(a,b,v){
  const result={...a}
  for(const name of numeric)result[name]=lerp(a[name],b[name],v)
  for(const name of vectors){
    if(!a[name]||!b[name]){result[name]=v>.5?b[name]:a[name];continue}
    result[name]=a[name].map((x,i)=>lerp(x,b[name][i],v))
  }
  result.q=q1.fromArray(a.q).slerp(q2.fromArray(b.q),v).toArray()
  combine(a,b,v,result)
  return result
}
async function loadCurve(entry){
  const request=await fetch(new URL(entry.file,import.meta.url))
  if(!request.ok)throw Error('无法载入镜头表 '+entry.file)
  const binary=await request.arrayBuffer()
  const bytes=new Uint8Array(binary)
  const data=bytes[0]===31&&bytes[1]===139
    ?await new Response(new Blob([binary]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
    :JSON.parse(new TextDecoder().decode(binary))
  if(entry.registration){
    if(data.length!==694||data[0][0]!==1257||data.at(-1)[0]!==1950)throw Error('墙面足迹不完整')
    return data
  }
  if(data.length!==entry.last-entry.first+1||data[0].n!==entry.first||data.at(-1).n!==entry.last)
    throw Error('镜头路径不完整 '+entry.file)
  return data
}
export async function loadDirector(){
  const [first,second,steps]=await Promise.all([loadCurve(tracks[0]),loadCurve(tracks[1]),
    loadCurve({file:'./footfall.json.gz',registration:true})])
  return new Director(first.concat(second),steps)
}
export class Director{
  constructor(data,steps){
    this.data=data
    this.origin=data[start-first].d
    this.last=data.at(-1)
    this.stop=data[door-first].d
    this.dock=data[threshold-first].d
    this.handoff=data[link-first].d
    this.bypass=data[bridge-first].d
    if(steps)this.canal=new Canal(this,steps,mixSample)
    this.reset()
  }
  reset(site=null){
    this.canal?.reset()
    this.landing=site?.id?{id:site.id,at:site.at}:null
    this.returned=false
    this.centre=null
    this.approach=0
    this.previous=null
    this.n=null
  }
  connection(rail,d){
    return this.canal?this.canal.connection(rail,d):rail.branch(d)?0:1
  }
  covers(d,aspect,view){
    return !view&&aspect>0&&(this.canal!=null||d>=this.origin&&d<=this.handoff)
  }
  sample(n){
    const j=clamp(n,first,this.last.n)-first
    const i=Math.floor(j)
    if(j>i)return mixSample(this.data[i],this.data[i+1],j-i)
    // Integer samples can be offset on a bypass or while the player moves
    // early. Never write a local offset back to the master spline.
    const o=this.data[i]
    return {...o,p:o.p.slice(),q:o.q.slice(),at:o.at?.slice()}
  }
  locate(d,l=start,r=threshold){
    if(d<=this.data[l-first].d)return l
    if(d>=this.data[r-first].d)return r
    while(r-l>1){
      const mid=(l+r)>>1
      if(this.data[mid-first].d<d)l=mid
      else r=mid
    }
    const a=this.data[l-first].d,b=this.data[r-first].d
    return l+(d-a)/Math.max(1e-8,b-a)
  }
  // The first two seconds back on the street are a walking start. Read
  // speed from the recorded stride at the traveller's actual foot position.
  // No clock advances while stopped, turning back, or examining a display.
  departure(d,dt){
    if(!this.returned||d<this.dock||d>=this.data[portico.depart-first].d)return null
    const n=this.locate(d,outside,portico.depart)
    return (this.sample(n+dt*rate).d-d)/dt
  }
  passBy(d){
    // Match position and velocity at both ends of the non-visiting path.
    // The returning party has its own, closer path and never uses this arc.
    const a=this.data[door-first],b=this.data[bridge-first]
    const pre=this.data[door-first-1],post=this.data[bridge-first+1]
    const length=b.d-a.d,t=clamp((d-a.d)/length,0,1)
    const normal=fade(t,0,1)
    const o=mixSample(a,b,normal)
    const s=t*(1-t)*(1-t)*length/(a.d-pre.d)
    const e=t*t*(t-1)*length/(post.d-b.d)
    const arc=(u,v,x,y)=>lerp(u,v,normal)+(u-x)*s+(y-v)*e
    for(const name of ['p','q','at'])o[name]=a[name].map((x,i)=>arc(x,b[name][i],pre[name][i],post[name][i]))
    o.q=q1.fromArray(o.q).normalize().toArray()
    for(const name of ['mm','focus','near'])o[name]=arc(a[name],b[name],pre[name],post[name])
    // A passing traveller never fires the room or its expression cues.
    o.n=lerp(door,bridge,t)
    o.d=d
    // Never infer an interior from a mileage on the bypass.
    o.bypass=true
    return o
  }
  /** Maintain the fourth display without driving through it. Only the
   * affirmative visit follows the path into the building. A detour back
   * into the street rejoins the exact outward path via the same two marks. */
  street(d,dt,entering,actor){
    if(d<this.stop-.25||d>this.bypass+.25)this.returned=false
    const near=this.sample(this.locate(d))
    const far=this.sample(this.locate(d,outside,Math.min(1256,this.last.n)))
    let o
    if(d<=this.stop)o=near
    else if(d>=this.bypass)o=far
    else{
      o=this.passBy(d)
      if(this.returned){
        // The camera the player left at the sill is the starting point
        // of either the forward walk or a reverse walk to EntityAnchor.
        if(d>=this.dock)o=far
        else{
          const seat={...far,p:[far.p[0],far.p[1],far.p[2]+this.dock-d]}
          o=mixSample(o,seat,fade(d,this.stop,this.dock))
        }
      }
    }
    if(this.approach!==Number(entering))this.approach=clamp(this.approach+(entering?1:-1)*dt*portico.approach,0,1)
    if(this.approach&&d>this.stop&&d<this.bypass){
      const w=fade(this.approach,0,1)
      const target=d>this.dock?{...near,p:[near.p[0],near.p[1],near.p[2]+this.dock-d]}:near
      o=mixSample(o,target,w*(1-fade(d,this.dock,this.bypass)))
    }
    // The camera never leads a change of walking direction. This is a
    // response to the foot position, not a look-ahead on the next shop.
    const valid=d>16.9&&d<37.2
    if(!valid)this.centre=null
    else{
      const z=actor.p.z
      if(this.centre===null||Math.abs(this.centre-z)>1.1)this.centre=z
      this.centre=lerp(this.centre,z,1-Math.exp(-portico.follow*dt))
      const sway=envelope(d,portico.parallel)
      o.p=[o.p[0],o.p[1],lerp(o.p[2],this.centre,sway)]
    }
    o.shop=nearestDoor(d)?.id??null
    return o
  }
  frame(shot,{d,dt,aspect,view,intro,entering,visit,time=null,down=false,phase,invite}){
    const inside=visit?.active
    const coverage=inside?1:(shot.turnout??1)*
      (this.canal?1:fade(d,1.25,this.origin)*(1-fade(d,this.handoff,this.last.d)))
    const weight=inside?1:coverage*(1-fade(view,0,.96))
    // With a manual shoulder move the eye will be applied once, after
    // composing this frame. Only the optical cues taper separately.
    const position=shot.eyeTransit?coverage:weight
    if(position<=0){this.n=null;this.centre=null;this.previous=null;return}
    let o
    if(inside)o=visit.pose(shot)
    else if(time!==null&&this.canal)o=this.canal.lift(time,down,dt,phase)
    else{
      o=this.canal&&(d>=this.handoff||d<this.origin)
        ?this.canal.street(d,dt,invite,aspect<1.38):this.street(d,dt,entering,shot.woman)
      if(aspect<1.38&&d>0&&d<this.origin)turnCorner(o,d,this.origin)
      if(intro?.active){
        const k=fade(intro.dolly,0,1)
        const take=this.sample(Math.min(start,first+intro.elapsed*rate))
        if(!intro.interrupted||!k)o=take
        else o=mixSample(take,o,k)
        o.alpha=take.alpha*(1-fade(intro.skip,0,1))
        shot.headline=o.alpha*weight
      }
    }
    this.n=o.n
    this.previous=o
    // Store raw marks for reversible branches. Reframe only the result,
    // or a second visit would inherit a portrait correction twice.
    if(aspect<1.38)o=composePortrait(o,aspect,visit,time)
    if(time===null&&!inside&&!intro?.active){
      if(this.canal?.branch)o=verandaPan(o,d,aspect)
      if(this.landing){
        if(Math.abs(d-this.landing.at)>6.4)this.landing=null
        else o=departurePan(o,this.landing,d,aspect)
      }
    }
    const cam=shot.cam
    if(position>=.99999){
      cam.p.fromArray(o.p);cam.q.fromArray(o.q).normalize()
      cam.fov=angle(o.mm);cam.near=o.near
      if(time!==null&&this.canal&&!inside&&shot.onLift&&!shot.flying){
        // The moving eye crosses between the two passengers. Leave the
        // ears and coat visible until they have cleared their own edge.
        // On the way back, keep the tall companion out of the near plane.
        // A hand drag can reveal an edge for six more ticks.
        const margin=.24
        if(time<=Gate.below+margin)shot.woman.hide=false
        if(time<=72+margin&&shot.man&&shot.party?.includes(shot.man))shot.man.hide=false
      }
    }else if(shot.turnout>0&&shot.turnout<1){
      const street={p:cam.p.clone().fromArray(o.p),q:cam.q.clone().fromArray(o.q).normalize(),fov:angle(o.mm),near:o.near}
      const {p,u,v}=shot.woman
      // Follow the traveller through the change of perspective, keeping
      // the sightline through the eye rather than aiming at the next rack.
      const aim=trackSubject(cam,street,position,p.clone().addScaledVector(u,.98),u,v,0)
      cam.p.copy(aim.p);cam.q.copy(aim.q);cam.fov=aim.fov;cam.near=aim.near
    }else{
      cam.p.lerp({x:o.p[0],y:o.p[1],z:o.p[2]},position)
      cam.q.slerp(q1.fromArray(o.q).normalize(),position)
      cam.fov=lerp(cam.fov,angle(o.mm),position)
      cam.near=lerp(cam.near||.039,o.near,position)
    }
    const [section,slab,bend,porch,hall]=o.clip
    // The bank belongs to the standing position. Dimming the optical cue
    // during a user-initiated V must not suddenly reopen the outer facade.
    const bank=shot.eyeTransit&&shot.bridgeSlab&&d>116?position:weight
    shot.section=lerp(shot.section||0,section,bank)
    shot.bridgeSlab=lerp(shot.bridgeSlab||0,slab,bank)
    shot.bendRail=lerp(shot.bendRail||0,bend,weight)
    shot.porch=lerp(shot.porch||0,porch,weight)
    if(weight>.5)shot.hallRail=hall>.5
    if(bank>.5)shot.returnArc=0
    if(shot.courier)shot.courier.look=o.face*weight
    // Retain the geometry of the focus pool, its falloff and sight range.
    // Never apply the proof's exposure, chroma, toe or secondary fog tint.
    const {n,focus,blur,bokeh,farBlur}=o
    const [airStart,length,density,falloff]=o.fog??[focus+3,43,.57,.28]
    const [low,high]=o.light??[.77,1.16]
    const [nearStart,nearEnd,transmission]=o.edge??[0,1,1]
    const glass={
      ray:{p:o.p,q:o.q,mm:o.referenceMM??o.mm},
      axis:o.key??[.48,.45,.53,.60],
      shade:[falloff,.395*clamp(1-low,0,.69),.36*clamp(high-1,0,.25),1],
      edge:[nearStart,Math.max(nearStart+.01,nearEnd),.335*(1-transmission),0],
      air:[Math.max(focus+.53,airStart),Math.max(8,length),.152*density,0]
    }
    const cue={n,focus,blur,bokeh,farBlur,glass}
    cue.wick=envelope(o.n,portico.wick)
    cue.inside=o.bypass?0:envelope(o.n,portico.cover)
    cue.atelier=shot.atelier
    cue.day=weight
    cue.mix=weight
    shot.focalPlane=o.focus
    shot.cue=cue
    return o
  }
}
export const stage=Object.freeze({first,start,threshold,outside,left,door,link,workshop,turn:portico.turn,pivot:portico.pivot})
