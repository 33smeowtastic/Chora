/** Short crossing between the ring and the car, in metres in the web world.
 * Give each boot its own contact with the crown and solve both leg segments.
 * The animated GLB remains authoritative. Only unkeyed parents are written, so
 * stopping, seeking and running the bridge backwards never accumulate offsets.
 */
import {Group,Vector3} from 'three'

const V=Vector3
// [z, x] centre line, read from the pair of 96 mm rail-head edges in the
// district mesh. The local half width also allows for the bend at the dock.
const knots=[[-4.5,-.79],[-3.994,-.79],[-3.536,-.7669],[-3.077,-.6996],
  [-2.625,-.5883],[-2.188,-.4336],[-1.767,-.237]]
const crown=.1276
const ease=(x,a,b)=>{
  const t=Math.min(1,Math.max(0,(x-a)/(b-a)))
  return t*t*(3-2*t)
}
function gauge(x,z){
  let i=1
  while(i<knots.length-1&&z>knots[i][0])i++
  const [a,b]=knots[i-1],[c,d]=knots[i]
  return x-b-(z-a)*(d-b)/(c-a)
}

function shape(boot){
  const points=[],v=new V()
  for(const part of boot.children){
    const data=part.geometry.attributes.position
    part.updateMatrix()
    for(let i=0;i<data.count;i++){
      v.fromBufferAttribute(data,i).applyMatrix4(part.matrix)
      if(v.y<=.016)points.push(v.clone())
    }
  }
  return points
}

// The joint's original twist belongs to the costume. Rotate its existing
// direction onto the solved one, without interpreting local bone axes.
function segment(joint,oldEnd,start,end){
  const from=oldEnd.clone().sub(joint.node.position).normalize()
  const to=end.clone().sub(start).normalize()
  const q=joint.layer.quaternion.setFromUnitVectors(from,to)
  joint.layer.position.copy(joint.node.position).applyQuaternion(q).negate().add(start)
}

function solve(leg,bodyLift){
  const {hip,knee,ankle,dy,side}=leg
  const H=hip.node.position,K=knee.node.position,A=ankle.node.position
  const h=H.clone(),a=A.clone()
  h.y+=bodyLift;a.y+=dy
  const L=K.distanceTo(H),S=K.distanceTo(A),d=h.distanceTo(a)
  const u=a.clone().sub(h).normalize()
  const along=(L*L-S*S+d*d)/(2*d)
  const bend=Math.sqrt(Math.max(0,L*L-along*along))
  const pole=new V(side*.115,0,-1)
  pole.addScaledVector(u,-pole.dot(u)).normalize()
  const k=h.clone().addScaledVector(u,along).addScaledVector(pole,bend)
  k.lerp(K,1-ease(Math.max(dy,bodyLift),0,.009))
  segment(hip,K,h,k)
  segment(knee,A,k,a)
  ankle.layer.position.y=dy
}

// Centre of each planted step or swing, timed to the two independent GLB
// cycles on the bridge. Forward and reverse use different support legs.
// The measured crown interval is bracketed by preparation and release.
const wPlant=[41.041,41.181,41.694,41.84]
const wSwing=[41.284,41.392,41.479,41.596]
const stepTimes={
  woman:[[wPlant,wSwing],[wSwing,wPlant]],
  man:[[[40.575,40.719,40.869,40.96],[40.958,41.054,41.177,41.315]],
       [[40.818,40.937,41.416,41.55],[40.571,40.697,41.048,41.192]]]
}
function weight(t,times){
  return ease(t,times[0],times[1])-ease(t,times[2],times[3])
}

function contact(leg,p,q,plan,action){
  const a=leg.ankle.node
  const rot=q.clone().multiply(a.quaternion)
  const origin=a.position.clone().applyQuaternion(q).add(p)
  const v=new V()
  let bottom=Infinity,left=Infinity,right=-Infinity
  for(const point of leg.sole){
    v.copy(point).applyQuaternion(rot).add(origin)
    const x=gauge(v.x,v.z)
    left=Math.min(left,x);right=Math.max(right,x)
    bottom=Math.min(bottom,v.y)
  }
  // During a stationary turn positions still change with yaw. Include the
  // current outsole even while the authored timing remains fixed.
  const outside=Math.max(left,-right)-.055
  const support=Math.max(1-ease(outside,0,.004+.17*(1-action)),plan)
  const air=Math.max(0,bottom-p.y)
  leg.dy=support*Math.max(0,crown+.002+.53*air-bottom)
  const H=leg.hip.node.position,K=leg.knee.node.position,A=a.position
  const reach=H.distanceTo(K)+K.distanceTo(A)
  leg.room=Math.sqrt(Math.max(0,reach*reach-(H.x-A.x)**2-(H.z-A.z)**2))-(H.y-A.y)+leg.dy
}

export function prepareStepOver(scene,key){
  const male=key==='man',layers=[]
  function bind(name){
    const node=scene.getObjectByName((male?'M':'W')+'_·_'+name)
    const layer=new Group()
    node.parent.add(layer);layer.add(node)
    layers.push(layer)
    return {node,layer}
  }
  const legs=[-1,1].map(side=>{
    const ankle=bind('boot_'+side)
    return {side,ankle,hip:bind('thigh_'+side),knee:bind('shin_'+side),
      sole:shape(ankle.node)}
  })
  const body=bind('pelvis'),cloth=bind(male?'mantle':'bell')
  const arm=male?bind('arm_-1'):null
  let applied=false
  return (p,q,t,d=0,speed=0)=>{
    if(applied){
      for(const g of layers){
        g.position.set(0,0,0);g.quaternion.identity();g.scale.set(1,1,1)
      }
      applied=false
    }
    // The companion's cape already sweeps over this rail on the street.
    // Carry the same small hem lift through t=40.55 in both directions.
    if(p.y>.4||p.z<-6.38||p.z>-1.22||p.x< -1.96||p.x>.7)return
    const x=Math.abs(gauge(p.x,p.z))
    const verge=male ? .937*ease(p.z,-6.38,-4.48)*(1-ease(p.z,-1.88,-1.22))*(1-ease(x,.477,.66)):0
    const bridge=t>40.55&&t<42.28
    const hem=bridge?verge+(1-verge)*ease(t,40.55,40.79)*(1-ease(x,.49,.69)):verge
    if(!hem)return
    applied=true
    let rise=0
    if(bridge){
      const action=ease(Math.abs(speed),.025,.82)
      const front=new V(0,0,-1).applyQuaternion(q)
      const direction=action*Number(d<0)+(1-action)*ease(.92*front.x-.392*front.z,-.72,.72)
      for(let i=0;i<2;i++){
        const out=weight(t,stepTimes[key][0][i]),back=weight(t,stepTimes[key][1][i])
        const plan=(back-out)*direction+out
        contact(legs[i],p,q,plan,action)
      }
      const transfer=male?weight(t,[40.78,40.978,41.043,41.218]):weight(t,[41.242,41.416,41.455,41.602])
      const desired=transfer*(male ? .010+.022*direction : .036)
      rise=Math.max(0,Math.min(desired,legs[0].room,legs[1].room))
    }else for(const leg of legs)leg.dy=0
    for(const leg of legs)if(rise||leg.dy)solve(leg,rise)
    body.layer.position.y=rise
    cloth.layer.scale.y=1-(male ? .148 : .159)*hem
    if(arm){
      const v=arm.node.position
      arm.layer.rotation.x=.303*hem
      arm.layer.position.copy(v).applyQuaternion(arm.layer.quaternion).negate().add(v)
    }
  }
}
