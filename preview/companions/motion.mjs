import {Vector3 as V,Quaternion as Q,MathUtils} from 'three'
import { supportAt } from './support.mjs'
import {restJoints,stillness} from '../shots/cast/stillness.mjs'
import {lanternJoints,carry} from '../shots/cast/carry.mjs'
import {chimes} from '../shots/cast/chimes.mjs'
import {mantle} from '../shots/cast/mantle.mjs'
import { greetingBones,stoop,greet } from './greeting.mjs'

const {clamp,lerp,smoothstep} = MathUtils
const xAxis = new V(1,0,0), up = new V(0,1,0)
const tau = Math.PI*2
const mod = x=>x-Math.floor(x)
const pos = o=>new V().setFromMatrixPosition(o.matrixWorld)
const rot = o=>new Q().setFromRotationMatrix(o.matrixWorld)
const turn = (axis,angle)=>new Q().setFromAxisAngle(axis,angle)
const windowAt = (x,a,b,c,d)=>smoothstep(x,a,b)-smoothstep(x,c,d)
const point = (q,a,b)=>q.premultiply(new Q().setFromUnitVectors(a.normalize(),b.normalize()))
function put(o,p,q) {
  if (p) o.position.copy(p).applyMatrix4(o.parent.matrixWorld.clone().invert())
  if (q) o.quaternion.copy(rot(o.parent)).invert().multiply(q)
  o.updateMatrixWorld(true)
}

// Read the authored axes and link lengths before rotating anything. The cat
// has a normal joint hierarchy. The watcher's three rigid assemblies instead
// have independent layered parents; solve both in a common rest frame.
function solve({hip,knee,ankle,H,K,A,Qh,Qk,Qa,a,side},dy,cat,sit) {
  const h = H.clone()
  h.y += dy
  if(sit)h.add(sit)
  const axis = a.clone().sub(h)
  const d = Math.max(.0001,axis.length())
  axis.multiplyScalar(1/d)
  const first = K.distanceTo(H), second = A.distanceTo(K)
  const along = (first*first-second*second+d*d)/(2*d)
  const bend = Math.sqrt(Math.max(0,first*first-along*along))
  const pole = new V(side*(cat?.042:.096),0,cat?1:-1).projectOnPlane(axis).normalize()
  const k = h.clone().addScaledVector(axis,along).addScaledVector(pole,bend)
  put(hip,h,point(Qh,K.clone().sub(H),k.clone().sub(h)))
  put(knee,k,point(Qk,A.clone().sub(K),a.clone().sub(k)))
  put(ankle,a,Qa)
}

function readLeg({hip,knee,ankle,side}) {
  return {
    hip,knee,ankle,side,H:pos(hip),K:pos(knee),A:pos(ankle),a:pos(ankle),
    Qh:rot(hip),Qk:rot(knee),Qa:rot(ankle)
  }
}

function headroom({H,K,A,a}) {
  const r = H.distanceTo(K)+K.distanceTo(A)
  return a.y-H.y+Math.sqrt(Math.max(0,r*r-(H.x-a.x)**2-(H.z-a.z)**2))
}

// A metre per second is already a run on legs this short. Match the boot's
// backwards velocity to travel during plant, then open a short aerial phase.
// A smooth swing returns the paw without breaking the original limb reach.
function trot(leg, phase, stride, run) {
  const {a,side,Qa} = leg
  const t = mod(phase+(side<0?.5:0)+.25)-.5
  const half = .092/stride
  const swing = 1-2*half
  const k = mod(t-half)/swing
  const lift = Math.abs(t)>half ? Math.sin(Math.PI*k)**2 : 0
  const z = Math.abs(t)<=half ? -t*stride :
    -.092*Math.cos(Math.PI*k)-stride*swing/tau*Math.sin(tau*k)
  a.z = lerp(a.z,z,run)
  a.y = lerp(a.y,.062+lift*.090,run)
  Qa.slerp(turn(xAxis,.19*Math.sin(tau*k)*lift),run)
}

