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
async function read(key,item){
  const cap=item?.bytes??MiB
  if(reserved+cap>48*MiB)throw busy
  reserved+=cap
  const abort=new AbortController()
  const timer=setTimeout(()=>abort.abort(),item?25000:5000)
  let reader
  try{
    const result=await fetch(upstream+key,{method:'GET',redirect:'manual',credentials:'omit',cache:'no-store',
      headers:{'Accept-Encoding':'identity'},signal:abort.signal})
    reader=result.body?.getReader()
    ensure(result.status===200&&!result.redirected&&reader&&!result.headers.has('Content-Range'))
    const length=result.headers.get('Content-Length')
    const plain=!result.headers.has('Content-Encoding')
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

export async function servePortal(request,url,env){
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
    const body=head?null:(await read(key,item)).subarray(start,end+1)
    return new Response(body,{status,headers,encodeBody:'manual'})
  }catch(error){
    return error===busy?empty(503,{'Retry-After':'1'}):empty(502)
  }
}
