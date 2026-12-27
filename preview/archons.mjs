// One random nonce per approach. Only the shared ledger issues ordinals.
const pending='chora.archons.pending.'
const requests=new Map()
let ledger,prefix,busy=false,retry=null,delay=225
function keep(entry){
  if(prefix)try{localStorage.setItem(prefix+entry.nonce,'1')}catch{}
}
function bind(id){
  if(ledger){
    // A replacement server may own the port. Never migrate this page.
    if(id!==ledger)throw Error('Ledger changed')
    return
  }
  // Existing unsuffixed pending keys are production receipts. New trials
  // cannot read those keys or submit each other's unfinished requests.
  if(id!=='chora.preview/2'&&!/^chora\.trial\/[a-z0-9_-]{1,64}$/.test(id))throw Error('Unknown ledger')
  ledger=id
  prefix=id==='chora.preview/2'?pending:pending+id+'.'
  for(const entry of requests.values())keep(entry)
  try{
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i)
      if(!k?.startsWith(prefix))continue
      const nonce=k.slice(prefix.length)
      if(/^[0-9a-f]{32}$/.test(nonce)&&!requests.has(nonce))requests.set(nonce,{nonce})
    }
  }catch{}
}
async function send(entry,signal){
  const res=await fetch('./api/archons',{method:'POST',cache:'no-store',mode:'same-origin',referrerPolicy:'origin',
    headers:{'Content-Type':'application/json','X-Chora-Ledger':ledger},body:JSON.stringify({nonce:entry.nonce}),
    signal,keepalive:true})
  if(!res.ok)throw Error('Ledger unavailable')
  const {ordinal}=await res.json()
  if(!Number.isSafeInteger(ordinal)||ordinal<1)throw Error('No ordinal')
  try{localStorage.removeItem(prefix+entry.nonce)}catch{}
  requests.delete(entry.nonce)
  delay=225
  entry.done?.(String(ordinal).padStart(6,'0'))
}
async function drain(){
  if(busy||ledger&&!requests.size)return
  busy=true;clearTimeout(retry)
  const ctl=new AbortController()
  // A short first attempt leaves time to hear a lost response during the
  // warning. Later attempts admit slow disks and contended writers.
  const timer=setTimeout(()=>ctl.abort(),delay===225?1040:6000)
  try{
    const info=await fetch('./_local',{cache:'no-store',mode:'same-origin',signal:ctl.signal})
    if(!info.ok)throw Error('No ledger')
    bind(await info.text())
    for(const entry of requests.values())await send(entry,ctl.signal)
    delay=225
  }catch{
    if(!ledger||requests.size){
      retry=setTimeout(drain,delay)
      delay=Math.min(60000,delay*2)
    }
  }finally{clearTimeout(timer);busy=false}
}
export function restoreLedger(){
  window.addEventListener('online',drain)
  drain()
}
export function summon(done){
  const nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')
  const entry={nonce,done}
  requests.set(nonce,entry);keep(entry);drain()
  return ()=>{entry.done=null}
}
