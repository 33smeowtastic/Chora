// Lossless worker-side transport. The source file, offsets, float bit patterns
// and GPU attributes stay unchanged. See tools/arbor/director/launch/folio/.
const manifestPath=/^\/_packs\/folio\/table-[0-9a-f]{16}\.json$/
const packetName=/^table-[0-9a-f]{16}\.bin$/

// Each span header contains the destination, byte count and either an earlier
// source offset, -1 for a literal, or -(wordBytes * 4 + componentCount).
export function restoreSpans(out,packet){
  const meta=new DataView(packet.buffer,packet.byteOffset,packet.byteLength)
  let written=0
  for(let cursor=0;cursor<packet.length;){
    const at=meta.getUint32(cursor,true),size=meta.getUint32(cursor+4,true)
    const code=meta.getInt32(cursor+8,true)
    cursor+=12
    if(!size||at+size>out.length)throw Error('Folio span extent')
    written+=size
    if(code>=0){
      if(code+size>out.length)throw Error('Folio span origin')
      out.copyWithin(at,code,code+size)
      continue
    }
    if(cursor+size>packet.length)throw Error('Folio span incomplete')
    if(code===-1){
      out.set(packet.subarray(cursor,cursor+size),at)
    }else{
      const width=(-code)>>>2,channels=(-code)&3
      if((width!==2&&width!==4)||!channels||size%(width*channels))throw Error('Folio span format')
      const Type=width===4?Uint32Array:Uint16Array
      const words=new Type(out.buffer,out.byteOffset+at,size/width)
      const n=words.length/channels
      for(let channel=0;channel<channels;channel++){
        let pos=cursor+channel*width*n,value=0
        for(let i=channel;i<words.length;i+=channels,pos++){
          let u=packet[pos]|packet[pos+n]<<8
          if(width===4)u|=packet[pos+2*n]<<16|packet[pos+3*n]<<24
          value=(value+((u>>>1)^-(u&1)))|0
          words[i]=value
        }
      }
    }
    cursor+=size
  }
  return written
}

async function request(url,integrity){
  // Verify each response after HTTP Brotli decoding. A second attempt is
  // limited to transport errors and transient server statuses.
  for(let pass=0;pass<2;pass++){
    try{
      // In secure contexts check the decoded bytes explicitly. Built-in SRI
      // can mask 404s as transport errors before their status is available.
      const subtle=globalThis.crypto?.subtle
      const response=await fetch(url,{mode:'same-origin',redirect:'error',
        signal:AbortSignal.timeout(integrity?60000:12000),integrity:subtle?'':integrity||'',
        cache:pass?'reload':'default'})
      if(!response.ok){
        const failure=Error('Folio HTTP '+response.status)
        failure.permanent=![408,500,502,503,504].includes(response.status)
        throw failure
      }
      const body=await response.arrayBuffer()
      if(integrity&&subtle){
        const sum=new Uint8Array(await subtle.digest('SHA-256',body))
        if('sha256-'+btoa(String.fromCharCode(...sum))!==integrity)throw Error('Folio packet integrity')
      }
      return body
    }catch(error){
      if(pass||error.permanent)throw error
      await new Promise(resolve=>setTimeout(resolve,350))
    }
  }
}

export async function loadPackedTable(path,source,size,sha256){
  if(!manifestPath.test(path))return null
  const url=new URL(path,source)
  const bytes=await request(url)
  // Some spans copy a previous packet. Bind their order to this manifest,
  // not just the individual packet hashes and total byte coverage.
  if(globalThis.crypto?.subtle){
    const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
    const id=Array.from(hash.subarray(0,8),b=>b.toString(16).padStart(2,'0')).join('')
    if(!path.endsWith('table-'+id+'.json'))throw Error('Folio manifest integrity')
  }
  const info=JSON.parse(new TextDecoder().decode(bytes))
  if(info.schema!==1||info.size!==size||info.sha256!==sha256||!Array.isArray(info.files)||
      !info.files.length||info.files.length>16)throw Error('Folio packet revision')
  const out=new Uint8Array(size)
  let written=0
  for(const {file,bytes,integrity} of info.files){
    if(!packetName.test(file)||!Number.isSafeInteger(bytes)||bytes<=0||bytes>16*1024*1024||
      !/^sha256-[A-Za-z0-9+/]{43}=$/.test(integrity))throw Error('Folio packet metadata')
    const body=new Uint8Array(await request(new URL(file,url),integrity))
    if(body.length!==bytes)throw Error('Folio packet incomplete')
    written+=restoreSpans(out,body)
  }
  if(written!==size)throw Error('Folio packet coverage')
  return out.buffer
}
