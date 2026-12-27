// Portable CPU-only tests. All assets are generated here, all SQL stays in memory.
import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {brotliCompressSync,brotliDecompressSync} from 'node:zlib'
import {makeWorker,endpoints} from './worker.mjs'
import {live,trial} from './ledger.mjs'

const sha=body=>createHash('sha256').update(body).digest('hex')
const origin='https://sample.invalid'
const TRIAL_HOST='chora.pages.dev'
const preview='https://example.'+TRIAL_HOST
const production='https://chora.brothforge.com'
const schema=readFileSync(new URL('./schema.sql',import.meta.url),'utf8')
const worker=makeWorker({})
const request=(path,options)=>new Request(origin+path,options)

// Model only the binding methods used by the worker. Prepare, constraints,
// row IDs, conflict handling, lookups and rollback all run in real SQLite.
function database(t){
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  db.exec(schema)
  const statement=(sql,args=[])=>({
    bind:(...values)=>statement(sql,values),
    first:async()=>db.prepare(sql).get(...args)??null,
    run:()=>({results:db.prepare(sql).all(...args)})
  })
  const binding={
    prepare:statement,
    async batch(commands){
      db.exec('BEGIN IMMEDIATE')
      try{
        const results=commands.map(command=>command.run())
        db.exec('COMMIT')
        return results
      }catch(error){
        db.exec('ROLLBACK')
        throw error
      }
    }
  }
  return {binding,changes:()=>db.prepare('SELECT total_changes() AS n').get().n,
    rows:()=>db.prepare('SELECT * FROM attempts ORDER BY ordinal').all().map(row=>({...row}))}
}

const first='a'.repeat(32),second='b'.repeat(32)
const submit=(host,id,nonce=first,extra={},body=JSON.stringify({nonce}))=>new Request(host+'/api/archons',{
  method:'POST',headers:{Origin:host,'Sec-Fetch-Site':'same-origin','X-Chora-Ledger':id,
    'Content-Type':'application/json; charset=utf-8',...extra},body
})

test('ordinary pages, status checks and rejected writes do not change either database',async t=>{
  const assets={fetch:req=>new Response(new URL(req.url).pathname)}
  for(const [name,id,host] of [['TRIAL',trial,preview],['LIVE',live,production]]){
    const db=database(t)
    const env={[name]:db.binding,TRIAL_HOST,ASSETS:assets}
    const get=(path,method='GET')=>worker.fetch(new Request(host+path,{method}),env)
    for(const path of ['/','/market','/favicon.svg'])assert.equal(await (await get(path)).text(),path)
    const local=await get('/_local')
    assert.equal(await local.text(),id)
    assert.match(local.headers.get('Cache-Control'),/no-store/)
    assert.equal(local.headers.get('X-Chora-Delivery'),'packed')
    for(const path of ['/_local','/api/archons']){
      const head=await get(path,'HEAD')
      assert.equal(head.status,200)
      assert.equal(head.body,null)
      assert.equal((await get(path,'DELETE')).status,405)
    }
    assert.deepEqual(await (await get('/api/archons')).json(),{total:0})
    const cases=[
      [submit(host,id,first,{Origin:'https://other.invalid'}),403],
      [submit(host,id,first,{'Sec-Fetch-Site':'cross-site'}),403],
      [submit(host,''),409],[submit(host,id===trial?live:trial),409],
      [submit(host,id,first,{'Content-Type':'text/plain'}),415],
      [submit(host,id,first,{'Content-Length':'97'}),413],
      [submit(host,id,first,{},' '.repeat(97)),413],
      [submit(host,id,first,{},'{'),400],[submit(host,id,'A'.repeat(32)),400],
      [submit(host,id,'1'.repeat(31)),400],[submit(host,id,123),400]
    ]
    for(const [req,status] of cases){
      const reply=await worker.fetch(req,env)
      assert.equal(reply.status,status)
      assert.match(reply.headers.get('Cache-Control'),/no-store/)
    }
    assert.equal(db.changes(),0)
    assert.deepEqual(db.rows(),[])
  }
})

