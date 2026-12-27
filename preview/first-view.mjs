// Prepare the actual view before the first display bind. Three's scene-wide
// compile traverses hidden rooms, does not apply layers or override materials,
// and only polls the *last* program on meshes sharing a material. Build small
// lists of the layouts in each real pass, then test each linked program once.
// No shadow, velocity history or screen colour is sampled during this step.
import * as T from 'three'
import {depthMaterial} from './occlusion.mjs'
const next=()=>new Promise(resolve=>requestAnimationFrame(resolve))

// The street, skycar, crown and street glass use the same five programs
// no matter where a visit starts. Submit them once, as district data starts
// arriving. Empty geometry only describes the layout, it is never drawn.
export function streetPrograms(world){
  const {renderer:r,camera,scene,lens,materials,surfaceProof,surfaceView}=world
  if(!r?.compile||globalThis.__bakingRadiance)return
  const target=r.getRenderTarget()
  const group=new T.Group(),wall=new T.Mesh(new T.BufferGeometry(),materials[0])
  // Match the real normal attribute. A missing normal would select a
  // flat-shaded program even though the source strings look identical.
  wall.geometry.setAttribute('position',new T.Float32BufferAttribute([],3))
  wall.geometry.setAttribute('normal',new T.Float32BufferAttribute([],3))
  const glass=new T.Mesh(wall.geometry,materials[1])
  group.add(wall,glass)
  try{
    r.setRenderTarget(lens.negative)
    if(surfaceProof)r.compile(surfaceProof.print,camera)
    r.compile(group,camera,scene)
    r.setRenderTarget(surfaceView.target)
    // The second glass transfer function is also used by the aerial
    // overlook. Discovering it on the first camera move blocks input.
    r.compile(group,camera,scene)
    // Prepare the *same* optical passes while the districts arrive. A
    // synchronous driver still uses firstView's short, scheduled batches.
    if(r.extensions?.has('KHR_parallel_shader_compile')){
      // The opening already sees the water and its sky. Link the two
      // visible materials now. Each shader stays on its actual mesh.
      r.setRenderTarget(lens.negative)
      r.compile(world.orb,camera,scene)
      r.compile(world.mirror,camera,scene)
      const stages=[[lens.start,lens.one],[lens.blur,lens.two],
        [lens.end,null],[lens.diskPass,lens.disks]]
      if(world.quality!=='light'&&world.cityDepth&&!world.noTemporal)
        stages.push([lens.shutter.resolve,lens.one])
      for(const [pass,output] of stages){
        r.setRenderTarget(output)
        r.compile(pass,lens.cam)
      }
    }
  }finally{r.setRenderTarget(target)}
}
export async function firstView(world,notify){
  const {renderer:r,scene,camera,lens,shade,returnLight,cityDepth,surfaceView}=world
  if(!r?.compile||!r.info?.programs||globalThis.__bakingRadiance)return
  const target=r.getRenderTarget(),ink=world.surfaceProof
  const previous=camera.layers.mask
  const programs=new Set(),textures=new Set(),inspected=new Set()
  const queued=r.extensions.has('KHR_parallel_shader_compile')?null:[]
  const preview=(object,material)=>Object.assign(Object.create(object),{material,children:[]})
  function link(subject,cam,output,light){
    if(!queued)return compile(subject,cam,output,light)
    // Some mobile WebGL2 drivers only have synchronous program linking.
    // Defer each short group with its actual camera layers and colour target.
    const mask=cam.layers.mask
    queued.push(()=>{
      const layers=cam.layers.mask
      try{
        cam.layers.mask=mask
        compile(subject,cam,output,light)
      }finally{cam.layers.mask=layers;r.setRenderTarget(target)}
    })
  }
  function compile(subject,cam,output,light){
    r.setRenderTarget(output)
    const materials=r.compile(subject,cam,light)
    for(const m of materials){
      for(const p of r.properties.get(m)?.programs?.values()??[])programs.add(p)
      if(inspected.has(m))continue
      inspected.add(m)
      for(const value of Object.values(m.uniforms??m)){
        const t=m.uniforms?value?.value:value
        if(t?.isTexture&&!t.isRenderTargetTexture&&!t.isDepthTexture&&!t.isFramebufferTexture&&t.image&&
           (t.image.width>0||Array.isArray(t.image)))textures.add(t)
      }
    }
  }
  function group(objects,cam,output,light){
    if(!objects.length)return
    // Proxies borrow geometry/rig only for getParameters. No reparenting.
    const batch=queued?16:objects.length
    for(let i=0;i<objects.length;i+=batch){
      const group=new T.Group()
      group.children=queued?objects.slice(i,i+batch):objects
      link(group,cam,output,light)
    }
  }
  const eye=new T.Frustum(),pv=new T.Matrix4()
  const visible=o=>!o.frustumCulled||eye.intersectsObject(o)
  const frame=cam=>eye.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  const main=[],mask=[],sky=[],staticDepth=[],castDepth=[],cover=[]
  const renderable=o=>o.isMesh||o.isPoints||o.isLine||o.isSprite
  scene.updateMatrixWorld(true)
  camera.updateMatrixWorld(true)
  // A narrow opening can hide most of the workshop until the first steps.
  // Include the adjoining view and the actor rigs up front. This wider
  // selection cone never changes the projection used by the camera.
  const opening=camera.clone()
  opening.aspect=Math.max(16/9,camera.aspect)
  opening.fov=Math.max(80,camera.fov)
  opening.updateProjectionMatrix()
  opening.updateMatrixWorld()
  frame(opening)
  scene.traverseVisible(o=>{
    if(!renderable(o))return
    if(o.layers.test(shade.sun.camera.layers))staticDepth.push(preview(o,depthMaterial))
    if(o.layers.test(shade.cast.camera.layers))castDepth.push(preview(o,depthMaterial))
    if(!ink&&o.layers.isEnabled(25)&&world.cover){
      const layout=Number(!!o.isInstancedMesh)
      cover[layout]??=preview(o,world.cover)
    }
    if(!visible(o)&&!o.material?.isMeshBasicMaterial&&!o.isSkinnedMesh&&!o.layers.test(shade.cast.camera.layers))return
    if(ink&&o.layers.isEnabled(24))mask.push(preview(o,world.u.sectionGate.value.w>.001?ink.section:ink.clear))
    if(camera.layers.test(o.layers))main.push(preview(o,o.material))
  })
  try{
    if(ink){
      link(ink.print,camera,lens.negative)
      camera.layers.set(24)
      // Cutaway and closed-wall variants first switch on the walk to
      // the arch. Both instruction paths need normal and instanced layouts.
      const layouts=(world.sectionSurfaces??[]).filter(Boolean)
      for(const mesh of layouts){
        mask.push(preview(mesh,ink.section),preview(mesh,ink.clear))
      }
      group(mask,camera,cityDepth,scene)
      camera.layers.mask=previous
    }else if(cover.length){
      camera.layers.set(25)
      group(cover.filter(Boolean),camera,lens.negative,scene)
      camera.layers.mask=previous
    }
    group(staticDepth,shade.sun.camera,shade.sun.target,scene)
    group(main,camera,lens.negative,scene)
    group(castDepth,shade.cast.camera,shade.cast.target,scene)
    if(world.hasPort){
      const c=surfaceView.cam
      c.copy(camera);c.fov=Math.min(123,camera.fov*1.59);c.updateProjectionMatrix()
      c.updateMatrixWorld()
      frame(c)
      for(const child of scene.children){
        if(child===world.lower||child===world.mirror||child===world.orb||child===world.waterline.lens)continue
        child.traverseVisible(o=>{
          if(renderable(o)&&o.layers.test(c.layers)&&(child===world.crest||visible(o)))sky.push(preview(o,o.material))
        })
      }
      group(sky,c,surfaceView.target,scene)
      // The tree uses a second transfer function when seen directly on
      // emergence. Resolve its seven shared programs here so a flight
      // immediately after loading never blocks on first reflection.
      if(world.crest)link(world.crest,camera,lens.negative,scene)
    }
    if(world.quality!=='light'&&returnLight.pass.children.length)link(returnLight.pass,returnLight.eye,returnLight.surface)
    link(lens.start,lens.cam,lens.one)
    link(lens.blur,lens.cam,lens.two)
    link(lens.end,lens.cam,null)
    link(lens.diskPass,lens.cam,lens.disks)
    if(world.quality!=='light'){
      if(cityDepth&&!world.noTemporal)link(lens.shutter.resolve,lens.cam,lens.one)
    }
  }finally{
    camera.layers.mask=previous
    r.setRenderTarget(target)
  }
  const gl=r.getContext()
  const linked=queued?.length??0
  if(linked){
    let count=0,ago=0
    for(const submit of queued){
      if(!count||performance.now()-ago>=7){
        await next()
        if(gl.isContextLost())throw Error('图形上下文已断开')
        ago=performance.now()
      }
      submit()
      notify(++count,linked*2)
    }
  }
  // Upload existing image sources between polls so the first real binding
  // doesn't need to synchronously upload every atlas in the same task.
  const queue=[...textures].sort((a,b)=>(b.image?.width||0)-(a.image?.width||0))
  const shadowPrograms=[...r.properties.get(depthMaterial)?.programs?.values()??[]]
  const total=programs.size+queue.length
  const progress=n=>linked?notify(total+n,total*2):notify(n,total)
  progress(0)
  while(programs.size||queue.length){
    await next()
    if(gl.isContextLost())throw Error('图形上下文已断开')
    const start=performance.now()
    for(const p of programs){
      if(p.isReady&&!p.isReady())continue
      p.getUniforms?.();p.getAttributes?.()
      programs.delete(p)
      if(performance.now()-start>7)break
    }
    // Once depth is linked, use the remaining program polls to submit
    // the only fixed shadow, before sectors.draw can crop the streets.
    if(!shade.ready&&shadowPrograms.length&&shadowPrograms.every(p=>!programs.has(p))){
      shade.fixed()
      performance.mark('chora:sun')
    }
    while(queue.length&&performance.now()-start<6)r.initTexture(queue.pop())
    progress(total-programs.size-queue.length)
    if(world.broken)throw Error(world.broken)
  }
}

