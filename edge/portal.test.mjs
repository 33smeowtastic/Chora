// Isolated publisher doubles only. These checks never bind a port or use the network.
import assert from 'node:assert/strict'
import test from 'node:test'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'

const hash=x=>createHash('sha256').update(x).digest('hex')
const source='https://arcanaarbor.brothforge.com/arbor/'
const base='https://local.invalid/arbor/'
const manifest='portal.json'
const track=Buffer.from('abcdefghij')
function edition(mark,extra={}){
  const data={
    'index.html':'<main>'+mark+'</main>', 'assets/app.js':'const a="'+mark+'"', 'assets/scene.js':'scene',
    'assets/audio/track.mp3':track,'grove/b78.gltf':'scene','grove/b78-geometry.bin.gz':gzipSync('geometry'),
    'grove/trunk.glb.gz':'near','grove/trunk-distant.glb.gz':'far','grove/twig.webp':'color',
    'grove/twig-normal.webp':'normal',...extra
  }
  const files=Object.keys(data).sort().map(path=>({path,bytes:Buffer.byteLength(data[path]),sha256:hash(data[path])}))
  const revision=hash(JSON.stringify(files))
  const doc={schema:'chora.arbor/1',version:'1.2.0',revision,seam:'b78-grain-1',files}
  return {data,doc,revision,prefix:revision+'/'}
}
const a=edition('A'),b=edition('B')
let serial=0
async function harness(t){
  const {servePortal}=await import('./portal.mjs?test='+ ++serial)
  const calls=[]
  const env={current:a,answer:null}
  const mock=t.mock.method(globalThis,'fetch',async(input,init)=>{
    const path=String(input).slice(source.length)
    calls.push({input,path,init})
    const override=await env.answer?.(path,init)
    if(override)return override
    if(path===manifest)return Response.json(env.current.doc)
    const set=[a,b].find(e=>path.startsWith(e.prefix))
    if(!set)return new Response(null,{status:404})
    const name=path.slice(set.prefix.length)||'index.html'
    if(name===manifest)return Response.json(set.doc)
    if(path.endsWith('index.html'))return Response.redirect(source+set.prefix)
    if(!Object.hasOwn(set.data,name))return new Response(null,{status:404})
    return new Response(set.data[name],{headers:{'Set-Cookie':'untrusted=1','Location':'https://example.invalid/',
      'Content-Type':'text/html','X-Debug':'private'}})
  })
  const get=(path,options={})=>{
    const req=new Request(base+path,options)
    return servePortal(req,new URL(req.url),{ORIGIN:'https://ignored.invalid/',ASSETS:env.assets},env.cache,env.ctx)
  }
  return {get,calls,env,mock,paths:()=>calls.map(v=>v.path)}
}

test('only the intended versioned entry is fetched and no client state reaches the source',async t=>{
  const {get,calls,paths}=await harness(t)
  const root=await get('?question=private')
  assert.equal(root.status,302)
  assert.equal(root.headers.get('Location'),'https://arcanaarbor.brothforge.com/')
  for(const path of ['index.txt','assets/app.js','x/portal.json',a.prefix+'%2Fother',a.prefix+'settings.html',
    a.prefix+'src/private.js',a.prefix+'assets/app.js.map',a.prefix+'assets/a%5Cb.js']){
    assert.equal((await get(path)).status,404)
  }
  assert.equal((await get(manifest,{method:'POST'})).status,405)
  assert.equal(calls.length,0)
  const doc=await get(manifest+'?node=secret')
  assert.deepEqual(await doc.json(),a.doc)
  assert.match(doc.headers.get('Cache-Control'),/no-store/)
  assert.deepEqual(paths(),[manifest,a.prefix+manifest])
  const response=await get(a.prefix+'?chora=1&landing=overview&question=secret',{headers:{
    Cookie:'example=test',Authorization:'Example',Referer:base,'X-Forwarded-Host':'other.invalid'
  }})
  assert.equal(await response.text(),a.data['index.html'])
  assert.equal(paths().at(-1),a.prefix)
  assert.match(response.headers.get('Content-Type'),/^text\/html/)
  assert.equal(response.headers.get('X-Frame-Options'),'SAMEORIGIN')
  assert.equal(response.headers.get('X-Chora-Arbor'),a.revision)
  for(const name of ['Location','Set-Cookie','X-Debug'])assert.equal(response.headers.get(name),null)
  const old=await get('index.html?chora=1&question=secret')
  assert.equal(old.headers.get('Location'),'/arbor/'+a.prefix+'?chora=1&landing=overview')
  for(const {input,init} of calls){
    assert.equal(new URL(input).origin,'https://arcanaarbor.brothforge.com')
    assert(!String(input).includes('?'))
    assert.equal(init.redirect,'manual')
    assert.equal(init.credentials,'omit')
    assert.equal(init.method,'GET')
    assert(init.signal instanceof AbortSignal)
    assert.deepEqual(Object.fromEntries(new Headers(init.headers)),{'accept-encoding':'identity'})
  }
})

