const url=new URL('./heart.bin.gz',import.meta.url)
let prior
function check(ok,error){if(!ok)throw Error('Ginkgo · '+error)}
async function read(path){
  const response=await fetch(path)
  check(response.ok,path)
  let data=await response.arrayBuffer()
  if(new Uint8Array(data)[0]===31){
    const plain=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
    data=await new Response(plain).arrayBuffer()
  }
  const bytes=new DataView(data),header=bytes.getUint32(0,true)
  const info=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,header)))
  check(info.format==='Chora-wood-1'&&info.size===data.byteLength-4-header,'invalid payload')
  const sets=new Map()
  for(const [name,desc] of Object.entries(info.tiles)){
    const {count,offset}=desc,base=header+4+offset
    const ids=new Uint32Array(data,base,count)
    const p=new Float32Array(data,base+4*count,3*count)
    const n=new Int8Array(data,base+16*count,3*count)
    check(ids[count-1]<desc.vertices,name+' vertex range')
    sets.set(name,{...desc,ids,p,n})
  }
  return sets
}
let ready
export async function warmTree(path=url){
  if(!prior)prior={path,promise:read(path)}
  check(prior.path===path,'mixed sources')
  ready=await prior.promise
  return ready.size
}
export function needsHeart(name){return !ready||ready.has(name)}
export function shapeTree(tile){
  check(ready,'call warmTree() first')
  const {name,center}=tile.desc
  const change=ready.get(name)
  if(!change)return null
  const {count,ids,p,n,samples,vertices,faces}=change
  const {position,nrm,ix}=tile
  check(!tile.pack&&ix.length===3*faces&&position.length===3*vertices&&nrm.length===position.length,
    name+' requires the original unpartitioned R3 basal tile')
  for(const [j,a,b,c] of samples){
    check(Math.max(Math.abs(position[3*j]-a),Math.abs(position[3*j+1]-b),Math.abs(position[3*j+2]-c))<.00001,
      name+' wrong source or already adjusted')
  }
  // Keep every original working buffer transferable. The packed master
  // remains owned by this worker and is never transferred or mutated.
  const extent=tile.desc.extent.slice()
  for(let i=0;i<count;i++){
    const j=ids[i]
    for(let k=0;k<3;k++){
      const x=p[3*i+k]
      position[3*j+k]=x
      nrm[3*j+k]=n[3*i+k]
      extent[k]=Math.max(extent[k],Math.abs(x-center[k]))
    }
  }
  tile.desc={...tile.desc,extent}
  return {name,count,vertices,faces}
}