// Sample a planted ankle in the deck frame, independently for each sole.
// The lifted foot alone follows the turn. The other ankle stays on its
// measured footprint even while the root passes around a curve.
const halfTurn=new Q(0,1,0,0)
function footfall(leg,v,cat,scale){
  const step=v.steps?.[leg.side]
  if(!step)return
  const orient=q=>cat?q.clone().multiply(halfTurn):q.clone()
  const {a,b,k,lift}=step
  const inverse=orient(v.q).invert()
  const mark=p=>leg.a.clone().multiplyScalar(scale).applyQuaternion(orient(p.q)).add(p.p)
  const target=mark(a).lerp(mark(b),k).sub(v.p).applyQuaternion(inverse).divideScalar(scale)
  target.y+=lift/scale
  leg.a.copy(target)
  leg.Qa.premultiply(inverse.multiply(orient(a.q).slerp(orient(b.q),k)))
}

function fitPrelude(g,legs,extra,pelvis,{pos,rot,put,point,smoothstep}){
  g.updateMatrixWorld(true)
  const root=g.matrixWorld.clone().invert()
  const bind=bone=>root.clone().multiply(bone.matrixWorld)
  const height=pos(pelvis).applyMatrix4(root).y
  const supports=legs.map(({hip,knee,ankle,side})=>{
    const hock=side<0?extra.hockL:extra.hockR
    const axis=pos(hock).sub(pos(ankle)).applyQuaternion(rot(ankle).invert()).normalize()
    return {hip,knee,hock,ankle,axis}
  })
  // Only the hanging layers share a second inverse-bind palette. Their
  // existing skin weights meet the unmodified chest between waist and hip.
  const copies=new Map(),anchors=[]
  g.traverse(mesh=>{
    if(!mesh.isSkinnedMesh||!/_L(?:2P|3|4D|4G|4S)$/.test(mesh.name))return
    const original=mesh.skeleton
    if(!copies.has(original)){
      const copy=original.clone()
      copy.boneInverses=original.boneInverses.map(x=>x.clone())
      copies.set(original,copy)
      for(const bone of [pelvis,...legs.flatMap(l=>[l.hip,l.ankle])]){
        const i=original.bones.indexOf(bone)
        if(i<0)continue
        const neutral=original.boneInverses[i]
        anchors.push({bone,neutral,current:copy.boneInverses[i],base:bind(bone).multiply(neutral)})
      }
    }
    mesh.skeleton=copies.get(original)
  })
  let active=false
  return (cue,dy,sit)=>{
    if(!cue||dy>=0){
      if(active)for(const a of anchors)a.current.copy(a.neutral)
      active=false
      return
    }
    active=true
    // Limit the ankle lean first, then fit the two original upper links
    // from the authored hip to the new hock. Keep the boot planted.
    const bend=smoothstep(-dy,.004,.23)
    for(const {hip,knee,hock,ankle,axis} of supports){
      const h=pos(hip),k=pos(knee),b=pos(hock),a=pos(ankle)
      const q=rot(hock)
      const shin=b.clone().sub(a)
      const target=axis.clone().applyQuaternion(rot(ankle))
      const reach=shin.length()
      const moved=shin.normalize().lerp(target,.74*bend).setLength(reach).add(a)
      const line=moved.clone().sub(h),d=line.length()
      const first=h.distanceTo(k),second=k.distanceTo(b)
      if(d<=Math.abs(first-second)||d>=first+second)continue
      line.normalize()
      const along=(first*first-second*second+d*d)/(2*d)
      const pole=k.clone().sub(h)
      // Keep the folded knee within the trouser tube at full reach.
      pole.x*=1-.95*bend
      pole.projectOnPlane(line).normalize()
      const joint=h.clone().addScaledVector(line,along)
        .addScaledVector(pole,Math.sqrt(Math.max(0,first*first-along*along)))
      put(hip,h,point(rot(hip),k.clone().sub(h),joint.clone().sub(h)))
      put(knee,joint,point(rot(knee),b.clone().sub(k),moved.clone().sub(joint)))
      put(hock,moved,point(q,a.clone().sub(b),a.clone().sub(moved)))
    }
    // Map the standing vertical line onto the planted hem and the displaced
    // waist. Preserve the original inverse binds, including mesh quantization.
    const drape=g.matrix.clone().set(
      1,sit.x/height,0,0,
      0,1+dy/height,0,0,
      0,sit.z/height,1,0,
      0,0,0,1)
    // Couple both hems before the knee finishes folding. A later handoff
    // allows the back of the trouser tube to push through the overcoat.
    const hem=smoothstep(-dy,.001,.05)
    for(const a of anchors){
      a.current.copy(a.bone.matrixWorld).invert().multiply(drape).multiply(a.base)
      if(a.bone!==pelvis&&hem<1){
        const dst=a.current.elements,src=a.neutral.elements
        for(let i=0;i<16;i++)dst[i]=src[i]*(1-hem)+dst[i]*hem
      }
    }
  }
}

