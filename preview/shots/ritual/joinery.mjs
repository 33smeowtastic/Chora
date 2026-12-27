// Local right/up/front axes let a vaulted window turn with gravity on
// the upper wall or sit upright under a gable. Solid backs and reveals
// are part of the geometry, so the apertures also work in free flight.
import {at,on,finish} from '../street/metal.mjs'
import '../works/bench.mjs'
Object.assign(finish,{
  teaLight:[0xffb55f,18,123,0,208,51],
  parchment:[0xffdb9f,15,122,0,220,44],
  heliotrope:[0xe8ac6d,19,118,0,192,35],
  honeycomb:[0xd99242,13,122,0,191,32],
  midnightBlue:[0x375364,26,129,0,182,22],
  saltGlass:[0x81bfc6,26,114,0,208,37],
  wellGlass:[0x42667b,24,108,0,199,29],
  umber:[0x59352b,21,137,1,176],
  amberFlint:[0xf4ad61,22, 92,0,219,72],
  reflectedSky:[0x378394,38,112,11,197,13],
  beatenGold:[0xd69b50,130,125,10,214,13],
})

export function panel(c,o,u,v){
  const n=u.clone().cross(v)
  const q=(x,y,z=0)=>at(at(at(o,u,x),v,y),n,z)
  // Shallow rebated mouldings and small leading strips are rectangular
  // in section. Reserve the turned and chamfered profiles for the shells.
  function slab(x,y,z,w,h,d,key,b=0){
    if(b)return c.block(q(x,y,z),u,v,w,h,d,key,Math.min(b,.31*w,.31*h,.31*d))
    const a=w*.5,t=h*.5,e=d*.5
    const row=depth=>[q(x-a,y-t,depth),q(x+a,y-t,depth),q(x+a,y+t,depth),q(x-a,y+t,depth)]
    const f=row(z+e),r=row(z-e)
    c.face(f,key)
    for(let j=0;j<4;j++){
      const k=(j+1)%4
      c.face([r[j],r[k],f[k],f[j]],key,j===0?.71:.91)
    }
    c.face(r.reverse(),key,.74)
  }

  // An arc with rectangular cross-section. Curved glass may be lit one
  // section at a time. Avoid degenerate poles in the fanlight centre.
  function arc(x,y,z,r0,r1,d,start,end,N,key){
    const O=q(x,y,z)
    let last
    for(let i=0;i<=N;i++){
      const a=start+(end-start)*i/N,t=on(u,v,a)
      const row=[[-d/2,r0],[-d/2,r1],[d/2,r1],[d/2,r0]].map(([h,r])=>at(at(O,t,r),n,h))
      const m=typeof key==='function'?key(i?i-1:0):key
      if(!i)c.face(row,m,.84)
      else{
        for(let j=0;j<4;j++){
          const k=(j+1)%4
          c.face([last[j],row[j],row[k],last[k]],m,j===2?1:.83)
        }
        if(i===N)c.face(row.slice().reverse(),m,.81)
      }
      last=row
    }
  }
  return {n,q,u,v,slab,arc}
}
