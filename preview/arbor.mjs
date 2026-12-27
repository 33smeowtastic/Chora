// Read the publication on boarding. Only cache files until entering the lift.
// The mounted view and its sound still start together at the original cue.
import {arborEntry,prepareCanopy,stopCanopy,matchCanopy,warmGrove} from './upper-stream.mjs'
import {joinCrown} from './shots/tree/growth.mjs'

let offer,pending,stamp=0,serial=0
// Only the small discovery GET is retried. Integrity, revision and member
// validation failures never fall through to an unverified response.
async function fetchPublication(signal){
  // A gateway can be unavailable for longer than its first retry. Only
  // retry this small GET. One cancellation covers the entire boarding.
  for(const pause of [320,1280,null]){
    signal.throwIfAborted()
    let response
    try{response=await fetch('/arbor/portal.json',{cache:'no-store',signal})}
    catch(error){
      if(signal.aborted||pause===null||!(error instanceof TypeError))throw error
    }
    if(pause===null||response&&![502,503,504].includes(response.status))return response
    const after=response?.headers.get('Retry-After')
    if(after&&!/^[012]$/.test(after))return response
    await response?.body?.cancel().catch(()=>{})
    signal.throwIfAborted()
    await new Promise((resume,reject)=>{
      const cancel=()=>{clearTimeout(timer);reject(signal.reason)}
      const timer=setTimeout(()=>{
        signal.removeEventListener('abort',cancel)
        resume()
      },Math.max(pause,Number(after||0)*1000))
      signal.addEventListener('abort',cancel,{once:true})
    })
  }
}

function publication(){
  if(offer&&performance.now()-stamp<30000)return offer
  stamp=performance.now()
  pending?.abort()
  const abort=pending=new AbortController()
  const timer=setTimeout(()=>abort.abort(),32000)
  const request=fetchPublication(abort.signal).then(async response=>{
    if(!response.ok)throw Error('Arcana Arbor '+response.status)
    const data=await response.json()
    if(data?.schema!=='chora.arbor/1'||data.seam!=='b78-grain-1'||!/^[a-f0-9]{64}$/.test(data.revision))
      throw Error('Arcana Arbor · incompatible lift')
    return data
  }).finally(()=>{
    clearTimeout(timer)
    if(pending===abort)pending=null
  })
  offer=request
  request.catch(()=>{if(offer===request)offer=null})
  return request
}

// An explicit selection in the atlas buys the publication check a head
// start. No scene, assets or audio until the traveller actually departs.
export function previewLift(){
  if(!navigator.connection?.saveData)publication().catch(()=>{})
}

export function approachArbor(frame,grade){
  if(frame.hasAttribute('src'))return
  const token=serial
  publication().then(portal=>{
    if(token!==serial)return
    prepareCanopy(frame,grade,false,portal)
    warmGrove(frame,portal)
  }).catch(()=>{}) // Boarding still works if a speculative request fails.
}

export function leaveShuttle(){
  serial++
  pending?.abort();pending=offer=null
  stopCanopy()
}

export function closeArbor(frame){
  const parent=frame.parentNode,next=frame.nextSibling
  const mounted=parent&&frame.hasAttribute('src')
  // Destroy the abandoned browsing context before aborting its input.
  // Navigating it to about:blank lets the old loader start a fallback while
  // the navigation is still pending. Reuse the node and its event bindings.
  if(mounted)frame.remove()
  frame.removeAttribute('src')
  leaveShuttle()
  delete frame.choraJoinCrown
  if(mounted)parent.insertBefore(frame,next)
}

export async function openArbor(frame,grade,retry){
  const token=++serial
  if(retry){offer=null;stopCanopy()}
  let selected
  try{selected=await publication()}
  catch(err){if(token===serial){stopCanopy();throw err}return}
  if(token!==serial)return
  prepareCanopy(frame,grade,true,selected)
  // A short walk from the doorstep can finish before the publication
  // request. Take over its job now, before the iframe module graph loads.
  if(!matchCanopy(frame,selected)){
    warmGrove(frame,selected,navigator.connection,true)
    matchCanopy(frame,selected)
  }
  // Both crowns are fitted before their first usable reflection. Three's
  // attribute class belongs to the renderer which owns the actual geometry.
  frame.choraJoinCrown=(T,root)=>joinCrown(T,root,frame.contentWindow)
  frame.src=arborEntry(selected.revision)
}
