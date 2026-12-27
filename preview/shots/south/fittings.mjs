import {mergeGeometries} from '../../vendor/utils/BufferGeometryUtils.js'
import {treeAir} from '../tree/shore.mjs'
import {branches,bayFinish} from './bay.mjs'
import {acrossBank} from '../works/ward/far.mjs'

const jobs=new WeakMap()
const input=new URL('./',import.meta.url)
const axis=[1.46,5.92,0]
const radius=.505,cordTop=5.94,cordLength=3.02
const canopies=17

function group(T,name,origin){
  const g=new T.Group()
  g.name=name
  if(origin)g.position.fromArray(origin)
  return g
}

// Consolidate rigid children of the same finish, retaining each winding
// shaft, hanging line, ferrule and plummet as an independent body.
function fit(T,source,post){
  const pieces=new Map(),outputs={}
  source.position.set(0,0,0)
  source.updateMatrixWorld(true)
  const root=group(T,source.name)
  function issue(name,origin){
    const host=group(T,name,origin)
    root.add(host)
    pieces.set(host,new Map())
    return host
  }
  const fixed=issue(post?'牵索座 · 梁架与轴承':'根廊 · 铜檐与拱窗')
  if(post){
    outputs.wheel=issue('牵索座 · 双缘辐轮',axis)
    outputs.lines=[0,1].map(i=>issue('牵索座 · 牵索 '+(i+1),[0,cordTop,0]))
    outputs.weights=[0,1].map(i=>issue('牵索座 · 铅封与配重 '+(i+1)))
  }
  for(const node of source.children){
    const name=node.userData.name||node.name
    const arm=node.position.x<axis[0]?0:1
    let host=fixed
    if(post){
      if(/^(轮缘|轮心箍|辐条)/.test(name))host=outputs.wheel
      if(/^牵索(\.|$)/.test(name))host=outputs.lines[arm]
      if(/^(索端铅封|配重)/.test(name))host=outputs.weights[arm]
    }
    const bins=pieces.get(host)
    node.traverse(m=>{
      if(!m.isMesh)return
      const mat=m.material
      if(mat.map||mat.normalMap)throw Error('Unexpected mapped finish on '+name)
      const g=m.geometry.clone().applyMatrix4(m.matrixWorld)
      const p=host.position
      g.translate(-p.x,-p.y,-p.z)
      g.deleteAttribute('uv')
      if(!bins.has(mat))bins.set(mat,[])
      bins.get(mat).push(g)
    })
  }
  for(const [host,bins] of pieces){
    if(!bins.size)throw Error('Empty assembly '+host.name)
    for(const [material,items] of bins){
      const geom=items.length===1?items[0]:mergeGeometries(items,false)
      if(!geom)throw Error('Invalid assembly '+host.name)
      const mesh=new T.Mesh(geom,material)
      mesh.name=host.name+' / '+material.name
      host.add(mesh)
    }
  }
  if(post)reeve(T,outputs,root)
  return {root,...outputs}
}

// The exhibition mesh had a 346 mm static rim through a 152 mm fork.
// Retain its working diameter and both sets of spokes, narrowing only
// the transverse dimension. Connect the two former loose rope ends.
function reeve(T,post,root){
  post.wheel.scale.z=.35
  const rope=post.lines[0].children[0].material
  const mouth=Math.atan2(cordTop-axis[1]-.002,radius)
  const rise=Math.hypot(cordTop-axis[1]-.002,radius)
  const wire=new T.TorusGeometry(rise,.019,10,44,Math.PI-2*mouth)
  wire.rotateZ(mouth)
  const bent=new T.Mesh(wire,rope)
  bent.position.fromArray(axis)
  bent.name='牵索座 · 过轮绳'
  root.add(bent)
  const rim=post.wheel.children.find(o=>o.material.name.includes('表面氧化'))
  const profile=[[.473,-.037],[.492,-.037],[.497,-.027],[.497,-.020],
    [.489,-.012],[.486,0],[.489,.012],[.497,.020],[.497,.027],
    [.492,.037],[.473,.037],[.468,.029],[.468,-.029],[.473,-.037]]
  const stock=new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),52)
  stock.rotateX(Math.PI/2)
  stock.scale(1,1,1/.35)
  const groove=new T.Mesh(stock,rim.material)
  groove.name='牵索座 · 绳槽'
  post.wheel.add(groove)
}

function movement(post,seconds){
  // Positive travel lifts the left plummet. The hub rolls on the true
  // 505 mm pitch radius and the opposite end pays out the same length.
  const t=1.106*seconds
  const h=.109*Math.sin(t)+.017*Math.sin(2*t)
  post.wheel.rotation.z=-h/radius
  for(let i=0;i<2;i++){
    const lift=i?-h:h
    post.lines[i].scale.y=1-lift/cordLength
    post.weights[i].position.y=lift
  }
}

