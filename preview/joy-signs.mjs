import {lowerGate} from './joy-passage.mjs'

// A paired session reuses the swinging wooden boards. Never edit the shared
// source mesh or the upper landing's material.
const shelves=new Map()
let active=false
function lettering(T,wood,gate){
  const canvas=document.createElement('canvas')
  canvas.width=768
  canvas.height=384
  const ink=canvas.getContext('2d')
  if(!ink)return null
  ink.fillStyle='#000'
  ink.fillRect(0,0,768,384)
  ink.fillStyle='#fff'
  ink.textAlign='center'
  ink.font='500 91px "Noto Sans SC","Microsoft YaHei",sans-serif'
  ink.fillText(gate.side,384,115)
  ink.font='500 76px "Noto Sans SC","Microsoft YaHei",sans-serif'
  ink.fillText(gate.title,384,219,686)
  ink.font='500 43px Manrope,sans-serif'
  ink.fillText(gate.english,384,282,696)
  ink.font='600 34px Manrope,sans-serif'
  ink.fillText(gate.walk.toUpperCase(),384,342)
  const chalk=new T.CanvasTexture(canvas)
  chalk.anisotropy=4
  const material=wood.clone()
  material.customProgramCacheKey=()=>wood.customProgramCacheKey()+'.vat.'+gate.id
  material.onBeforeCompile=(shader,renderer)=>{
    wood.onBeforeCompile(shader,renderer)
    shader.uniforms.choraStamp={value:chalk}
    shader.fragmentShader=shader.fragmentShader
      .replace('float weight=smoothstep(.00078,.00158,footprint);','float weight=1.;')
      .replace('mask/=mix(1.,.34+.66*mask,small);','mask=smoothstep(.09,.86,mask);')
  }
  return material
}

export function hangGate(T,shutter,floor,bay){
  const gate=lowerGate(floor,bay)
  if(!gate)return
  const letters=[]
  let plank
  shutter.traverse(part=>{
    const name=part.userData.name
    if(name==='停业 · 木片')plank=part
    if(['施工中','敬请期待','Coming soon'].includes(name))letters.push([part,part.visible])
  })
  if(!plank)return
  const wood=plank.material,closed=shutter.name,ray=new T.Raycaster(),point=new T.Vector2()
  let plaque
  shelves.set(gate,{
    prepare(){plaque??=lettering(T,wood,gate);return !!plaque},
    display(open){
      plank.material=open?plaque:wood
      shutter.name=open?gate.title+' · '+gate.side:closed
      for(const [part,visible] of letters)part.visible=open?false:visible
    },
    hit(x,y,camera,canvas){
      const r=canvas.getBoundingClientRect()
      if(!r.width||!r.height)return
      point.set((x-r.left)/r.width*2-1,1-2*(y-r.top)/r.height)
      ray.setFromCamera(point,camera)
      if(ray.intersectObject(shutter,true).some(({object})=>object.visible))return gate
    }
  })
}
export function openGates(open){
  active=false
  if(open&&shelves.size===2){
    try{active=[...shelves.values()].every(item=>item.prepare())}catch{}
  }
  for(const item of shelves.values())item.display(active)
  return active
}
export function hitGate(gate,x,y,camera,canvas){
  if(active&&gate)return shelves.get(gate)?.hit(x,y,camera,canvas)
}
