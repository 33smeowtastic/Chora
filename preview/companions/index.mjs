import { installCodecs } from './codecs.mjs'
import { AnimationMixer, Group, Mesh, Material, FileLoader } from 'three'
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js'
import { paintCostume } from '../occlusion.mjs'
import { createGait } from './motion.mjs'
import { relight } from './relight.mjs'
import { roomActing } from '../shots/cast/atelier.mjs'
import { suspendDial } from '../shots/cast/pendant.mjs'

// The two travellers share a single world scale. Both source GLBs keep their
// authored size, material layers, skeleton, blend shapes and animation clips.
export const castScale = .87
const cast = ['meow-o','bone']

const seatedSashes = new WeakSet()
function seatRearFold(scene) {
  if (!scene.getObjectByName('M_·_lantern')) return
  // The two inner sash layers ride the pelvis. The coat over them rides
  // the chest. Preserve the front knot and move both back layers together.
  const ease = (x, a, b) => {
    const t = Math.min(1, Math.max(0, (x-a)/(b-a)))
    return t*t*(3-2*t)
  }
  for (const name of ['布料_wrap-fold', '知白_wrap-body']) {
    const g = scene.getObjectByName(name)?.geometry
    if (!g || seatedSashes.has(g)) continue
    const p = g.attributes.position.clone()
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i)
      if (z <= .191) continue
      const tuck = (.0017 + .0015*(1-ease(x,-.052,.058)))*ease(z,.191,.234)
      p.setZ(i, z-tuck)
    }
    g.setAttribute('position', p)
    seatedSashes.add(g)
  }
}

function rigFor(asset, id, scale, city) {
  const cat = id === 'meow-o'
  const root = new Group()
  root.name = cat ? 'Meow-O' : '骨头'
  const body = new Group()
  body.scale.setScalar(scale)
  if (cat) body.rotation.y = Math.PI
  root.add(body)
  const scene = asset.scene
  if (!cat) seatRearFold(scene)
  body.add(scene)
  scene.traverse(o => {
    if (!o.isMesh) return
    o.castShadow = o.receiveShadow = true
    // The little details share a moving armature. A rest-pose bounding
    // sphere would clip the ears or tail in near-profile shots.
    if (o.isSkinnedMesh) o.frustumCulled = false
  })
  paintCostume(scene, city.u)
  relight(scene,id)
  const mixer = new AnimationMixer(scene)
  const action = clip => mixer.clipAction(asset.animations.find(a=>a.name===clip)).play()
  const idle = action('idle'), walk = action('walk')
  const gait = createGait(scene, cat, scale, city)
  if (!cat) suspendDial(scene)
  const room = cat ? roomActing(scene) : null
  function update(v, shot, now) {
    root.visible = !!v && !v.hide
    if (!v) return
    root.position.copy(v.p)
    root.quaternion.copy(v.q)
    let {phase,weight,dt} = gait.clock(v,now)
    // Native Blender transfers may carry a sampled clock. The real-time
    // walk and hand-operated workshop visits keep the live gait.
    const sampled = cat ? v.catClock : v.a4Clock
    if (sampled) [phase,weight] = sampled
    idle.time = (now + (cat ? 0 : .39)) % idle.getClip().duration
    if (sampled) idle.time = sampled[2] * idle.getClip().duration
    walk.time = phase * walk.getClip().duration
    idle.weight = 1-weight
    walk.weight = weight
    // Solve in the native model frame. The route quaternion is applied
    // exactly once, including on the vertical street and the inverted deck.
    room?.restore()
    gait.restore()
    mixer.update(0)
    scene.matrixWorldAutoUpdate = false
    scene.matrixWorld.identity()
    scene.updateMatrixWorld(true)
    gait.pose(v,shot,phase,weight,dt)
    room?.perform(v,shot,now)
    scene.matrixWorldAutoUpdate = true
    root.updateMatrixWorld(true)
  }
  return {
    root,update,
    // Sample the exact action clocks for the optional Blender transfer,
    // including the first footfall and the idle breath under the water.
    clocks:()=>[walk.time/walk.getClip().duration,walk.weight,idle.time/idle.getClip().duration],
    dispose(){
      mixer.stopAllAction()
      mixer.uncacheRoot(scene)
    }
  }
}

function releaseResources(root){
  const resources = new Set()
  root.traverse(o=>{
    if(!o.isMesh)return
    resources.add(o.geometry)
    if(o.skeleton)resources.add(o.skeleton)
    for(const m of [o.material].flat()){
      resources.add(m)
      for(const value of Object.values(m))if(value?.isTexture)resources.add(value)
    }
  })
  for(const item of resources){
    if(item.isTexture)item.image?.close?.()
    item.dispose()
  }
}

