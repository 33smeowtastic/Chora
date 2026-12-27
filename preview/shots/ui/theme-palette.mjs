// Interface accents only. The light surface is the printed Folio card.
// Source: Workshop Prototype/src/lib/themePalette.ts and the VI §4.2.
const slots=[
  ['#BFF55C','信号绿','Signal green'],
  ['#BB2649','莓红','Berry red'],
  ['#1ABCCB','霓虹青','Neon cyan','#0D6E78'],
  ['#8B1E2D','暗红','Dark red',null,'#E88B99'],
  ['#A78BFA','紫色','Violet','#6342C8'],
  ['#7DD3FC','浅蓝','Light blue','#0B6994'],
  ['#F48FB1','粉色','Pink','#A63861'],
  ['#FB923C','橙色','Orange','#A84B08']
]
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))
const ink='#000000',paper='#FFFFFF'
function luminance(hex){
  const [r,g,b]=rgb(hex).map(v=>{
    const c=v/255
    return c<=.04045?c/12.92:((c+.055)/1.055)**2.4
  })
  return .2126*r+.7152*g+.0722*b
}
export function contrast(a,b){
  const x=luminance(a),y=luminance(b)
  return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)
}
const inverse=hex=>contrast(hex,ink)>=contrast(hex,paper)?ink:paper
const mix=(hex,toward,step)=>'#'+rgb(hex).map(c=>
  Math.round(c+(toward-c)*step/255).toString(16).padStart(2,'0')).join('').toUpperCase()

export function fitAccent(hex,surface,minimum=4.8){
  if(contrast(hex,surface)>=minimum)return hex
  const toward=inverse(surface)===ink?0:255
  let lo=1,hi=255
  while(lo<hi){
    const mid=(lo+hi)>>1
    if(contrast(mix(hex,toward,mid),surface)>=minimum)hi=mid
    else lo=mid+1
  }
  return mix(hex,toward,lo)
}

export const palette=slots.map(([hex,zh,en,light,dark],i)=>{
  const inkColor=inverse(hex)
  return Object.freeze({
    id:'c'+(i+1),hex,zh,en,ink:inkColor,
    dark:fitAccent(dark??hex,'#36383B'),
    light:fitAccent(light??hex,'#F3F2E9'),
    hover:i===0?'#D5FF86':mix(hex,inkColor===ink?255:0,23)
  })
})
export const selected=id=>palette.find(s=>s.id===id)??palette[0]
export const storageKey='chora/accent'
