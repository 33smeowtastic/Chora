import {at,on,tau} from '../street/metal.mjs'
import {rosette} from '../works/bench.mjs'
import {R,U,F,B,screw} from './lathe.mjs'

import {axle,radial} from './sector.mjs'

// A second graduated sector shares the original desk's pole. The arcs,
// cursor and the fine divisions all belong to the bench, even under a
// glancing inspection. No planar chart or supplementary light source.
function latitude(c){
  const span=.493
  const arc=(r,t,mat)=>{
    const row=Array.from({length:54},(_,i)=>radial((i*2/53-1)*span,r,1.0258))
    c.tube(row,t,mat,5)
  }
  for(const [r,t,k] of [[.831,.0013,'folioLine'],[.839,.00095,'folioPrint'],
    [.881,.0011,'folioLine'],[.892,.0013,'folioPrint'],[.941,.001,'folioPrint']])
    arc(r,t,k)
  for(let i=-32;i<=32;i++){
    const a=span*i/32
    const major=i%8===0,height=major?.035:i%4===0?.024:.014
    const t=on(R,F,a),n=on(F,R,-a)
    c.block(radial(a,.844+height*.5,1.026),t,n,major?.0042:.0022,height,.0017,
      major?'folioGold':'folioLine',.00042)
    if(major){
      const pivot=radial(a,.917,1.0256)
      c.turn(pivot,U,[[-.002,.009],[.001,.01,'folioGold'],[.003,.007]],'folioBrass',10)
    }
  }
  for(const s of [-1,1]){
    const a=.514*s
    const root=radial(a,.87,1.0262)
    const t=on(R,F,a),n=on(F,R,-a)
    c.block(root,t,n,.032,.145,.007,'folioBronze',.002)
    c.block(at(root,U,.004),t,n,.019,.118,.005,'folioSteel',.001)
    for(const x of [-.044,.044])screw(c,at(at(root,n,x),U,.006),U,t,n,.007,'folioGold',s*.24)
  }
}