test('an older ride can start on another edge with only its revision, independent of discovery',async t=>{
  const {get,env,paths}=await harness(t)
  env.current=b
  const old=await get(a.prefix+'assets/app.js')
  assert.equal(await old.text(),a.data['assets/app.js'])
  assert.deepEqual(paths(),[a.prefix+manifest,a.prefix+'assets/app.js'])
  assert.deepEqual(await (await get(manifest)).json(),b.doc)
  assert.deepEqual(await (await get(a.prefix+manifest)).json(),a.doc)
  assert.equal(await (await get(b.prefix+'assets/app.js')).text(),b.data['assets/app.js'])
  assert.equal(await (await get(a.prefix)).text(),a.data['index.html'])
  const prior=paths().length
  assert.equal((await get(a.prefix+'assets/absent.js')).status,404)
  assert.equal(paths().length,prior)
  env.answer=()=>{throw Error('connection closed')}
  const stale=await get(manifest)
  assert.equal(stale.headers.get('X-Chora-Arbor-Stale'),'1')
  assert.equal((await stale.json()).revision,b.revision)
  assert.equal((await get(a.prefix)).status,502)
})

test('withdrawn or inconsistent releases cannot replace a verified record',async t=>{
  const {get,env}=await harness(t)
  env.answer=path=>path===a.prefix+manifest?Response.json(b.doc):null
  assert.equal((await get(manifest)).status,502)
  env.answer=null
  assert.deepEqual(await (await get(manifest)).json(),a.doc)
  env.current=b
  env.answer=path=>path===b.prefix+manifest?Response.redirect(source):null
  const fallback=await get(manifest)
  assert.equal((await fallback.json()).revision,a.revision)
  assert.equal(fallback.headers.get('X-Chora-Arbor-Stale'),'1')
  assert.equal((await get(b.prefix+'assets/app.js')).status,502)
  env.answer=null
  assert.deepEqual(await (await get(manifest)).json(),b.doc)
})

test('a valid digest is required for both list and response, including untrusted content lengths',async t=>{
  const {get,env}=await harness(t)
  const altered=structuredClone(a.doc)
  altered.files[0].bytes++
  const unsafe=edition('X',{'private/other.txt':'outside'})
  const other=edition('Y',{'assets/extra.html':'invalid'})
  for(const doc of [altered,unsafe.doc,other.doc,{...a.doc,seam:'other'},{...a.doc,files:[]}]){
    env.answer=()=>Response.json(doc)
    assert.equal((await get(manifest)).status,502)
  }
  env.answer=()=>Response.json({...a.doc,extra:'not for the caller'})
  assert.deepEqual(await (await get(manifest)).json(),a.doc)
  const valid=a.data['assets/app.js']
  for(const reply of [
    ()=>new Response(valid.slice(1)),()=>new Response(valid+'!'),()=>new Response(valid.replace('A','X')),
    ()=>new Response(valid,{headers:{'Content-Length':'99999'}}),
    ()=>new Response(valid,{status:206}),()=>Response.redirect(source+'unexpected/'),
    ()=>new Response(null,{status:404})
  ]){
    env.answer=reply
    const failed=await get(a.prefix+'assets/app.js')
    assert.equal(failed.status,502)
    assert.equal(await failed.text(),'')
    assert.match(failed.headers.get('Cache-Control'),/no-store/)
  }
})

test('gzip is a file, byte ranges cover verified originals, and metadata avoids duplicate bodies',async t=>{
  const {get,paths}=await harness(t)
  const key='grove/b78-geometry.bin.gz'
  const full=await get(a.prefix+key)
  assert.equal(full.headers.get('Content-Type'),'application/gzip')
  assert.equal(full.headers.get('Content-Encoding'),null)
  assert.match(full.headers.get('Cache-Control'),/immutable, no-transform/)
  assert.deepEqual(Buffer.from(await full.arrayBuffer()),a.data[key])
  const media=a.prefix+'assets/audio/track.mp3'
  const partial=await get(media,{headers:{Range:'bytes=2-5'}})
  assert.equal(partial.status,206)
  assert.equal(await partial.text(),'cdef')
  assert.equal(partial.headers.get('Content-Range'),'bytes 2-5/10')
  const count=paths().length
  assert.equal((await get(media,{headers:{Range:'bytes=80-'}})).status,416)
  const head=await get(media,{method:'HEAD'})
  assert.equal(head.headers.get('Content-Length'),'10')
  assert.equal(head.body,null)
  assert.equal((await get(media,{headers:{'If-None-Match':head.headers.get('ETag')}})).status,304)
  assert.equal(paths().length,count)
})

