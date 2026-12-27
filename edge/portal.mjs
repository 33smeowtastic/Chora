// The publisher is fixed. Neither request metadata nor deployment bindings can
// select an origin. Fetch only the member of the pinned release in use.
import {bytes} from './media.mjs'

const site='https://arcanaarbor.brothforge.com/'
const upstream=site+'arbor/'
const MiB=1024*1024,encoder=new TextEncoder()
const hex=/^[a-f0-9]{64}$/
const required=['index.html','assets/app.js','assets/scene.js','grove/b78.gltf','grove/b78-geometry.bin.gz',
  'grove/trunk.glb.gz','grove/trunk-distant.glb.gz','grove/twig.webp','grove/twig-normal.webp']
const types={
  html:'text/html;charset=utf-8',js:'text/javascript;charset=utf-8',mjs:'text/javascript;charset=utf-8',
  css:'text/css;charset=utf-8',txt:'text/plain;charset=utf-8',md:'text/plain;charset=utf-8',
  json:'application/json;charset=utf-8',gltf:'model/gltf+json',glb:'model/gltf-binary',gz:'application/gzip',
  wasm:'application/wasm',bin:'application/octet-stream',svg:'image/svg+xml',webp:'image/webp',png:'image/png',
  jpg:'image/jpeg',jpeg:'image/jpeg',woff2:'font/woff2',woff:'font/woff',ttf:'font/ttf',
  mp3:'audio/mpeg',ogg:'audio/ogg',wav:'audio/wav',webm:'video/webm',mp4:'video/mp4'
}
const transient='private, no-store, no-transform'
const immutable='public, max-age=31536000, immutable, no-transform'
const common={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
  'Cross-Origin-Resource-Policy':'same-origin','Cache-Control':transient}
const empty=(status,headers={})=>new Response(null,{status,headers:{...common,...headers}})
function ensure(ok){if(!ok)throw Error('Invalid publication')}
function member(path){
  if(path==='index.html'||path==='favicon.svg')return true
  return typeof path==='string'&&path.length<320&&
    /^(?:assets\/(?:audio\/|fonts\/)?|grove\/|licenses\/)[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\.[a-z0-9]+$/.test(path)&&
    !path.endsWith('.html')&&Object.hasOwn(types,path.split('.').at(-1))
}
async function sha(data){
  const result=await crypto.subtle.digest('SHA-256',data)
  return Array.from(new Uint8Array(result),byte=>byte.toString(16).padStart(2,'0')).join('')
}

// Bounded raw bytes, including for chunked responses. A .gz member already
// contains gzip data. Never copy an upstream content coding onto that file.
let reserved=0
const busy=new Error('Busy')
async function read(key,item,local=null){
  const cap=item?.bytes??MiB
  if(reserved+cap>48*MiB)throw busy
  reserved+=cap
  const abort=new AbortController()
  const timer=setTimeout(()=>abort.abort(),local?7500:item?25000:5000)
  let reader
  try{
    const init={method:'GET',redirect:'manual',credentials:'omit',headers:{'Accept-Encoding':'identity'},signal:abort.signal}
    const result=local?.cache?await local.cache.match(local.request):
      local?await local.assets.fetch(new Request(new URL(key,local.origin),init)):
      await fetch(upstream+key,{...init,cache:'no-store'})
    if(!result&&local?.cache)return null
    reader=result.body?.getReader()
    ensure(result.status===200&&!result.redirected&&reader&&!result.headers.has('Content-Range'))
    const length=result.headers.get('Content-Length')
    const plain=!result.headers.has('Content-Encoding')
    if(local)ensure(plain)
    if(plain&&length!==null)ensure(/^\d+$/.test(length)&&+length<=cap&&(!item||+length===cap))
    const data=new Uint8Array(plain&&length!==null?+length:cap)
    let offset=0
    for(;;){
      const {done,value}=await reader.read()
      if(done)break
      ensure(offset+value.byteLength<=data.length)
      data.set(value,offset)
      offset+=value.byteLength
    }
    reader=null
    if(item||plain&&length!==null)ensure(offset===data.length)
    if(item)ensure(await sha(data)===item.sha256)
    return data.subarray(0,offset)
  }finally{
    clearTimeout(timer)
    reserved-=cap
    if(reader)await reader.cancel().catch(()=>{})
  }
}

async function decode(raw,pin){
  const {schema,version,revision,seam,files}=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw))
  ensure(schema==='chora.arbor/1'&&seam==='b78-grain-1'&&typeof revision==='string'&&hex.test(revision))
  ensure((!pin||pin===revision)&&typeof version==='string'&&/^[A-Za-z0-9.-]{1,80}$/.test(version))
  ensure(Array.isArray(files)&&files.length<=2048)
  let previous='',total=0
  const sizes=new Map()
  const list=files.map(({path,bytes,sha256})=>{
    ensure(member(path)&&path>previous&&Number.isSafeInteger(bytes)&&bytes>=0&&bytes<=25*MiB)
    ensure(typeof sha256==='string'&&hex.test(sha256)&&(!sizes.has(sha256)||sizes.get(sha256)===bytes))
    sizes.set(sha256,bytes)
    previous=path
    total+=bytes
    return {path,bytes,sha256}
  })
  ensure(total<192*MiB&&await sha(encoder.encode(JSON.stringify(list)))===revision)
  const entries=new Map(list.map(item=>[item.path,item]))
  ensure(required.every(name=>entries.get(name)?.bytes>0))
  // Do not pass through unknown metadata, even from a valid release.
  const json=JSON.stringify({schema,version,revision,seam,files:list})
  return {revision,entries,json}
}

