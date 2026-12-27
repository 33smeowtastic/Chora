/** Three.js adapter for the real, landed Creative Folio table.
 *
 *   const table = await loadTable(T, new URL('./',import.meta.url))
 *   parent.add(table.root)
 *   table.root.rotation.z = Math.PI/2
 *   table.root.scale.setScalar(.133)
 *   table.root.position.set(-14.206,9.159,-58.8854)
 *   table.pose(elapsedSeconds)
 *
 * Pose is absolute and seekable. Only the installation foot is new.
 * textureLimit defaults to 768 (about 68 MiB with mipmaps instead of 242).
 * Set textureLimit:0 for native-resolution macro shots. Files remain original.
 * All E4 parts and all 27 physical picture frames use their native geometry.
 * No render target, hidden canvas, network origin, clip mask or frame loop.
 */
import {surface} from './surface.mjs'
import {faceRuns,selectIndex,stageIndex} from './inlay.mjs'
import {shellDraw} from './culling.mjs'

import {goldBands,recoverInk,workingPlates} from './strips.mjs'

// Bind the original attribute views once. They can be transferred to
// the live renderer while the picture assets are being decoded.
function mount(T,doc,i,buffer,resources,optical){
  const part=doc.pieces[i]
  const g=new T.BufferGeometry()
  const bounds=resources.bounds?.[i]
  if(bounds)g.boundingSphere=new T.Sphere(new T.Vector3().fromArray(bounds),bounds[3])
  const add=(name,Ctor,at,width,norm=false)=>{
    g.setAttribute(name,new T.BufferAttribute(new Ctor(buffer,at,part.n*width),width,norm))
  }
  add('position',Float32Array,part.position,3)
  add('normal',Int16Array,part.normal,3,true)
  add('clearance',Uint8Array,part.clearance,1,true)
  add('finishIndex',Uint16Array,part.material,1)
  if(part.uv!==undefined)add('uv',Float32Array,part.uv,2)
  if(part.grain!==undefined)add('cutPoint',Float32Array,part.grain,3)
  const Index=part.indexBytes===2?Uint16Array:Uint32Array
  g.setIndex(new T.BufferAttribute(new Index(buffer,part.index,part.k),1))
  const plate=resources.plates?.get(i)
  const edge=optical&&(plate?.edge||recoverInk(part,goldBands(doc,part),g.attributes.position.array,g.index.array))
  if(edge)g.setAttribute('inkEdge',new T.BufferAttribute(edge,3,true))
  return g
}

export function assemble(T,doc,buffer,resources={},options={}) {
  if(doc.schema!==1||buffer.byteLength!==doc.counts.bytes)throw Error('Incomplete or incompatible table')
  const root=new T.Group(),origin=new T.Group(),anchors={},drives=[],nodes=[]
  const shoe=options.plinth!==false
  root.name=doc.name
  root.userData.role='folio'
  origin.name='Folio / E4'
  origin.position.z=-doc.originalBaseZ+(shoe?doc.plinthHeight:0)
  root.add(origin)
  for(const [i,row] of doc.axes.entries()) {
    const node=new T.Group()
    node.name=row.name
    node.position.fromArray(row.p)
    node.quaternion.fromArray(row.q)
    node.scale.fromArray(row.s)
    node.userData.axis=i
    if(row.role)anchors[row.role]=node
    if(row.turn) {
      const axis=new T.Vector3().fromArray(row.turn)
      const rest=node.quaternion.clone()
      drives.push({node,row,axis,rest})
    }
    nodes.push(node)
    ;(row.parent<0?origin:nodes[row.parent]).add(node)
  }
  const optical=resources.shading?surface(T,doc,resources,options):null
  const white=optical?null:new T.MeshBasicMaterial()
  const meshes=[]
  for(const [i,part] of doc.pieces.entries()){
    if(part.plinth&&!shoe)continue
    const g=resources.fields?.[i]??mount(T,doc,i,buffer,resources,!!optical)
    const edge=g.attributes.inkEdge,plate=resources.plates?.get(i)
    const material=edge?faceRuns(doc,g,optical,part,plate?.hints):optical?optical.forPart(part):white
    const mesh=new T.Mesh(g,material)
    if(edge)mesh.onBeforeRender=renderer=>{
      renderer.getCurrentViewport(material[2].uniforms.raster.value)
    }
    if(optical){
      shellDraw(T,doc,i,mesh)
      if(Array.isArray(mesh.material))selectIndex(g,stageIndex(g,g.index))
    }
    mesh.name=part.plinth?'培养皿 · 158 mm 承托':part.texture?'Folio / '+part.texture:'Folio / '+part.surface+' '+i
    mesh.userData.batch=i
    mesh.matrixAutoUpdate=false
    if(part.surface==='glass')mesh.renderOrder=7
    ;(part.axis<0?origin:nodes[part.axis]).add(mesh)
    meshes.push(mesh)
  }
  const q=new T.Quaternion()
  const pose=(seconds,turn=0)=>{
    if(!Number.isFinite(seconds))throw Error('Expected absolute table time in seconds')
    for(const {node,row,axis,rest} of drives){
      q.setFromAxisAngle(axis,row.turn[3]*seconds)
      node.quaternion.copy(rest).multiply(q)
      if(row.heave)node.position.fromArray(row.heave).multiplyScalar(Math.sin(1.26*seconds)).add(qpos)
    }
    // Manual rotation is an offset on the shaft. All three reels inherit
    // it while keeping their own spin. The seed has its own stationary axis.
    if(turn)anchors.deck.rotateZ(turn)
    root.updateWorldMatrix(true,true)
    optical?.update(seconds,origin,anchors.seed)
    return root
  }
  const qpos=new T.Vector3().fromArray(doc.axes[anchors.seed.userData.axis].p)
  pose(0)
  function dispose(){
    root.removeFromParent()
    for(const m of meshes)m.geometry.dispose()
    white?.dispose()
    optical?.dispose()
  }
  return {root,origin,axes:nodes,anchors,meshes,pose,dispose,doc}
}