test('independent request contexts never depend on an unfinished request',async t=>{
  const {get,env}=await harness(t)
  const block=Promise.withResolvers(),started=Promise.withResolvers()
  let first=true
  env.answer=async path=>{
    if(first&&path===a.prefix+manifest){
      first=false
      started.resolve()
      await block.promise
    }
  }
  const held=get(a.prefix+'assets/app.js')
  await started.promise
  try{
    const second=await get(a.prefix+'assets/app.js')
    assert.equal(await second.text(),a.data['assets/app.js'])
  }finally{block.resolve()}
  assert.equal((await held).status,200)
})

test('timeouts are local to one fetch and cancel an unresponsive publisher',async t=>{
  const {get,env}=await harness(t)
  const durations=[]
  const timer=globalThis.setTimeout
  t.mock.method(globalThis,'setTimeout',(callback,ms,...args)=>{
    if(ms===5000||ms===25000){durations.push(ms);return timer(callback,1,...args)}
    return timer(callback,ms,...args)
  })
  const slow=(path,init)=>new Promise((resolve,reject)=>{
    init.signal.addEventListener('abort',()=>reject(init.signal.reason),{once:true})
  })
  env.answer=slow
  assert.equal((await get(manifest)).status,502)
  env.answer=null
  assert.equal((await get(manifest)).status,200)
  env.answer=slow
  assert.equal((await get(a.prefix)).status,502)
  assert(durations.includes(5000)&&durations.includes(25000))
})

test('in-flight budget sheds excess work before allocating and recovers after failure',async t=>{
  const {get,env}=await harness(t)
  const large=structuredClone(a.doc)
  large.files.find(f=>f.path==='grove/b78-geometry.bin.gz').bytes=25*1024*1024
  large.revision=hash(JSON.stringify(large.files))
  const key=large.revision+'/grove/b78-geometry.bin.gz'
  const started=Promise.withResolvers(),released=Promise.withResolvers()
  env.answer=async path=>{
    if(path.endsWith('/portal.json'))return Response.json(large)
    started.resolve()
    await released.promise
    return new Response(null,{status:503})
  }
  const first=get(key)
  await started.promise
  try{
    const retry=await get(key)
    assert.equal(retry.status,503)
    assert.equal(retry.headers.get('Retry-After'),'1')
  }finally{released.resolve()}
  assert.equal((await first).status,502)
  assert.equal((await get(key)).status,502)
})

