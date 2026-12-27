// With the four-attachment street pass, solid architecture is lit by the
// full-screen plate. Direct solid street draws are limited to the moving
// lift and its headframe. Glass never carries the tree or masonry finishes.
// Remove only provably unreachable tests from those two direct programs.
// The full shader and its public GLSL anchors remain available to the other
// materials and to devices without MRT. No texture, light or LOD changes.
const panes=[0,13,16,17],car=[0,1,3,6,8,10,11,19,34,35,36,37,38]
const rules=[
  [/\bid\s*>\s*0\s*&&\s*id\s*<=\s*8\b/g,1,8],
  [/\bid\s*>=\s*28\s*&&\s*id\s*<=\s*31\b/g,28,31],
  [/\bid\s*>=\s*34\s*&&\s*id\s*<=\s*38\b/g,34,38]
]
export function chooseFinishes(source,ids){
  const start=source.indexOf('int id=int(floor(mr.a*255.+.5));')
  if(start<0)return source
  let main=source.slice(start)
  for(const [pattern,lo,hi]of rules){
    if(!ids.some(n=>n>=lo&&n<=hi))main=main.replace(pattern,'false')
  }
  return source.slice(0,start)+main.replace(/\bid\s*(==|!=)\s*(\d+)\b/g,(test,op,n)=>
    ids.includes(Number(n))?test:op==='!='?'true':'false')
}
// A new asset may carry a different finish or a varying finish across one
// triangle. Fall back to the full material before the first actual draw.
function fits(geo,ids){
  const attr=geo.getAttribute('physical')
  if(!attr||attr.itemSize!==4||!attr.normalized||!(attr.array instanceof Uint8Array))return false
  const ix=geo.index?.array,bytes=attr.array
  const stride=attr.isInterleavedBufferAttribute?attr.data.stride:4,offset=(attr.offset??0)+3
  const size=ix?ix.length:attr.count
  const has=new Uint8Array(256)
  for(const n of ids)has[n]=1
  for(let k=0;k<size;k+=3){
    const n=bytes[(ix?ix[k]:k)*stride+offset]
    if(!has[n]||n!==bytes[(ix?ix[k+1]:k+1)*stride+offset]||n!==bytes[(ix?ix[k+2]:k+2)*stride+offset])return false
  }
  return true
}
export function directFinishes(world){
  const {materials,scene}=world
  const active=new Map()
  for(const [i,ids]of [[1,panes],[0,car]]){
    if(!i&&!world.surfaceProof)continue
    const mat=materials[i],compile=mat.onBeforeCompile,key=mat.customProgramCacheKey
    const base=key.call(mat)
    mat.onBeforeCompile=function(shader,r){
      compile.call(this,shader,r)
      shader.fragmentShader=chooseFinishes(shader.fragmentShader,ids)
    }
    mat.customProgramCacheKey=()=>base+'|finishes:'+ids.join('.')
    active.set(mat,{ids,compile,key})
  }
  return ()=>{
    scene.traverse(o=>{
      const mat=o.material,rule=active.get(mat)
      if(!rule||!o.isMesh||!o.layers.isEnabled(0)||fits(o.geometry,rule.ids))return
      mat.onBeforeCompile=rule.compile
      mat.customProgramCacheKey=rule.key
      mat.needsUpdate=true
      active.delete(mat)
    })
  }
}
