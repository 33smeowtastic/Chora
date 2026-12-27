import * as T from 'three'
import {submitted} from '../ready.mjs'

// ANGLE finalises packed vertex formats, element arrays and shaders together.
// Submit one triangle per source buffer in small batches before it is visible.
export async function linkFinishes(renderer,model,lens,yieldSlot,mark){
  if(!lens?.negative||!renderer?.getContext?.()?.fenceSync)return
  const target=new T.WebGLRenderTarget(1,1,{
    colorSpace:T.SRGBColorSpace,internalFormat:'RGBA8',
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),stencilBuffer:false
  })
  target.isXRRenderTarget=true
  const scene=new T.Scene(),eye=new T.PerspectiveCamera(34,1,.01,4)
  eye.position.z=1
  const batches=[]
  let list=[],bytes=0
  for(const m of model.meshes){
    const g=m.geometry,weight=g.attributes.position.count*36
    if(list.length&&(bytes+weight>14*1024*1024||list.length>=26)){
      batches.push(list);list=[];bytes=0
    }
    const mat=Array.isArray(m.material)?m.material[0]:m.material
    if(!mat)continue
    const proxy=new T.Mesh(g,mat)
    proxy.frustumCulled=false
    list.push(proxy)
    bytes+=weight
  }
  if(list.length)batches.push(list)
  try{
    let i=0
    for(const batch of batches){
      await yieldSlot()
      const before=renderer.getRenderTarget()
      const ranges=batch.map(m=>({...m.geometry.drawRange}))
      try{
        for(const m of batch){
          const g=m.geometry
          g.setDrawRange(g.drawRange.start,3)
          scene.add(m)
        }
        renderer.setRenderTarget(target)
        renderer.render(scene,eye)
      }finally{
        renderer.setRenderTarget(before)
        for(const [j,m]of batch.entries()){
          m.geometry.setDrawRange(ranges[j].start,ranges[j].count)
          m.removeFromParent()
        }
      }
      if(i++%3===2||i===batches.length)await submitted(renderer)
      mark('bound-'+i)
    }
  }finally{
    target.dispose()
  }
}
