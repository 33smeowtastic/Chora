export {arcades,nearestDoor} from './stalls-catalog.mjs'
export {makeCounter} from './stalls-panel.mjs'
const address='chora/door/4'
export function bookmark(){
  try{
    let data=history.state?.chora
    if(!data&&new URLSearchParams(location.search).has('resume'))data=JSON.parse(sessionStorage.getItem(address)||'null')
    if(data?.v===4&&Number.isFinite(data.d)&&data.d>=0&&data.d<187)return data
  }catch{}
}
export function checkpoint(snap){
  if(!snap)return false
  const state={...snap,v:4}
  let ok=false
  try{history.replaceState({...history.state,chora:state},'');ok=true}catch{}
  try{sessionStorage.setItem(address,JSON.stringify(state));ok=true}catch{}
  return ok
}

export function pick(x,y,d,world){
  if(!world?.stalls||!Number.isFinite(d))return
  if((d<12.49||d>47.62)&&(d<58.12||d>70.46))return
  return world.stalls.pick(x,y)??undefined
}
