// Metres. The two street axes share a masonry detail but not a gravity
// vector. These dimensions come from the installed reveals in wall packets
// 33690, 33754 and 33818. No detached masking plane or camera-facing trim.
import {p,cast,group,finish,X,Y,Z} from '../street/metal.mjs'
import {pin,rosette} from './bench.mjs'
import {shoulders} from './voussoirs.mjs'

Object.assign(finish,{
  pipestone:[0xd8cab3,5,147,41,187],
  shellstone:[0xb9b3a1,5,149,41,193],
})
const risers=[
  [22.599,23.50,'marine'],
  [27.7004,28.45,'claret'],
  [33.0994,33.9,'ink'],
  [38.2106,38.95,'lapis'],
  [43.2666,44,'peacock'],
]
const hands=[-1,1]
function mount(c,key){
  const o=c.emit()
  o.userData.frontage=key
  o.userData.nativeSource=true
  return o
}

function stile(world,root,[a,b,glaze],i){
  // The right door casing returns 166 mm into this pier, and the adjacent
  // beam, rail and its straps take another 215 mm at the far end.
  const left=a+.166,right=b-.215,w=right-left,mid=(left+right)*.5
  const origin=p(-15.5485,mid,0),pt=(u,v,k)=>p(k,u,v)
  const c=cast(world,root,'门柱 · 0'+(1+i)+' 釉陶与压边',origin,true,9,12)
  const slab=(z,height,depth,color,width=w,k=0)=>
    c.block(pt(0,z,k+depth/2),Y,Z,width,height,depth,color,Math.min(depth*.29,height*.22,.0083))
  // Low glazed dado set into the stone sill. A raised fillet picks up
  // the brass at the foot of the existing reveal, leaving plaster above.
  slab(2.786,.553,.036,'wenge',w,-.008)
  slab(2.793,.464,.017,glaze,w-.053,.025)
  slab(3.074,.077,.067,'pipestone',w+.008,-.005)
  slab(3.038,.019,.059,'satin',w,-.005)
  slab(5.492,.095,.043,'pipestone',w,-.009)
  for(const s of hands){
    const u=s*(w/2-.026)
    // Half-round beads are let into the surface, including their ends.
    c.tube([pt(u,2.532,.027),pt(u,3.041,.027)],.009,'satin',8)
    c.tube([pt(u,3.099,.001),pt(u,5.466,.001)],.017,'pipestone',10)
    c.tube([pt(u-s*.018,3.103,.001),pt(u-s*.018,5.456,.001)],.005,'satin',7)
    for(const z of [3.131,5.426])pin(c,pt(u,z,.016),X,.013,'copperleaf')
  }
  const o=pt(0,2.793,.042)
  c.turn(o,X,[[-.006,.088,'satin'],[.003,.09,'rimGold'],[.01,.081,'satin'],
    [.01,.073,'midnight'],[.007,.064]],glaze,22)
  rosette(c,pt(0,2.793,.049),X,.059,'rimGold',8,Math.PI/4*i)
  mount(c,'stile'+(i+1))
}

function observatory(world,root,lo,hi,i){
  // +X is the front, +Z runs along the horizontal sill, -Y is up.
  const w=hi-lo,origin=p(-14.405,58.901,(lo+hi)/2),pt=(u,v,k)=>p(k,-v,u)
  const up=p(0,-1,0)
  const c=cast(world,root,'星门 · 0'+(i+1)+' 象牙壁嵌条',origin,true,8,14)
  const slab=(u,v,k,a,b,d,color)=>
    c.block(pt(u,v,k),Z,up,a,b,d,color,Math.min(.0077,d*.284))
  // All lower mouldings have a backing in the pier. Nothing extends
  // into the orbit of the wheel, the lamps or the rail beyond its wall.
  slab(0,-.468,.009,w,.272,.034,'midnight')
  slab(0,-.468,.03,w-.072,.194,.012,'lapis')
  slab(0,-.346,.022,w+.004,.047,.058,'satin')
  slab(0,-.310,.024,w+.012,.046,.064,'shellstone')
  slab(0,-.592,.018,w,.029,.044,'satin')
  c.tube([pt(-w/2+.018,-.341,.049),pt(w/2-.018,-.341,.049)],.008,'rimGold',8)
  // Quarter-round mineral returns and recessed brass inlay.
  for(const s of hands){
    const u=s*(w*.5-.023)
    slab(u,.116,.009,.044,.823,.034,'shellstone')
    c.tube([pt(u,.117-.399,.022),pt(u,.117+.399,.022)],.008,'satin',8)
    for(const v of [-.241,.47])pin(c,pt(u,v,.028),X,.016,'rimGold')
    const dx=s*(w/2-.106)
    const mid=pt(dx,-.468,.035)
    c.turn(mid,X,[[-.007,.059,'satin'],[.004,.061,'rimGold'],
      [.011,.051,'satin'],[.014,.046]],'bronze',18)
    pin(c,pt(dx,-.468,.05),X,.021,'rimGold')
    c.tube([pt(s*.122,-.468,.035),pt(dx,-.468,.035)],.006,'satin',8)
  }
  const o=pt(0,-.468,.036)
  c.turn(o,X,[[-.008,.101,'satin'],[.001,.105,'rimGold'],[.008,.098,'satin'],
    [.008,.087,'midnight'],[.005,.078]],'lapis',32)
  rosette(c,pt(0,-.468,.041),X,.074,'goldInk',8)
  mount(c,'folio'+(i+1))
}
export function frontages(world,parent){
  const root=group(parent,'弦桥 · 门柱与星门')
  root.userData.nativeSource=true
  risers.forEach((r,i)=>stile(world,root,r,i))
  shoulders(world,root)
  ;[[3.47,5.485],[5.51,7.08],[11.052,12.624]]
    .forEach(([a,b],i)=>observatory(world,root,a,b,i))
  return root
}
