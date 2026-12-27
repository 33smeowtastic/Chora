import {createServer} from 'node:http'
import {readFile,realpath} from 'node:fs/promises'
import {resolve,extname} from 'node:path'
import {argv} from 'node:process'
const out=resolve(import.meta.dirname,'../dist')
const port=Number(argv[2]??4177)
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Choose a port between 1024 and 65535')
const host='127.0.0.1:'+port
const mime={'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.md':'text/plain','':'text/plain'}
const server=createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'")
  if(!['GET','HEAD'].includes(req.method))return res.writeHead(405).end()
  if(req.headers.host!==host)return res.writeHead(403).end()
  try{
    const path=req.url.split('?')[0]
    const file=path==='/'?'index.html':path.slice(1)
    if(!/^(?:index\.html|NOTICE\.md|LICENSE|vendor\/three\/LICENSE|(?:preview|example|vendor)\/[a-zA-Z0-9_/-][\w./-]*\.m?js)$/.test(file)
      ||file.includes('..'))return res.writeHead(404).end()
    const disk=resolve(out,file)
    if(await realpath(disk)!==disk)return res.writeHead(404).end()
    const bytes=await readFile(disk)
    res.writeHead(200,{'Content-Type':mime[extname(file)]+'; charset=utf-8','Content-Length':bytes.length})
    res.end(req.method==='HEAD'?undefined:bytes)
  }catch{res.writeHead(404).end()}
})
server.listen(port,'127.0.0.1',()=>console.log('Chora    http://'+host+'/'))