export function assemble(city, assets, scale = castScale, loadReveal = null) {
  const root = new Group()
  root.name = '培养皿 · 两位乘客'
  const [cat,bone] = cast.map((id,i)=>rigFor(assets[i], id, scale, city))
  root.add(cat.root,bone.root)
  city.lower.add(root)
  const lamp = bone.root.getObjectByName('M_·_lantern')
  let reveal,job,closed=false,showing=false,wasAsked=false
  // The ordinary page may reach the boundary later. Never put the extra
  // 15 MB on the critical path to the opening view, or in the B1 ledger.
  function prepareReveal(){
    if(closed||!loadReveal)return Promise.resolve(false)
    if(job)return job
    job=Promise.resolve().then(loadReveal).then(asset=>{
      if(closed){releaseResources(asset.scene);return false}
      reveal=rigFor(asset,'bone',scale,city)
      reveal.root.name='知白 · 镰刃原身'
      reveal.root.visible=false
      root.add(reveal.root)
      return true
    }).catch(error=>{
      job=null
      if(!closed)console.warn('未能预载镰刃原身，保留提灯版',error)
      return false
    })
    return job
  }
  // Preload the flight-only variant just once. The shortest flash lasts seven exposures,
  // too short for a first shader link or a cold 2048 px decal upload.
  let readiness,boundInDark=false
  function prepareFlight(){
    return readiness??=prepareReveal().then(async loaded=>{
      const r=city.renderer
      if(!loaded||closed||!r?.compileAsync||!city.camera||!city.scene)return false
      const draws=new Set(),panels=new Set(),cloth=new Set()
      reveal.root.traverse(obj=>{
        if(!obj.isMesh)return
        panels.add(obj.geometry)
        for(const m of (Array.isArray(obj.material)?obj.material:[obj.material])){
          cloth.add(m)
          for(const texture of Object.values(m))if(texture?.isTexture)draws.add(texture)
        }
      })
      // Use the same light set and linear render target as the live city.
      // Restore the previous target synchronously, before yielding control.
      let compiled
      const before=r.getRenderTarget()
      try{
        r.setRenderTarget(city.lens?.negative??null)
        compiled=r.compileAsync(reveal.root,city.camera,city.scene)
      }finally{r.setRenderTarget(before)}
      await Promise.all([compiled,city.shade?.prepareCast?.(reveal.root)])
      // Resolve lazy shader reflection and transfer the *existing* vertex
      // buffers in small batches. An invisible proxy material prevents a
      // draw, including in the shadow pass. Nothing changes costume here.
      const warm=new Set()
      const frame=()=>new Promise(next=>requestAnimationFrame(next))
      // The scythe vanes share one surface but have different morph counts.
      // compileAsync waits for the last program per material. Warm *each*
      // variant, like the cast shadow pass, before it comes into the lens.
      for(const m of cloth){
        const props=r.properties?.get(m)
        for(const p of props?.programs?.values()??[props?.currentProgram]){
          if(!p||warm.has(p))continue
          warm.add(p)
          do{await frame();if(closed)return false}while(p.isReady&&!p.isReady())
          if(!r.properties?.get(m)?.programs?.size)continue
          p.getUniforms?.();p.getAttributes?.()
        }
      }
      const silent=new Material(),box=new Group()
      silent.visible=false
      city.scene.add(box)
      try{
        let bytes=0
        for(const g of panels){
          const mesh=new Mesh(g,silent)
          mesh.frustumCulled=false
          box.add(mesh)
          bytes+=g.index?.array.byteLength??0
          for(const a of Object.values(g.attributes))bytes+=a.array.byteLength
          if(bytes>=1900000){await frame();box.clear();bytes=0}
          if(closed)return false
        }
        await frame()
      }finally{box.removeFromParent();box.clear();silent.dispose()}
      for(const texture of draws){
        await new Promise(done=>globalThis.requestIdleCallback?
          globalThis.requestIdleCallback(done,{timeout:360}):setTimeout(done,26))
        if(closed)return false
        r.initTexture(texture)
      }
      return true
    }).catch(error=>{
      readiness=null
      if(!closed)console.warn('镰刃材质等待现场加载',error)
      return false
    })
  }
  // At the closed eyelid the camera has not yet reached the outer vanes.
  // Include them in that single existing exposure to bind their morph data.
  const offscreen=[]
  // Both rigs always use the same body clock. Only the indicated one
  // enters the colour and occlusion passes of each exposure.
  function useScythe(on){
    bone.root.visible=!on
    reveal.root.visible=on
  }
  const getState = () => ({v:1,woman:{id:cast[0]},party:[{id:cast[1]}]})
  return {
    root,count:1,getState,prepareReveal,prepareFlight,useScythe,
    get revealed(){return showing},
    get revealReady(){return !!reveal},
    lampCentre(out){
      // Mean of the 66 paper vertices expressed in the staff's local frame.
      return !lamp||!bone.root.visible?null:
        out.set(.006393,.522273,.003542).applyMatrix4(lamp.matrixWorld)
    },
    clocks:()=>[cat.clocks(),bone.clocks()],
    update(shot,now=0){
      // The city and its loading pass only need the travelling costume.
      // Flight normally starts this in chooseLens. A restored flying
      // bookmark or an independently authored shot must also work.
      if(!job&&(shot.flying||shot.scythe||shot.interrupt))prepareReveal()
      const v=shot.man ?? shot.party?.[0]
      // Keep both solvers on the same stride and clasp. A late fetch must
      // not switch wardrobe halfway through a flash.
      const asked=!!v&&!v.hide&&!shot.calm&&(shot.scythe===true||shot.scythe===1)
      if(asked&&!wasAsked)showing=!!reveal
      if(!asked)showing=false
      wasAsked=asked
      // At the last fractional exposure of the flash the normal gesture
      // would begin releasing 0.32 mm early. Keep the palms nested until
      // the first frame back in the lantern costume. Never re-close
      // the hand for the last reveal after the release.
      if(asked&&shot.interrupt?.flash!==3&&shot.prelude?.reach===1&&shot.prelude.close<1)
        shot={...shot,prelude:{...shot.prelude,close:1}}
      cat.update(shot.woman,shot,now)
      bone.update(v,shot,now)
      // One regular city exposure behind the *fully* closed eyelid binds
      // the secondary skin matrices and vertex arrays. Neither the next
      // visible exposure nor the public outfit flag advances to the flash.
      const firstBind=reveal&&v&&!v.hide&&!boundInDark&&shot.interrupt?.black===1&&
        !shot.interrupt.truth&&shot.interrupt.local===24
      if(offscreen.length){
        for(const mesh of offscreen)mesh.frustumCulled=true
        offscreen.length=0
      }
      if(firstBind)reveal.root.traverse(mesh=>{
        if(mesh.isMesh&&mesh.frustumCulled&&mesh.morphTargetInfluences?.length){
          mesh.frustumCulled=false
          offscreen.push(mesh)
        }
      })
      if(showing||firstBind){
        reveal.update({...v,a4Clock:bone.clocks()},shot,now)
        bone.root.visible=false
        boundInDark=true
      }else if(reveal)reveal.root.visible=false
    },
    dispose(){
      if(closed)return
      closed=true
      root.removeFromParent()
      cat.dispose()
      bone.dispose()
      reveal?.dispose()
      releaseResources(root)
    }
  }
}