async function unpack(bytes){
  if(new Uint8Array(bytes)[0]!==31)return bytes
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
// Keep scripts that supply their own readers and the original geometry-only
// API unchanged. Transfer a single backing store to all the native E4 batches.
async function loadGeometry(doc,folder,read,options,manifest){
  if(typeof Worker==='function'&&!options.read&&!options.geometryOnly){
    let worker
    try{
      worker=new Worker(new URL('./prepare.mjs',import.meta.url),{type:'module'})
      return await new Promise((resolve,reject)=>{
        worker.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data)
        worker.onmessageerror=()=>reject(Error('Folio transfer'))
        worker.onerror=e=>{e.preventDefault();reject(Error(e.message))}
        worker.postMessage({url:folder+doc.data,size:doc.counts.bytes,folder,manifest,sha256:doc.sha256,
          parts:doc.pieces.map(p=>[p.position,p.n]),
          plates:workingPlates(doc),ranges:options.ranges?doc.pieces.map(({indexBytes,k})=>({indexBytes,k})):null})
      })
    }catch(error){
      console.warn('星盘桌改用本地解包',error.message)
    }finally{worker?.terminate()}
  }
  return {data:await unpack(await read(doc.data))}
}
export async function loadTable(T,baseURL,options={}){
  const folder=String(baseURL).replace(/\/?$/,'/')
  let manifest
  const read=options.read|| (async file=>{
    const response=await fetch(folder+file)
    if(!response.ok)throw Error('Folio / '+file+' '+response.status)
    if(file==='table.json')manifest=response.headers.get('X-Chora-Folio')
    return response.arrayBuffer()
  })
  const json=async file=>JSON.parse(new TextDecoder().decode(await read(file)))
  const doc=await json('table.json')
  options.mark?.('document')
  const {data:geometry,bounds,prepared,plates}=await loadGeometry(doc,folder,read,options,manifest)
  options.mark?.('geometry')
  if(options.geometryOnly)return assemble(T,doc,geometry,{},options)
  const fields=options.stage&&doc.pieces.map((part,i)=>
    part.plinth&&options.plinth===false?null:mount(T,doc,i,geometry,{bounds,plates},true))
  if(fields)options.stage(fields.filter(Boolean))
  const shading=await json(doc.shading)
  const patina=await unpack(await read(doc.patina))
  if(patina.byteLength!==1024*1024*4)throw Error('Folio patina size mismatch')
  options.mark?.('patina')
  const files=[...doc.pictures],images=new Map()
  const loader=new T.TextureLoader()
  const limit=options.textureLimit??768
  const texture=options.texture||(async img=>{
    const side=Math.max(img.width,img.height)
    if(limit>0&&side>limit&&typeof createImageBitmap==='function'){
      const bytes=await read(img.file)
      const pixels=await createImageBitmap(new Blob([bytes]),{
        resizeWidth:Math.round(img.width*limit/side),resizeHeight:Math.round(img.height*limit/side),
        resizeQuality:'high',imageOrientation:'flipY',premultiplyAlpha:'none'
      })
      const tex=new T.Texture(pixels)
      tex.flipY=false;tex.needsUpdate=true
      return tex
    }
    const tex=await loader.loadAsync(folder+img.file)
    await tex.image?.decode?.().catch(()=>{})
    return tex
  })
  async function next(){
    while(files.length){
      const img=files.shift()
      const tex=await texture(img)
      tex.colorSpace=T.SRGBColorSpace
      tex.anisotropy=4
      images.set(img.file,tex)
    }
  }
  await Promise.all([next(),next()])
  options.mark?.('images')
  const table=assemble(T,doc,geometry,{images,patina,shading,bounds,plates,fields},options)
  if(prepared)table.prepared=prepared
  return table
}
