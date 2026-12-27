// Local machining conventions. All dimensions in metres, Z up in the shop.
import {p,at,on,frame,finish,ring,X,Y,Z,tau} from '../street/metal.mjs'
Object.assign(finish,{
  midnight:[0x202d36,57,139,11,187],  carbon:[0x162226,78,151,6,152],
  petrol:[0x1c4b54,91,110,11,194],   scarab:[0x237277,71,104,11,191],
  claret:[0x993d28,58,120,11,203],    fuse:[0xf58632,24,104,0,211,71],
  honey:[0xfed78a,23,111,0,216,103], copperleaf:[0xc27c4c,157,128,10,221],
  rimGold:[0xd6ad6a,177,118,10,219], goldInk:[0xdaaf71,140,117,10,215],
  burnt:[0x5f3925,33,156,1,173],     graphite:[0x3a3939,109,134,6,183],
  lapis:[0x192c40,36,135,11,195],    charcoal:[0x1c1e27,41,163,1,179],
  peacock:[0x2b6866,45,124,11,188], wax:[0x962e29,8,132,11,210],
  vellum:[0xd9b380,0,176,0,198],     trace:[0xedc987,66,147,11,208],
  blackwood:[0x392622,14,157,1,192], wenge:[0x46312c,18,143,1,191],
})
export function beam(c,a,b,v,w,d,k,fillet=.006){
 const u=b.clone().sub(a),s=u.length()
 u.normalize()
 const normal=v.clone().addScaledVector(u,-u.dot(v)).normalize()
 c.block(a.clone().lerp(b,.5),u,normal,s,w,d,k,Math.min(fillet,w*.38,d*.38))
}
export function flange(c,o,n,R,depth,key='satin',lip='rimGold',segments=28,width=.062){
 const r=Math.max(.012,R-width)
 c.turn(o,n,[[-depth*.5,R-.009],[-depth*.5+.012,R],[depth*.25,R,lip],
     [depth*.5,R-.012],[depth*.5,r+.01],[depth*.5-.008,r,'carbon'],[-depth*.5,r]],key,segments,true)
}
export function pin(c,o,n,r=.024,m='rimGold'){
 c.turn(o,n,[[-r*.42,r],[r*.13,r],[r*.39,r*.79]],m,7)
}
export function bolts(c,o,n,R,k=8,size=.02,m='rimGold',start=0){
 const [u,v]=frame(n)
 ring(k,a=>pin(c,at(o,on(u,v,a+start),R),n,size,m))
}
export function curve(path,steps=16){
 return Array.from({length:steps+1},(_,k)=>{
   const t=k/steps,b=1-t
   return p().addScaledVector(path[0],b*b*b).addScaledVector(path[1],3*b*b*t)
      .addScaledVector(path[2],3*b*t*t).addScaledVector(path[3],t*t*t)
 })
}
export function rosette(c,o,n,R,m='rimGold',spokes=8,turn=0){
 const [u,v]=frame(n)
 ring(spokes,(a,i)=>{
   const axis=on(u,v,a+turn),wing=on(u,v,a+turn+Math.PI/2)
   const vtx=at(o,axis,R*(i%2?.62:1))
   const knee=at(o,axis,R*.22),mid=at(knee,n,R*.065),back=at(knee,n,-R*.021)
   const edge=[o,at(knee,wing,-R*.082),vtx,at(knee,wing,R*.082)]
   for(let j=0;j<4;j++){
     const a=edge[j],b=edge[(j+1)%4]
     c.face([a,b,mid],m,j<2?1:.74)
     c.face([b,a,back],m,.63)
   }
 })
 c.bow(o,n,R*.46,R*.021,m,24)
}
