// Wind-up courier. The foundry's metre grid is Z-up; the emitted frame
// and the mass calculation below use the city's Y-up world.
import * as T from 'three'
import {p,X,Y,Z,cast,group,tau} from '../street/metal.mjs'
const keel=p(-.007,0,-.108),load=.311
const sides=[-1,1]
export function windlass(h){
  // Visible paired eyes of the winding key behind the shoulder axle.
  const seat=p(-.103,0,.05)
  h.turn(seat,Z,[[-.013,.036,'satin'],[.002,.039,'brass'],[.015,.031,'soil'],
    [.021,.019,'brass'],[.069,.014],[.082,.021]],'brass',14)
  for(const s of sides){
    h.bow(p(-.103+.043*s,0,.154),Y,.033,.011,'brass',20)
    h.tube([p(-.102,0,.129),p(-.103+s*.015,0,.131),p(-.103+s*.028,0,.126)],.010,'brass',9)
  }
  // Keel plate and the spherical joint on which the V-sling pivots.
  h.turn(keel,Z,[[.012,.015,'satin'],[.022,.019,'ink'],[.031,.023,'brass'],
    [.034,.044],[.043,.046],[.049,.034]],'satin',16)
  h.turn(keel,Y,[[-.025,.006],[-.019,.016],[-.011,.022],[0,.025],
    [.011,.022],[.019,.016],[.025,.006]],'brass',12)
  // Bearing races are sunk into the cheek pieces of both shoulder joints.
  for(const s of sides){
    const q=p(.023,0,.017),a=p(0,s)
    h.turn(q,a,[[.066,.034,'brass'],[.073,.044,'bronze'],[.079,.046,'brass'],
      [.084,.046,'satin'],[.087,.042],[.087,.035,'satin'],[.082,.033],
      [.076,.031]],'brass',20,true)
    h.turn(q,a,[[.095,.022,'brass'],[.103,.014,'soil'],[.106,.011]],'brass',6)
    h.turn(q,a,[[.105,.008],[.109,.006]],'milk',8)
  }
}

export function linkage(h,s){
  // Splayed brass pushrods and a double cheek on the folding wrist.
  for(const f of sides){
    h.tube([p(.016*f,0,.004),p(.062*f-.016,.084*s,.024),
      p(.056*f-.008,.187*s,.036),p(.021*f,.251*s,.032)],
      [.012,.009,.007,.009],'brass',7)
  }
  h.turn(p(.053,.252*s,.027),X,[[-.012,.015,'ink'],[-.006,.023,'brass'],
    [0,.024],[.005,.019,'soil'],[.006,.011]],'brass',12)
}

function rigging(h){
  // The swivel shares one centre with the fixed ball. Each pair of straps
  // terminates at a pinned brass bail, aligned to a band around the parcel.
  h.turn(p(),Z,[[-.048,.015,'satin'],[-.043,.021,'brass'],[-.036,.021,'soil'],
    [-.028,.016,'brass'],[-.013,.016]],'brass',12)
  for(const s of sides){
    const x=.082*s
    h.turn(p(x,0,-.207),Y,[[-.063,.009,'brass'],[-.059,.014,'bronze'],
      [-.043,.012,'satin'],[.043,.012,'brass'],[.059,.014],[.063,.009]],'brass',10)
    for(const r of sides){
      const k=.049*r
      const b=p(x,k,-.207)
      h.tube([p(.009*s,.009*r,-.037),p(.017*s,.014*r,-.058),p(.073*s,.044*r,-.188),b],
        [.009,.009,.008,.01],'satin',7)
      const axis=b.clone().sub(p(.009*s,.009*r,-.037)).normalize()
      h.turn(b,axis,[[-.041,.011],[-.022,.011,'bronze'],[-.016,.008]],'brass',9)
      h.tube([p(x,k,-.234),b],.009,'brass',8)
    }
  }
}
// Tooth folds run from the free ends to the sealed point on the end panels.
function wrapping(h,partner){
  const paper=partner?'clinker':'cream',band=partner?'cream':'clinker'
  const w=.281,d=.169,ht=.17
  h.block(p(),X,Y,w,d,ht,paper,.011)
  for(const s of sides){
    // Folded ends. The flaps stop short of the chamfer at each corner.
    for(const r of sides){
      const p0=p(s*(w/2+.001),-.071,r*.073),p1=p(s*(w/2+.001),.071,r*.073)
      const tri=[p0,p1,p(s*(w/2+.002),0,r*.013)]
      h.face(s*r>0?tri.reverse():tri,paper,.83)
    }
    h.block(p(.082*s,0,0),X,Y,.027,d+.006,ht+.006,'satin',.005)
    h.block(p(.082*s,0,.089),X,Y,.039,.131,.01,'brass',.003)
    h.block(p(.082*s,0,.093),X,Y,.028,.076,.006,band,.002)
  }
  // Broad, warm paper and wrap-around tape read against either side of the
  // shaft. Ribbon intersections overlap by a leather thickness, never coplanar.
  h.block(p(),X,Y,w+.009,d+.011,.034,band,.007)
  h.block(p(),X,Y,.042,d+.008,ht+.008,band,.008)
  for(const s of sides){
    const n=p(0,s)
    h.turn(p(),n,[[d/2+.004,.02,'satin'],[d/2+.008,.022,'brass'],
      [d/2+.011,.022,'bronze'],[d/2+.012,.016]],'brass',12)
    h.turn(p(),n,[[d/2+.011,.013],[d/2+.015,.011]],partner?'milk':'clinker',8)
  }
}

