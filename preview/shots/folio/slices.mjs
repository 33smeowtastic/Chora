// Decode the compact E4 ranges in the existing geometry worker. The
// ordinary in-memory reader remains available to authoring tools.
import {edition} from './exterior.mjs'
async function packet(folder,options,name){
  let bytes
  if(options.read)bytes=await options.read(name)
  else{
    const response=await fetch(new URL(name,folder))
    if(!response.ok)throw Error('Folio distance '+response.status)
    bytes=await response.arrayBuffer()
  }
  if(new Uint8Array(bytes)[0]===31){
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
    bytes=await new Response(stream).arrayBuffer()
  }
  const n=new DataView(bytes).getUint32(0,true)
  const data=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,n)))
  if(name==='focus.gz'&&data.edition!==edition)throw Error('Folio index edition')
  return {bytes,offset:n+4,...data}
}

export async function distancePacket(folder,options={}){
  try{return await packet(folder,options,'focus.gz')}
  catch{return packet(folder,options,'distance.gz')}
}

export function decodePacket(bundle,parts){
  const {bytes,offset,source,screenLimit,inspect,entries,out,solids}=bundle
  const batches=[]
  let cursor=entries?(offset+3)&~3:offset
  for(const [index,n,m]of entries??out.map(([i,count])=>[i,0,count])){
    const {indexBytes,k}=parts[index]
    if(!Number.isInteger(n)||!Number.isInteger(m)||n<0||m<0||n%3||m%3||n+m===0||
       n>=k||m>=k||(indexBytes!==2&&indexBytes!==4))throw Error('Incomplete distance index')
    const C=indexBytes===2?Uint16Array:Uint32Array
    const next=cursor+(n+m)*indexBytes
    const list=entries?new C(bytes,cursor,n+m):new C(bytes.slice(cursor,next))
    for(let i=1;i<list.length;i++)list[i]+=list[i-1]
    batches.push([index,n,m,list])
    cursor=entries?(next+3)&~3:next
  }
  if(cursor!==bytes.byteLength)throw Error('Folio distance size mismatch')
  return {source,screenLimit,inspect,solids,batches}
}
