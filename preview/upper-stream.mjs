// The forward shuttle warms only data from the verified tree edition.
// The mounted scene keeps its own loader and gzip fallback.
let offer,slot
// The only worker this client expects. Verify its full executable digest on
// the server too; a stale tab must not start an unfamiliar restore program.
export const canopyWorkerHash='8ebeb8bea8670fa4f1490773c408eddec3e4c5bee0d1293cb5bebdc3faa85c63'
const hash=text=>typeof text==='string'&&/^[0-9a-f]{64}$/.test(text)
const header=/^b78-[a-f0-9]{16}\.json restore-[a-f0-9]{16}\.mjs [a-f0-9]{64} [a-f0-9]{64} [1-9]\d{0,9} [1-9]\d{0,9}$/

function member(portal,path){
  const rows=portal.files.filter(item=>item?.path===path)
  const item=rows[0]
  return rows.length===1&&hash(item.sha256)&&Number.isSafeInteger(item.bytes)&&item.bytes>0?item:null
}

// A new release can keep the same shore, but both the glTF layout and its
// binary payload must still match. Duplicate entries are ambiguous.
export function canopyKey(portal){
  if(portal?.schema!=='chora.arbor/1'||portal.seam!=='b78-grain-1'||
      !hash(portal.revision)||!Array.isArray(portal.files))return null
  const layout=member(portal,'grove/b78.gltf'),body=member(portal,primary)
  if(!layout||!body)return null
  return [layout.sha256,body.sha256,layout.bytes,body.bytes].join(' ')
}

export function noticeCanopy(headers){
  const value=headers.get('X-Chora-Grove')
  const next=header.test(value)&&value.split(' ')[1]==='restore-'+canopyWorkerHash.slice(0,16)+'.mjs'?value:null
  if(offer!==next)stopCanopy()
  offer=next
}

export function benefit(grade,ram,link,entries,confirmed){
  if(grade!=='fine'||!(ram>=8)||link?.saveData&&!confirmed)return false
  if(link?.saveData||['slow-2g','2g','3g'].includes(link?.effectiveType)||
      link?.downlink>0&&link.downlink<6)return true
  // The browser's downlink reading is capped. Only use actual uncached
  // transfers to decide whether 5 MB saved is worth ~0.65 s of CPU time.
  const rates=[]
  for(const e of entries)if(e.transferSize>0&&e.encodedBodySize>500000&&
    e.responseEnd>e.responseStart&&/\.glb(?:\?|$)/.test(e.name)){
    rates.push(.008*e.encodedBodySize/(e.responseEnd-e.responseStart))
  }
  return rates.length>=2&&Math.max(...rates)<24
}

function stopSecondary(){
  secondary?.controller.abort()
  secondary=null
}

export function stopCanopy(){
  stopSecondary()
  slot?.cancel()
}

// Called after the host's current portal check and before assigning iframe.src.
// Preheating alone never makes a callback available to an unverified edition.
export function matchCanopy(frame,portal){
  if(secondary&&secondary.revision!==portal?.revision)stopSecondary()
  if(!slot||slot.frame!==frame)return false
  if(canopyKey(portal)!==slot.key){
    stopCanopy()
    return false
  }
  return slot.attach(portal.revision)
}

export function prepareCanopy(frame,grade,confirmed,portal){
  if(!offer||slot||frame.hasAttribute('src')||!globalThis.structuredClone||!globalThis.crypto?.subtle)return
  if(!benefit(grade,navigator.deviceMemory,navigator.connection,performance.getEntriesByType('resource'),confirmed))return
  const [manifest,module,...identity]=offer.split(' ')
  const key=identity.join(' ')
  if(portal&&canopyKey(portal)!==key)return
  let worker
  try{worker=new Worker('/_packs/grove/'+module,{type:'module'})}catch{return}
  let resolve,timer,update,subscribed=false,fraction=0,revision
  const done=new Promise(r=>resolve=r)
  function cancel(){
    if(slot!==job)return
    clearTimeout(timer)
    worker.terminate()
    resolve(null)
    delete frame.choraCanopy
    slot=null
  }
  function watchdog(){
    clearTimeout(timer)
    timer=setTimeout(cancel,32000)
  }
  function attach(next){
    if(subscribed&&revision!==next){cancel();return false}
    if(revision===next)return !subscribed
    revision=next
    frame.choraCanopy=async({signal,encodedBytes=Number(identity[3]),decodedBytes,onBytes}={})=>{
      if(slot!==job||revision!==next||subscribed)return null
      if(signal?.aborted||encodedBytes!==Number(identity[3])){cancel();return null}
      subscribed=true
      signal?.addEventListener('abort',cancel,{once:true})
      try{
        update=()=>onBytes?.(Math.floor(fraction*encodedBytes))
        update()
        const result=await done
        if(slot!==job||signal?.aborted||decodedBytes!=null&&decodedBytes!==result?.byteLength)return null
        return result
      }finally{
        signal?.removeEventListener('abort',cancel)
        cancel()
      }
    }
    return true
  }
  const job=slot={frame,key,cancel,attach}
  worker.onmessage=({data})=>{
    if(slot!==job)return
    if(data.fraction>0){
      fraction=data.fraction
      update?.()
      watchdog()
    }else if(data.result instanceof ArrayBuffer){
      clearTimeout(timer)
      worker.terminate()
      resolve(data.result)
      // A visitor can pause on the platform before entering the lift.
      if(!subscribed)timer=setTimeout(cancel,45000)
    }else cancel()
  }
  worker.onerror=worker.onmessageerror=cancel
  watchdog()
  try{worker.postMessage({manifest})}catch{cancel()}
}

