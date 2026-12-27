// Resolve once on the way to the lift. This only reads the small publication
// record: no second renderer, canvas or audio source is started by the car.
import {prepareCanopy,stopCanopy,matchCanopy} from './upper-stream.mjs'
import {joinCrown} from './shots/tree/growth.mjs'

let offer,stamp=0,serial=0
function publication(){
  if(offer&&performance.now()-stamp<30000)return offer
  stamp=performance.now()
  const abort=new AbortController()
  const timer=setTimeout(()=>abort.abort(),32000)
  const request=fetch('/arbor/portal.json',{cache:'no-store',signal:abort.signal}).then(async response=>{
    if(!response.ok)throw Error('Arcana Arbor '+response.status)
    const data=await response.json()
    if(data?.schema!=='chora.arbor/1'||data.seam!=='b78-grain-1'||!/^[a-f0-9]{64}$/.test(data.revision))
      throw Error('Arcana Arbor · incompatible lift')
    return data
  }).finally(()=>clearTimeout(timer))
  offer=request
  request.catch(()=>{if(offer===request)offer=null})
  return request
}

export function approachArbor(frame,grade){
  if(frame.hasAttribute('src'))return
  publication()
  prepareCanopy(frame,grade,false)
}

export function closeArbor(frame){
  serial++;offer=null
  stopCanopy()
  delete frame.choraJoinCrown
  frame.removeAttribute('src')
}

export async function openArbor(frame,grade,retry){
  const token=++serial
  if(retry){offer=null;stopCanopy()}
  let selected
  try{selected=await publication()}
  catch(err){if(token===serial){stopCanopy();throw err}return}
  if(token!==serial)return
  prepareCanopy(frame,grade,true)
  matchCanopy(frame,selected)
  // Both crowns are fitted before their first usable reflection. Three's
  // attribute class belongs to the renderer which owns the actual geometry.
  frame.choraJoinCrown=(T,root)=>joinCrown(T,root,frame.contentWindow)
  frame.src='/arbor/'+selected.revision+'/?chora=1&landing=overview'
}
