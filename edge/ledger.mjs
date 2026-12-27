// The binding name is deliberately different in the two Pages environments.
// An unbound or incorrectly bound deployment must not create live records.
export const trial='chora.trial/preview',live='chora.preview/2'
export function ledgerFor(url,env){
  const host=url.hostname
  const project=env.TRIAL_HOST
  const preview=url.protocol==='https:'&&!url.port&&typeof project==='string'&&
    /^[a-z0-9-]+\.pages\.dev$/.test(project)&&host.endsWith('.'+project)&&
    /^[a-z0-9-]+$/.test(host.slice(0,-project.length-1))
  const local=['http:','https:'].includes(url.protocol)&&['127.0.0.1','localhost'].includes(host)
  if(env.TRIAL&&!env.LIVE&&(preview||local))
    return {id:trial,db:env.TRIAL}
  if(env.LIVE&&!env.TRIAL&&url.origin==='https://chora.brothforge.com')return {id:live,db:env.LIVE}
  return null
}
const noStore={'Cache-Control':'no-store','Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff'}
async function smallBody(request){
  if(!request.body)return ''
  const reader=request.body.getReader()
  let text=''
  try{
    for(;;){
      const {done,value}=await reader.read()
      if(done)return text
      if(text.length+value.length>96)return null
      text+=String.fromCharCode(...value)
    }
  }finally{await reader.cancel()}
}
export async function serial(request,url,env){
  const head=request.method==='HEAD'
  const reply=(status,data={})=>new Response(head?null:JSON.stringify(data),{status,
    headers:{...noStore,'Content-Type':'application/json;charset=utf-8'}})
  const book=ledgerFor(url,env)
  if(!book)return reply(503)
  const {id,db}=book
  if(url.pathname==='/_local'){
    if(!head&&request.method!=='GET')return reply(405)
    return new Response(head?null:id,{headers:{...noStore,'Content-Type':'text/plain;charset=utf-8',
      'X-Chora-Cast':'lantern','X-Chora-Delivery':'packed','X-Chora-Inn':'porch'}})
  }
  const channel=request.headers.get('X-Chora-Ledger')
  if(channel&&channel!==id)return reply(409)
  if(head||request.method==='GET'){
    const result=await db.prepare('SELECT COALESCE(max(ordinal),0) AS total FROM attempts').first()
    return reply(200,{total:result.total})
  }
  if(request.method!=='POST')return reply(405)
  const origin=request.headers.get('Origin'),site=request.headers.get('Sec-Fetch-Site')
  if(origin!==url.origin||site&&site!=='same-origin')return reply(403)
  if(channel!==id)return reply(409)
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')||''))return reply(415)
  if(Number(request.headers.get('Content-Length'))>96)return reply(413)
  const raw=await smallBody(request)
  if(raw===null)return reply(413)
  let nonce
  try{nonce=JSON.parse(raw)?.nonce}catch{return reply(400)}
  if(typeof nonce!=='string'||!/^[\da-f]{32}$/.test(nonce))return reply(400)
  // Batch keeps retry and retrieval in a single ordered transaction. No IP,
  // profile, time, fingerprint or request body goes into this table.
  const [,result]=await db.batch([
    db.prepare('INSERT INTO attempts(nonce) VALUES (?) ON CONFLICT(nonce) DO NOTHING').bind(nonce),
    db.prepare('SELECT ordinal FROM attempts WHERE nonce = ?').bind(nonce)
  ])
  const number=result.results[0]?.ordinal
  return Number.isSafeInteger(number)&&number>0?reply(200,{ordinal:number}):reply(503)
}
