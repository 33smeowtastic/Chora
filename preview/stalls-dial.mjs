import * as T from 'three'
import {dialCentre,atelier} from './stalls-catalog.mjs'
import {loadTable} from './shots/folio/table.mjs'
import {distanceIndex} from './shots/folio/distance.mjs'
import {lightInstrument} from './shots/folio/air.mjs'

import {reflect,submitted} from './shots/ready.mjs'
import {residents} from './shots/folio/resident.mjs'
import {linkFinishes} from './shots/folio/setting.mjs'
import {visitPlan} from './shots/folio/arrival.mjs'

const mark=name=>globalThis.performance?.mark?.('chora:folio:'+name)
const folder=new URL('./shots/folio/',import.meta.url)
const centre=new T.Vector3(...dialCentre)

const yieldFrame=()=>new Promise(done=>globalThis.requestIdleCallback?
  globalThis.requestIdleCallback(done,{timeout:52}):setTimeout(done,12))

// Watch an actual attribute transfer. On a high-refresh display several
// RAF callbacks can occur before the next ordinary world draw. During a
// paused or first-load view, return control to its own preparation pass.
function transferred(attribute){
  return new Promise(resolve=>{
    const old=attribute.onUploadCallback
    const timeout=setTimeout(()=>finish(false),165)
    function finish(ok){
      clearTimeout(timeout)
      attribute.onUploadCallback=old
      resolve(ok)
    }
    attribute.onUploadCallback=function(){
      try{old.call(this)}finally{finish(true)}
    }
  })
}

// The complete deck is 32.8 MB of attributes. Schedule by attribute rather
// than by mesh, with a large field alone in its own frame. The inert mesh
// never enters the draw list and owns no data, colours, shadows or depth.
async function stageGeometry(city,pieces,urgent){
  if(!globalThis.requestAnimationFrame||!city.scene?.isScene)return
  const g=new T.BufferGeometry(),silent=new T.Material()
  silent.visible=false
  g.boundingSphere=new T.Sphere(new T.Vector3(),0)
  const pending=new T.Mesh(g,silent)
  pending.frustumCulled=false
  pending.name='Folio / upload'
  city.scene.add(pending)
  try{
    const fields=pieces.flatMap(g=>Object.values(g.attributes)).filter(field=>!field.isGLBufferAttribute)
    for(let i=0;i<fields.length;){
      const limit=(urgent()?6:4)*1048576
      const batch={}
      let bytes=0
      while(i<fields.length){
        const n=fields[i].array.byteLength
        if(bytes&&bytes+n>limit)break
        bytes+=n
        batch['field'+i]=fields[i++]
      }
      g.attributes=batch
      if(!await transferred(fields[i-1]))break
    }
  }finally{
    pending.removeFromParent()
    // The owner's geometry must retain its newly resident attributes.
    g.attributes={}
    g.dispose()
    silent.dispose()
  }
}

// Link the actual material variants away from the first visible draw.
// The just-loaded object is not yet attached, so neither it nor the scene
// can borrow the active framebuffer while an upload is in progress.
async function prime(city,model,staged,urgent){
  const r=city.renderer
  if(!city.scene||!city.camera||!r?.compile)return
  const textures=new Set()
  const materials=new Set(model.meshes.concat(model.depthFaces??[]).flatMap(mesh=>mesh.material))
  for(const material of materials)for(const {value} of Object.values(material.uniforms??{}))
    if(value?.isTexture)textures.add(value)
  const target=r.getRenderTarget()
  let compiled
  try{
    mark('link')
    r.setRenderTarget(city.lens?.negative??null)
    // A closed metal run can be front-facing on its first draw, even
    // when the loaded material is double-sided. Compile both variants
    // through the live renderer before the ready flag is published.
    const brass=new Set(model.meshes.filter(m=>Array.isArray(m.material))
      .flatMap(m=>m.material).filter(m=>m.side===T.DoubleSide))
    r.compile(model.root,city.camera,city.scene)
    if(brass.size){
      try{
        for(const mat of brass)mat.side=T.FrontSide
        r.compile(model.root,city.camera,city.scene)
      }finally{for(const mat of brass)mat.side=T.DoubleSide}
    }
    compiled=reflect(r,materials)
  }finally{r.setRenderTarget(target)}
  mark('submitted')
  // Attribute transfers run alongside image decoding. The first expensive
  // texture in an idle slot ends that slot, even in an urgent doorway visit.
  await Promise.all([compiled.then(()=>mark('linked')),staged])
  let n=0,next=0,since=0
  for(const tex of textures){
    if(n>=next||performance.now()-since>5){
      await yieldFrame()
      next=n+(urgent()?4:3)
      since=performance.now()
    }
    const at=performance.now()
    r.initTexture(tex)
    if(performance.now()-at>12)mark('image-'+(n+1))
    n++
  }
  mark('textures')
  await submitted(r)
  mark('resident')
  await linkFinishes(r,model,city.lens,yieldFrame,mark)
}