const cargo=new WeakMap()
export function parcel(world,body,chassis,number){
  const joint=group(chassis,'腹下 · 万向吊架',keel)
  const sling=cast(world,joint,'双股铜扣吊带',p(),false,48,20)
  rigging(sling)
  sling.emit()
  const pack=cast(world,joint,'驿包 · '+(number?'朱砂封纸':'象牙封纸'),p(0,0,-load),false,55,23)
  wrapping(pack,number)
  pack.emit()
  cargo.set(body,joint)
}

// The route has a fixed orbital clock. Solve a damped spherical pendulum
// driven by the acceleration of the actual off-centre swivel, not the bank
// of the airframe. Cache one converged period per payload. The solution is
// indexed by the same unwrapped flight time as the wrists, so seeks, stops,
// reversals, low frame rates and the opening cinematic produce one pose.
const cycles=[],N=512,period=tau/.77
function loadAxes(i,scale,pose){
  const dt=period/N,origin=p(keel.x,keel.z,-keel.y).multiplyScalar(scale)
  const q=new T.Quaternion(),v=p()
  const anchors=Array.from({length:N},(_,k)=>{
    pose(k*dt,i,v,q)
    return origin.clone().applyQuaternion(q).add(v)
  })
  const force=anchors.map((pivot,k)=>{
    const last=anchors[(k-1+N)%N],next=anchors[(k+1)%N]
    const a=last.clone().add(next).addScaledVector(pivot,-2).multiplyScalar(1/(dt*dt))
    // Air resistance along the flight path and gravity in world coordinates.
    const speed=next.clone().sub(last).multiplyScalar(.5/dt)
    a.addScaledVector(speed,.016*speed.length());a.y+=9.81
    return a
  })
  // The box contributes its transverse inertia about the pick-up point.
  const length=scale*(load+(.281**2+.17**2)/(12*load)),damping=Math.exp(-dt*5.5)
  const u=p(0,1),rate=p(),sample=[]
  for(let lap=0;lap<2;lap++)for(let j=0;j<N;j++){
    if(lap)sample.push(u.clone())
    const a=force[j]
    rate.multiplyScalar(damping).addScaledVector(a,dt/length)
    rate.addScaledVector(u,-u.dot(rate))
    u.addScaledVector(rate,dt).normalize()
    rate.addScaledVector(u,-u.dot(rate))
  }
  return sample
}
const ahead=p(),starboard=p(),vertical=p(),basis=new T.Matrix4()
const local=new T.Quaternion()
export function swing(body,t,i,pose){
  const joint=cargo.get(body)
  if(!joint)return
  const curve=cycles[i]??=loadAxes(i,body.scale.x,pose)
  const u=((t%period+period)%period)*N/period,j=Math.floor(u),x=u-j
  const f=x*x,y=x*f
  vertical.copy(curve[(j+N-1)%N]).multiplyScalar(-.5*x+f-.5*y)
    .addScaledVector(curve[j%N],1-2.5*f+1.5*y)
    .addScaledVector(curve[(j+1)%N],.5*x+2*f-1.5*y)
    .addScaledVector(curve[(j+2)%N],-.5*f+.5*y).normalize()
  ahead.copy(X).applyQuaternion(body.quaternion)
  starboard.crossVectors(ahead,vertical).normalize()
  // A double yoke prevents free twisting about the cable.
  basis.makeBasis(ahead.crossVectors(vertical,starboard),vertical,starboard)
  joint.quaternion.copy(body.quaternion).invert()
    .multiply(local.setFromRotationMatrix(basis)).normalize()
}
