import {p,X,Y,Z,at,on,ring,cast,finish} from '../street/metal.mjs'
import {curve} from '../works/bench.mjs'

export const U=p(0,-1,0),F=X,R=Z,B=(x=0,y=0,z=0)=>p(y,-z,x)
Object.assign(finish,{
  folioHeart: [0x4a382e,  7,132, 1,191],
  folioStile: [0x302725, 11,150, 1,178],
  folioLath:  [0x644d3c, 13,135, 1,208],
  folioFloor: [0x775c47,  6,162, 1,195],
  // Linear base, metal and roughness from the desk's actual stock.
  // Packed to the city's 8-bit attribute format. See packet/room/verify.mjs.
  folioNickel:[0xd2d8db,250, 31,10,217], // E4 19
  folioGold:  [0xdcbb90,245, 69,10,230], // 2
  folioBrass: [0xbb8f5e,232, 69,10,222], // 1
  folioBronze:[0x764f35,235, 93,10,197], // 0
  folioRing:  [0x373432,175, 93,10,158], // 3
  folioRack:  [0x3d4046,231, 69, 6,184], // 4
  folioDial:  [0x1d2832, 87, 73,11,217], // 11
  folioLine:  [0xd39f64,176, 93,10,221], // 5
  folioPrint: [0x855e3d,150, 93,10,186], // 6
  folioEdge:  [0xe4b57d,240, 46,10,230], // 10
  folioZero:  [0x1d1a1a, 41, 93,11,149], // 7
  folioWick:  [0xada183,  6,152,12,197],
  folioBond:  [0xd3b788,  2,193,12,194],
  folioPaper: [0xcdab7a,  3,208,12,183],
  folioHide:  [0x523036,  2,162,12,173],
  folioInk:   [0x23212a,  6,146,12,175],
  folioBlue:  [0x30425a, 19,165,12,184],
  folioSteel: [0x424d52,240, 54,10,217],
  folioWax:   [0x862737, 36,129,11,206]
})
// A measured round-over must stop before opposing shoulders touch.
export function mill(...args) {
  const c=cast(...args),block=c.block
  c.block=(o,x,y,w,h,d,key,b=.006)=>{
    if(!(w>0&&h>0&&d>0))throw Error('Bad orrery mortise')
    block(o,x,y,w,h,d,key,Math.min(b,w*.263,h*.263,d*.416))
  }
  c.panel=(x,y,z,w,d,h,key,b)=>c.block(B(x,y,z),R,U,w,h,d,key,b)
  c.flat=(x,y,z,w,d,h,key,b)=>c.block(B(x,y,z),R,F,w,d,h,key,b)
  return c
}

export function screw(c,o,n,u,v,r,m='folioNickel',angle=.15){
  const first=on(u,v,angle),second=on(u,v,angle+Math.PI/2)
  c.turn(o,n,[[-.38*r,r],[.073*r,r],[.256*r,.79*r]],m,10)
  c.block(at(o,n,.263*r),first,second,1.09*r,.165*r,.048*r,'folioRing',.00008)
}

export function grip(c,point,x,n,a,up,side) {
  // Short spindle seated in the original mortise, with an ebonised grip.
  // Counterbored screw heads are deliberately darker than the raised lip.
  const o=point(x,.976,.055)
  c.block(o,a,up,.073,.401,.021,'folioRack',.006)
  c.block(at(o,n,.008),a,up,.059,.373,.014,'folioBronze',.004)
  for(const hand of [-1,1]) {
    c.block(point(x+hand*.023,.976,.069),a,up,.0026,.274,.003,'folioBrass',.0006)
    c.block(point(x+hand*.011,.976,.070),a,up,.004,.148,.003,'folioRing',.001)
  }
  for(const z of [.832,1.119]) {
    const p=point(x,z,.060)
    c.turn(p,n,[[-.014,.052],[.002,.056,'folioBrass'],[.006,.056],[.011,.052,'folioRing'],
      [.012,.044,'folioGold'],[.015,.043],[.017,.039,'folioSteel'],[.018,.033],
      [.021,.029,'folioBrass'],[.028,.025],[.047,.022,'folioGold'],[.051,.029],
      [.055,.031,'folioBronze'],[.076,.031,'folioBrass'],[.083,.026],
      [.087,.018,'folioRing'],[.088,.012]],'folioBronze',32)
    for(let i=0;i<4;i++){
      const w=on(a,up,.787+i*1.570796)
      screw(c,at(at(p,w,.047),n,.010),n,a,up,.0043,'folioNickel',side*(i+.36))
    }
    c.bow(at(p,n,.019),n,.033,.0018,'folioGold',24)
    screw(c,at(p,n,.087),n,a,up,.011,'folioBrass',.41)
  }
  const shaft=point(x,.975,.123)
  c.turn(shaft,up,[[-.137,.019,'folioBronze'],[-.112,.026,'folioGold'],
    [-.107,.026,'folioRack'],[-.103,.023,'folioBrass'],[-.096,.024],[-.091,.022],
    [-.084,.022],[-.068,.023],[.067,.023],[.084,.022,'folioBrass'],[.093,.023],
    [.097,.024,'folioRack'],[.104,.024,'folioGold'],[.111,.026],[.115,.026],
    [.139,.02]],'folioStile',28)
  for(const sign of [-1,1]){
    for(const step of [.077,.083])c.bow(at(shaft,up,sign*step),up,.0221,.0011,'folioBrass',20)
  }
  for(const s of [-1,1]){
    const a0=point(x+s*.020,.965,.068)
    c.tube(curve([a0,at(a0,up,.007),point(x+s*.014,1.,.070),point(x,1.022,.069)],5),
      .0014,'folioGold',5)
  }
}
