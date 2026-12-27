// Start the single CPU decoder as soon as the page opens.
// While the renderer and the module graph open, only decoded messages queue.
// No WebGL context is ever opened by this worker.
import {onQuality} from './quality.mjs'
import {noticeCanopy} from './upper-stream.mjs'
let pending
export function reserveStreet(grade){
  if(pending)return
  const worker=new Worker('./unpack.mjs',{type:'module'})
  const queue=[],cancel=new AbortController()
  let sink,closed=false
  const unwatch=onQuality(next=>{grade=next})
  const manifest=fetch('./geometry/city.json',{signal:cancel.signal}).then(async response=>{
    if(!response.ok)throw Error('city.json '+response.status)
    noticeCanopy(response.headers)
    const m=await response.json()
    // Keep low-memory phones and metered connections on the single reader.
    const n=globalThis.navigator
    const split=n?.deviceMemory>=8&&n.hardwareConcurrency>=6&&!n.connection?.saveData
    if(!closed)worker.postMessage({parts:m.parts,window:grade==='light'?2:3,split})
    return m
  }).finally(unwatch)
  function release(){
    if(closed)return
    closed=true
    worker.onmessage=worker.onerror=worker.onmessageerror=null
    worker.terminate()
    cancel.abort()
    queue.length=0
    if(pending===job)pending=null
    sink=null
  }
  function dispatch(value){
    if(closed)return
    if(!sink){queue.push(value);return}
    try{sink(value)}
    catch(e){sink({type:'error',message:e.message||'街区未能打开'})}
  }
  worker.onmessage=({data})=>dispatch(data)
  worker.onerror=worker.onmessageerror=e=>dispatch({type:'error',message:e.message||'街区未能解包'})
  // A rejection must still reach streets() even if it happened before import.
  manifest.catch(()=>worker.terminate())
  const job=pending={manifest,release,bind(accept){
    if(closed)return accept({type:'error',message:'载入已取消'})
    sink=accept
    for(const item of queue)dispatch(item)
    queue.length=0
  },stop(){
    if(sink)dispatch({type:'error',message:'载入已取消'})
    release()
  }}
}
export function takeStreet(grade){
  reserveStreet(grade)
  // Handoff changes the listener, not ownership. A simultaneous failure in
  // actor or texture setup must still stop downloads after streets() binds.
  return pending
}
export function stopStreet(){pending?.stop()}
