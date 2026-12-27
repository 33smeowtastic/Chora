// Called exactly once on decoded packets before scarps and reordering.
// Keep the three signing mechanisms out of the motion and picking lists.
// Ranges, FNV signatures and the basket offset are from the accepted take.
import {info,arms,walls,pieces,offset} from './joints.mjs'
import {profileHeight} from './grade.mjs'
import {seatLantern} from './awning/lantern.mjs'
import {seatEave} from './awning/eave.mjs'
import {fitFronds} from './awning/fronds.mjs'
import {seatLeaf} from './awning/leaf-seat.mjs'

export function skipSignature(desc){
  if(!Object.hasOwn(arms,desc.name))return false
  if(desc.motion.kind!=='bench'||desc.motion.rule!=='sign'||
     desc.motion.phase!==arms[desc.name]||desc.indices!==390)
    throw Error('Unexpected western gallery casting '+desc.name)
  return true
}

function stripClerks(tile,record){
  if(!record)return
  const {desc,ix}=tile
  const ensure=(yes)=>{if(!yes)throw Error('Wrong western quay geometry '+desc.name)}
  ensure(desc.motion.kind==='wall'&&!desc.glass&&record.vertices*3===tile.position.length&&record.indices===ix.length)
  const map=new Int32Array(record.vertices)
  for(const {start,stop,first,end,hash} of record.edits){
    let sum=2166136261
    for(let i=start;i<stop;i++){
      const index=ix[i]
      ensure(index>=first&&index<end)
      sum=Math.imul(sum^index,16777619)
    }
    ensure((sum>>>0)===hash)
    map.fill(-1,first,end)
  }
  let dst=0
  for(let i=0;i<map.length;i++)if(map[i]===0)map[i]=dst++
  const clean=new ix.constructor(ix.length-record.edits.reduce((n,e)=>n+e.stop-e.start,0))
  let origin=0,target=0
  const copyUntil=stop=>{
    for(;origin<stop;origin++){
      const k=map[ix[origin]]
      ensure(k>=0)
      clean[target++]=k
    }
  }
  for(const e of record.edits){
    copyUntil(e.start)
    origin=e.stop
  }
  copyUntil(ix.length)
  ensure(target===clean.length)
  for(const [channel,stride] of Object.entries({position:3,uv:2,nrm:3,properties:8,lighting:4})){
    const old=tile[channel]
    ensure(old.length===record.vertices*stride)
    const next=new old.constructor(dst*stride)
    let pos=0,offset=0
    for(const e of record.edits){
      next.set(old.subarray(pos*stride,e.first*stride),offset*stride)
      offset+=e.first-pos
      pos=e.end
    }
    next.set(old.subarray(pos*stride),offset*stride)
    tile[channel]=next
  }
  tile.ix=clean
}

function repitch(t,spec){
  const p=t.position,n=t.nrm
  if(t.desc.n!==spec.n||p.length!==spec.n*3)throw Error('South bank inventory changed '+t.desc.name)
  // Inverse transpose of the local shear, evaluated at the measured
  // vertices of each handrail, deck plank and the matching truss.
  for(const [a,b] of spec.runs)for(let i=3*a;i<3*b;i+=3){
    const x=p[i],z=-p[i+2],d=.002
    p[i+1]+=profileHeight(x,z)
    const v=n[i+1]
    if(!v)continue
    const u=n[i]-v*(profileHeight(x+d,z)-profileHeight(x-d,z))/(2*d)
    const w=n[i+2]+v*(profileHeight(x,z+d)-profileHeight(x,z-d))/(2*d)
    const m=127/Math.hypot(u,v,w)
    n[i]=Math.round(u*m)
    n[i+1]=Math.round(v*m)
    n[i+2]=Math.round(w*m)
  }
}

// The oak seat, diagonals and copper keepers support the relocated basket.
function positionBasket(t,{pieces,offset}){
 if(t.desc.name!=='wall 33628')return
 const n=t.position.length/3
 if(n!==263487||!t.nrm||!t.properties||!t.lighting||t.pack)throw Error('Unexpected eave layout '+n)
 // 7,401 vertices including the restored petiole, before cell partitioning.
 for(const [a,b]of [[169272,169672],[256486,n]])for(let j=a;j<b;j++)for(let k=0;k<3;k++)t.position[3*j+k]+=offset[k]
 const unit=a=>a.map(x=>x/Math.hypot(...a))
 const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u]
 const out={position:[],nrm:[],uv:[],lighting:[],properties:[],ix:[]}
 for(const [metal,a,b,w,h]of pieces){
   const ab=b.map((x,k)=>x-a[k]),d=unit(ab),l=Math.hypot(...ab)
   const u=unit(cross(Math.abs(d[1])<.96?[0,1,0]:[0,0,1],d)),v=cross(d,u)
   const axes=[u,v,d],centre=a.map((x,k)=>(x+b[k])/2),span=[w,h,l]
   const mat=metal==='oak'?85026:metal==='copper'?167951:167780
   for(let i=0;i<3;i++)for(const dir of [-1,1]){
     const idx=n+out.position.length/3
     const j=(i+1)%3,k=(i+2)%3
     for(const [s,z]of [[-1,-1],[1,-1],[1,1],[-1,1]]){
       for(let m=0;m<3;m++){
         out.position.push(centre[m]+.5*(dir*span[i]*axes[i][m]+s*span[j]*axes[j][m]+dir*z*span[k]*axes[k][m]))
         out.nrm.push(Math.round(127*dir*axes[i][m]))
       }
       out.uv.push(48+Math.round(196*span[j]*(s+1)),280+Math.round(196*span[k]*(z+1)))
       out.properties.push(...t.properties.subarray(8*mat,8*mat+8))
       const light=dir*axes[i][1]>.3?165820:85033
       out.lighting.push(...t.lighting.subarray(light*4,light*4+4))
     }
     out.ix.push(idx,idx+1,idx+2,idx,idx+2,idx+3)
   }
 }
 for(const [key,extra]of Object.entries(out)){
   const data=t[key],both=new data.constructor(data.length+extra.length)
   both.set(data);both.set(extra,data.length);t[key]=both
 }
}

export function settleLanding(tile){
  const key=tile.desc.name
  if(info[key])repitch(tile,info[key])
  else if(walls[key])stripClerks(tile,walls[key])
  else if(key==='wall 33628'){
    seatLantern(tile)
    seatEave(tile)
    fitFronds(tile)
    seatLeaf(tile)
    positionBasket(tile,{pieces,offset})
  }
  else return
  // packet.size belongs to the original stream. Do not disturb it.
  const p=tile.position,{center,extent}=tile.desc,e=extent.slice()
  for(let i=0;i<p.length;i+=3)for(let k=0;k<3;k++)
    e[k]=Math.max(e[k],Math.abs(p[i+k]-center[k]))
  tile.desc={...tile.desc,n:p.length/3,indices:tile.ix.length,extent:e}
}
