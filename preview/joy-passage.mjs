// Keep the same policy URL for the normal and pre-compressed journeys.
// Failure to load this optional setting must not break the rest of the walk.
let deployment=null
try{({deployment}=await import('./joy-policy.mjs'))}catch{}

const doors=[
  Object.freeze({joy:true, id:'lower14', bay:14, side:'西廊', walk:'West walk', distance:14.6730872, address:134.88440397, title:'快乐发酵池', english:'The Vat of Fermented Joy'}),
  Object.freeze({joy:true, id:'lower0', bay:0, side:'南廊', walk:'South walk', distance:18.5351075, address:136.81748300, title:'快乐发酵池', english:'The Vat of Fermented Joy'})
]
export const lowerGate=(n,bay)=>n===16?doors.find(port=>port.bay===bay):undefined

function identity(){
  if(!deployment||globalThis.location?.origin!==deployment.chora)return null
  if(deployment.kind==='production')return '1'
  if(deployment.kind!=='preview')return null
  const timings=globalThis.performance?.getEntriesByType?.('navigation')?.[0]?.serverTiming
  const list=timings?.filter(item=>item.name==='joy-pair')
  const stamp=list?.[0]?.description
  return list?.length===1&&typeof stamp==='string'&&/^1\.[a-f0-9]{16}\.[a-f0-9]{32}$/.test(stamp)?stamp:null
}

export function joyAddress(port,language){
  if(!identity()||!doors.includes(port))return null
  const query=new URLSearchParams({entry:port.id,from:'chora',lang:language==='en'?'en':'zh'})
  return deployment.joy+'/?'+query
}

export async function gateReady(read=globalThis.fetch){
  const stamp=identity()
  if(!stamp)return false
  let deadline
  try{
    const url=deployment.chora+'/joy-link/peer'
    const cancel=new AbortController()
    const abort=new Promise(resolve=>{
      deadline=setTimeout(()=>{resolve(null);cancel.abort()},2900)
    })
    const response=await Promise.race([abort,read.call(globalThis,url,{
      method:'HEAD',mode:'same-origin',credentials:'omit',redirect:'error',
      cache:'no-store',referrerPolicy:'no-referrer',signal:cancel.signal
    })])
    if(!response||response.status!==204||response.redirected||
       response.url&&response.url!==url||identity()!==stamp)return false
    const get=k=>response.headers.get(k)
    if(get('X-Joy-Link')!=='joy/1')return false
    if(deployment.kind==='production')return true
    return get('X-Chora-Version')==='1.0.3'&&stamp==='1.'+get('X-Joy-Preview')+'.'+get('X-Joy-Pair')
  }catch{return false}finally{clearTimeout(deadline)}
}

// Test both the branch and its local distance. A rail address alone would
// also match the boardwalk over this arcade.
export function joyDoor(rail,d){
  if(!Number.isFinite(d))return
  const branch=rail?.branch(d)
  if(branch?.id!=='veranda')return
  return doors.find(({distance,bay})=>{
    const delta=branch.at-distance
    return delta>=(bay===14?-2.04:-1.49)&&delta<=1.49
  })
}

export function requestGate(search){
  if(!identity())return
  const q=new URLSearchParams(search)
  if(q.getAll('gate').length!==1||q.getAll('resume').length>1||q.has('inn')||q.has('shop'))return
  if(q.has('resume')&&q.get('resume')!=='1')return
  return doors.find(port=>port.id===q.get('gate'))
}

export function joyArrival(rail,card,gate){
  if(!doors.includes(gate))return
  const turn=rail.routes.find(route=>route.id==='veranda')
  const at=turn?.address(gate.distance)
  if(!Number.isFinite(at)||Math.abs(at-gate.address)>.001)return
  if(card&&joyDoor(rail,card.d)===gate)return {gate}
  return {gate,landing:{turn,at,style:'follow',sign:card?.company?.heading?-1:1}}
}

// Keep this tab's same-origin bookmark. No camera, party or request state
// belongs in an outbound URL.
export function markLanding(gate,language){
  if(!doors.includes(gate))return
  try{
    const u=new URL(location.href)
    u.searchParams.delete('resume')
    u.searchParams.set('gate',gate.id)
    u.searchParams.set('lang',language==='en'?'en':'zh')
    history.replaceState(history.state,'',u.href)
  }catch{}
}

export function leaveByDoor({freeze,release,save,notify,valid,language,move,check=gateReady}){
  let pending=null
  const restore=(current,warn)=>{
    if(!current||current!==pending)return
    pending=null
    clearTimeout(current.timeout)
    release()
    if(warn)notify()
  }
  return {
    get busy(){return !!pending},
    cancel(){restore(pending,false)},
    suspend(){if(!pending?.departed)restore(pending,false)},
    async go(port){
      if(pending||!valid(port)||!joyAddress(port,language()))return false
      const current={}
      pending=current
      try{
        freeze()
        const open=await check()
        if(current!==pending)return false
        const destination=joyAddress(port,language())
        if(!open||!destination){restore(current,true);return false}
        save(port)
        current.timeout=setTimeout(()=>restore(current,true),8000)
        current.departed=true
        move(destination)
        return true
      }catch{restore(current,true);return false}
    }
  }
}
