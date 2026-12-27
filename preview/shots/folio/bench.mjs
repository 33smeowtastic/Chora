import {at,on,tau} from '../street/metal.mjs'
import {casework} from './sector.mjs'
import {B,U,F,R,mill,screw} from './lathe.mjs'
import {instruments} from './folios.mjs'

export function deck(world,room){
  const c=mill(world,room,'造物集 · 企口踏板与地脚铜圈',B(),true,9,3)
  // Preserve the sill, measured board joints and the foot height of E4.
  for(let i=0;i<12;i++){
    const x=-1.456+i*.285
    c.flat(x,-1.064,-.049,.281,3.232,.0932,i%3?'folioFloor':'folioHeart',.0057)
    for(const side of [-1,1]){
      c.flat(x+side*.136,-1.064,-.042,.011,3.228,.047,'folioStile',.003)
      for(const t of [.383,-1.456]){
        const p=B(x+side*.086,t,-.003)
        screw(c,p,U,F,R,.0075,'folioRing',i*.88+side*.567)
      }
    }
  }
  const axis=B(.161,-.845,-.0024)
  c.turn(axis,U,[[-.003,.486],[.002,.486,'folioBronze'],[.004,.49],
    [.004,.505,'folioGold'],[.003,.506,'folioRack'],[.003,.52,'folioBrass'],
    [.001,.524],[-.003,.524]],'folioRing',88,true)
  for(let i=0;i<12;i++){
    const a=(i+.5)*tau/12
    screw(c,at(at(axis,on(F,R,a),.497),U,.0038),U,F,R,.0058,'folioNickel',a)
  }
  return c.emit()
}

function bindery(c) {
  c.panel(.551,-2.35,1.714,1.827,.083,1.39,'folioRack',.008)
  for(let j=0;j<=4;j++){
    const z=1.025+j*.346
    c.panel(.551,-2.168,z,1.896,.316,.037,'folioRing',.009)
    c.panel(.551,-2.009,z,1.91,.022,.025,'folioSteel',.005)
    c.panel(.551,-1.998,z-.006,1.906,.007,.005,'folioBrass',.001)
  }
  for(let i=0;i<=4;i++){
    const x=.551+(i-2)*1.823/4
    c.panel(x,-2.17,1.715,.036,.316,1.386,'folioStile',.006)
    c.panel(x,-2.012,1.715,.033,.019,1.39,'folioSteel',.005)
    for(let j=0;j<5;j++){
      const z=1.025+j*.346
      c.turn(B(x,-2.004,z),F,[[-.005,.011],[.009,.009]],'folioBrass',10)
    }
  }
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){
    const x=.551+(i-1.5)*.45575,z=1.044+j*.346
    if((i===1&&j===0)||(i*5+j*3)%7<3){
      c.panel(x,-2.139,z+.151,.406,.28,.292,'folioHeart',.008)
      c.panel(x,-2.002,z+.154,.372,.021,.258,'folioDial',.006)
      for(const s of [-1,1]){
        c.panel(x,-1.990,z+.154+s*.103,.324,.006,.004,'folioPrint',.001)
        c.panel(x+s*.162,-1.990,z+.154,.004,.006,.21,'folioPrint',.001)
      }
      c.turn(B(x,-1.992,z+.153),F,[[0,.043],[.006,.043,'folioGold'],
        [.009,.039,'folioSteel'],[.011,.022,'folioBrass'],[.021,.012],
        [.029,.020,'folioGold'],[.033,.016]],'folioBronze',16)
      continue
    }
    const count=1+(i+j*2)%3
    for(let k=0;k<count;k++){
      const q=B(x+(k-(count-1)*.5)*.091,-2.27,z+.046)
      const l=.287+.005*Math.sin(i*7+j*11+k)
      c.turn(q,F,[[0,.043],[l-.071,.043,'folioSteel'],[l-.046,.044],
        [l,.043,'folioWick'],[l+.003,.034,'folioStile'],[l,.015]],'folioWick',16)
    }
  }
}

export function cabinet(world,room){
  const c=mill(world,room,'造物集 · 星图柜与黄铜匣屉',B(),true,9,3)
  casework(c)
  bindery(c)
  instruments(c)
  return c.emit()
}
