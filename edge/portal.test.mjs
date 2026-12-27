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
    return servePortal(req,new URL(req.url),{ORIGIN:'https://ignored.invalid/'})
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
