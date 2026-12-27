/** Same physical lights, display axes and wood coordinates as parts.py.
 * No secondary canvas or automatic rendering. pose(t) can seek in either direction. */
import {acrossBank} from '../works/ward/far.mjs'
import {fitStone} from './obsidian.mjs'
import {light,interior} from './baylight.mjs'
import {cutSeed} from './crystal.mjs'
import {polish} from './polish.mjs'
import {fitCases} from './chased.mjs'
import {joinery} from './joinery.mjs'

const tau=Math.PI*2
export async function mountShop(w,T,Loader){
  const asset=new Loader()
  // The case and the walking cat have independent rigs but share the same source file.
  const [room,pet]=await Promise.all(['./workshop.glb','../../companions/meow-o.glb'].map(path=>asset.loadAsync(new URL(path,import.meta.url).href)))
  const root=room.scene
  const poseSeed=fitStone(root,T)
  joinery(root,T)
  polish(root)
  fitCases(root,T)
  const feet=['BootL','BootR'].map(name=>pet.scene.getObjectByName(name))
  if(!feet.every(Boolean))throw Error('Missing Meow-O soles')
  const feetUV=feet.map(()=>({value:new T.Vector2()}))
  w.lower.add(root)
  const hands=[],settings=[],exhibits=new Map(),stage={value:1},day={value:0},mats=new Set()
  let hub,display
  root.traverse(n=>{
    const {role,bearing,shellControl,exhibit}=n.userData
    if(role==='pet')hub=n
    if(role==='binary')display=n
    if(exhibit)exhibits.set(exhibit,n)
    if(shellControl)settings.push(n)
    if(['outer','middle','inner'].includes(bearing))hands.push(n)
    if(!n.isMesh)return
    if(n.userData.lining==='floor')n.visible=false
    // The arched frame shares brass and iron slots with engines, lamps
    // and drawer pulls elsewhere. Only the four foundry slots on the
    // surveyed rear assembly may receive its radial brushing.
    const arch=n.parent.name.includes('铆合弓梁')&&
      / · (暗青铜|铸铁|黄铜|灯下黄铜)$/.test(n.material.name)
    const a=arch?(n.material=n.material.clone()):n.material
    if(mats.has(a))return
    mats.add(a)
    if(a.userData.B1_layer){
      a.envMapIntensity=.4;a.depthWrite=!a.transparent
      const u=a.userData.B1_layer
      if(u==='face'){a.color.multiplyScalar(.639);a.emissiveIntensity*=.65}
      if(u==='core'){a.color.multiplyScalar(.876);a.emissiveIntensity*=.87}
      if(a.transparent){a.side=T.FrontSide;a.alphaTest=.008}
    }
    if(a.name.includes('白炽灯丝')||a.name.includes('隔水天光'))a.emissiveIntensity*=.706
    const c=a.userData.craft
    const flag=c==='wood'?'AT_WOOD':(c==='brass'||c==='iron')?'AT_METAL':
      c==='stone'?'AT_OBSIDIAN':c==='felt'?'AT_FELT':
      a.name.includes('隔水天光')?'AT_WINDOW':c==='paint'?'AT_GLAZE':
      (a.userData.B1_layer&&a.userData.B1_layer!=='core')||a.name.endsWith('白陶瓷')?'AT_DIAL':'AT_PLAIN'
    const cut=c==='wood'||c==='felt'
    const optic=flag==='AT_OBSIDIAN'
    const key=a.customProgramCacheKey()
    a.onBeforeCompile=shader=>{
      shader.uniforms.atelierFocus=stage
      shader.uniforms.atelierTick=day
      shader.uniforms.bootLeft=feetUV[0];shader.uniforms.bootRight=feetUV[1]
      shader.vertexShader=(cut?'attribute vec4 shopCut; varying vec4 board;\n':'')+
        'varying vec3 shopXYZ; varying vec2 shopFibre;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\nshopXYZ=(modelMatrix*vec4(transformed,1.)).xyz;shopFibre=uv;'+(cut?'board=shopCut*8.;':''))
      shader.fragmentShader='#define '+flag+'\n'+(arch?'#define AT_BOW\n':'')+light+shader.fragmentShader
      if(optic)cutSeed(shader)
      else shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',interior)
    }
    a.customProgramCacheKey=()=>key+'-atelier-'+flag+(arch?'-bow':'')
    acrossBank(w,a)
  })
  if(!hub||exhibits.size!==5||hands.length!==6||settings.length!==6)throw Error('Incomplete workshop kit')
  hub.add(pet.scene)
  const mixer=new T.AnimationMixer(pet.scene)
  mixer.clipAction(T.AnimationClip.findByName(pet.animations,'idle')).play()
  const lamps=[],contrast={value:1}
  display.traverse(n=>{
    if(!n.isMesh)return
    const base=n.material, m=n.material=n.material.clone()
    const before=base.onBeforeCompile.bind(base)
    m.customProgramCacheKey=()=>'field-pulse'
    const sweep={value:-10};lamps.push(sweep)
    m.onBeforeCompile=s=>{
      before(s);s.uniforms.sweep=sweep;s.uniforms.contrastField=contrast
      s.vertexShader='varying vec2 die;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ndie=position.xy;')
      s.fragmentShader='uniform float sweep,contrastField;varying vec2 die;\n'+s.fragmentShader.replace('#include <opaque_fragment>',[
        'vec2 centerCell=floor(vec2(die.x/.0614,die.y/.0688)+.5)*vec2(.0614,.0688);',
        'float d=length((centerCell-vec2(sweep,.542+.112*sin(sweep*9.)))*vec2(.9,.86));',
        'if(sweep> -3.)outgoingLight*=.19+2.54*exp(-29.*d*d);',
        'outgoingLight*=contrastField;',
        '#include <opaque_fragment>'].join('\n'))
    }
  })
  root.updateMatrixWorld(true)
  function pose(t,on,demo,feature){
    root.visible=true
    day.value=t
    stage.value=typeof on==='number'?.10+.90*on:on?1:.10
    for(const obj of hands)obj.rotation.z=-tau*t/({outer:-43,middle:31,inner:-22})[obj.userData.bearing]
    poseSeed(t)
    const id=demo?.id
    contrast.value=feature==='particles'?1:.515
    const u=demo?.progress||0
    const arc=.5-.5*Math.cos(tau*u)
    if(id==='dial')for(const obj of hands)obj.rotation.z+=arc*({outer:1.62,middle:-1.16,inner:.66})[obj.userData.bearing]
    for(const uniform of lamps)uniform.value=id==='particles'?-1+2*u:-10
    for(const [i,obj]of settings.entries()){
      const {shellStops:p,shellIndex:k}=obj.userData
      const offset=.19*i/6
      const amount=id==='shell'?T.MathUtils.smoothstep(u,offset,offset+.28)*(1-T.MathUtils.smoothstep(u,.62+offset*.5,.89+offset*.5)):0
      obj.position.x=T.MathUtils.lerp(p[k],p[k?0:p.length-1],amount)
    }
    mixer.setTime(t)
    pet.scene.rotation.y=id==='meow'?.81*Math.sin(tau*u)*arc:0
    root.updateMatrixWorld(true)
    const toe=new T.Vector3()
    for(const [i,bone]of feet.entries()){
      toe.setFromMatrixPosition(bone.matrixWorld)
      feetUV[i].value.set(toe.x,toe.z+.012)
    }
  }
  pose(0,true)
  return {root,pose,settings,hands,exhibits}
}
