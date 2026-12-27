/** The brass shades are all original A4 skin groups. Only the two short
 * spans between their hanging points, cast bells and silk vanes are new.
 * Distances in the section below are authored millimetres, before castScale. */
import {Vector3,Quaternion,BufferGeometry,Float32BufferAttribute,
  Uint16BufferAttribute,SkinnedMesh} from 'three'

const down=new Vector3(0,-1,0)
const ring='随身_灯铃悬丝'
// Eyes at both ends of the cast cup, upper edge and tip of each vane.
const lengths=[
  [51,112,127,273],[78,136,152,296],[94,153,169,311],
  [85,146,161,310],[77,138,152,297],[60,119,136,276]
]

// Shared skin, colour and light response with the original brass. No new
// transform hierarchy, no texture offsets and no frame-dependent geometry.
function suspend(scene,hooks) {
  if(scene.getObjectByName(ring))return
  const bronze=scene.getObjectByName('随身_brass')
  const {bones,boneInverses}=bronze.skeleton
  const rgb=new Vector3().fromBufferAttribute(bronze.geometry.attributes.color,800)
  const pos=[],idx=[],wt=[],colour=[],tri=[],groups=[]
  const sides=8
  function lathe(bone,offset,profile) {
    const id=bones.indexOf(bone)
    const bind=boneInverses[id].clone().invert()
    const start=pos.length/3
    for(let k=0;k<profile.length;k++){
      const [y,r,pigment]=profile[k]
      for(let i=0;i<sides;i++){
        const t=i*2*Math.PI/sides
        const p=new Vector3(r*Math.cos(t),-y,r*Math.sin(t))
          .multiplyScalar(.001).add(offset).applyMatrix4(bind)
        pos.push(p.x,p.y,p.z)
        idx.push(id,0,0,0);wt.push(1,0,0,0)
        colour.push(rgb.x*pigment,rgb.y*pigment,rgb.z*pigment)
        const a=start+k*sides+i,b=start+k*sides+(i+1)%sides
        if(k)tri.push(a-sides,b-sides,b,a-sides,b,a)
      }
    }
    const end=pos.length/3-sides
    for(let i=1;i<sides-1;i++)tri.push(start,start+i+1,start+i,end,end+i,end+i+1)
    groups.push([bone.name,start,end+sides])
  }
  const zero=new Vector3()
  for(const [j,hook] of hooks.entries()){
    const [eye,lip,vane]=lengths[j]
    // Swivel socket fixed to the canopy. The drop turns inside it.
    lathe(hook.parent,hook.position,[[-20,3,.82],[-6,3,.82],[-4,5.8,1.06],
      [0,5.8,1.08],[3.5,3.4,.93]])
    lathe(hook,zero,[[-1,2.4,.86],[8,2.4,.94],[10,3.8,1.25],[13,3.8,1.16],
      [15,2,.62],[eye-9,2,.62],[eye-7,4.4,1.15],[eye-2,4.4,1.19],[eye+6,2.5,.9]])
    lathe(hook,zero,[[lip-8,1.9,.76],[vane-7,1.9,.76],[vane-5,4,1.14],
      [vane+1,4,1.17],[vane+8,2,.72]])
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('color',new Float32BufferAttribute(colour,3))
  g.setAttribute('skinIndex',new Uint16BufferAttribute(idx,4))
  g.setAttribute('skinWeight',new Float32BufferAttribute(wt,4))
  g.setIndex(tri);g.computeVertexNormals()
  const cord=new SkinnedMesh(g,bronze.material)
  cord.name=ring
  cord.userData.hangers=groups
  cord.frustumCulled=false
  cord.castShadow=bronze.castShadow
  cord.receiveShadow=bronze.receiveShadow
  cord.bind(bronze.skeleton,bronze.bindMatrix)
  bronze.parent.add(cord)
}

// At distance L down the drop, its swept radius squared is
// (r - L * inward)^2 + (L * tangent)^2. The tightest clearance is
// either at the end of the part or at the tangent to the guard.
function limit(r,tangent,R,L){
  const x=Math.sqrt(1-(R/r)**2)*R
  const at=Math.min(L,x/Math.max(.0001,Math.abs(tangent)))
  return (r-Math.sqrt(R*R-(at*tangent)**2))/at
}

// Each hook follows the real moving palm. Gravity follows the local walking
// surface even where the city goes up the wall and turns upside down.
// Simulate the drop direction on a sphere in world axes, not in staff space.
export function chimes(scene,body,scale) {
  const hooks=lengths.map((_,j)=>body['bell'+(j+1)])
  suspend(scene,hooks)
  const drops=hooks.map((hook,j)=>{
    const [eye,lip,,tip]=lengths[j]
    const radial=hook.position.clone().setY(0)
    const r=radial.length()
    radial.normalize()
    const tangent=down.clone().cross(radial)
    return {hook,r,lip:lip*.001,tip:tip*.001,radial,tangent,length:(eye+lip)*.0005*scale,
      prev:new Vector3(),speed:new Vector3(),dir:new Vector3(),rate:new Vector3()}
  })
  const lamp=hooks[0].parent,world=new Quaternion(),inverse=new Quaternion(),twist=new Quaternion()
  const pivot=new Vector3(),g=new Vector3(),a=new Vector3(),force=new Vector3(),local=new Vector3()
  let fresh=true
  const lastGravity=new Vector3()
  return function swing(v,shot,dt){
    g.copy(down).applyQuaternion(v.q)
    const reset=fresh||v.hide||shot.calm||dt>.16||lastGravity.dot(g)<.76
    fresh=v.hide
    lastGravity.copy(g)
    world.setFromRotationMatrix(lamp.matrixWorld).premultiply(v.q).normalize()
    inverse.copy(world).invert()
    const n=Math.ceil(dt*120),step=n?dt/n:0
    for(const {hook,length,prev,speed,dir,rate,radial,tangent,r,lip,tip} of drops){
      pivot.setFromMatrixPosition(hook.matrixWorld).multiplyScalar(scale)
        .applyQuaternion(v.q).add(v.p)
      if(reset||pivot.distanceToSquared(prev)>.36){
        dir.copy(g);rate.setScalar(0);speed.setScalar(0)
      }else if(dt>1e-5){
        // Smooth the derivative of the measured pivot; a direction change
        // has a real impulse, while constant-speed motion has none.
        a.subVectors(pivot,prev).divideScalar(dt).sub(speed)
          .multiplyScalar(1-Math.exp(-dt/.071))
        speed.add(a)
        a.divideScalar(dt).clampLength(0,2.22)
        force.copy(g).multiplyScalar(9.81).sub(a).divideScalar(length)
        const loss=Math.exp(-step*7.1)
        for(let i=0;i<n;i++){
          rate.addScaledVector(force,step).projectOnPlane(dir).multiplyScalar(loss)
          dir.addScaledVector(rate,step).normalize()
          rate.projectOnPlane(dir)
        }
      }
      prev.copy(pivot)
      local.copy(dir).applyQuaternion(inverse)
      // The bell mouth and silk vane meet different radii of the shade.
      // A glancing swing can slip around the side, unlike a fixed cone.
      const inward=-local.dot(radial),t=local.dot(tangent)
      const stop=Math.min(limit(r,t,.149,lip),limit(r,t,.134,tip))
      if(inward>stop){
        local.addScaledVector(radial,inward-stop)
        local.y=-Math.sqrt(Math.max(0,1-stop*stop-t*t))
        dir.copy(local).applyQuaternion(world)
        const normal=a.copy(radial).applyQuaternion(world).projectOnPlane(dir).normalize()
        rate.addScaledVector(normal,-Math.min(0,rate.dot(normal))).projectOnPlane(dir)
      }
      // Preserve the authored axial twist of each hanging vane. Never stack
      // the clip's baked tilt on top of measured gravity.
      const q=hook.quaternion
      twist.set(0,q.y,0,q.w).normalize()
      q.setFromUnitVectors(down,local).multiply(twist)
      hook.updateMatrixWorld(true)
    }
  }
}