function foliage(T,source,night){
  const top=group(T,'银杏 · 树冠十七簇')
  const side=group(T,'银杏 · 牵索座侧枝')
  const masks=[],items=[],air={value:0}
  const tint=new T.Color(.31,.51,.63),gain=new T.Color()
  source.position.set(0,0,0)
  source.updateMatrixWorld(true)
  source.traverse(m=>{
    if(!m.isMesh)return
    const geom=m.geometry.clone().applyMatrix4(m.matrixWorld)
    const mat=m.material
    mat.side=T.DoubleSide
    const wood=mat.name.includes('枝皮')
    masks.push({wood,mat,native:mat.color.clone()})
    const compile=mat.onBeforeCompile.bind(mat)
    mat.onBeforeCompile=(shader,r)=>{
      compile(shader,r)
      shader.uniforms.underGlass=air
      shader.uniforms.treeNight=night
      shader.fragmentShader='uniform float underGlass,treeNight;\n'+treeAir+shader.fragmentShader.replace('#include <opaque_fragment>',[
        'float atten=underGlass*smoothstep(12.,47.,length(vViewPosition));',
        'float L=dot(outgoingLight,vec3(.46,.45,.09));',
        'vec3 veilLeaf=mix(vec3(.076,.124,.113),vec3(.191,.197,.122),smoothstep(.008,.283,L));',
        'vec3 treeRay=vViewPosition*mat3(viewMatrix);',
        'float treeDistance=length(treeRay);',
        'float treeY=cameraPosition.y-treeRay.y;',
        // The small sprig on the rope post shares this material.
        // It stays outside the high canopy and keeps its existing colour.
        'if(treeY>15.){',
        '  float ginkgoEye=treeRay.y/max(.001,treeDistance);',
        '  outgoingLight=ginkgoMedium(outgoingLight,treeDistance,ginkgoEye,treeNight,'+(wood?'0.':'1.')+');',
        '}',
        'outgoingLight=mix(outgoingLight,veilLeaf,atten);',
        '#include <opaque_fragment>'].join('\n'))
    }
    mat.customProgramCacheKey=()=>wood?'ginkgo-bark-air':'ginkgo-leaf-air'
    const part=new T.InstancedMesh(geom,mat,canopies)
    part.instanceMatrix.setUsage(T.DynamicDrawUsage)
    part.name=mat.name
    items.push(part)
    top.add(part)
    const branch=new T.Mesh(geom,mat)
    branch.name=mat.name
    side.add(branch)
  })
  const stand=new T.Object3D()
  let last=NaN,depth=NaN
  function update(seconds,y){
    // This is the existing lower-city leaf material at the waterline.
    // It follows world height in both directions and has no shot switches.
    const k=T.MathUtils.smoothstep(y,25.2,30.82)
    if(k!==depth){
      depth=air.value=k
      gain.setRGB(1,1,1).lerp(tint,k)
      for(const {mat,native,wood} of masks){
        mat.color.copy(native).multiply(gain)
        mat.emissiveIntensity=wood?0:.54-.393*k
      }
    }
    if(last===seconds)return
    last=seconds
    for(const [i,[x,y,z,scale,pitch,yaw,roll]] of branches.entries()){
      const o=i<canopies?stand:side
      o.position.set(x,y,z)
      o.rotation.set(pitch,yaw,roll+.018*Math.sin(1.128*seconds+i),'YXZ')
      o.scale.setScalar(scale)
      o.updateMatrix()
      if(o===stand)for(const part of items)part.setMatrixAt(i,o.matrix)
    }
    for(const part of items)part.instanceMatrix.needsUpdate=true
  }
  update(0,0)
  for(const part of items){
    part.computeBoundingSphere()
    part.boundingSphere.radius+=.5
  }
  return {top,side,update}
}

const stock=new WeakMap()
export function prepareFittings(world,Loader){
  if(!stock.has(world)){
    const batch=readParts(Loader)
    batch.catch(()=>{})
    stock.set(world,batch)
  }
  return stock.get(world)
}
async function readParts(Loader){
  const loader=new Loader()
  async function get(id){
    const {scene}=await loader.loadAsync(new URL(id+'.glb',input).href)
    return scene.children[0]
  }
  return Promise.all([get('post'),get('bay'),get('sprig')])
}
async function mount(world,T,Loader){
  const [post,bay,sprig]=await prepareFittings(world,Loader)
  stock.delete(world)
  const fixture=fit(T,post,true)
  const finishes=new Set()
  fixture.root.traverse(o=>{if(o.isMesh)finishes.add(o.material)})
  for(const mat of finishes)acrossBank(world,mat)
  fixture.root.position.set(11.02,.092,-29.31)
  fixture.root.rotation.y=-.665
  const room=fit(T,bay,false).root
  room.position.set(17.23,6.76,-4.68)
  const tree=foliage(T,sprig,world.u.gravity)
  const root=group(T,'南岸 · 牵索座、根廊与原树冠')
  root.add(fixture.root,room,tree.top,tree.side)
  world.lower.add(root)
  let ready=false,shown=0,paused=false,offset=0
  function update(shot,now){
    // Wait until wetPlate has selected the available city light inputs.
    if(!ready){
      room.traverse(n=>{if(n.isMesh)bayFinish(world,n.material)})
      ready=true
    }
    if(!Number.isFinite(now))return
    if(shot?.calm)paused=true
    else{
      if(paused){offset=now-shown;paused=false}
      shown=now-offset
    }
    movement(fixture,shown)
    tree.update(shown,world.camera.position.y)
  }
  return {root,update}
}

export function mountFittings(world,T,GLTFLoader){
  if(!jobs.has(world))jobs.set(world,mount(world,T,GLTFLoader))
  return jobs.get(world)
}