// Smooth mode and small phones use the publisher's original gzip file.
// Buffer only compressed chunks during the crossing. Decompress on demand
// straight into the buffer that will be transferred to the mounted scene.
const primary='grove/b78-geometry.bin.gz'
let secondary
// Use the exact navigation URL (including the search string) for both reads.
export const arborEntry=revision=>'/arbor/'+revision+'/?chora=1&landing=overview'
async function receive(edition,item,signal,accept){
  const url='/arbor/'+edition+'/'+item.path
  const response=await fetch(url,{signal,redirect:'error',priority:'low'})
  if(response.status!==200||!response.body||response.headers.get('X-Chora-Arbor')!==edition||
      response.headers.get('ETag')!=='"'+item.sha256+'"'){
    await response.body?.cancel()
    throw Error('Changed waterline resource')
  }
  const reader=response.body.getReader()
  let n=0
  try{
    while(true){
      const {done,value}=await reader.read()
      if(done)break
      n+=value.byteLength
      if(n>item.bytes)throw Error('Waterline resource too long')
      accept(value,n)
    }
    if(n!==item.bytes)throw Error('Waterline resource incomplete')
  }finally{await reader.cancel().catch(()=>{})}
}

function ahead(frame,edition,key,item){
  const abort=new AbortController()
  let timer,borrowed=false,total=0,progress
  const watch=()=>{clearTimeout(timer);timer=setTimeout(cancel,32000)}
  const job=slot={frame,key,cancel,attach}
  const compressed=new ReadableStream({
    async start(controller){
      try{
        await receive(edition,item,abort.signal,(data,n)=>{
          if(slot!==job)throw Error('Left the shuttle')
          watch();total=n
          controller.enqueue(data)
          progress?.(n)
        })
        controller.close()
        if(slot===job&&!borrowed){clearTimeout(timer);timer=setTimeout(cancel,45000)}
      }catch(error){
        controller.error(error)
        cancel()
      }
    }
  })
  watch()
  function cancel(){
    if(job!==slot)return
    slot=null
    clearTimeout(timer)
    abort.abort()
    if(!compressed.locked)compressed.cancel().catch(()=>{})
    delete frame.choraCanopy
  }
  function attach(revision){
    if(revision!==edition){cancel();return false}
    if(borrowed)return false
    frame.choraCanopy=async({signal,onBytes,encodedBytes=item.bytes,decodedBytes}={})=>{
      if(slot!==job||borrowed)return null
      if(signal?.aborted||encodedBytes!==item.bytes||!Number.isSafeInteger(decodedBytes)||
          decodedBytes<=0||decodedBytes>64*1024*1024){cancel();return null}
      borrowed=true
      signal?.addEventListener('abort',cancel,{once:true})
      let decoder
      try{
        progress=onBytes;progress?.(total);watch()
        const bytes=new Uint8Array(decodedBytes)
        decoder=compressed.pipeThrough(new DecompressionStream('gzip'),{signal:abort.signal}).getReader()
        let cursor=0
        for(;;){
          const {done,value}=await decoder.read()
          if(done)break
          if(slot!==job||cursor+value.byteLength>decodedBytes)return null
          bytes.set(value,cursor);cursor+=value.byteLength
        }
        return slot===job&&cursor===decodedBytes?bytes.buffer:null
      }catch{return null}
      finally{
        signal?.removeEventListener('abort',cancel)
        cancel()
        await decoder?.cancel().catch(()=>{})
      }
    }
    return true
  }
}

// Only read bytes into the browser's HTTP cache. No DOM, module execution,
// renderer or sound. A renamed or enlarged member waits for normal navigation.
const entryFiles=[
  // A fetch of index.html and a frame navigation use separate cache keys
  // in Chrome. Leave that URL to the navigation and heat the module instead.
  ['assets/main.js',524288],['assets/app.js',8192],
  ['assets/preload-helper.js',8192],['assets/tide.js',65536]
]
function warmCache(frame,portal){
  const controller=new AbortController()
  const job=secondary={revision:portal.revision,controller}
  const timer=setTimeout(()=>controller.abort(),28000)
  const read=item=>receive(portal.revision,item,controller.signal,()=>{})
  const requests=[]
  for(const [path,limit] of entryFiles){
    const item=member(portal,path)
    if(item&&item.bytes<=limit)requests.push(read(item))
  }
  // Queue the two other large files behind the main model, independently
  // of the small responses. A missing script cannot stall the tree.
  async function fill(){
    for(const path of ['grove/trunk.glb.gz','grove/b78-materials.bin']){
      if(controller.signal.aborted||frame.hasAttribute('src'))break
      const part=member(portal,path)
      if(part&&part.bytes<=8*1024*1024)await read(part)
    }
  }
  requests.push(Promise.resolve().then(fill))
  Promise.allSettled(requests).finally(()=>{
    clearTimeout(timer)
    if(secondary===job)secondary=null
  })
}

export function warmGrove(frame,portal,link=navigator.connection,mounting=false){
  if(frame.hasAttribute('src')||link?.saveData)return
  const key=canopyKey(portal)
  if(!key)return
  if(!mounting&&!secondary&&!['slow-2g','2g'].includes(link?.effectiveType))warmCache(frame,portal)
  const item=member(portal,primary)
  if(!slot&&item.bytes<=25*1024*1024&&globalThis.DecompressionStream&&globalThis.structuredClone&&globalThis.ReadableStream)
    ahead(frame,portal.revision,key,item)
}
