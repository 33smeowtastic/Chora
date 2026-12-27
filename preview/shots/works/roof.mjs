import {p,X,Y,Z,at,on,cast,group,ring,finish} from '../street/metal.mjs'
import {beam,flange,pin,bolts,curve} from './bench.mjs'
import {copper} from './sheets.mjs'

// Existing body of the tower is untouched. The runtime was missing the 280
// folded copper tiles which are already present in its native collection.
Object.assign(finish,{
 verdigrisEdge:[0x4e4131,124,145,10,132], roofCopper:[0x457e77,131,112,10,205],
 ironLining:[0x253335,118,118,6,160], rivet:[0x9f6538,155,136,10,187]
})
function native(world,root,data,j){
 const bytes=s=>Uint8Array.from(atob(s),char=>char.charCodeAt(0)).buffer
 const q=new Int16Array(bytes(data.v)),f=new Uint16Array(bytes(data.f))
 const vertices=Array.from({length:q.length/3},(_,i)=>p(q[i*3],q[i*3+1],q[i*3+2]).multiplyScalar(1/5800))
 const c=cast(world,root,data.source,p(),true,21,3)
 const keys=['iron','brass','satin','bronze','copperleaf']
 let b=0
 for(let i=0;i<f.length;i+=3){
   if(i/3>=data.spans[b][0])b++
   const g=data.spans[b][1]
   const panel=Math.floor(f[i]/20)
   const shade=j?.96:g?.79:.94+.048*Math.cos(panel*3.991)+.036*Math.sin(panel*8.441)
   c.face([vertices[f[i]],vertices[f[i+1]],vertices[f[i+2]]],
     j?keys[g]:g?'verdigrisEdge':'roofCopper',shade)
 }
 const part=c.emit()
 part.userData.nativeSource=data.source
}
function ferrule(world,root){
 const c=cast(world,root,'铜顶 · 立针座与双压边',p(),true,19,8)
 // Turned socket at the weld line. The broad part sits over the uppermost course.
 c.turn(p(),Z,[[2.81,.898],[2.834,.923,'satin'],[2.862,.936,'rivet'],
   [2.906,.922,'ironLining'],[2.926,.891,'copperleaf'],[2.955,.877,'satin'],
   [3.011,.85,'ironLining'],[3.026,.848,'rimGold'],[3.042,.832,'satin'],
   [3.074,.761],[3.214,.581,'rivet'],[3.25,.579,'ironLining'],[3.29,.585,'copperleaf'],
   [3.32,.594,'satin'],[3.346,.50]],'bronze',56)
 ring(22,(a,i)=>{
  const d=on(X,Y,a)
  pin(c,at(at(p(),Z,2.869),d,.93),d,.031,'rimGold')
  if(i%2===0)c.tube([at(at(p(),Z,3.054),d,.81),at(at(p(),Z,3.202),d,.585)],[.023,.015],'rivet')
 })
 // The pin is an architectural lightning arrester, not a hanging weight.
 for(const [z,r]of [[3.51,.354],[3.679,.301],[4.014,.197],[4.759,.158],[5.483,.124]]){
   c.turn(at(p(),Z,z),Z,[[-.042,r],[-.026,r+.031,'satin'],[.012,r+.033,'rimGold'],[.024,r+.026],[.042,r]],'rivet',24)
 }
 c.emit()
}
function arcade(world,parent,y){
 const center=p(-6.8,y,8),sign=y<42?-1:1
 const c=cast(world,parent,'渡桥 · 承肋铆板和双层包边 '+sign,center,true,13,5)
 const dir=p(0,sign,0)
 // Follow the same cubic and station pitch as the original structural arch.
 const arc=curve([p(),p(1.3,0,6.1),p(4.5,0,10.2),p(11.6,0,10.2)],26)
 for(const side of [-1,1]){
   const face=p(0,side,0)
   for(const [step,drop]of [[0,-1],[.48,1]]){
     const edge=arc.slice(2,17).map((q,i)=>{
       const along=arc[i+3].clone().sub(arc[i+1]).normalize()
       const normal=along.clone().cross(Y).multiplyScalar(drop)
       return at(at(at(q,face,.135),Z,step),normal,.133)
     })
     c.tube(edge,.031,'rivet',9)
   }
   // Saddles join both leaves at the original web stations, with a second
   // visible seam on the underside when the visitor rolls over the bridge.
   for(const i of [5,9,13]){
     const o=at(arc[i],face,.146)
     const a=arc[i+1].clone().sub(arc[i-1]).normalize(),n=a.clone().cross(Y)
     const apex=at(o,Z,.24)
     c.block(apex,X,Z,.262,.69,.062,'ironLining',.019)
     c.block(at(apex,face,.028),X,Z,.144,.524,.054,'satin',.015)
     for(const z of [0,.48]){
       const pad=at(at(o,Z,z),face,.018)
       c.block(pad,a,n,.512,.303,.068,'graphite',.016)
       c.block(at(pad,face,.038),a,n,.314,.197,.023,'rivet',.009)
       c.turn(pad,face,[[.024,.117],[.069,.122,'satin'],[.08,.105,'copperleaf'],[.095,.077]],'carbon',18)
       pin(c,at(pad,face,.107),face,.062)
       for(const dx of [-1,1])for(const dz of [-1,1])pin(c,at(at(at(pad,a,.185*dx),n,.098*dz),face,.038),face,.026,'satin')
     }
   }
 }
 c.emit()
}
function pier(world,parent){
 const root=group(parent,'星门 · 叠箍与承瓦',p(-5.135,46.624,2.165))
 const c=cast(world,root,'右柱 · 对合托臂和束带',p(),true,12,8)
 for(const x of [-.445,.445]){
   for(const [z,r]of [[12.18,.32],[15.241,.32]]){
     const o=p(x,-.572,z)
     c.turn(o,Z,[[-.326,.191],[-.293,.297,'rivet'],[-.257,r,'satin'],
       [-.216,r,'copperleaf'],[-.187,.315,'ironLining'],[-.098,.311,'satin'],
       [-.054,.283,'rivet'],[.003,.253,'ironLining'],[.111,.282,'rivet'],
       [.147,.281,'copperleaf'],[.167,.268,'satin'],[.271,.259,'rivet'],
       [.29,.295,'satin'],[.316,.282],[.322,.191]],'satin',28)
     ring(12,(a,k)=>{
       const d=on(X,Y,a),seat=at(at(o,d,.313),Z,-.14)
       pin(c,seat,d,.023,k%3?'bronze':'rimGold')
     })
   }
   for(const z of [11.02,13.08,14.49]){
     const o=p(x,-.572,z)
     flange(c,o,Z,.221,.113,'ironLining','rivet',24,.042)
     for(const s of [-1,1])pin(c,at(o,X,.225*s),at(p(),X,s),.025,'satin')
   }
 }
 c.emit()
}
export function roof(world,parent){
 const root=group(parent,'渡桥 · 铜顶与肋架',p())
 const cap=group(root,'司阀室 · 恢复原铜瓦',p(-5.832,38.118,11.266))
 copper.forEach((d,j)=>native(world,cap,d,j))
 ferrule(world,cap)
 for(const y of [40.99,44.01])arcade(world,root,y)
 pier(world,root)
 return root
}
