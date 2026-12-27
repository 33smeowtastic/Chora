// One station sign, two closed doors. The small copper owl and cast
// metalwork are the accepted B1 geometry, with the original part pivots.
import * as T from 'three'
import {installBench} from '../fittings/bench.mjs'
const ensure=(ok,why)=>{if(!ok)throw Error('Station · '+why)}
const posted=new WeakMap()
const gate='大锅与特调馆'
const label='The Cauldron & Concoctions'

// Survey of the front lip in atelier/line/relay/station/tram.py.
// Keep the original door choice if the character stands in its reach.
export function stationHit(ray,gates,d,near){
  const {origin:o,direction:v}=ray.ray
  const c=Math.cos(.126),s=Math.sin(.126)
  const dot=v.z*c-v.x*s
  if(dot<=.04)return
  const depth=((.436-o.z)*c-(5.035-o.x)*s-.013)/dot
  if(depth<near||depth>=31)return
  const x=o.x+v.x*depth-5.035,z=o.z+v.z*depth-.436,y=o.y+v.y*depth-3.90
  if(Math.abs(x*c+z*s)>2.417||Math.abs(y)>.413)return
  const foot=gates.find(g=>Math.abs(g.at-d)<g.r+.12)
  return foot??gates.find(g=>g.inn===(x>0?'east':'west'))
}

export function decodeStation(buffer,notices=false){
  const header=new DataView(buffer)
  const size=header.getUint32(0,true)
  const model=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,size)))
  const {version,nodes,materials}=model
  ensure(version===1&&nodes.length===2,'unsupported packet')
  let offset=4+size
  for(const node of nodes){
    const count=node.count
    const point=new Float32Array(count*3),normal=new Int16Array(count*3)
    const albedo=new Uint8Array(count*4),physical=new Uint8Array(count*4)
    const sun=new Uint8Array(count*4)
    const board=notices||node===nodes[0]
    const xyz=new Float32Array(buffer,offset,5*count)
    const cast=new Int16Array(buffer,offset,10*count)
    const swatch=materials.map(({rgb,rough,metal,light})=>[
      ...rgb.map(c=>Math.round(255*Math.pow(c,1/2.2))),255,
      Math.round(255*metal),Math.round(255*rough),Math.round(255*light/3.925),0
    ])
    for(let i=0;i<count;i++){
      const p=i*3,k=i*4,s=i*10
      const col=swatch[cast[s+9]]
      ensure(col,'material')
      for(let j=0;j<3;j++){
        point[p+j]=xyz[5*i+j]
        normal[p+j]=cast[s+6+j]
      }
      for(let j=0;j<4;j++){
        albedo[k+j]=col[j]
        physical[k+j]=col[j+4]
      }
      sun[k]=board?212:Math.round(151+Math.min(65,Math.max(0,point[p+1])*165))
      sun[k+1]=board?1:5
      sun[k+2]=board?11:0
      sun[k+3]=board?18:0
    }
    offset+=count*20
    node.arrays={point,normal,albedo,physical,sun}
  }
  ensure(buffer.byteLength===offset,'trailing data')
  return nodes
}


function fitting(w,host,name,node,parts,origin){
  const geo=new T.BufferGeometry(),{point,normal,albedo,physical,sun}=node.arrays
  const n=parts.reduce((s,a)=>s+a.count,0)
  const xyz=new Float32Array(n*3),nrm=new Int16Array(n*3)
  const rgb=new Uint8Array(n*4),mat=new Uint8Array(n*4),bake=new Uint8Array(n*4)
  let vertex=0
  for(const {start,count} of parts){
    for(const [src,dst,stride] of [[point,xyz,3],[normal,nrm,3],[albedo,rgb,4],[physical,mat,4],[sun,bake,4]])
      dst.set(src.subarray(start*stride,(start+count)*stride),vertex*stride)
    vertex+=count
  }
  for(let i=0;i<n;i++)for(let k=0;k<3;k++)xyz[3*i+k]-=origin[k]
  const put=(key,a,s,norm=true)=>geo.setAttribute(key,new T.BufferAttribute(a,s,norm))
  put('position',xyz,3,false)
  put('normal',nrm,3)
  put('albedo',rgb,4)
  put('physical',mat,4)
  put('sun',bake,4)
  put('texel',new Int16Array(n*2),2,false)
  geo.computeBoundingSphere()
  const mesh=new T.Mesh(geo,w.materials[0])
  mesh.name=name
  mesh.userData.parts=parts
  mesh.position.fromArray(origin)
  host.add(mesh)
  return mesh
}

