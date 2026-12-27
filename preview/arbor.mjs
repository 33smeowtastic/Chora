// Read the publication on boarding. The shuttle only warms versioned model
// data. The mounted view and its sound start after entering the lift.
import {prepareCanopy,stopCanopy,matchCanopy,warmGrove} from './upper-stream.mjs'
import {joinCrown} from './shots/tree/growth.mjs'

let offer,pending,stamp=0,serial=0
function publication(){
  if(offer&&performance.now()-stamp<30000)return offer
  stamp=performance.now()
  pending?.abort()
  const abort=pending=new AbortController()
  const timer=setTimeout(()=>abort.abort(),32000)
  const request=fetch('/arbor/portal.json',{cache:'no-store',signal:abort.signal}).then(async response=>{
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
  matchCanopy(frame,selected)
  // Both crowns are fitted before their first usable reflection. Three's
  // attribute class belongs to the renderer which owns the actual geometry.
  frame.choraJoinCrown=(T,root)=>joinCrown(T,root,frame.contentWindow)
  frame.src='/arbor/'+selected.revision+'/?chora=1&landing=overview'
}
