/** Signed metres on the same physical walk. A track address remains on the
 * published 186 m survey. Integrate footsteps in the selected route's true
 * distance, mapping back to addresses only for station signs and the guide. */
import * as T from 'three'
import {quayHeight} from './shots/landing/grade.mjs'
import {vec,between,ease} from './city.mjs'
const {lerp,clamp}=T.MathUtils
const V=T.Vector3,Q=T.Quaternion,U=new V(0,1,0)
export const face=(p,v,u)=>new Q().setFromRotationMatrix(new T.Matrix4().lookAt(p,p.clone().add(v),u))
export const camera=(p,to,u,fov)=>({p,q:face(p,to.clone().sub(p),u),fov})
export const mixCam=(a,b,k)=>({p:a.p.clone().lerp(b.p,k),q:a.q.clone().slerp(b.q,k),fov:lerp(a.fov,b.fov,k)})
function veranda(survey,chart){
  const {start,end,length,tags,rows}=chart
  const pts=rows.map(([s,x,y,z,tx,ty,tz])=>({s,p:vec([x,y,z]),v:vec([tx,ty,tz])}))
  function walk(s,x=0,h=0){
    if(s<=0||s>=length)return survey.walk(s<=0?start+s:end+s-length,x,h)
    let a=0,b=pts.length-1
    while(b-a>1){const m=(a+b)>>1;if(pts[m].s<s)a=m;else b=m}
    const l=pts[a],r=pts[b],k=(s-l.s)/(r.s-l.s)
    const v=l.v.clone().lerp(r.v,k).normalize()
    const rail=v.clone().cross(U).normalize()
    // The quay survey includes the 5mm walking clearance on the approach.
    const taper=between(s,0,.28)*(1-between(s,length-.28,length))
    const p=l.p.clone().lerp(r.p,k).addScaledVector(rail,x).addScaledVector(U,h-.005)
    const join=s<length*.5?start+s:end+s-length
    const u=U.clone()
    const heel=s>tags.heel
    if(heel||taper<1){
      const f=survey.walk(join,x,h)
      if(taper<1){
        p.lerp(f.p,1-taper)
        rail.lerp(f.r,1-taper).normalize()
      }
      if(heel){
        // Pitch changes over the final curve. Preserve the surveyed
        // footprint and transverse offsets, including their original taper.
        u.lerp(f.u,between(s,tags.heel,length-.67)).projectOnPlane(rail).normalize()
        v.copy(u).cross(rail).normalize()
      }else u.lerp(f.u,1-taper).normalize()
      if(taper<1)v.lerp(f.v,1-taper).normalize()
    }
    // The outward walk crosses above the west ramp in plan. Only the
    // returning deck, after the window turn, carries the new gradient.
    if(s>=tags.rimOut)p.y+=quayHeight(p.x,-p.z)
    return {p,r:rail,v,u}
  }
  return {start,end,length,walk,tags}
}

const modulo=(x,L)=>(x%L+L)%L
export class Railway{
  constructor(survey,chart,stored={}){
    this.s=survey
    this.routes=[
      {id:'veranda',title:'快乐发酵池外廊',main:'南岸栈桥',...veranda(survey,chart),door:chart.tags.notice,inside:[chart.tags.rimIn,chart.tags.rimOut]}
    ]
    for(const r of this.routes){
      r.span=r.end-r.start;r.scale=r.length/r.span;r.extra=r.length-r.span
      r.enabled=!!stored[r.id]
      r.address=x=>r.start+x/r.scale
      r.focus=r.address(r.door)
    }
  }
  snapshot(){return Object.fromEntries(this.routes.map(r=>[r.id,r.enabled]))}
  get circumference(){return this.routes.reduce((n,r)=>n+(r.enabled?r.extra:0),this.s.length)}
  metres(a){
    const d=this.s.wrap(a)
    let v=d
    for(const r of this.routes)if(r.enabled)v+=clamp((d-r.start)/r.span,0,1)*r.extra
    return v
  }
  address(v){
    v=modulo(v,this.circumference)
    for(const r of this.routes)if(r.enabled&&v>r.start){
      if(v<r.start+r.length)return r.address(v-r.start)
      v-=r.extra
    }
    return this.s.wrap(v)
  }
  ahead(d,m){return this.address(this.metres(d)+m)}
  to(d,goal){
    const n=this.circumference
    return modulo(this.metres(goal)-this.metres(d)+n*.5,n)-n*.5
  }
  local(d,r){
    if(d<r.start)return d-r.start
    const n=r.enabled?r.length:r.span
    if(d>r.end)return n+d-r.end
    return n*(d-r.start)/r.span
  }
  branch(d,from=0,to=0){
    const r=this.routes.find(r=>r.enabled&&d>=r.start-from&&d<=r.end+to)
    if(r)return {...r,at:this.local(d,r)}
  }
  offer(d){return this.routes.find(r=>d>=r.start-8.6&&d<=r.end+10.26)}
  // Progress is an address, not an entrance. Walking past half way or
  // turning around inside a room must not change the way we came in.
  observe(from,d,arrival=0){
    for(const r of this.routes){
      if(d<r.start||d>r.end){r.entered=0;continue}
      if(arrival)r.entered=arrival<0?-1:1
      else if(from<r.start)r.entered=1
      else if(from>r.end)r.entered=-1
    }
  }
  origin(d){
    return this.routes.find(r=>d>=r.start&&d<=r.end)?.entered||0
  }
  at(d,delta=0,x=0,h=0){
    const j=this.ahead(d,delta),r=this.routes.find(r=>r.enabled&&j>r.start&&j<r.end)
    return r?r.walk(this.local(j,r),x,h):this.s.walk(j,x,h)
  }
  // A switch moves only once both the last passenger and the lens have
  // left its tongue. If already in the room, the train first retraces the
  // occupied part of the route in world space, with all followers present.
  clearance(r,party,sign){
    return sign>0?r.start-1.938:r.end+Math.max(7.03,2.12+1.265*party)
  }
  plan(d,r,side,party,sign=0,stop=false,stopAt=r.focus){
    if(!sign)sign=d<r.start?1:d>r.end?-1:(d-r.start<r.end-d?1:-1)
    const start=this.clearance(r,party,sign)
    const goal=stop?stopAt:(sign>0?r.end+Math.max(2.7,1.17*party+.33):r.start-2.15)
    if(r.enabled===side)return {goal}
    if(d<=this.clearance(r,party,1)||d>=this.clearance(r,party,-1)){
      r.enabled=side
      return {goal}
    }
    return {goal:start,next:{r,side,goal,sign}}
  }
}