// The six Porter castings already contain their hinge centres and the
// initial pose. The two eyepieces ride on the neck, not on the workbench.
function watchman(world,stand,owl){
  const part=name=>owl.parts.find(q=>q.label==='Porter · '+name)
  function mount(parent,label,name){
    const q=part(label)
    ensure(q&&q.pivot,'missing owl hinge '+label)
    const mesh=fitting(world,parent,'铜鸮 · '+name,owl,[q],q.pivot)
    if(parent!==stand)mesh.position.sub(parent.position)
    return mesh
  }
  const chest=mount(stand,'articulated breastplate','胸甲与双足')
  const head=mount(stand,'dozing eyepieces','镜筒与耳羽')
  const eyes=[mount(head,'eyepiece shutter -1','左目镜闸片'),mount(head,'eyepiece shutter 1','右目镜闸片')]
  const wings=[mount(chest,'quill -1','左翼'),mount(chest,'quill 1','右翼')]
  const across=([a,b])=>b.position.clone().sub(a.position).normalize()
  const up=new T.Vector3(0,1,0),pitch=across(eyes),face=pitch.clone().cross(up)
  const axle=across(wings).cross(up)
  // The two pins lean in opposite directions in the original brass mask.
  const pins=eyes.map((_,i)=>pitch.clone().applyAxisAngle(face,i?.092:-.092))
  const joint=new T.Quaternion()
  const ramp=T.MathUtils.smoothstep
  const stroke=(t,a,b,c,d)=>ramp(t,a,b)*(1-ramp(t,c,d))
  const blink=(t,start)=>stroke(t,start,start+.139,start+.214,start+.462)
  return (s,elapsed)=>{
    // Attention stays with the actual car while it crosses the window.
    // A stop is rest time for the clockwork, independently of camera motion.
    const t=elapsed%14.7,follow=ramp(s,28.5,37.75)
    const free=1-.82*stroke(s,25,28.5,37.75,40.5)
    const ledger=stroke(t,3.49,4.09,4.89,5.61)
    const check=stroke(t,9.81,10.42,11.64,12.47)
    const glance=.41*stroke(t,.34,1.03,1.93,2.82)-.32*ledger+
      .29*stroke(t,6.22,6.80,7.48,8.11)-.415*check+.19*stroke(t,12.73,13.17,13.64,14.32)
    head.rotation.set(0,-.157*follow+free*glance,0)
    // Look up towards the overhead chain while the longer quills lift,
    // keeping the lower rim of the left eyepiece clear of their tips.
    const nod=free*(.073*ledger-.070*check-.073*stroke(t,6.62,7.08,7.53,8.28))
    if(nod)head.quaternion.multiply(joint.setFromAxisAngle(pitch,nod))
    for(let i=0;i<2;i++){
      // Separate springs. The second hem follows a little later.
      const b=t-i*.061
      const shut=blink(b,1.88)+stroke(b,3.97,4.31,4.53,4.94)+blink(b,7.51)+
        .49*blink(b,8.05)+(i?.51:1)*stroke(b,10.54,10.85,11.18,11.55)+blink(b,13.56)
      eyes[i].quaternion.setFromAxisAngle(pins[i],1.261*shut)
      // Fan and settle one set of enamel feathers at a time. No movement
      // of the feet, the fixed shoulder bearings or the ledger beneath.
      const lift=i?.39*stroke(t,3.12,3.71,4.22,5.17):.435*stroke(t,9.91,10.57,11.26,12.21)
      const tuck=.137*stroke(t-i*.19,6.48,6.95,7.01,7.70)
      wings[i].quaternion.setFromAxisAngle(axle,(i?1:-1)*free*(lift+tuck))
    }
  }
}

export function fitStation(world,gates,states,nodes){
  if(posted.has(world))return posted.get(world)
  const [plaque,owl]=nodes
  ensure(gates.length===2&&states.size===2,'two registers')
  ensure(owl.parts.length===6&&plaque.parts.length===7,'fittings out of register')
  const lower=world.lower
  ensure(!lower.children.some(m=>m.isMesh&&m.name.startsWith(gate+' · ')&&m.name.includes(label)),'two old nameplates still installed')
  const board=fitting(world,lower,label+' / '+gate,plaque,plaque.parts,[0,0,0])
  board.userData.station='station'
  board.position.fromArray(plaque.origin)
  const bronze=new T.Group()
  bronze.name='西驿 · '+owl.name
  bronze.position.fromArray(owl.origin)
  bronze.userData.station='clockwork'
  lower.add(bronze)
  const pose=watchman(world,bronze,owl)
  const bench=installBench(world,bronze)
  const dial=board.geometry.attributes.physical
  dial.setUsage(T.DynamicDrawUsage)
  const initial=dial.array.slice(),a=states.get(gates[0]),b=states.get(gates[1])
  let last=0
  function response(shot,s,elapsed=0){
    const cam=shot?.cam?.p
    if(cam){
      const limit=world.quality==='light'?1156:2500
      board.visible=cam.distanceToSquared(board.position)<limit
      bronze.visible=cam.distanceToSquared(bronze.position)<limit
      bench.visible=bronze.visible
    }
    if(bronze.visible)pose(s,elapsed)
    const gain=Math.round(32*Math.max(a.glow,b.glow))/32
    if(gain===last)return
    for(let i=2;i<initial.length;i+=4)dial.array[i]=Math.round(initial[i]*(1+.176*gain))
    dial.needsUpdate=true
    last=gain
  }
  posted.set(world,response)
  return response
}

export async function hangStation(world,gates,states){
  if(posted.has(world))return true
  async function casting(name,notices=false){
    const response=await fetch(new URL('./'+name+'.bin.gz',import.meta.url))
    ensure(response.ok,'missing '+name)
    const raw=response.body.pipeThrough(new DecompressionStream('gzip'))
    return decodeStation(await new Response(raw).arrayBuffer(),notices)
  }
  const [station,tags]=await Promise.all([casting('station'),casting('notices',true)])
  const respond=fitStation(world,gates,states,station)
  const boards=tags.map(node=>{
    const mesh=fitting(world,world.lower,node.name,node,node.parts,[0,0,0])
    mesh.position.fromArray(node.origin)
    mesh.userData.station='closed'
    return mesh
  })
  posted.set(world,(shot,s,elapsed)=>{
    respond(shot,s,elapsed)
    if(shot.cam)for(const mesh of boards)mesh.visible=shot.cam.p.distanceToSquared(mesh.position)<625
  })
  return true
}
export function answer(world,shot,s,elapsed){posted.get(world)?.(shot,s,elapsed)}
