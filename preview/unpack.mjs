import {fields} from './district-columns.mjs'
import {skirt} from './shots/works/ward/skirt.mjs'
import {neighbours} from './shots/works/ward/neighbours.mjs'
import {completeBanks,retireBanks} from './shots/works/ward/streets.mjs'
import {twenty} from './shots/works/ward/archive.mjs'
import {completeWard,retireWard} from './shots/works/ward/replace.mjs'
import {openPassages} from './shots/fittings/passage-worker.mjs'
import {seatSignals} from './shots/fittings/signals.mjs'
import {relacquer} from './shots/works/lacquer.mjs'
import {warmArbor,twist,needsBark} from './shots/tree/growth.mjs'
import {warmTree,shapeTree,needsHeart} from './shots/tree/root.mjs'
import {skipSignature,settleLanding} from './shots/landing/worker.mjs'
import {clearWaymark} from './shots/street/pier.mjs'
import {plantBeds} from './shots/south/worker.mjs'
import {carve} from './shots/workshop/arch.mjs'
/** Decode individual spatial streams off the main thread. */
import {quarter} from './neighbour.mjs'
import {separateOrchard} from './shots/landing/orchard-worker.mjs'
import {refine} from './curtain.mjs'
import {dressScarps} from './scarps.mjs'
function packet(buf,desc,begin,columns) {
  const {n,center,extent}=desc
  const {position,uv,nrm,properties,lighting,ix}=fields(buf,desc,begin,columns)
  if(desc.motion.kind==='wall'&&!desc.glass){
    // In the packed v2 city these two textile swatches have no atlas id.
    // Separate them without changing the material on any of the other sails.
    for(let i=0;i<properties.length;i+=8){
      if(properties[i+7]===0&&properties[i+4]===0&&
          ((properties[i]===123&&properties[i+5]===173)||
           (properties[i]===93&&properties[i+5]===163)))properties[i+7]=21
    }
    // Two deliveries stacked beside the dispensary and the paper cart.
    // Match the actual paper, vellum, canvas and rope swatches inside their
    // respective local bounds. Other stock (price tags, rolled cloth) stays put.
    if(center[0]-extent[0]<-13.7&&center[0]+extent[0]>-14.7&&
       center[2]-extent[2]<-22.96&&center[2]+extent[2]>-39.06){
      const length2=(a,b)=>{
        a*=3;b*=3
        const dx=position[a]-position[b],dy=position[a+1]-position[b+1],dz=position[a+2]-position[b+2]
        return dx*dx+dy*dy+dz*dz
      }
      let found=false
      for(let j=0;j<n;j++){
        const k=j*8,id=properties[k+7],red=properties[k],green=properties[k+1]
        if(id!==12&&(id!==0||red!==152))continue
        const x=position[j*3],y=position[j*3+1],z=position[j*3+2]
        const atShop=x>=-14.648&&x<=-14.018&&y>=2.43&&y<2.954&&z>=-23.696&&z<=-22.974
        const atCart=x>=-14.369&&x<=-13.801&&y>=2.714&&y<3.364&&z>=-39.009&&z<=-38.334
        if(!atShop&&!atCart)continue
        const blue=properties[k+2],rough=properties[k+5]
        if(id===12&&((red===227&&green===193&&blue===138&&rough===156)||
           (red===222&&green===190&&blue===138&&rough===192)||
           (red===171&&green===131&&blue===87&&rough===219))){properties[k+7]=red===171?23:24;found=true}
        else if(id===0&&red===152&&green===109&&blue===65&&rough===209)properties[k+7]=23
      }
      // A delivery slip and a little cord knot use the same stock.
      // Identify them by size, not the order of vertices in the export.
      if(found)for(let k=0;k<ix.length;k+=3){
        const a=ix[k],b=ix[k+1],c=ix[k+2]
        if(properties[a*8+7]<22||properties[a*8+7]>24||properties[8*a]===152)continue
        if(Math.max(length2(a,b),length2(b,c),length2(a,c))>=.145*.145){
          properties[8*a+7]=properties[8*b+7]=properties[8*c+7]=22
        }
      }
    }
    // Only the broad flanges of the rail are milled. In this mesh the
    // pressed 96 mm head of the T-section runs across 58 UV units,
    // its sides 27. Every arris already has two independent loop normals.
    for(let i=0;i<ix.length;i+=3){
      const a=ix[i],k=8*a
      if((properties[k+7]!==10&&properties[k+7]!==20)||properties[k+4]!==229||properties[k+5]!==64)continue
      const b=ix[i+1],c=ix[i+2],x=uv[2*a],y=uv[2*b],z=uv[2*c]
      if(Math.max(x,y,z)-Math.min(x,y,z)===58&&Math.max(x,y,z)===58){
        properties[k+7]=properties[b*8+7]=properties[c*8+7]=20
      }
    }
  }
  return {desc,position,uv,nrm,properties,lighting,ix}
}
function silhouette(tile){
  const {ix,position:p,properties:mat,desc}=tile
  if(desc.center[1]+desc.extent[1]<-16)return
  const keep=new ix.constructor(ix.length)
  let n=0
  for(let k=0;k<ix.length;k+=3){
    const i=ix[k],a=i*3,b=ix[k+1]*3,c=ix[k+2]*3
    const u=p[b]-p[a],v=p[b+1]-p[a+1],w=p[b+2]-p[a+2]
    const x=p[c]-p[a],y=p[c+1]-p[a+1],z=p[c+2]-p[a+2]
    const X=v*z-w*y,Y=w*x-u*z,Z=u*y-v*x
    const area2=X*X+Y*Y+Z*Z
    // Very thin roof ridges and lit panes are visible even in an oblique ray.
    if(area2<.000745&&!(mat[8*i+6]>37&&area2>.000043)&&!(Math.abs(Y)>.0151&&area2>.000249))continue
    keep[n++]=i;keep[n++]=ix[k+1];keep[n++]=ix[k+2]
  }
  if(n)tile.silhouette=keep.slice(0,n)
}
async function readDistrict(part,compact){
  const path='./geometry/'+part.file
  const file=await fetch(compact?path+'?stream=columns':path)
  if(!file.ok)throw Error('没有读取到 '+part.file)
  if(compact&&file.headers.get('X-Chora-District')==='columns-1'){
    const buffer=await file.arrayBuffer()
    if(buffer.byteLength!==part.raw)throw Error('区块尺寸不符')
    return {buffer,columns:true}
  }
  const data=await file.arrayBuffer()
  if(data.byteLength!==part.bytes)throw Error('文件未完整传输 '+part.file)
  const buffer=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  if(buffer.byteLength!==part.raw)throw Error('区块尺寸不符')
  return {buffer,columns:false}
}
function fetchDistrict(part){
  if(!/^district-\d+\.bin\.gz$/.test(part.file))return readDistrict(part,false)
  return readDistrict(part,true).catch(()=>readDistrict(part,false))
}
async function decode(part,restoring=false,banks=false,staged=null,loaded=null,batch=null) {
  function send(message,buffers=[]){
    if(batch)batch.push([message,buffers])
    else postMessage(message,buffers)
  }
  const {buffer,columns}=loaded??await fetchDistrict(part)
  let at=0
  for(const desc of part.chunks) {
    if(skipSignature(desc)){at+=desc.size;continue}
    const tile=packet(buffer,desc,at,columns)
    // Basal stem patches address the original topology, before bridge inserts.
    // Tree districts never leave the owner of the two original patch sets.
    if(!batch){twist(tile);shapeTree(tile)}
    clearWaymark(tile)
    plantBeds(tile,desc)
    settleLanding(tile)
    if(dressScarps(tile)){
      // Keep the quantization origin, extending the bounds to include the
      // new silhouette and plants when a camera looks back along the wall.
      const p=tile.position, c=desc.center, e=desc.extent.slice()
      for(let j=0;j<p.length;j+=3)for(let k=0;k<3;k++)
        e[k]=Math.max(e[k],Math.abs(p[j+k]-c[k]))
      tile.desc={...desc,extent:e}
    }
    carve(tile)
    relacquer(tile)
    seatSignals(tile)
    openPassages(tile)
    if(restoring)retireWard(tile)
    if(banks){retireBanks(tile);skirt(tile)}
    // The clockwork behind the first window is baked into the city mesh.
    // Transform it before visibility cells, shadow bounds and picking exist.
    if(desc.name==='wall 100006'||desc.name==='wall 100007'){
      const dz=30.12315-19.6545
      for(let i=2;i<tile.position.length;i+=3)tile.position[i]+=dz
      const center=desc.center.slice()
      center[2]+=dz
      tile.desc={...tile.desc,center}
    }
    for(const piece of separateOrchard(tile)){
      const buffers=[piece.position,piece.nrm,piece.uv,piece.properties,piece.lighting,piece.ix]
      send({type:'mesh',tile:piece},buffers.map(a=>a.buffer))
    }
    quarter(tile)
    refine(tile)
    silhouette(tile)
    // Both archives are additional to geometry/city.json. After partitioning,
    // tell city.mjs that both original manifest contributions were zero.
    if(staged)tile.desc={...tile.desc,n:0,indices:0}
    at+=desc.size
    const transfer=[tile.position,tile.uv,tile.nrm,tile.properties,tile.lighting,tile.ix].map(a=>a.buffer)
    if(tile.pack)transfer.push(tile.pack.buffer)
    if(tile.sieve)transfer.push(tile.sieve.buffer)
    if(tile.silhouette)transfer.push(tile.silhouette.buffer)
    if(staged)staged.push([{type:'mesh',tile},transfer])
    else send({type:'mesh',tile},transfer)
  }
  if(!staged)send({type:'district',bytes:part.bytes,file:part.file})
}
// One optional CPU reader borrows a slot from the same bounded fetch window.
// A completed district stays private until its turn, so mesh insertion, picking
// and transparent draw order do not depend on network timing.
function makeReader(restoring,banks){
  let worker,timer,busy=false,disabled=false
  function close(){
    clearTimeout(timer)
    worker?.terminate()
    worker=null;disabled=true
  }
  function reserve(part){
    if(disabled||busy||part.raw>16*1024*1024||
      part.chunks.some(({name})=>needsBark(name)||needsHeart(name)))return null
    try{worker??=new Worker('./unpack.mjs',{type:'module',name:'district'})}
    catch{close();return null}
    busy=true
    return new Promise(resolve=>{
      const retry=()=>{
        if(!worker)return
        close()
        // Nothing from an interrupted batch has been published.
        resolve(fetchDistrict(part))
      }
      timer=setTimeout(retry,25000)
      worker.onerror=e=>{e.preventDefault();retry()}
      worker.onmessageerror=retry
      worker.onmessage=({data})=>{
        if(data?.batch?.at(-1)?.[0]?.file!==part.file)return retry()
        clearTimeout(timer)
        // Do not retain the last result through an event closure.
        worker.onmessage=worker.onerror=worker.onmessageerror=null
        busy=false;resolve(data)
      }
      try{worker.postMessage({single:part,restoring,banks})}catch{retry()}
    })
  }
  return {reserve,close}
}
self.onmessage=async e=>{
  let reader
  try{
    if(e.data.single){
      const {single,restoring,banks}=e.data,batch=[]
      await decode(single,restoring,banks,null,null,batch)
      postMessage({batch},batch.flatMap(([,transfer])=>transfer))
      return
    }
    const parts=e.data.parts
    const restoring=completeWard(parts)
    // Keep the 20th ward as a separate archive. The adjacent replacements
    // use its exact post-cut offsets. Never remove their old spans in isolation.
    const banks=restoring&&completeBanks(parts)
    // Keep the next compressed responses in flight during tree and mesh work.
    // Read ahead by no more than two parts (one on the light path), then
    // publish strictly in archive order. Consume any early failure in order.
    const waiting=new Map()
    function reserve(part){
      const job=reader?.reserve(part)??fetchDistrict(part)
      job.catch(()=>{})
      waiting.set(part,job)
    }
    async function take(part){
      const job=waiting.get(part)
      waiting.delete(part)
      return job
    }
    const wards=restoring?(banks?[twenty,neighbours]:[twenty]):[]
    const span=e.data.window===3?3:2
    const warm=Promise.all([warmArbor(),warmTree()])
    wards.forEach(reserve)
    parts.slice(0,span).forEach(reserve)
    await warm
    if(e.data.split&&typeof Worker==='function')reader=makeReader(restoring,banks)
    if(restoring){
      // Validate both compressed streams before publishing any replacements.
      // Byte progress still counts only the original district files.
      const staged=[]
      for(const part of wards){
        try{await decode(part,false,false,staged,await take(part))}
        catch(err){
          const ward=part===twenty?'20':'18、19、21'
          throw Error(ward+' 号栈城解包失败，'+(err.message||part.file))
        }
      }
      for(const [message,buffers] of staged)postMessage(message,buffers)
    }
    for(let i=0;i<parts.length;i++){
      const buffer=await take(parts[i])
      if(i+span<parts.length)reserve(parts[i+span])
      if(buffer.batch){
        for(const [packet,buffers] of buffer.batch)postMessage(packet,buffers)
      }else await decode(parts[i],restoring,banks,null,buffer)
    }
    postMessage({type:'ready'})
  }catch(err){postMessage({type:'error',message:err.message})}
  finally{reader?.close()}
}
