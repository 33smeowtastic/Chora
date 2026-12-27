// Optional real R2 fronds. Invoke once, after seatEave(tile) and before quarter.
// Reuse every slot of the proxy; no disconnected old geometry remains.
import {plant} from './frond-data.mjs'
const dimensions={position:3,nrm:3,uv:2,lighting:4,properties:8}
const materials=[169288,169272,169276,169280,169359]
const first=169272,last=169672,begin=144085,end=144499
const check=(ok,detail)=>{if(!ok)throw Error('R2 fronds: '+detail)}
function signature(a){
  let h=2166136261
  for(const v of new Uint8Array(a.buffer,a.byteOffset,a.byteLength))h=Math.imul(h^v,16777619)
  return h>>>0
}
function stream(data,ctor){
  const text=atob(data),bytes=new Uint8Array(text.length)
  for(let i=0;i<bytes.length;i++)bytes[i]=text.charCodeAt(i)
  return new ctor(bytes.buffer)
}
export const fronds={source:plant.source,faces:[begin,begin+plant.triangles],vertices:plant.n,
  originalCount:last-first,proxyStart:first,proxyEnd:last,initialFaces:end-begin}
export function fitFronds(tile){
  if(tile.desc.name!=='wall 33628')return false
  const {ix,position}=tile,n=position.length/3,old=last-first
  check(!tile.pack&&!tile.sieve&&!tile.silhouette,'run before quarter')
  check(signature(position.subarray(first*3,last*3))===0x3f35a1d5 &&
    signature(ix.subarray(3*begin,3*end))===0xf23a9c8f,'call seatEave once before fitFronds')
  const src={
    position:stream(plant.position,Float32Array),nrm:stream(plant.nrm,Int8Array),
    uv:stream(plant.uv,Int16Array),lighting:stream(plant.lighting,Uint8Array),
    properties:new Uint8Array(plant.n*8)
  }
  const slot=stream(plant.slot,Uint8Array),index=stream(plant.indices,Uint16Array)
  for(let i=0;i<plant.n;i++){
    const m=materials[slot[i]]
    check(m!=null,'unknown finish')
    src.properties.set(tile.properties.subarray(8*m,8*m+8),i*8)
  }
  const out={}
  for(const [key,k]of Object.entries(dimensions)){
    const dest=tile[key]
    check(dest.length===n*k&&src[key].length===plant.n*k,key+' size')
    const next=new dest.constructor((n+plant.n-old)*k)
    next.set(dest)
    next.set(src[key].subarray(0,k*old),k*first)
    next.set(src[key].subarray(k*old),k*n)
    out[key]=next
  }
  out.ix=new ix.constructor(ix.length+(plant.triangles-(end-begin))*3)
  out.ix.set(ix.subarray(0,3*begin))
  for(let i=0;i<index.length;i++){
    const k=index[i]
    check(k<plant.n,'index exceeds plant')
    out.ix[3*begin+i]=k<old?first+k:n+k-old
  }
  out.ix.set(ix.subarray(3*end),3*begin+index.length)
  Object.assign(tile,out)
  return true
}