function traveller(g,cat) {
  const zhibai=!cat&&!!(g.userData.zhibai||g.getObjectByName('M_·_base')?.userData.zhibai)
  const find = name => {
    const result = g.getObjectByName(cat?name:'M_·_'+name)
    if (!result) throw new Error('Unmatched traveller joint '+name)
    return result
  }
  const legs = [1,-1].map(side=>{
    const part = name=>find(cat?name+(side===1?'L':'R'):name.toLowerCase()+'_'+side)
    return {hip:part('Thigh'),knee:part('Shin'),ankle:part('Boot'),side}
  })
  const pelvis = find(cat?'Pelvis':'pelvis')
  const extra = cat?{head:find('Head'),earL:find('EarL'),earR:find('EarR')}:{
    chest:find('chest'),head:find('head'),sleeve:find('forearm_-1'),
    ...(zhibai?{}:{mantle:find('mantle'),elbow:find('forearm_1'),wrist:find('hand_1'),crescent:find('crescent')}),
    hockL:find('hock_-1'),hockR:find('hock_1')
  }
  Object.assign(extra,greetingBones(find,cat,zhibai?g:null),restJoints(find,cat))
  if(zhibai)Object.assign(extra,lanternJoints(find))
  // The lamp always stays bound to the same gloved palm.
  const changed = [pelvis,...Object.values(extra),...legs.flatMap(l=>[l.hip,l.knee,l.ankle])]
  // Never leave offsets on a joint for the next mixer tick. Unchanged
  // animation channels can be skipped, particularly after a hard pause.
  // fitPrelude first clones the rig for the boot contact solver. The
  // garment palette must bind to these final skeletons, never the source.
  const contact=zhibai?fitPrelude(g,legs,extra,pelvis,{pos,rot,put,point,smoothstep}):null
  const settleCloth=zhibai?mantle(g):null
  const saved = changed.map(o=>[o,o.position.clone(),o.quaternion.clone(),o.scale.clone()])
  let active = false
  return {
    fitPrelude:contact,
    settleCloth,
    legs,pelvis,zhibai,...extra,leftHand:cat?null:find('hand_-1'),
    save(){
      for(const [o,p,q,s] of saved) {p.copy(o.position);q.copy(o.quaternion);s.copy(o.scale)}
      active = true
    },
    restore(){
      settleCloth?.restore()
      if (active) for(const [o,p,q,s] of saved) {o.position.copy(p);o.quaternion.copy(q);o.scale.copy(s)}
    }
  }
}