// Only finished, validated metadata may be reused across Worker events.
// No promises, response bodies, credentials, or active I/O leave a request.
const records=new Map()
let last
function remember(record){
  records.set(record.revision,record)
  if(records.size>4)records.delete(records.keys().next().value)
  return record
}
async function pinned(id){
  return records.get(id)??remember(await decode(await read(id+'/portal.json'),id))
}
async function discover(){
  try{
    const next=await decode(await read('portal.json'))
    const stored=records.get(next.revision)
    if(stored?.json!==next.json){
      const fixed=await decode(await read(next.revision+'/portal.json'),next.revision)
      ensure(fixed.json===next.json)
    }
    last={record:remember(next),time:Date.now()}
    return last
  }catch(error){
    if(last&&Date.now()-last.time<120000)return {...last,stale:true}
    throw error
  }
}

// After a faulty later segment, give the next request in this isolate a
// chance to read the whole verified file from the publisher. This record
// contains no response, promise or client data, and is never set by a header.
let disrupted
// This optional index is made from the same bytes as one published file.
// No path from a request or manifest is used as a local asset address.
// Check each whole piece before sending even a single byte of a Range.
async function accelerated(assets,origin,cache,item,start,end){
  if(!assets||!cache||item.path!=='grove/b78-geometry.bin.gz'||
    item.path!==cache.path||item.bytes!==cache.bytes||item.sha256!==cache.sha256||
    !Array.isArray(cache.parts)||!cache.parts.length||cache.parts.length>16)return null
  if(disrupted?.digest===item.sha256&&Date.now()<disrupted.until)return null
  let offset=0
  const pending=[]
  for(const part of cache.parts){
    if(!hex.test(part.sha256)||!Number.isSafeInteger(part.bytes)||part.bytes<1||part.bytes>2*MiB)return null
    if(start<offset+part.bytes&&end>=offset)pending.push({
      part,lo:Math.max(0,start-offset),hi:Math.min(part.bytes,end+1-offset)
    })
    offset+=part.bytes
  }
  if(offset!==item.bytes||!pending.length)return null
  async function next(){
    const {part,lo,hi}=pending.shift()
    const data=await read('/_parts/'+part.sha256+'.bin',part,{assets,origin})
    return data.subarray(lo,hi)
  }
  // Before the headers go out the publisher remains a safe fallback. After
  // that, any broken piece fails this stream; never splice in another file.
  let first
  try{first=await next()}catch(error){if(error===busy)throw error;return null}
  let stopped=false
  const input=new ReadableStream({
    async pull(controller){
      let chunk
      try{chunk=first??await next()}
      catch(error){
        if(!stopped&&error!==busy)disrupted={digest:item.sha256,until:Date.now()+60000}
        throw error
      }
      first=null
      if(stopped)return
      controller.enqueue(chunk)
      if(!pending.length)controller.close()
    },
    cancel(){stopped=true;first=null;pending.length=0}
  },{highWaterMark:0})
  if(typeof FixedLengthStream==='undefined')return input
  const {readable,writable}=new FixedLengthStream(end-start+1)
  input.pipeTo(writable).catch(()=>{})
  return readable
}