test('only the correct origin with a single matching binding can select a ledger',async t=>{
  const db=database(t),TRIAL=db.binding,LIVE=db.binding
  for(const [host,env,id] of [
    [preview,{TRIAL},trial],[preview,{TRIAL,TRIAL_HOST:'another.pages.dev'},trial],
    [preview,{},trial],[production,{},live],[preview,{TRIAL,TRIAL_HOST,LIVE},trial],[production,{TRIAL,LIVE},live],
    [preview,{LIVE},live],[production,{TRIAL},trial],['https://chora.pages.dev',{TRIAL,TRIAL_HOST},trial],
    ['http://example.chora.pages.dev',{TRIAL,TRIAL_HOST},trial],[preview+':9443',{TRIAL,TRIAL_HOST},trial],
    ['http://chora.brothforge.com',{LIVE},live],[production+':9443',{LIVE},live],
    [production+'.invalid',{LIVE},live],[preview+'.invalid',{TRIAL,TRIAL_HOST},trial],['http://localhost:4444',{LIVE},live]
  ]){
    for(const req of [new Request(host+'/_local'),new Request(host+'/api/archons'),submit(host,id)]){
      const response=await worker.fetch(req,env)
      assert.equal(response.status,503,host)
      assert.deepEqual(await response.json(),{})
    }
  }
  for(const host of ['http://localhost:4444','http://127.0.0.1:5555',preview,production]){
    const local=await worker.fetch(new Request(host+'/_local'),host===production?{LIVE}:{TRIAL,TRIAL_HOST})
    assert.equal(await local.text(),host===production?live:trial)
  }
  const assigned='https://a23cd5ef.chora-test.pages.dev/_local'
  const alias=await worker.fetch(new Request(assigned),{TRIAL,TRIAL_HOST:'chora-test.pages.dev'})
  assert.equal(await alias.text(),trial)
  assert.notEqual(trial,live)
  assert.equal(db.changes(),0)
})

test('concurrent retries return one ordinal, do not skip the next, and stay isolated across bindings',async t=>{
  const a=database(t),b=database(t)
  const save=async(host,env,id,key)=>{
    const result=await worker.fetch(submit(host,id,key),env)
    assert.equal(result.status,200)
    return (await result.json()).ordinal
  }
  const put=nonce=>save(preview,{TRIAL:a.binding,TRIAL_HOST},trial,nonce)
  assert.deepEqual(await Promise.all([put(first),put(first),put(first)]),[1,1,1])
  assert.equal(await put(second),2)
  assert.equal(await put(first),1)
  assert.equal(await save(production,{LIVE:b.binding},live,second),1)
  assert.deepEqual(a.rows(),[{ordinal:1,nonce:first},{ordinal:2,nonce:second}])
  assert.deepEqual(b.rows(),[{ordinal:1,nonce:second}])
  assert.equal(a.changes(),2)
  assert.equal(b.changes(),1)
  for(const [host,env,total] of [[preview,{TRIAL:a.binding,TRIAL_HOST},2],[production,{LIVE:b.binding},1]]){
    const result=await worker.fetch(new Request(host+'/api/archons'),env)
    assert.deepEqual(await result.json(),{total})
  }
})

test('route dispatch preserves public pages and keeps internal files and obsolete doors out of static fallback',async()=>{
  const calls=[]
  const env={ASSETS:{async fetch(req){calls.push(new URL(req.url).pathname);return new Response('page')}}}
  const run=(path,options)=>worker.fetch(request(path,options),env)
  for(const path of ['/','/market','/unrelated'])assert.equal(await (await run(path)).text(),'page')
  for(const path of ['/inn','/inn/','/inn/index.html','/inn-gates','/inn-gates.html']){
    for(const [from,side] of [['west','west'],['east','east'],['other','east']]){
      const res=await run(path+'?from='+from+'&other=ignore')
      assert.equal(res.status,302)
      assert.equal(res.headers.get('Location'),'/?inn='+side)
    }
  }
  for(const path of ['/_parts/one','/inn/other.html','/arbor/not-a-version'])assert.equal((await run(path)).status,404)
  assert.equal((await run('/arbor')).status,302)
  assert.equal((await run('/market',{method:'POST'})).status,405)
  assert.deepEqual(calls,['/','/market','/unrelated'])
  for(const name of ['/_local','/api/archons','/arbor','/arbor/*','/_parts/*','/inn','/inn/*'])assert(endpoints.includes(name))
})