export async function loadCompanions(city, progress=()=>{}) {
  const loader = new GLTFLoader()
  const decoding = installCodecs(loader, city.renderer)
  // Start both downloads in the same tick as the workshop. Its cat uses
  // the same FileLoader request but parses a separate skeleton. Only the
  // GLB parser needs to wait for Meshopt and the native texture decoder.
  const loading = Promise.allSettled(cast.map(async(id,i)=>{
    const uri = new URL('./'+id+'.glb', import.meta.url)
    const report = e=>{if (e.total) progress(i,.94*Math.min(1,e.loaded/e.total))}
    let asset
    if (uri.protocol==='file:'){
      await decoding
      asset=await loader.loadAsync(uri.href,report)
    }else{
      const file=new FileLoader(loader.manager).setResponseType('arraybuffer')
      const data=await file.loadAsync(uri.href,report)
      await decoding
      asset=await loader.parseAsync(data,new URL('.',uri).href)
    }
    progress(i,1)
    return asset
  }))
  const codecs=await decoding
  try{
    const loaded=await loading
    const error=loaded.find(x=>x.status==='rejected')
    if(error)throw error.reason
    const assets=loaded.map(x=>x.value)
    codecs.check()
    return assemble(city,assets,castScale,()=>{
      const uri=new URL('./bone-reveal.glb',import.meta.url)
      return new GLTFLoader().loadAsync(uri.href)
    })
  }finally{codecs.dispose()}
}
