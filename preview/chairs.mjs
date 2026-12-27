/** Close-up hardware for the two 96 mm rail heads. Positions are metres in
 * the right-handed sleeper frame (across, along, deck normal). The rail feet,
 * timber and wayside lights are still the static meshes exported by way.py. */
import * as T from 'three'

const V=T.Vector3, tau=2*Math.PI
// Display RGB, metallic, roughness, atlas id, cavity visibility.
// Use the iron and brass scans and the same lighting path as the baked city.
const oxide=[64,49,40,195,123,6,131]
const seat=[79,66,58,199,116,6,187]
const steel=[132,121,111,205,91,10,210]
const edge=[160,146,128,222,77,10,226]
const bronze=[144,89,51,179,100,10,196]
const brass=[184,132,75,188,90,10,213]

// Keep the flats on each hexagon distinct. A second ring of facets on
// the heads and pressure plates catches the light at a shallow angle.
function casting(build) {
  const pos=[],normal=[],index=[],uv=[],albedo=[],surface=[],sun=[]
  function face(loop,swatch){
    const [r,g,b,m,q,id,ao]=swatch, base=pos.length/3
    const n=loop[1].clone().sub(loop[0]).cross(loop[2].clone().sub(loop[0])).normalize()
    const flat=Math.abs(n.z)>.65
    for(const p of loop){
      pos.push(p.x,p.y,p.z)
      normal.push(n.x,n.y,n.z)
      const a=flat?p.x:p.x*n.y-p.y*n.x
      uv.push(Math.round(1440*a)+251,Math.round(1440*(flat?p.y:p.z))+427)
      albedo.push(r,g,b,255)
      surface.push(m,q,0,id)
      sun.push(ao,181,36,8)
    }
    for(let i=2;i<loop.length;i++)index.push(base,base+i-1,base+i)
  }
  function join(a,b,mat){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      face([a[i],a[j],b[j],b[i]],mat)
    }
  }
  function turn(x,z,profile,sides,cap,phase=0){
    let previous
    for(const [radius,h,mat] of profile){
      const ring=[]
      for(let i=0;i<sides;i++){
        const t=phase+i*tau/sides
        ring.push(new V(x+radius*Math.cos(t),radius*Math.sin(t),z+h))
      }
      if(previous)join(previous,ring,mat)
      previous=ring
    }
    if(cap)face(previous,cap)
  }
  function plate(x,w,l,z0,z1,corner,cut,wall,arris,top){
    function ring(inset,z){
      const a=w*.5-inset,b=l*.5-inset,c=corner-inset*.45
      return [[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]]
        .map(([dx,y])=>new V(x+dx,y,z))
    }
    const shoulder=ring(0,z1-cut),lip=ring(cut,z1)
    join(ring(0,z0),shoulder,wall)
    join(shoulder,lip,arris)
    face(lip,top)
  }
  build(turn,plate)
  const geo=new T.BufferGeometry()
  const put=(name,array,size,normalized=false)=>geo.setAttribute(name,new T.BufferAttribute(array,size,normalized))
  put('position',new Float32Array(pos),3)
  put('normal',new Float32Array(normal),3)
  put('texel',new Int16Array(uv),2)
  put('albedo',new Uint8Array(albedo),4,true)
  put('physical',new Uint8Array(surface),4,true)
  put('sun',new Uint8Array(sun),4,true)
  geo.setIndex(index)
  return geo
}

function jaws(turn,plate){
  // Let each pressure plate into the 40 mm top of the existing chair.
  // The toe engages the rail web under the overhanging crown.
  for(const side of [-1,1]){
    const x=side*.113
    plate(side*.084,.134,.064,.037,.057,.012,.004,seat,edge,steel)
    turn(x,.056,[[.031,0],[.031,.005,oxide],[.027,.007,seat]],8,seat)
    turn(x,.061,[[.025,0],[.025,.014,bronze],[.020,.018,brass]],6,brass,side*.23)
  }
}
function strap(turn,plate){
  // The strap beds into the sawn timber. Its ends stay inboard of the
  // smallest recorded board even with the hand-cut skew at the outer edge.
  plate(0,.075,.282,-.012,.013,.01,.0035,oxide,steel,seat)
  turn(0,.012,[[.026,0],[.026,.006,bronze],[.019,.014,brass]],7,brass,.3)
}
// Read the raw survey. survey.point() also includes the walking detour
// through the shops, while the railway stays at its surveyed centre.
function frame(rows,s){
  let a=0,b=rows.length-1
  while(b-a>1){
    const i=(a+b)>>1
    if(rows[i].s<=s)a=i
    else b=i
  }
  const A=rows[a],B=rows[b],t=(s-A.s)/(B.s-A.s)
  const p=A.p.clone().lerp(B.p,t),v=A.v.clone().lerp(B.v,t).normalize()
  const r=v.clone().cross(A.u.clone().lerp(B.u,t)).normalize()
  return {p,r,v,u:r.clone().cross(v).normalize()}
}