function carriage(v,shot,rail) {
  // At the remote observation car the traveller ducks under the
  // lintel in either direction, and stands back up inside the lantern.
  const r = Math.hypot(v.p.x+45.2,v.p.z+23.63)
  const lift = shot.onLift || (v.at == null && r<4.6)
  const dock = lift ? 1-smoothstep(r,2.98,4.56) : 0
  const bow = lift ? windowAt(r,.68,1.17,2.01,2.92) : 0
  const at = v.at ?? 0
  // On a switchback the order of the two travellers is preserved. Gather
  // the train before the cat walks up behind the watcher's right shoulder.
  const friend = shot.woman?.p.clone().sub(v.p).applyQuaternion(v.q.clone().invert())
  const gather = friend ? smoothstep(friend.z,.18,.67)*
    (1-smoothstep(Math.abs(friend.x),.39,.99))*(1-smoothstep(friend.length(),1.22,1.89)) : 0
  const guide = shot.courier?.p?.clone().sub(v.p).applyQuaternion(v.q.clone().invert())
  const pass = guide ? windowAt(guide.x,.11,.49,1.09,1.55)*
    (1-smoothstep(Math.abs(guide.z+.11),.48,1.62)) : 0
  const narrow = Math.max(
    v.doorway ?? 0, dock, gather, windowAt(at,42,45.5,76.8,81.2), windowAt(at,124.2,127.5,146.5,150.1)
  )
  // While pivoting in place, the outer leaves of the train sweep past
  // the two flare joints. Fold towards the hip only while broadside.
  const bends = windowAt(at,133.68,134.18,135.37,135.85)+windowAt(at,135.89,136.37,137.60,138.15)
  const across = bends && v.v && rail?.branch(at)?.id==='veranda'
    ? new V(0,0,-1).applyQuaternion(v.q).cross(v.v).length() : 0
  const swing = .52*bends*smoothstep(across,.40,.85)
  // Lift the wrist a beat earlier than the train. The tip of the
  // crescent describes a wider arc and passes above the lamp bonnets.
  const sweep = bends*smoothstep(across,.16,.56)
  const lip=v.at==null?0:windowAt(at,2.29,3.54,10.3,12.22)
  return {narrow,bow,dock,gather,pass,swing,sweep,lip,bend:shot.prelude?.bend??0}
}

const grip = new Q(-.318,-.144,.690,.633).normalize()
function watchman(body,{narrow,bow,dock,gather,pass,swing,sweep,lip,bend},weight,dy) {
  const {chest,head,mantle,sleeve,leftHand,elbow,wrist,crescent} = body
  chest.rotateX(-.12*bow)
  head.rotateX(-.28*bow)
  chest.updateMatrixWorld(true)
  // Gather the four articulated panels of the train at the suspension
  // point; keep every vane's original secondary motion and shape keys.
  const fold = Math.max(dock,gather,swing)
  mantle.scale.set(1-.31*narrow-.113*fold, 1-.13*narrow-.124*bow, 1-.36*narrow-.321*fold)
  // Keep the outer brass vane and staff clear of the raised right rail.
  mantle.scale.x*=1-.262*lip
  mantle.rotateX(-.02-.035*narrow+.079*fold)
  mantle.updateMatrixWorld(true)
  // Bring the forearm inward without detaching the knuckle from the
  // articulated gauntlet. Turn the carried crescent aft on narrow streets.
  if (dock>0) {
    const fore = pos(sleeve), tip = pos(leftHand)
    const curl = new V(-.342,.925,-.17).sub(fore)
    const q = rot(sleeve)
    put(sleeve,null,q.clone().slerp(point(q,tip.sub(fore),curl),dock*.87))
  }
  const e = pos(elbow), w = pos(wrist)
  const target = w.clone()
  const tuck = Math.max(narrow,pass)
  target.x = lerp(w.x,.52+.015*weight,.57+.43*tuck)
  target.y = lerp(w.y,1.234+.011*weight+dy,.71+.19*narrow)
  target.z = lerp(w.z,-.207-.062*weight,.34+.58*tuck)
  target.y+=.238*lip+.218*bend
  target.z-=.142*lip
  const delta = target.sub(e).setLength(e.distanceTo(w))
  put(elbow,null,point(rot(elbow),w.clone().sub(e),delta))
  const hand = turn(up,-1.359-.321*narrow).multiply(grip)
  hand.premultiply(turn(xAxis,.054*weight-.048*bow-.22*sweep-.122*lip-.257*bend))
  put(wrist,null,hand)
  crescent.scale.setScalar(1-.323*narrow-.167*dock)
  crescent.updateMatrixWorld(true)
}

