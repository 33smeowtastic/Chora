/** Survey table and camera traveller. Positions are expressed in metres, with local gravity. */
import * as T from 'three'
import {vec,qcam,qbody,between,ease} from './city.mjs'
import {crossfall} from './platform.mjs'
const V=T.Vector3,Q=T.Quaternion,l=T.MathUtils.lerp,UP=new V(0,1,0)
const orient=(p,goal,up)=>new Q().setFromRotationMatrix(new T.Matrix4().lookAt(p,goal,up)).normalize()
const lerp=(p,q,t)=>p.clone().lerp(q,t), rotate=(p,q,t)=>p.clone().slerp(q,t)
import {lineUp,crossing,Gate,Horizon} from './transit.mjs'
const t2deg=360/Math.PI
// Integrate an eased velocity, clamping to a straight run after the ramp.
// Both directions use one set of footprints. During a manual reversal the
// passage clock holds its value, so only the orientation can change.
const sill=.237
function ramp(t,a,b){
  const x=(t-a)/(b-a)
  return (b-a)*(x<=0?0:x>=1?x-.5:x*x*x*(1-.5*x))
}
function stepOff(t,duration,rate,male){
  const start=male?0.24:0.176,full=male?0.5:0.41,brake=0.724
  // Choose the cruising speed from the integral so this step lands at
  // exactly the original point and matches the next step's velocity.
  const peak=(2-rate*(duration-brake))/(duration+brake-start-full)
  return {
    at:peak*ramp(t,start,full)+(rate-peak)*ramp(t,brake,duration),
    speed:peak*between(t,start,full)+(rate-peak)*between(t,brake,duration)
  }
}
function pivot(t,duration){
  const edge=.046
  return t>=duration?1:(ramp(t,0,edge)-ramp(t,duration-edge,duration))/(duration-edge)
}
function drift(a,b,t){
  return {p:lerp(a.p,b.p,t),q:rotate(a.q,b.q,t),fov:l(a.fov,b.fov,t)}
}
function profile(rows,s){
  const n=rows.length-1
  if(s<=rows[0].s)return rows[0]
  if(s>=rows[n].s)return rows[n]
  let a=0,b=n
  while(b-a>1){const m=(a+b)>>1;if(rows[m].s<=s)a=m;else b=m}
  const A=rows[a],B=rows[b]
  const t=(s-A.s)/(B.s-A.s)
  return {p:lerp(A.p,B.p,t),v:lerp(A.v,B.v,t).normalize(),u:lerp(A.u,B.u,t).normalize(),x:l(A.x,B.x,t)}
}
const person=x=>({p:vec(x.p),q:qbody(x.q),speed:x.v,d:x.dist})
const sample=x=>({
  time:x.t,height:x.height,open:x.open,woman:person(x.woman),man:person(x.man),
  cam:{p:vec(x.camera.p),q:qcam(x.camera.q),fov:t2deg*Math.atan(10.125/x.camera.lens)}
})
const mul=(v,k)=>v.clone().multiplyScalar(k)
const blending=(a,b,f)=>({p:lerp(a.p,b.p,f),q:rotate(a.q,b.q,f),d:l(a.d,b.d,f),speed:l(a.speed,b.speed,f)})
export const dock=Horizon
export const places=[
  {name:'树根门廊',at:0},
  {name:'发条市集',at:25.4},
  {name:'弦廊',at:50.6},
  {name:'竖壁',at:64},
  {name:'倒悬弦桥',at:95.4},
  {name:'快乐发酵池',at:133.0},
  {name:'回望根系',at:154.4,atPoint:[4.63,8.61,8.342],aperture:64.28},
  {name:'东岸全景',at:163.1}
]
export function station(s){
  return s<14?'树根门廊':s<46?'发条市集':s<58?'弦廊':s<70?'造物集 · 竖壁':s<106?'倒悬弦桥':s<136?'快乐发酵池':s<171?'南岸归道':'树根门廊'
}
export class Survey {
  constructor(line,ride) {
    this.line=line
    this.length=line.length
    this.rows=line.route.map(([s,x,y,z,tx,ty,tz,ux,uy,uz,k])=>({s,p:vec([x,y,z]),v:vec([tx,ty,tz]),u:vec([ux,uy,uz]),x:k}))
    this.ride=ride.map(sample)
    this.approachTime=3.45
    this.farTime=this.ride.at(-1).time
    this.top=Gate.exit
    this.base=this.ride[0].time-this.approachTime
    this.look=vec(line.look).normalize()
    this.side=this.look.clone().cross(UP).normalize()
    this.basis=new T.Matrix4().makeBasis(this.side,UP,this.look.clone().negate())
    this.origin=vec(line.tree).addScaledVector(this.side,.45*line.scale).addScaledVector(UP,.24*line.scale)
    lineUp(this)
  }
  map([x,y,z]){return new V(x,y,z).applyMatrix4(this.basis).multiplyScalar(this.line.scale).add(this.origin)}
  cameraDock(cam){
    const toLocal=this.basis.clone().transpose()
    const p=cam.p.clone().sub(this.origin).applyMatrix4(toLocal).multiplyScalar(1/this.line.scale)
    const f=new V(0,0,-1).applyQuaternion(cam.q).applyMatrix4(toLocal).normalize()
    const target=p.clone().addScaledVector(f,-p.z/f.z)
    return {position:p.toArray(),target:target.toArray(),fov:cam.fov}
  }
  getPose(dock){
    const p=this.map(dock.position),goal=this.map(dock.target)
    return {p,q:orient(p,goal,UP),fov:dock.fov}
  }
  wrap(s){return (s%this.length+this.length)%this.length}
  nearest(s,goal){return this.wrap(goal-s+this.length*.5)-this.length*.5}
  rail(s,x=0,h=0){
    const {p,u,v}=profile(this.rows,this.wrap(s)),r=v.clone().cross(u).normalize(),top=r.clone().cross(v).normalize()
    return {p:p.clone().addScaledVector(r,x).addScaledVector(top,h),r,u:top,v}
  }
  point(s,x=0,h=0){
    const {p,v,u,x:off}=profile(this.rows,this.wrap(s))
    const r=v.clone().cross(u).normalize()
    const up=r.clone().cross(v).normalize()
    return {p:p.clone().addScaledVector(r,x+off).addScaledVector(up,h),r,u:up,v}
  }
  walk(s,x,h){
    const point=this.point(s,x,h)
    point.v=this.point(s+.06,x,h).p.sub(this.point(s-.06,x,h).p).normalize()
    return point
  }
  foot(s,male){
    s=this.wrap(s)
    const street=between(s,12.5,18.37)-between(s,42.5,49)
    const k=s-(male?1.006-.131*street:0)
    const x=male?l(-.172,-.361,street):l(.294,.51,street)
    const {p,u,v}=this.walk(k,x,.005*(1-street))
    const q=orient(p,p.clone().add(v),u)
    return {p,q,u,v}
  }
  follow(s,view=0){
    s=this.wrap(s)
    const corner=between(s,51,57)-between(s,74,79)+between(s,104,110)-between(s,129,134)
    const market=between(s,15.5,22)-between(s,41,49)
    const wallZ=l(1.772,1.545,corner)
    const lookS=s-4.64+.48*market
    const {p,u}=this.walk(lookS,-.425*corner+.384*market,wallZ)
    const target=this.walk(s+.824,-.494*market,l(1.28,.777,corner)).p
    let normal={p,q:orient(p,target,u),fov:53.3+4.2*corner}
    const d=this.nearest(0,s)
    if(d>-4.6&&d<9.7){
      const openingPan=between(d,-3.483,-.23)*(1-between(d,1.27,5.861))
      const x=.634+.27*d+1.219*openingPan
      const home=between(d,-2.23,-.218)-between(d,1.02,5.89)
      const eye=vec([x,-.094+d*.925-.559*home,1.440+.084*d-.259*home+.259*openingPan])
      const opening={p:eye,q:orient(eye,eye.clone().add(vec([-.494-2.04*openingPan,16,2.083-.506*openingPan])),UP),fov:55.55}
      normal=drift(normal,opening,between(d,-4.6,-.5)*(1-between(d,2,9.7)))
    }
    const reveal=between(d,-2,0)-between(d,4,7.6)
    const close=between(d,-1.783,-.267)-between(d,1.03,6.)
    if(reveal>0){
      normal.q.multiply(new Q().setFromAxisAngle(new V(1,0,0),(-.099+.092*close)*reveal))
      normal.fov+=(5.49-2.463*close)*reveal
    }
    // Let both travellers come into view around the two tight return bends.
    const shoulder=between(s,128.4,131.7)-between(s,136,143.4)
      +between(d,-5.5,-2.95)-between(d,-3.225,.785)
    if(shoulder>0){
      const b=this.walk(s-3.34,.946,1.82)
      const aim=this.walk(s+.824,0,.88).p
      normal=drift(normal,{p:b.p,q:orient(b.p,aim,b.u),fov:63},shoulder)
    }
    const dip=between(d,-3.48,-1.854)-between(d,-1.32,-.135)
    if(dip>0)normal.q.multiply(new Q().setFromAxisAngle(new V(1,0,0),-.087*dip))
    if(view>0){
      const fp=this.walk(s,.294,1.254)
      const aim=this.walk(s+1.87,.21,1.316).p
      const eye=fp.p.addScaledVector(fp.v,.099)
      return drift(normal,{p:eye,q:orient(eye,aim,fp.u),fov:61},view)
    }
    return normal
  }
  shoulder(s,view,traveller){
    const f=ease(view),cam=this.follow(s,f)
    const h=between(view,.1,.594)-between(view,.728,1)
    if(h>0)cam.p.addScaledVector(new V(.42,.685,0).applyQuaternion(traveller.q),h)
    return cam
  }
  bridge(t,back=0,entryTurn=0){
    const f=between(t,this.base,44)
    const g=Math.max(0,(t-this.base)/(44-this.base))
    const row=this.ride[0]
    const cam=drift(this.follow(0),row.cam,f)
    // Turn with the pair before the dolly passes the lamp. Keep the
    // trailing boot inside the frame while it clears the left rail.
    const pan=between(t,this.base,41.74)*(1-between(t,42.28,43.68))
    const dip=between(t,this.base,42.12)*(1-between(t,42.34,43.59))
    cam.q.multiply(new Q().setFromEuler(new T.Euler(-.109*dip,.186*pan,0,'YXZ')))
    const link=male=>{
      const a=this.foot(0,male),b=male?row.man:row.woman
      // Turn inboard before the first lamp. There is no gangway outside
      // that balustrade. Keep enough space between the coat and the skirt.
      const along=(x,y)=>male?.89*x+.11*y-.719*x*x*(1-x):.79*x+.21*y
      const rate=x=>(male?.89+.66*x*(1-x)-.719*x*(2-3*x):.79+1.26*x*(1-x))/this.approachTime
      const bow=male?.522:.545
      const end=along(sill,ease(sill)),elapsed=t-this.base,duration=sill*this.approachTime
      const step=g<sill?stepOff(elapsed,duration,rate(sill)/end,male):null
      const k=step?step.at*end:along(g,f)
      const at=(x,bend=step)=>{
        const p=lerp(a.p,b.p,x)
        p.y=l(a.p.y,b.p.y,between(x,.19,.31))
        p.z+=bow*Math.sin(Math.PI*x)**2
        // Round the corner towards the guide. Both the offset and its
        // derivative vanish before leaving the level part of the platform.
        if(bend && x<end)p.z+=(male?0.475:0.593)*(x/end)*(1-x/end)**2
        if(p.x> -3)p.y=.005+crossfall(p.x,p.z)-.0045*between(-p.x,2.54,2.89)
        return p
      }
      const p=at(k)
      const v=at(k+.0005).sub(at(k-.0005))
      const speed=v.length()*1000*(step?step.speed*end:rate(g))
      let q
      if(step){
        const axis=at(end+.0005,false).sub(at(end-.0005,false))
        axis.y=0
        const aim=orient(p,p.clone().add(axis),UP)
        aim.multiply(new Q().setFromAxisAngle(UP,(male?-.05:-.105)*(1-between(elapsed,.57,duration))))
        // Rotate further on departure. On return, finish the short pivot
        // after the last footfall. Blending these angles preserves the
        // direction of a manual half turn without crossing the yaw seam.
        const start=pivot(elapsed,male?0.37:0.34),finish=pivot(elapsed,male?0.556:0.514)
        const heading=entryTurn?a.q.clone().multiply(new Q().setFromAxisAngle(UP,Math.PI)):a.q
        q=rotate(heading,aim,l(start,finish,back))
        // On the market side the inbound heading was already reversed.
        // Unwind that same half-turn by the time we regain the street.
        q.multiply(new Q().setFromAxisAngle(UP,-Math.PI*(entryTurn?1:finish)*back))
      }else{
        v.y=0
        const walk=orient(p,p.clone().add(v),UP)
        q=rotate(walk,b.q,between(g,.811,1))
        if(back)q.multiply(new Q().setFromAxisAngle(UP,-Math.PI*back))
      }
      let len=0,prev=p
      for(let i=1;i<=9;i++){
        const next=at(l(k,1,i/9))
        len+=next.distanceTo(prev);prev=next
      }
      return {p,q,speed,d:b.d-len,crossing:t}
    }
    return {cam,woman:link(false),man:link(true),height:0,open:1}
  }
  elevate(time,reversing=false,entryTurn=0){
    const reversingBy=Number(reversing)
    if(time>=Gate.step)return crossing(this,time,reversingBy)
    const out=this.bridge(time,reversingBy,entryTurn)
    for(const key of ['woman','man']){
      const m=out[key]
      m.u=UP
      if(reversingBy>=.5)m.d=-m.d
    }
    return out
  }
}



/** Short reversals use an actual stop and pivot, independent of render rate.
 * During an uninterrupted trip this is an identity clock in either direction. */
export class Passage {
  constructor(){this.reset(false)}
  reset(down){
    this.progress=Number(down)
    this.rate=down?-1:1
    this.facing=this.progress
  }
  step(t,dt,down,power=1){
    const aim=Number(down),direction=down?-1:1
    // Above this level both travellers face the tree, including the reverse ride.
    if(t>Gate.rise)this.progress=aim
    // Subdivide only to integrate the short stops consistently on a slow display.
    let rest=dt
    while(rest>1e-7){
      const h=Math.min(rest,1/120),before=this.rate
      const turn=this.progress!==aim
      const requested=turn?0:direction*power
      this.rate+=T.MathUtils.clamp(requested-this.rate,-h*5.36,h*5.36)
      t+=(before+this.rate)*.5*h
      if(turn&&this.rate===0)this.progress+=T.MathUtils.clamp(aim-this.progress,-h/.612,h/.612)
      rest-=h
    }
    this.facing=ease(this.progress)
    return t
  }
}