function mounts(survey){
  const {rows,line:{length,stations:m}}=survey,chairs=[],bands=[]
  const feet=[]
  const at=(s,x,z=0)=>{
    const {p,r,v,u}=frame(rows,s)
    return new T.Matrix4().makeBasis(r,v,u).setPosition(p.addScaledVector(r,x).addScaledVector(u,z))
  }
  // Leave only the through-bolted lamp shoes clear. Keep the chainage in
  // sync with way.wayside_lights, including the shifted market ramp light.
  function lamps(a,b,x){
    const count=Math.round((b-a)/1.63)
    for(let i=0;i<=count;i++){
      const s=a+i*(b-a)/count
      let lit=(i+2)%5===0 && (s<m.hall||s>m.bottle) && !(s>100.8&&s<128.9&&x>0)
      if(x>0&&a<1.2&&(i===8||i===10))lit=i===10
      if(lit)feet.push(new V().setFromMatrixPosition(at(s,x)))
    }
  }
  lamps(1.1,m.arch-1,1.17)
  lamps(1.1,m.fork-.9,-1.17)
  lamps(m.alley+.29,m.endshops-.26,-1.16)
  lamps(m.arch+1,m.bottle+3,1.17)
  lamps(m.bottle+3,m.door-6.2,1.17)
  lamps(m.arch-.8,127.87,-1.17)
  lamps(130.92,143.055,-1.17)
  lamps(146.178,m.door-6.2,-1.17)
  const count=Math.round(length/.388),pitch=length/count,point=new V()
  for(let i=0;i<count;i++){
    const s=(i+.5)*pitch
    for(const side of [-1,1]){
      // Leave the whole inner rail bare at both crossing ramps and at
      // the return turn into the lift. These include the recessed chairs.
      if(side<0 && (s<1.7||s>m.door-6.2||(s>10&&s<19.2)||(s>41.8&&s<55.1)||(s>126.48&&s<131.68)||(s>142.25&&s<147.13)))continue
      chairs.push(at(s,side*.79))
      const band=at(s,side*1.07)
      point.setFromMatrixPosition(band)
      if(!feet.some(p=>p.distanceToSquared(point)<.286**2))bands.push(band)
    }
  }
  return {chairs,bands}
}

function collection(world,label,make,places,range,recess=0){
  const mesh=new T.InstancedMesh(casting(make),world.materials[0],places.length)
  mesh.name=label
  mesh.count=0
  mesh.visible=false
  mesh.frustumCulled=false
  mesh.boundingSphere=new T.Sphere(new V(),range+1)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  world.lower.add(mesh)
  const point=new V()
  return (eye,forward)=>{
    let count=0
    const data=mesh.instanceMatrix.array
    for(const pose of places){
      const d2=point.setFromMatrixPosition(pose).sub(eye).lengthSq()
      // Margin covers the clip height, eye quantisation and small rotations.
      if(d2>=range*range||point.dot(forward)<-.75)continue
      mesh.setMatrixAt(count,pose)
      if(recess&&d2>(range-4)**2){
        // Distant clips recede into their existing opaque seats, avoiding
        // a line of suddenly appearing highlights. No translucent draw pass.
        const a=(Math.sqrt(d2)-range+4)*.25
        const dz=recess*a*a*(3-2*a)
        for(let k=count*16+12;k<count*16+15;k++)data[k]-=data[k-4]*dz
      }
      count++
    }
    mesh.boundingSphere.center.copy(eye)
    mesh.count=count
    mesh.visible=count>0
    if(count){
      mesh.instanceMatrix.clearUpdateRanges()
      mesh.instanceMatrix.addUpdateRange(0,count*16)
      mesh.instanceMatrix.needsUpdate=true
    }
  }
}

export function installChairs(world){
  const {chairs,bands}=mounts(world.survey)
  const groups=[
    collection(world,'钢轨 · 压板与六角栓',jaws,chairs,14,.044),
    collection(world,'枕木 · 端箍',strap,bands,14,.04)
  ]
  const last=new V(Infinity,0,0),front=new V(),lastFront=new V()
  return eye=>{
    if(world.camera)front.set(0,0,-1).applyQuaternion(world.camera.quaternion)
    if(last.distanceToSquared(eye)<.05**2&&lastFront.distanceToSquared(front)<.012**2)return
    last.copy(eye)
    lastFront.copy(front)
    for(const update of groups)update(eye,front)
  }
}