/** A rolling strip and independent wheel distance. The guide never drives
 * through the observatory room or the cellar, even on a reverse traversal. */
export class Guide{
  constructor(survey,state={}){
    this.s=survey
    const rows=this.rows=[]
    const intervals=Math.ceil(survey.length/.035)
    let prev,d=0
    for(let i=0;i<=intervals;i++){
      const s=survey.length*i/intervals,p=survey.rail(s,.79,.1305).p
      if(prev)d+=p.distanceTo(prev)
      rows.push(d);prev=p
    }
    this.odo=d
    this.at=state.at??null
    this.vel=state.vel??0
    this.clock=state.clock??0
    this.facing=state.facing??1
    this.parking=state.parking
    this.hand=state.hand??0
  }
  snapshot(){return {at:this.at,vel:this.vel,clock:this.clock,facing:this.facing,parking:this.parking,hand:this.hand}}
  pose(s,t){
    const {p,u,v}=this.s.rail(s,.79,.1305)
    const x=this.s.wrap(s)/this.s.length*(this.rows.length-1)
    const j=clamp(Math.floor(x),0,this.rows.length-2)
    const d=lerp(this.rows[j],this.rows[j+1],x-j)+Math.floor(s/this.s.length)*this.odo
    return {p,q:face(p,v,u),d,s,t,speed:this.vel}
  }
  tick(d,speed,count,dt,time,freeze=false){
    if(Math.abs(speed)>.11)this.facing=Math.sign(speed)
    if(time!=null){
      if(this.parking==null){this.parking=this.at??2.18;this.hand=this.clock}
      // A siding is not fitted through the saloon. The car is left at the
      // platform. A smooth withdrawal brings it back as the pair alights.
      const f=between(time,this.s.base,46.19)
      const park=this.parking+this.s.nearest(this.parking,this.s.nearest(0,this.parking)>0?2.18:185.55)
      this.at=lerp(this.parking,park,f)
      this.vel=0
      return this.pose(this.at,this.phase(this.hand+Math.min(7.92,time-this.s.base)))
    }
    this.parking=null
    const root=this.s.nearest(0,d)
    const take=between(root,-5.4,-.3)*(1-between(root,1.2,10.86))
    const lead=this.facing>0?lerp(2.21,2.18,take):-(2.01+count*1.126)
    // The guide waits where the curved right rail clears both silhouettes.
    // Walkers catch up naturally. The machine accelerates along the measured
    // rail, never along a straight line through the wall or the companions.
    const waiting=this.facing>0?between(root,-.2,3.23)*(1-between(root,10.387,11.806)):0
    const target=d+lerp(lead,13.694-root,waiting)
    if(this.at==null)this.at=target
    const gap=this.s.nearest(this.at,target)
    const desired=clamp(speed*(1-(this.facing>0?.061:0)*take)+2.47*gap,-5.32,5.32)
    const change=clamp(desired-this.vel,-dt*6.78,dt*6.78)
    let step=dt*(this.vel+.5*change)
    this.vel+=change
    if(Math.abs(speed)<.03&&this.vel*gap>0&&Math.abs(step)>Math.abs(gap)){step=gap;this.vel=0}
    this.at+=step
    if(!freeze)this.clock+=dt
    return this.pose(this.at,this.phase())
  }
  phase(clock=this.clock){
    // A continuous portion of the score. Oscillation avoids an instantaneous
    // wrap between the forward and rear-facing ends of the animation.
    const k=modulo(clock,76.6)
    return k<=38.3?k:76.6-k
  }
}