// Three unequal chunks. Simulate both a range-aware binding and one that
// ignores Range and returns its entire file in short streaming chunks.
const raw=Buffer.from('abcdefghijkl'),br=brotliCompressSync(raw)
function media({ignore=false,fault}={}){
  const calls=[],parts=[],data=new Map()
  for(const [url,buffer] of [['/_parts/one',raw.subarray(0,4)],['/_parts/two',raw.subarray(4,9)],
    ['/_parts/three',raw.subarray(9)],['/_parts/compressed',br]]){
    data.set(url,buffer)
    parts.push({url,size:buffer.length})
  }
  const encoded={parts:[parts.pop()],size:br.length,sha256:sha(br)}
  const original={parts,size:raw.length,sha256:sha(raw),type:'video/mp4',br:encoded}
  const instance=makeWorker({'/clip.mp4':original,
    '/_packs/data':{type:'application/octet-stream',br:{...encoded,columns:true}}})
  const ASSETS={async fetch(req){
    const url=new URL(req.url)
    const range=req.headers.get('Range')
    calls.push({path:url.pathname,range,encoding:req.headers.get('Accept-Encoding'),query:url.search,
      cookie:req.headers.get('Cookie')})
    const alternate=fault?.(url.pathname)
    if(alternate)return alternate
    const part=data.get(url.pathname)
    if(!part)return new Response(null,{status:404})
    let body=part,status=200
    const headers=new Headers()
    if(range&&!ignore){
      const [a,b]=range.slice(6).split('-').map(Number)
      body=part.subarray(a,b+1)
      status=206
      headers.set('Content-Range','bytes '+a+'-'+b+'/'+part.length)
    }
    headers.set('Content-Length',String(body.length))
    return new Response(new ReadableStream({start(controller){
      for(let i=0;i<body.length;i+=2)controller.enqueue(body.subarray(i,i+2))
      controller.close()
    }}),{status,headers})
  }}
  const send=(headers={},method='GET',path='/clip.mp4',encoding)=>{
    const req=request(path,{method,headers})
    if(encoding!==undefined)Object.defineProperty(req,'cf',{value:{clientAcceptEncoding:encoding}})
    return instance.fetch(req,{ASSETS})
  }
  return {calls,send}
}

test('inclusive ranges span uneven parts and work when the binding ignores Range',async()=>{
  for(const ignore of [false,true]){
    const {send,calls}=media({ignore})
    for(const [range,value,span,parts] of [
      ['bytes=3-4','de','3-4',[['one','bytes=3-3'],['two','bytes=0-0']]],
      ['bytes=4-8','efghi','4-8',[['two',null]]],
      ['bytes=8-','ijkl','8-11',[['two','bytes=4-4'],['three',null]]],
      ['bytes=-2','kl','10-11',[['three','bytes=1-2']]],
      ['bytes=2-10','cdefghijk','2-10',[['one','bytes=2-3'],['two',null],['three','bytes=0-1']]],
      ['bytes=11-90','l','11-11',[['three','bytes=2-2']]]
    ]){
      calls.length=0
      const res=await send({Range:range,'Accept-Encoding':'br',Cookie:'sample=1'},'GET','/clip.mp4?extra=ignored')
      assert.equal(res.status,206)
      assert.equal(res.headers.get('Content-Range'),'bytes '+span+'/12')
      assert.equal(res.headers.get('Content-Length'),String(value.length))
      assert.equal(res.headers.get('Content-Encoding'),null)
      assert.equal(await res.text(),value)
      assert.deepEqual(calls,parts.map(([name,range])=>({path:'/_parts/'+name,range,encoding:'identity',query:'',cookie:null})))
    }
  }
})

