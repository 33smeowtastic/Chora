// Geometry decompression and frustum bounds share a single, short-lived
// CPU worker. No graphics context or secondary view is created here.
import {distancePacket,decodePacket} from './slices.mjs'
import {preparePlates} from './strips.mjs'
import {loadPackedTable} from './transport.mjs'

async function geometry(url,size,manifest,sha256){
  if(manifest){
    try{
      const packed=await loadPackedTable(manifest,url,size,sha256)
      if(packed)return packed
    }catch(error){console.warn('星盘桌改用原始资源',error.message)}
  }
  const res=await fetch(url)
  if(!res.ok)throw Error('Folio table '+res.status)
  const stream=res.headers.get('content-encoding')?
    res.body:res.body.pipeThrough(new DecompressionStream('gzip'))
  return new Response(stream).arrayBuffer()
}

self.onmessage=async({data:{url,parts,size,folder,ranges,plates,manifest,sha256}})=>{
  try{
    const pending=ranges&&distancePacket(folder).then(b=>decodePacket(b,ranges)).catch(()=>null)
    const data=await geometry(url,size,manifest,sha256)
    if(data.byteLength!==size)throw Error('Folio decompressed size')
    const bounds=parts.map(([start,n])=>{
      const a=new Float32Array(data,start,3*n)
      let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity,f=Infinity,h=-Infinity
      for(let i=0;i<a.length;i+=3){
        l=Math.min(a[i],l);r=Math.max(a[i],r)
        b=Math.min(a[i+1],b);t=Math.max(a[i+1],t)
        f=Math.min(a[i+2],f);h=Math.max(a[i+2],h)
      }
      const x=(l+r)/2,y=(b+t)/2,z=(f+h)/2
      let radius=0
      for(let i=0;i<a.length;i+=3){
        const u=a[i]-x,v=a[i+1]-y,w=a[i+2]-z
        radius=Math.max(radius,u*u+v*v+w*w)
      }
      return [x,y,z,Math.sqrt(radius)]
    })
    const prepared=await pending
    const engraving=plates&&preparePlates(data,plates,prepared)
    const transfer=new Set([data])
    for(const {edge}of engraving?.values()??[])transfer.add(edge.buffer)
    for(const [,,,view]of prepared?.batches??[])transfer.add(view.buffer)
    postMessage({data,bounds,prepared,plates:engraving},[...transfer])
  }catch(error){postMessage({error:error.message})}
}
