// A manifest item either points to the original URL or to ordered, opaque
// pieces. Only complete representations may use the optional Brotli variant.
function accepts(request,coding){
  const accept=request.cf?.clientAcceptEncoding??request.headers.get('accept-encoding')??''
  let wildcard
  for(const token of accept.toLowerCase().split(',')){
    const [name,...params]=token.split(';').map(x=>x.trim())
    const q=params.find(x=>/^q\s*=/.test(x))?.split('=')[1]??1
    const accepted=+q>0&&+q<=1
    if(name===coding)return accepted
    if(name==='*')wildcard=accepted
  }
  return wildcard??(coding==='identity')
}
export function useBrotli(request){return accepts(request,'br')}
export function bytes(value,total){
  if(!value)return [0,total-1,200]
  const m=/^bytes=(\d*)-(\d*)$/i.exec(value)
  if(!m||!m[1]&&!m[2])return null
  const a=m[1]?Number(m[1]):Math.max(0,total-Number(m[2]))
  const b=m[1]&&m[2]?Math.min(total-1,Number(m[2])):total-1
  return a>b||!Number.isSafeInteger(a)||a>=total?null:[a,b,206]
}
function spans(parts,start,end){
  const pieces=[]
  let offset=0
  for(const part of parts){
    if(start<offset+part.size&&end>=offset)pieces.push({
      ...part,lo:Math.max(0,start-offset),hi:Math.min(end-offset,part.size-1)
    })
    offset+=part.size
    if(offset>end)break
  }
  return pieces
}
async function loadPart(assets,origin,part){
  const {url,lo,hi,size}=part
  const headers=new Headers({'Accept-Encoding':'identity'})
  if(lo!==0||hi!==size-1)headers.set('Range','bytes='+lo+'-'+hi)
  const res=await assets.fetch(new Request(new URL(url,origin),{headers,redirect:'manual'}))
  if(!res.ok||res.headers.get('Content-Encoding')||!res.body)throw Error('Missing asset')
  const partial=res.status===206
  if(partial&&res.headers.get('Content-Range')!=='bytes '+lo+'-'+hi+'/'+size)throw Error('Unexpected asset interval')
  const length=res.headers.get('Content-Length')
  if(length!==null&&+length!==(partial?hi-lo+1:size))throw Error('Unexpected asset length')
  return {reader:res.body.getReader(),skip:partial?0:lo,left:hi-lo+1}
}
function stitch(assets,origin,pieces,first){
  let item=first,stopped=false,index=1
  return new ReadableStream({
    async pull(controller){
      while(!stopped){
        if(!item){
          if(index===pieces.length){controller.close();return}
          item=await loadPart(assets,origin,pieces[index++])
          if(stopped){await item.reader.cancel();return}
        }
        const {value,done}=await item.reader.read()
        if(stopped)return
        if(done)throw Error('Truncated asset')
        const skip=Math.min(value.byteLength,item.skip)
        item.skip-=skip
        const data=value.subarray(skip,skip+item.left)
        if(!data.length)continue
        item.left-=data.length
        if(!item.left){await item.reader.cancel();item=null}
        controller.enqueue(data)
        return
      }
    },
    async cancel(reason){stopped=true;await item?.reader.cancel(reason)}
  })
}
export async function serveMedia(request,assets,file){
  const url=new URL(request.url)
  const partial=request.headers.get('Range')
  const validator=request.headers.get('If-Range')
  const range=validator&&validator!=='"'+file.sha256+'"'?null:partial
  const br=!!file.br&&!partial&&useBrotli(request)&&(!file.br.columns||url.searchParams.get('stream')==='columns')
  const rep=br?file.br:file
  if(rep.size===undefined||!br&&!accepts(request,'identity'))return new Response(null,{status:406,headers:{Vary:'Accept-Encoding','Cache-Control':'no-store'}})
  const headers=new Headers({
    'Content-Type':rep.type||file.type,'X-Content-Type-Options':'nosniff',
    'Cross-Origin-Resource-Policy':'same-origin','ETag':'"'+rep.sha256+'"',
    'Cache-Control':url.pathname.startsWith('/_packs/')?'public,max-age=31536000,immutable,no-transform':'public,max-age=0,must-revalidate,no-transform',
    'Accept-Ranges':br?'none':'bytes',...rep.headers
  })
  if(file.br)headers.set('Vary','Accept-Encoding')
  if(br)headers.set('Content-Encoding','br')
  if(request.headers.get('If-None-Match')===headers.get('ETag'))return new Response(null,{status:304,headers})
  const interval=bytes(range,rep.size)
  if(!interval)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+rep.size,'Cache-Control':'no-store'}})
  const [a,b,status]=interval
  if(status===206)headers.set('Content-Range','bytes '+a+'-'+b+'/'+rep.size)
  const size=b-a+1
  headers.set('Content-Length',String(size))
  const opts={status,headers,encodeBody:'manual'}
  if(request.method==='HEAD')return new Response(null,opts)
  const parts=spans(rep.parts||[{url:url.pathname,size:rep.size}],a,b)
  const first=await loadPart(assets,url.origin,parts[0])
  const source=stitch(assets,url.origin,parts,first)
  // Cloudflare derives Content-Length from the stream. Keep it for video seeks.
  if(typeof FixedLengthStream==='undefined')return new Response(source,opts)
  const {readable,writable}=new FixedLengthStream(size)
  source.pipeTo(writable).catch(()=>{}) // pipeTo propagates failures to the body
  return new Response(readable,opts)
}