// The table lives in the same space, axis system and camera pass as the
// two travellers. Only its load is anticipated. Crossing the door neither
// starts a clock nor resets the state of the mechanism.
export function installDial(city,group,options){
  let table,request,range,stage='quiet',inside=false
  const approach=visitPlan(T,centre,atelier.at)
  let opportunity=false,queued=false,rush=false
  const urgent=()=>rush
  city.folioCover=false
  let shown=0,offset=0,paused=false,turn=0,nearby=false
  function pose(){
    city.folioCover=false
    if(!table)return
    table.root.visible=nearby
    if(!nearby)return
    city.folioCover=!!range?.(city.camera,centre,city.renderer?.domElement?.height)&&!!city.cityDepth
    table.pose(shown,turn)
    stage='live'
  }
  async function load(){
    stage='opening'
    mark('opening')
    const deck=residents(city.renderer)
    try{
      const unavailable=error=>console.warn('星盘桌沿用完整网格。',error.message)
      let staged
      const upload=pieces=>{
        deck.pieces(pieces)
        staged=Promise.all([deck.send(),stageGeometry(city,pieces,urgent).catch(unavailable)])
      }
      const loaded=await loadTable(T,folder,{...options,mark,ranges:true,stage:upload})
      mark('assembled')
      lightInstrument(city,loaded)
      try{
        const prepared=loaded.prepared
        delete loaded.prepared
        await yieldFrame()
        const index=await distanceIndex(T,folder,{...options,prepared})
        range=index(loaded,city,deck.stage)
        range?.stage()
        mark('indexed')
      }catch(error){unavailable(error)}
      await yieldFrame()
      const buffers=staged.then(()=>deck.send()).then(()=>mark('buffers'))
      try{await prime(city,loaded,buffers,urgent)}catch(error){unavailable(error)}
      await buffers
      const free=loaded.dispose
      loaded.dispose=()=>{free();deck.dispose()}
      table=loaded
      const {rotationZ,position,scale}=table.doc.recommended
      table.root.rotation.z=rotationZ
      table.root.position.fromArray(position)
      table.root.scale.setScalar(scale)
      group.add(table.root)
      stage='ready'
      mark('ready')
      pose()
      return true
    }catch(error){
      if(table)table.dispose();else deck.dispose()
      table=null
      stage='fallback'
      console.warn('造物集星盘桌未到，入口仍可打开。',error.message)
      return false
    }
  }
  function prepare(){
    if(table)return Promise.resolve(true)
    return request??=load().finally(()=>{request=null})
  }
  function update(room,depth,now,aim,shot={}){
    if(!Number.isFinite(now))return
    if(shot.calm)paused=true
    else{
      if(paused){offset=now-shown;paused=false}
      shown=now-offset
    }
    turn=aim?.[0]||0
    const distance=city.camera.position.distanceToSquared(centre)
    nearby=room||distance<64*64
    rush=room||shot.flying||shot.d>=45&&shot.d<=75
    if(stage==='quiet'){
      opportunity=approach(city.camera,shot,room,distance)
      if(opportunity==='visit')void prepare()
      else if(opportunity&&!queued){
        queued=true
        void yieldFrame().then(()=>{
          queued=false
          if(opportunity&&stage==='quiet')void prepare()
        })
      }
    }else if(room&&!inside&&!table)void prepare()
    inside=room
    pose()
  }
  return {update,prepare,get stage(){return stage}}
}
