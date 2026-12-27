// Only the lossless B78 geometry may travel ahead of the forward shuttle.
// The mounted edition owns its loader and always has a working gzip path.
let offer,slot
// The only worker this client expects. Verify its full executable digest on
// the server too; a stale tab must not start an unfamiliar restore program.
export const canopyWorkerHash='8ebeb8bea8670fa4f1490773c408eddec3e4c5bee0d1293cb5bebdc3faa85c63'
const hash=text=>typeof text==='string'&&/^[0-9a-f]{64}$/.test(text)
const header=/^b78-[a-f0-9]{16}\.json restore-[a-f0-9]{16}\.mjs [a-f0-9]{64} [a-f0-9]{64} [1-9]\d{0,9} [1-9]\d{0,9}$/

// A new release can keep the same shore, but both the glTF layout and its
// binary payload must still match. Duplicate entries are ambiguous.
export function canopyKey(portal){
  if(portal?.schema!=='chora.arbor/1'||portal.seam!=='b78-grain-1'||
      !hash(portal.revision)||!Array.isArray(portal.files))return null
  const rows=['grove/b78.gltf','grove/b78-geometry.bin.gz'].map(path=>{
    const found=portal.files.filter(item=>item?.path===path)
    return found.length===1?found[0]:null
  })
  if(!rows.every(x=>x&&hash(x.sha256)&&Number.isSafeInteger(x.bytes)&&x.bytes>0))return null
  return [rows[0].sha256,rows[1].sha256,rows[0].bytes,rows[1].bytes].join(' ')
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

export function stopCanopy(){
  slot?.cancel()
}

// Called after the host's current portal check and before assigning iframe.src.
// Preheating alone never makes a callback available to an unverified edition.
export function matchCanopy(frame,portal){
  if(!slot||slot.frame!==frame)return false
  if(canopyKey(portal)!==slot.key){
    stopCanopy()
    return false
  }
  return slot.attach(portal.revision)
}

export function prepareCanopy(frame,grade,confirmed){
  if(!offer||slot||frame.hasAttribute('src')||!globalThis.structuredClone||!globalThis.crypto?.subtle)return
  if(!benefit(grade,navigator.deviceMemory,navigator.connection,performance.getEntriesByType('resource'),confirmed))return
  const [manifest,module,...identity]=offer.split(' ')
  const key=identity.join(' ')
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