// A horizontal chart drum replaces the sealed wooden tube. The wheel,
// hand-divided brass rims and the inked brass meridian share the same
// section and palette as the azimuth plate. The arbors sit in paired shoes.
function drum(c){
  const p=B(axle,-1.872,1.149),q=x=>at(p,R,x)
  c.turn(p,R,[[-.294,.028,'folioRack'],[-.249,.031,'folioBrass'],
    [-.244,.068,'folioSteel'],[-.212,.076,'folioGold'],[-.205,.074,'folioDial'],
    [.205,.074,'folioGold'],[.212,.076,'folioSteel'],[.244,.068,'folioBrass'],
    [.249,.031,'folioRack'],[.294,.028]],'folioSteel',48)
  for(const s of [-1,1]){
    const bearing=q(.226*s)
    c.turn(bearing,R,[[-.028,.071],[-.024,.08,'folioGold'],[-.022,.084,'folioSteel'],
      [-.016,.086,'folioBrass'],[-.012,.088,'folioRing'],[.009,.088,'folioEdge'],
      [.013,.087,'folioRack'],[.019,.085,'folioGold'],[.022,.084,'folioSteel'],
      [.026,.078],[.028,.068]],'folioBrass',40)
    for(let i=0;i<30;i++){
      const a=tau*i/30,n=on(F,U,a),t=R.clone().cross(n)
      c.block(at(bearing,n,.0877),R,t,i%5?.009:.016,i%5?.0027:.004,.002,
        i%5?'folioLine':'folioGold',.0004)
    }
    const h=q(.269*s)
    c.block(at(h,U,-.111),R,F,.059,.169,.025,'folioRack',.005)
    c.block(at(h,U,-.099),R,F,.052,.147,.009,'folioBrass',.003)
    for(const sign of [-1,1]){
      const a=at(at(h,U,-.097),F,sign*.051)
      c.tube([a,at(at(h,U,-.066),F,sign*.036),at(at(h,U,-.03),F,sign*.018)],
        [.018,.014,.016],'folioSteel',10)
      screw(c,at(at(h,U,-.094),F,sign*.064),U,R,F,.005,'folioGold',sign)
    }
    const out=R.clone().multiplyScalar(s)
    c.turn(h,out,[[-.013,.033],[-.011,.044,'folioEdge'],[-.005,.046,'folioSteel'],
      [.008,.046,'folioBrass'],[.014,.042],[.019,.032,'folioGold'],[.027,.028],
      [.031,.022]],'folioBronze',28)
    screw(c,at(h,out,.031),out,U,F,.012,'folioSteel',.246*s)
    for(const x of [.148,.194])c.bow(q(s*x),R,.074,.0014,'folioBrass',40)
  }
  // Declination grid and two inclined ecliptics wrap the cylinder.
  for(const x of [-.11,-.055,0,.055,.11])c.bow(q(x),R,.074,.00083,'folioPrint',40)
  for(let i=0;i<12;i++){
    const n=on(F,U,tau*i/12)
    c.tube([at(q(-.193),n,.074),at(q(.193),n,.074)],.0009,'folioPrint',5)
  }
  for(const side of [-1,1]){
    const points=Array.from({length:48},(_,i)=>{
      const a=(i+.23)*tau/48
      return at(q(.138*Math.sin(a*side+.415)),on(F,U,a),.0743)
    })
    c.tube(points,.00155,side<0?'folioLine':'folioGold',6,true)
    for(let j=0;j<6;j++){
      const a=(j*8+.23)*tau/48
      c.turn(points[j*8],on(F,U,a),[[-.0025,.004],[.002,.005],[.003,.003]],'folioGold',8)
    }
  }
}
function letters(c) {
  const x=.866,y=-1.741
  const base=1.0255
  for(let i=0;i<6;i++){
    const dx=.0044*Math.cos(i),dy=.0055*Math.sin(3.6*i)
    c.flat(x+dx,y+dy,base+.0035+i*.0073,.34,.214,.0073,i%3?'folioWick':'folioPaper',.002)
  }
  const a=B(x-.162,y-.097,base+.045),b=B(x+.168,y-.097,base+.045)
  const lip=B(x+.004,y+.035,base+.045)
  const a1=at(a,U,.002),b1=at(b,U,.002),lip1=at(lip,U,.002)
  c.face([a1,lip1,b1],'folioPaper')
  c.face([b,lip,a],'folioPaper')
  for(const poly of [[a,a1,b1,b],[b,b1,lip1,lip],[lip,lip1,a1,a]])c.face(poly,'folioPaper',.71)
  const seal=B(x+.001,y+.026,base+.047)
  c.turn(seal,U,[[-.002,.025],[.002,.034],[.006,.036],[.009,.031],
    [.008,.024],[.005,.022]],'folioWax',22)
  rosette(c,at(seal,U,.006),U,.018,'folioBrass',8,.27)
  // A turned pear-wood seal handle with a flat ferrule and gentle neck.
  const p=B(.626,-1.763,base)
  c.turn(p,U,[[0,.055],[.005,.061,'folioBrass'],[.012,.061,'folioBronze'],
    [.021,.058,'folioGold'],[.024,.054,'folioRack'],[.028,.043],
    [.041,.038,'folioBrass'],[.048,.036,'folioStile'],[.054,.031],
    [.073,.024],[.098,.021],[.12,.025],[.137,.033],[.148,.044],
    [.162,.046],[.176,.043],[.183,.036,'folioBronze'],[.188,.026],
    [.191,.013]],'folioHeart',24)
  c.bow(at(p,U,.054),U,.031,.002,'folioGold',20)
  screw(c,at(p,U,.192),U,R,F,.009,'folioBrass',.127)
}
export function instruments(c){
  latitude(c)
  drum(c)
  letters(c)
}
