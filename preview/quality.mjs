// A single preference for the loading screen and in-world settings. Keep
// this visit's default stable through a rotation, even with storage blocked.
let chosen
const listeners=new Set()
export function preferredQuality(){
  if(chosen)return chosen
  try{
    const saved=localStorage.getItem('chora/quality')
    if(saved==='fine'||saved==='light')return chosen=saved
  }catch{}
  return chosen=matchMedia('(max-width:780px) and (pointer:coarse),(max-height:540px) and (pointer:coarse)').matches?'light':'fine'
}
export function onQuality(listener){
  listeners.add(listener)
  return ()=>listeners.delete(listener)
}
export function rememberQuality(next){
  if(next!=='fine'&&next!=='light')return
  const changed=chosen!==next
  chosen=next
  try{localStorage.setItem('chora/quality',chosen)}catch{}
  if(changed)for(const notify of listeners)notify(next)
}