// A linked shader and an enqueued street are not yet a displayed frame.
// Poll this one submission without synchronously draining the renderer.
// The timeout is only an escape for a driver with non-signalling fences.
export async function openingReady(gl){
  if(!gl?.fenceSync||!gl.clientWaitSync)return
  const token=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  if(!token)return
  try{
    gl.flush()
    const begin=performance.now()
    while(performance.now()-begin<3800){
      await next()
      if(gl.isContextLost())return
      const state=gl.clientWaitSync(token,0,0)
      if(state!==gl.TIMEOUT_EXPIRED)return
    }
  }finally{gl.deleteSync(token)}
}

// The shop lies just outside the initial portrait cone. ANGLE may still
// specialise a linked program on its first indexed draw (the pet has a
// skinned layout). Submit one small, already-linked mesh per program in the
// first covered exposure. Offscreen triangles are normally clip-rejected.
// Nothing is added to the scene and the next exposure uses normal culling.
export function bindExhibits(world,expose){
  const {workshop,renderer,camera}=world
  if(!workshop?.root.visible||camera.aspect>=1)return expose()
  const samples=new Map()
  workshop.root.traverseVisible(o=>{
    if(!o.isMesh||!o.frustumCulled||!camera.layers.test(o.layers))return
    const key=renderer.properties.get(o.material)?.currentProgram
    if(!key)return
    const size=o.geometry.index?.count??o.geometry.attributes.position.count
    if(!samples.has(key)||samples.get(key).size>size)samples.set(key,{o,size})
  })
  try{
    for(const {o}of samples.values())o.frustumCulled=false
    return expose()
  }finally{for(const {o}of samples.values())o.frustumCulled=true}
}
