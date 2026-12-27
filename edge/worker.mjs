import {serveMedia} from './media.mjs'
import {servePortal} from './portal.mjs'
import {serial} from './ledger.mjs'

// A Pages ASSETS binding serves only this deployment's static files. Production
// and preview have separate, mutually exclusive counter bindings.
export const endpoints=['/_local','/api/archons','/arbor','/arbor/*','/_parts/*',
  '/inn','/inn/*','/inn-gates','/inn-gates.html']
const empty=(status,headers)=>new Response(null,{status,headers:{
  'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}})
const doorways=['/inn','/inn/','/inn/index.html','/inn-gates','/inn-gates.html']

export function makeWorker(files,cache=null) {
  return {async fetch(request,env,ctx){
    try{
      const url=new URL(request.url), path=url.pathname
      if(path==='/_local'||path==='/api/archons')return await serial(request,url,env)
      if(!['HEAD','GET'].includes(request.method))return empty(405,{Allow:'GET, HEAD'})
      if(path.startsWith('/_parts/'))return empty(404)
      if(path==='/arbor'||path.startsWith('/arbor/'))return await servePortal(request,url,env,cache,ctx)
      if(doorways.includes(path)){
        const side=url.searchParams.get('from')==='west'?'west':'east'
        return empty(302,{Location:'/?inn='+side})
      }
      if(path.startsWith('/inn/'))return empty(404)
      if(Object.hasOwn(files,path))return await serveMedia(request,env.ASSETS,files[path])
      return await env.ASSETS.fetch(request)
    }catch{
      return empty(503,{'Retry-After':'5'})
    }
  }}
}