const geometry='grove/b78-geometry.bin.gz'
async function segmented(t){
  const tap=await harness(t),{env}=tap
  const data=a.data[geometry],pieces=[data.subarray(0,8),data.subarray(8,16),data.subarray(16)]
  const parts=pieces.map(b=>({bytes:b.length,sha256:hash(b)})),seen=[]
  env.cache={...a.doc.files.find(e=>e.path===geometry),parts}
  env.assets={async fetch(request){
    const url=new URL(request.url)
    assert.equal(url.origin,new URL(base).origin)
    assert.equal(url.search,'')
    assert.equal(request.headers.get('Cookie'),null)
    assert.equal(request.headers.get('Range'),null)
    assert.equal(request.headers.get('Accept-Encoding'),'identity')
    assert.equal(request.redirect,'manual')
    const i=parts.findIndex(p=>url.pathname==='/_parts/'+p.sha256+'.bin')
    assert(i>=0)
    seen.push(i)
    return await env.alter?.(i,pieces[i])??new Response(pieces[i])
  }}
  return {...tap,seen,data}
}
test('one version-pinned geometry response, verified incrementally, no forwarded session',async t=>{
  const {get,paths,seen,data}=await segmented(t)
  const r=await get(a.prefix+geometry+'?client=ignored',{headers:{Cookie:'x=a'}})
  assert.deepEqual(seen,[0])
  assert.equal(r.headers.get('X-Chora-Delivery'),'segments')
  assert.equal(r.headers.get('X-Chora-Arbor'),a.revision)
  assert.equal(r.headers.get('ETag'),'"'+hash(data)+'"')
  assert.equal(r.headers.get('Content-Length'),String(data.length))
  assert.equal(r.headers.get('Content-Encoding'),null)
  assert.equal(r.headers.get('Content-Type'),'application/gzip')
  assert.deepEqual(Buffer.from(await r.arrayBuffer()),data)
  assert.deepEqual(seen,[0,1,2])
  assert.deepEqual(paths(),[a.prefix+manifest])
  assert.equal((await get(b.prefix+geometry)).headers.get('X-Chora-Delivery'),'segments')
  const script=await get(b.prefix+'assets/app.js')
  assert.equal(await script.text(),b.data['assets/app.js'])
  assert.equal(paths().at(-1),b.prefix+'assets/app.js')
})
test('ranges verify whole intersecting segments and never fetch unrelated ones',async t=>{
  const {get,seen,data}=await segmented(t)
  const path=a.prefix+geometry
  const head=await get(path,{method:'HEAD'})
  assert.equal(head.body,null)
  assert.equal((await get(path,{headers:{'If-None-Match':head.headers.get('ETag')}})).status,304)
  assert.equal((await get(path,{headers:{Range:'bytes=15000-'}})).status,416)
  assert.deepEqual(seen,[])
  const r=await get(path,{headers:{Range:'bytes=7-13'}})
  assert.equal(r.status,206)
  assert.equal(r.headers.get('Content-Range'),'bytes 7-13/'+data.length)
  assert.deepEqual(Buffer.from(await r.arrayBuffer()),data.subarray(7,14))
  assert.deepEqual(seen,[0,1])
  seen.length=0
  assert.deepEqual(Buffer.from(await (await get(path,{headers:{Range:'bytes=-2'}})).arrayBuffer()),data.subarray(-2))
  assert.deepEqual(seen,[2])
})
test('a new publisher asset needs no city update, and mismatched metadata is ignored',async t=>{
  const {get,env,seen,paths,data}=await segmented(t)
  const newer=edition('C',{[geometry]:gzipSync('a new tree')})
  env.answer=async path=>path===newer.prefix+manifest?Response.json(newer.doc):
    path===newer.prefix+geometry?new Response(newer.data[geometry]):null
  const r=await get(newer.prefix+geometry)
  assert.equal(r.headers.get('X-Chora-Delivery'),null)
  assert.equal(r.headers.get('X-Chora-Arbor'),newer.revision)
  assert.deepEqual(Buffer.from(await r.arrayBuffer()),newer.data[geometry])
  const original=env.cache
  for(const wrong of [{sha256:'b'.repeat(64)},{bytes:20},{path:'other'},{parts:original.parts.slice(1)}]){
    env.cache={...original,...wrong}
    assert.deepEqual(Buffer.from(await (await get(a.prefix+geometry)).arrayBuffer()),data)
    assert.equal(paths().at(-1),a.prefix+geometry)
  }
  assert.deepEqual(seen,[])
})
test('incomplete or substituted segments can fall back only before delivery',async t=>{
  const {get,env,seen,paths,data}=await segmented(t)
  const key=a.prefix+geometry
  for(const bad of [new Response(null,{status:404}),new Response(data.subarray(0,7)),new Response(new Uint8Array(8)),new Response(data.subarray(0,8),{headers:{'Content-Encoding':'gzip'}})]){
    env.alter=i=>i===0?bad:null
    const r=await get(key)
    assert.equal(r.headers.get('X-Chora-Delivery'),null)
    assert.deepEqual(Buffer.from(await r.arrayBuffer()),data)
    assert.equal(paths().at(-1),key)
  }
  const count=paths().length
  seen.length=0
  env.alter=(i,b)=>i===1?new Response(new Uint8Array(b.length)):null
  const r=await get(key)
  const reader=r.body.getReader()
  assert.deepEqual(Buffer.from((await reader.read()).value),data.subarray(0,8))
  await assert.rejects(reader.read())
  assert.equal(paths().length,count)
  assert.deepEqual(seen,[0,1])
  const later=Date.now()+61000
  const retry=await get(key)
  assert.equal(retry.headers.get('X-Chora-Delivery'),null)
  assert.deepEqual(Buffer.from(await retry.arrayBuffer()),data)
  assert.equal(paths().at(-1),key)
  assert.deepEqual(seen,[0,1])
  t.mock.method(Date,'now',()=>later)
  env.alter=null
  const restored=await get(key)
  assert.equal(restored.headers.get('X-Chora-Delivery'),'segments')
  assert.deepEqual(Buffer.from(await restored.arrayBuffer()),data)
})
test('cancelling the response also stops later reads',async t=>{
  const {get,seen}=await segmented(t)
  const r=await get(a.prefix+geometry)
  await r.body.cancel()
  assert.deepEqual(seen,[0])
})