test('unsatisfiable ranges, HEAD and matching validators never open a part',async()=>{
  const {send,calls}=media()
  const tag='"'+sha(raw)+'"'
  for(const value of ['bytes=-0','bytes=12-','bytes=5-2','bytes=0-1,3-4','bytes=-','units=1-2']){
    const res=await send({Range:value})
    assert.equal(res.status,416)
    assert.equal(res.headers.get('Content-Range'),'bytes */12')
  }
  const head=await send({Range:'bytes=3-6'},'HEAD')
  assert.equal(head.status,206)
  assert.equal(head.headers.get('Content-Length'),'4')
  assert.equal(head.headers.get('ETag'),tag)
  assert.equal(head.body,null)
  assert.equal((await send({'If-None-Match':tag})).status,304)
  assert.equal(calls.length,0)
  const match=await send({Range:'bytes=3-4','If-Range':tag})
  assert.equal(match.status,206)
  assert.equal(await match.text(),'de')
  const changed=await send({Range:'bytes=3-4','If-Range':'"previous"','Accept-Encoding':'br'})
  assert.equal(changed.status,200)
  assert.equal(changed.headers.get('Content-Encoding'),null)
  assert.equal(changed.headers.get('Content-Range'),null)
  assert.equal(await changed.text(),raw.toString())
})

test('compression follows original client capabilities, variant tags and explicit representation negotiation',async()=>{
  const {send}=media()
  for(const [header,client,compressed] of [
    ['br',undefined,true],['gzip, BR; q=0.5',undefined,true],['gzip,br;q=0.0',undefined,false],
    ['br','gzip',false],['br','',false],['gzip','br',true]
  ]){
    const res=await send({'Accept-Encoding':header},'GET','/clip.mp4',client)
    assert.equal(res.status,200)
    assert.equal(res.headers.get('Content-Encoding'),compressed?'br':null)
    assert.equal(res.headers.get('Vary'),'Accept-Encoding')
    assert.equal(res.headers.get('ETag'),'"'+sha(compressed?br:raw)+'"')
    const body=Buffer.from(await res.arrayBuffer())
    assert.deepEqual(compressed?brotliDecompressSync(body):body,raw)
  }
  assert.equal((await send({'Accept-Encoding':'identity;q=0, br;q=0'})).status,406)
  assert.equal((await send({'Accept-Encoding':'br'},'GET','/_packs/data')).status,406)
  assert.equal((await send({},'GET','/_packs/data?stream=columns')).status,406)
  const pack=await send({'Accept-Encoding':'br'},'GET','/_packs/data?stream=columns')
  assert.equal(pack.status,200)
  assert.match(pack.headers.get('Cache-Control'),/immutable,no-transform/)
  assert.deepEqual(brotliDecompressSync(Buffer.from(await pack.arrayBuffer())),raw)
})

test('a bad initial part returns retryable failure and a broken later part aborts streaming',async()=>{
  for(const fault of [()=>new Response(null,{status:404}),()=>new Response('a',{headers:{'Content-Length':'1'}}),
    ()=>new Response('abcd',{headers:{'Content-Encoding':'gzip'}}),
    ()=>new Response('d',{status:206,headers:{'Content-Range':'bytes 0-0/4'}})]){
    const {send}=media({fault})
    const res=await send({Range:'bytes=3-4'})
    assert.equal(res.status,503)
    assert.equal(res.headers.get('Retry-After'),'5')
    assert.equal(res.body,null)
  }
  const {send}=media({fault:path=>path==='/_parts/two'?new Response('x'):null})
  const res=await send()
  assert.equal(res.status,200)
  await assert.rejects(res.arrayBuffer(),/Truncated asset/)
})