// Store only already-verified bytes. Live discovery and revision checks
// still happen first. Arbitrary query parameters, request headers, upstream
// cookies and audio ranges must never become part of a shared response.
async function memberBytes(key,item,origin,ctx,headers){
  const cache=ctx?.waitUntil&&globalThis.caches?.default
  if(!cache||!item.bytes||item.bytes>5*MiB||item.path.startsWith('assets/audio/'))return read(key,item)
  const request=new Request(new URL('/_parts/arbor/'+item.sha256+'.bin',origin))
  try{
    const hit=await read(key,item,{cache,request})
    if(hit){
      headers['X-Chora-Delivery']='verified-cache'
      return hit
    }
  }catch(error){
    if(error===busy)throw error
    // A lost or damaged cache entry is a miss, never an unchecked fallback.
  }
  const data=await read(key,item)
  try{
    const response=new Response(data,{headers:{
      'Content-Type':'application/octet-stream',
      'Cache-Control':'public, max-age=86400, no-transform'
    }})
    ctx.waitUntil(cache.put(request,response).catch(()=>{}))
  }catch{ /* A disabled cache must not prevent delivery. */ }
  return data
}

export async function servePortal(request,url,env,cache=null,ctx=null){
  const head=request.method==='HEAD'
  if(!head&&request.method!=='GET')return empty(405,{Allow:'GET, HEAD'})
  const path=url.pathname
  const entry=path==='/arbor'||path==='/arbor/'||path==='/arbor/index.html'
  const root=path==='/arbor/portal.json'
  if(entry&&url.searchParams.get('chora')!=='1')return empty(302,{Location:site})
  const pin=/^\/arbor\/([a-f0-9]{64})\/(.*)$/.exec(path)
  if(!root&&!entry&&!pin)return empty(404)
  const name=pin?(pin[2]||'index.html'):'portal.json'
  if(name!=='portal.json'&&!member(name))return empty(404)
  try{
    const {record,stale}=pin?{record:await pinned(pin[1])}:await discover()
    const {revision,entries,json}=record
    const headers={...common,'X-Chora-Arbor':revision}
    if(stale)headers['X-Chora-Arbor-Stale']='1'
    if(entry)return empty(302,{...headers,Location:'/arbor/'+revision+'/?chora=1&landing=overview'})
    if(name==='portal.json'){
      headers['Content-Type']=types.json
      if(pin)headers['Cache-Control']=immutable
      return new Response(head?null:json,{headers})
    }
    const item=entries.get(name)
    if(!item)return empty(404)
    headers['Cache-Control']=immutable
    headers['Content-Type']=types[name.split('.').at(-1)]
    headers.ETag='"'+item.sha256+'"'
    headers['Accept-Ranges']='bytes'
    if(name==='index.html'){
      headers['X-Frame-Options']='SAMEORIGIN'
      headers['Content-Security-Policy']="frame-ancestors 'self'; base-uri 'none'; object-src 'none'"
      headers['X-Robots-Tag']='noindex'
    }
    if(request.headers.get('If-None-Match')===headers.ETag)return new Response(null,{status:304,headers})
    const range=request.headers.get('If-Range')
    const selection=bytes(!range||range===headers.ETag?request.headers.get('Range'):null,item.bytes)
    if(!selection)return empty(416,{'Content-Range':'bytes */'+item.bytes})
    const [start,end,status]=selection
    if(status===206)headers['Content-Range']='bytes '+start+'-'+end+'/'+item.bytes
    headers['Content-Length']=String(end-start+1)
    const key=revision+'/'+(name==='index.html'?'':name)
    let body=null
    if(!head){
      body=await accelerated(env.ASSETS,url.origin,cache,item,start,end)
      if(body)headers['X-Chora-Delivery']='segments'
      else body=(await memberBytes(key,item,url.origin,ctx,headers)).subarray(start,end+1)
    }
    return new Response(body,{status,headers,encodeBody:'manual'})
  }catch(error){
    return error===busy?empty(503,{'Retry-After':'1'}):empty(502)
  }
}
