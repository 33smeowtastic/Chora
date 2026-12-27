import {seat} from './orchard.mjs'
// These are connected spans in the scene authoring tools::hoist's A and B castings.
// Move their original triangles out of the fixed packet. Preserve the
// brackets, bearings, wrapped fixed cable, texels and vertex light.
export const stock=[
  ['falls','双垂索',[2.4,8.08,-4.32],[[104380,104464,275406,275622,401665773]]],
  ['load','货吊秤钩',[2.42,6.23,-4.34],[[104464,104985,275622,277422,646293472]]],
  ['head','首轮',[2.41,8.12,-4.31],[[107483,113742,284250,298086,2343966468]]],
  ['crown','曳引轮',[5.49,8.64,-4.31],[[113742,120146,298086,311922,3921821736]],
    [[116509,116965],[119682,120146]]],
  ['guide','压回轮',[6.44,7.27,-4.31],[[120146,126423,311922,325758,3231606649]],
    [[122860,123296],[125981,126423]]],
  ['drum','卷扬曲柄',[7.413,5.716,-4.327],[[126423,128555,325758,333558,1797535609],
    [128885,128957,334932,335112,1146862783]]]
]
const channels=Object.entries({position:3,nrm:3,uv:2,properties:8,lighting:4})
function check(yes){if(!yes)throw Error('Unexpected freight geometry in wall 33628')}
function casting(tile,[id,label,pivot,spans,tyres=[]]){
  const n=spans.reduce((s,[a,b])=>s+b-a,0)
  const indices=spans.reduce((s,[,,i,j])=>s+j-i,0)
  const center=[0,0,0],extent=[0,0,0],ix=new Uint16Array(indices)
  const part={desc:{name:'根侧 · '+label,motion:{kind:'orchard',part:id,pivot},
    n,indices,glass:false,channels:4,center,extent},ix}
  for(const [key,w] of channels)part[key]=new tile[key].constructor(n*w)
  let head=0,dst=0
  for(const [a,b,i,j,stamp]of spans){
    let hash=2166136261
    for(let u=i;u<j;u++){
      const v=tile.ix[u]
      check(v>=a&&v<b)
      hash=Math.imul(hash^v,16777619)
      ix[dst++]=head+v-a
    }
    check((hash>>>0)===stamp)
    for(const [key,w] of channels)part[key].set(tile[key].subarray(a*w,b*w),head*w)
    const p=part.position
    for(let v=a;v<b;v++){
      const k=3*(head+v-a)
      for(let d=0;d<3;d++)p[k+d]-=pivot[d]
      if(tyres.some(([lo,hi])=>v>=lo&&v<hi)){
        const r=Math.hypot(p[k],p[k+1])
        const offset=Math.abs(p[k+2])-.579
        const alpha=r-(id==='crown'?.92:.61)*1.026
        check(Math.abs(Math.hypot(alpha,offset)-.061)<.0005)
        p[k]*=1-seat/r;p[k+1]*=1-seat/r
      }
      for(let d=0;d<3;d++)extent[d]=Math.max(extent[d],Math.abs(p[k+d]))
    }
    head+=b-a
  }
  return part
}
export function separateOrchard(tile){
  if(tile.desc.name!=='wall 33628')return []
  check(!tile.pack&&tile.desc.motion.kind==='wall'&&!tile.desc.glass)
  const parts=stock.map(spec=>casting(tile,spec))
  const spans=stock.flatMap(s=>s[3])
  const n=parts.reduce((s,b)=>s+b.desc.n,0)
  const indices=parts.reduce((s,b)=>s+b.desc.indices,0)
  // Keep the remaining wall's vertex order. On this v2 stream the yard
  // pieces precede added brackets and the root changes no profile indices.
  const remap=new Int32Array(tile.position.length/3)
  let off=0,rest=0
  for(const [a,b] of spans){
    check(a>=off)
    for(let p=off;p<a;p++)remap[p]=rest++
    remap.fill(-1,a,b)
    off=b
  }
  for(let p=off;p<remap.length;p++)remap[p]=rest++
  check(rest+n===remap.length)
  for(const [key,width] of channels){
    const old=tile[key]
    check(old.length===remap.length*width)
    let src=0,pos=0
    for(const [a,b]of spans){
      old.copyWithin(pos,src,a*width)
      pos+=a*width-src
      src=b*width
    }
    old.copyWithin(pos,src)
    tile[key]=old.subarray(0,rest*width)
  }
  const ix=tile.ix
  let pos=0,src=0
  function keep(until){
    for(;src<until;src++){
      const v=remap[ix[src]]
      check(v>=0)
      ix[pos++]=v
    }
  }
  for(const [,,i,j] of spans){
    keep(i)
    src=j
  }
  keep(ix.length)
  check(pos+indices===ix.length)
  tile.ix=ix.subarray(0,pos)
  tile.desc={...tile.desc,n:tile.desc.n-n,indices:tile.desc.indices-indices}
  return parts
}