export function createGait(scene, cat, scale, city) {
  const body = traveller(scene,cat)
  const relax = stillness(cat)
  const swing = body.zhibai?chimes(scene,body,scale):null
  let previous, last, phase=0, weight=0, stride=cat?.77:1.048, run=0
  let gaze=0
  return {
    restore:body.restore,
    clock(v,now){
      const d = v.d ?? 0
      const dv = Math.abs(d-(previous??d))
      // The reduced-motion clock may be stationary while the route is
      // moving. Use distance as the fallback time base in that case.
      const speed = Math.abs(v.speed??0)
      const dt = last == null ? 1 : clamp(Math.abs(now-last)||dv/Math.max(speed,.1),0,.25)
      const k = now===0 && speed<.001 ? 1 : 1-Math.exp(-dt*17)
      weight = lerp(weight,smoothstep(speed,.006,.55),k)
      run = lerp(run,smoothstep(speed,.38,1.28),k)
      if (cat) stride = lerp(stride,.704+.148*smoothstep(speed,1.25,2.6),k)
      if (last==null) phase=mod(d/(stride*scale))
      else if (dv<1.75 && speed>.001) phase=mod(phase+dv/(stride*scale))
      previous = d
      last = now
      return {phase,weight,dt}
    },
    pose(v,shot,t,mix,dt){
      body.save()
      const place = carriage(v,shot,cat?null:city.rail)
      const legs = body.legs.map(readLeg)
      const support = supportAt(v,shot,cat,scale,city)
      let lift = 0, incline = 0
      for (const leg of legs) {
        if (cat && run>.00001) trot(leg,t,stride,run)
        footfall(leg,v,cat,scale)
        const raise = support(leg)
        leg.a.y += raise
        lift = Math.max(lift,raise)
        incline = Math.min(incline,raise)
      }
      let dy = cat ? (.247-.014*Math.cos(2*tau*(t-.25))-body.pelvis.position.y)*run : -.128*place.bow
      const duet=shot.prelude
      let sit=null
      if(duet){
        const {bend,answer,dip,draw,nod,returnPull}=duet
        if(cat){
          sit=new V(-.007-.009*nod,.0,.006+.021*draw-.011*dip).multiplyScalar(answer)
          dy-=answer*(.006+.027*dip+.022*nod-.005*returnPull)
        }else{
          sit=new V(-.068*bend-.028*answer*draw,0,-.218*bend-.033*answer*nod)
          dy-=.276*bend+duet.kneel
        }
      }
      dy += lift*(cat?.74:.34)
      dy = Math.min(dy,...legs.map(headroom))
      if (v.steps || Math.abs(dy)>.00001 || lift>0 || incline<0 || (cat && run>.00001)) {
        body.pelvis.position.y+=dy
        if(sit)body.pelvis.position.add(sit)
        body.pelvis.updateMatrixWorld(true)
        for (const leg of legs) solve(leg,dy,cat,sit)
      }
      body.fitPrelude?.(duet,dy,sit)
      relax(body,v,shot,last,mix,place)
      if (!cat) {
        stoop(body,shot.prelude)
        if(body.zhibai)carry(body,v,shot,{rot,put})
        else watchman(body,place,mix,dy)
        // Gather the rear panels on the sloping fan, including a stop
        // and turn halfway across. The boots keep their own contacts.
        const fan=v.crossing==null?0:windowAt(v.crossing,41.56,41.92,42.90,43.29)
        if(fan&&!body.zhibai){
          body.mantle.scale.y*=1-.114*fan
          body.hockL.scale.y*=1-.091*fan
          body.hockR.scale.y*=1-.091*fan
        }
      }
      else {
        // Follow the guide with a glance, especially where the market
        // pavement splits away from the rails. Keep the repaired eyes,
        // ears, fringe and cheeks together under the same head joint.
        const target=!v.atelier&&shot.courier?.p?.clone().sub(v.p).applyQuaternion(v.q.clone().invert())
        const look=target && !place.dock ? Math.atan2(-target.x,Math.max(.1,-target.z))*
          smoothstep(-target.z,-.18,1.31)*(1-smoothstep(target.length(),4.8,7.15)) : 0
        gaze=lerp(gaze,clamp(look*.67,-.41,.41),1-Math.exp(-dt*6.3))
        const lift=windowAt(shot.height??0,.05,3.2,29,32)
        body.head.rotateY(gaze)
        body.head.rotateX(-.147*lift)
        const flick=Math.max(0,Math.sin(last*1.52+.7))**34
        body.earL.rotateZ(.071*flick+.055*gaze)
        body.earR.rotateZ(-.087*flick-.055*gaze)
      }
      greet(body,v,shot.prelude,cat,scale,shot.duet>=0)
      body.settleCloth?.(shot.prelude)
      swing?.(v,shot,dt)
    }
  }
}