function withCache(t,env){
  const previous=Object.getOwnPropertyDescriptor(globalThis,'caches')
  const store=new Map(),writes=[],lookups=[],pending=[]
  const local={
    async match(request){
      assert.equal(request.method,'GET')
      assert.deepEqual([...request.headers],[])
      assert.match(request.url,/^https:\/\/local\.invalid\/_parts\/arbor\/[0-9a-f]{64}\.bin$/)
      lookups.push(request.url)
      return store.get(request.url)?.clone()
    },
    async put(request,response){
      assert.equal(response.status,200)
      assert.equal(response.headers.get('Content-Type'),'application/octet-stream')
      assert(!response.headers.has('Set-Cookie'))
      writes.push(request.url)
      store.set(request.url,response)
    }
  }
  env.ctx={waitUntil(promise){pending.push(promise)}}
  Object.defineProperty(globalThis,'caches',{configurable:true,value:{default:local}})
  t.after(()=>{if(previous)Object.defineProperty(globalThis,'caches',previous);else delete globalThis.caches})
  return {store,local,writes,lookups,flush:()=>Promise.all(pending.splice(0))}
}

test('an edge hit is checked again, rebuilt with current headers and sliced only after verification',async t=>{
  const {env,get,paths}=await harness(t)
  const {store,writes,lookups,flush}=withCache(t,env)
  await get(manifest)
  assert.equal(lookups.length,0)
  const path=a.prefix+'assets/app.js',text=a.data['assets/app.js']
  assert.equal(await (await get(path+'?x=1')).text(),text)
  await flush()
  assert.equal(writes.length,1)
  const hit=await get(path,{headers:{Cookie:'ignored',Range:'bytes=1-5'}})
  assert.equal(hit.status,206)
  assert.equal(await hit.text(),text.slice(1,6))
  assert.equal(hit.headers.get('X-Chora-Delivery'),'verified-cache')
  assert.equal(hit.headers.get('X-Chora-Arbor'),a.revision)
  assert.equal(hit.headers.get('ETag'),'"'+hash(text)+'"')
  assert.equal(hit.headers.get('Set-Cookie'),null)
  assert.equal(paths().filter(v=>v===path).length,1)
  store.set(writes[0],new Response('!'.repeat(text.length)))
  assert.equal(await (await get(path)).text(),text)
  await flush()
  assert.equal(paths().filter(v=>v===path).length,2)
  assert.equal(writes.length,2)
  const count=lookups.length
  await get(path,{method:'HEAD'})
  await get(a.prefix+'assets/audio/track.mp3',{headers:{Range:'bytes=0-4'}})
  assert.equal(lookups.length,count)
})

test('live publication changes are visible before reuse, without copying a retired document',async t=>{
  const {env,get,paths}=await harness(t)
  const {lookups,flush}=withCache(t,env)
  await get(manifest)
  assert.equal(await (await get(a.prefix)).text(),a.data['index.html'])
  await get(a.prefix+'assets/scene.js')
  await flush()
  env.current=b
  const next=await get(manifest)
  assert.equal((await next.json()).revision,b.revision)
  assert.equal(await (await get(b.prefix)).text(),b.data['index.html'])
  const shared=await get(b.prefix+'assets/scene.js')
  assert.equal(shared.headers.get('X-Chora-Arbor'),b.revision)
  assert.equal(shared.headers.get('X-Chora-Delivery'),'verified-cache')
  assert.equal(await shared.text(),b.data['assets/scene.js'])
  assert(!paths().includes(b.prefix+'assets/scene.js'))
  assert.equal(lookups.length,4)
  assert.notEqual(lookups[0],lookups[2])
  assert.equal(lookups[1],lookups[3])
})

test('cache maintenance never blocks delivery or supplies unchecked bytes during a failure',async t=>{
  const {env,get}=await harness(t)
  const {local,flush}=withCache(t,env)
  local.match=async()=>{throw Error('disabled')}
  local.put=async()=>{throw Error('not available')}
  await get(manifest)
  assert.equal(await (await get(a.prefix)).text(),a.data['index.html'])
  await flush()
  local.match=async()=>new Response('invalid')
  env.answer=()=>new Response('unavailable',{status:503})
  assert.equal((await get(a.prefix)).status,502)
})
