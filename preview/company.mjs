import * as T from 'three'
import {between,ease} from './city.mjs'
import {face} from './tracks.mjs'
import {footboard} from './platform.mjs'
const {clamp,lerp}=T.MathUtils,U=new T.Vector3(0,1,0)
const span=(d,a,b,c,e)=>between(d,a,b)*(1-between(d,c,e))
const pivot=new T.Quaternion()
/** The trailing order stays on the path at a switchback. Stop and turn on
 * the same two boot prints. Do not reflect a line of people through the leader. */
export class Company {
  constructor(rail,state={}){
    this.rail=rail
    this.s=rail.s
    this.turn=state.turn??0
    this.heading=state.heading??Math.round(this.turn)
    this.walkers=Array.from({length:6},(_,i)=>({p:null,d:state.steps?.[i]??(.093+.263*i)}))
    this.n=1
  }
  snapshot(){return {turn:this.turn,heading:this.heading,steps:this.walkers.map(k=>k.d)}}
  brake(target,speed,dt){
    const sign=target>.001?1:target<-.001?-1:0
    if(sign)this.heading=sign<0?1:0
    const end=this.heading
    if(this.turn!==end){
      if(Math.abs(speed)<.008)this.turn+=clamp(end-this.turn,-dt/.613,dt/.613)
      return 0
    }
    return target
  }
  reset(){for(const k of this.walkers)k.p=null}
  pose(d,i,guide){
    const {s,rail}=this
    const home=s.nearest(0,d)
    const queue=span(home,-9,-2.15,1.51,9.67)
    const b=rail.branch(d,3,10)
    const loc=b?.at??0
    const crease=b?span(loc,-1.43,.91,b.length,b.length+6.8):0
    const hall=span(d,50.22,55.04,76,80)
    const bend=span(d,106.3,108.35,127.5,131)
    // Widen the pitch around the inner circumference of the return bends.
    const tight=Math.max(crease,hall,bend,span(d,127,133.4,137,142))
    // On the outbound bend, take the inside line before the viewer rises
    // onto the street. The partner takes the outer line, behind the guide.
    const crossing=span(home,.787,5.82,9.123,13.419)
    const first=1.322+.168*tight+.141*crossing-.316*queue
    let gap=i?first+(i-1)*(1.169+.055*tight):0
    if(i>=2)gap+=2.06*queue
    const at=rail.ahead(d,-gap)
    const street=between(at,12.5,18.37)-between(at,42.5,49)
    let x=i===0?lerp(.294,.51,street):i===1?lerp(-.172,-.361,street):(i%2?-1:1)*(.205+.095*street)
    if(i<2)x=lerp(x,i?.207:-.247,crossing)
    const side=rail.branch(at,2,2)
    if(side){
      const narrow=span(side.at,-1.28,1.,side.length-.84,side.length+1.6)
      const corner=side.id==='veranda'?span(side.at,10.5,13.6,22.9,26.2):span(side.at,1.,3.48,14.82,16.63)
      x=lerp(x,(i%2?-1:1)*(.122-.095*corner),narrow)
    }
    if(guide){
      // Leave the return track to the guide.
      const pass=1-between(Math.abs(s.nearest(at,guide.s)),.38,1.93)
      x=lerp(x,Math.min(x,-.146),pass*(1-street))
    }
    const h=.005*(1-street)+footboard(s.nearest(0,at))
    const {p,v,u}=rail.at(d,-gap,x,h)
    const q=face(p,v,u).multiply(pivot.setFromAxisAngle(U,ease(this.turn)*Math.PI))
    return {p,q,v,u,at,x,gap}
  }
  walk(d,speed,dt,guide,view){
    const members=[]
    for(let i=0;i<=Math.max(1,this.n);i++){
      const state=this.walkers[i],body=this.pose(d,i,guide)
      const step=state.p?body.p.distanceTo(state.p):0
      // Indoor blocking may move the returned shot. Do not feed those
      // coordinates into the next measurement along the street.
      if(state.p)state.p.copy(body.p)
      else state.p=body.p.clone()
      state.d+=Math.min(step,1.61)
      const v=Math.abs(speed)>.001?Math.min(4.5,step/Math.max(dt,.005)):0
      members.push({...body,speed:v,d:state.d,hide:i>this.n||(!i&&view>.854)})
    }
    return {open:1,height:0,woman:members[0],man:members[1],party:members.slice(1,this.n+1),courier:guide,
            gravity:clamp((1.-members[0].u.y)*.5,0,1)}
  }
  board(shot,t,guide){
    // The glazed car is a two-passenger car. The remaining companions
    // wait together on the approach until it returns to the same sill.
    shot.courier=guide
    shot.party=this.n?[shot.man]:[]
    shot.gravity=0
    if(this.n===0)shot.man.hide=true
    for(let i=2;i<=this.n;i++){
      const b=this.pose(0,i,guide)
      shot.party.push({...b,d:this.walkers[i].d,speed:0,hide:t>51.15})
    }
    return shot
  }
}
