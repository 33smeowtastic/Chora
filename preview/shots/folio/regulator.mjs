// Oil-darkened pressure register on the original pneumatic mail junction.
// The steel barrel behind the register and vertical glass pipe are retained.
import {at,on,tau} from '../street/metal.mjs'
import {R,U,F,B,screw,mill} from './lathe.mjs'

function needle(c,o,angle,reach,width,key){
  const r=on(R,U,angle),w=on(R,U,angle+Math.PI/2)
  const tip=at(o,r,reach),tail=at(o,r,-.39*reach)
  const l=at(o,w,width),h=at(o,w,-width)
  const crown=at(o,F,.0045),back=at(o,F,-.0034)
  for(const [a,b] of [[tail,h],[h,tip],[tip,l],[l,tail]]){
    c.face([a,b,crown],key)
    c.face([b,a,back],'folioRing')
  }
}
// Keep the plaster return and the two receiver posts. Between the post
// and the west jamb, stepped stiles enclose a narrow blue fabric panel.
// Its rail meets the adjacent writing board at 1.025 m above the sill.
function housing(c){
  const x=-1.311
  c.panel(x,-2.340,1.476,.370,.045,2.953,'folioStile',.005)
  c.panel(-.454,-2.337,1.476,.092,.049,2.953,'folioStile',.005)
  c.panel(-.810,-2.337,2.368,.616,.049,1.179,'folioStile',.005)
  for(const z of [.119,1.025,1.81,2.816]){
    const span=z>1.8
    c.panel(span?-.951:x,-2.292,z,span?1.092:.373,.061,.071,'folioHeart',.006)
    c.panel(span?-.951:x,-2.261,z-.012,span?1.089:.370,.008,.007,'folioBrass',.002)
  }
  for(const [z,h] of [[.572,.827],[1.4175,.706],[2.313,.927]]){
    c.panel(x,-2.308,z,.292,.028,h,'folioHeart',.006)
    c.panel(x,-2.297,z,.257,.018,h-.042,'folioRack',.005)
    c.panel(x,-2.286,z,.233,.012,h-.068,'folioBlue',.004)
    for(const side of [-1,1]){
      c.panel(x+side*.164,-2.291,z,.044,.062,h+.01,'folioHeart',.006)
      c.panel(x+side*.132,-2.286,z,.007,.021,h-.01,'folioBrass',.0015)
      for(const end of [-1,1])
        screw(c,B(x+side*.164,-2.260,z+end*(h*.5-.045)),F,R,U,.0063,'folioBronze',z+side)
    }
  }
  for(const x of [-.454,-1.161])c.panel(x,-2.305,1.437,.015,.025,2.749,'folioBronze',.003)
}
export function regulator(world,room){
  const c=mill(world,room,'造物集 · 余压表与游丝',B(),true,8,5)
  housing(c)
  const o=B(-.812,-1.678,.918),f=h=>at(o,F,h)
  // Two stepped barrel seats. The exposed front is worked from a single
  // bronze section, with a lip on each side of the tension band.
  c.turn(o,F,[[-.319,.246],[-.296,.265,'folioBrass'],[-.285,.268],
    [-.277,.263,'folioSteel'],[-.255,.258],[-.089,.258,'folioBronze'],
    [-.075,.262],[-.062,.263,'folioBrass'],[-.058,.26,'folioRing'],
    [-.048,.258],[-.043,.266,'folioBrass'],[-.033,.27,'folioSteel'],
    [.003,.27,'folioBrass'],[.016,.267],[.024,.261,'folioRing'],
    [.026,.252,'folioBronze'],[.037,.247],[.041,.215,'folioGold'],[.047,.209],
    [.046,.197,'folioSteel'],[.067,.185,'folioBronze'],[.074,.176],
    [.054,.163]],'folioRack',56)
  for(const [offset,r] of [[-.243,.258],[-.101,.258],[-.027,.27],[.028,.254],[.044,.219]]){
    c.bow(f(offset),F,r,.0027,'folioGold',56)
  }
  for(let i=0;i<10;i++){
    const a=tau*(i+.5)/10,per=on(R,U,a),p=at(f(.041),per,.231)
    c.turn(p,F,[[-.005,.016],[.001,.016],[.003,.014]],'folioRing',12)
    screw(c,at(p,F,.004),F,R,U,.0107,'folioNickel',a*.57)
  }
  for(let j=0;j<24;j++){
    const a=tau*j/24,u=on(R,U,a)
    c.tube([at(f(-.237),u,.258),at(f(-.105),u,.258)],.0036,'folioBronze',5)
  }
  // Recessed, clear-coated dark enamel. Its retention ring and the stop
  // screws stand above all sixty divisions. No decal or floating sprite.
  c.turn(f(.061),F,[[-.019,.197,'folioSteel'],[.011,.192,'folioGold'],[.018,.184],
    [.019,.175,'folioRing'],[.016,.169,'folioBrass'],[.008,.166],
    [-.008,.165,'folioSteel'],[-.009,.18]],'folioBronze',56,true)
  c.turn(f(.064),F,[[-.007,.17,'folioRack'],[.002,.166]],'folioDial',56)
  for(const r of [.158,.128,.119,.073]){
    c.bow(f(.067),F,r,.00165,r===.119?'folioNickel':'folioBrass',52)
  }
  const tick=(centre,a,r,w,h,key)=>{
    const v=on(R,U,a),side=on(R,U,a+Math.PI/2)
    c.block(at(centre,v,r),v,side,h,w,.0024,key,.0004)
  }
  for(let i=0;i<60;i++){
    const a=tau*i/60,major=i%5===0
    tick(f(.0674),a,major?.143:.148,major?.0051:.0024,major?.024:.013,major?'folioGold':'folioNickel')
    if(major){
      const u=on(R,U,a)
      c.turn(at(f(.0676),u,.106),F,[[-.001,.007],[.0014,.006]],'folioGold',9)
    }
  }
  const m=at(f(.068),U,-.075)
  c.turn(m,F,[[-.002,.042,'folioBrass'],[.002,.042,'folioGold'],[.003,.037]],'folioSteel',28)
  c.bow(at(m,F,.003),F,.036,.0014,'folioGold',24)
  for(let i=0;i<12;i++)tick(at(m,F,.003),i*tau/12,.029,.0017,i%3?.006:.011,'folioNickel')
  needle(c,at(m,F,.008),2.36,.032,.0025,'folioGold')
  const pivot=f(.077)
  needle(c,pivot,.967,.149,.0085,'folioGold')
  c.turn(pivot,F,[[-.006,.017],[.001,.02,'folioBrass'],[.005,.019,'folioGold'],[.008,.013]],'folioRing',22)
  screw(c,at(pivot,F,.01),F,R,U,.009,'folioSteel',.87)
  // Short feed stock is clamped against the original receiver foot.
  const leg=B(-.812,-1.862,.14)
  c.turn(leg,U,[[.059,.14,'folioRing'],[.109,.131,'folioBrass'],[.123,.117],
    [.137,.094,'folioSteel'],[.481,.094,'folioBrass'],[.501,.128],[.568,.127]],'folioBronze',26)
  for(const h of [.151,.416,.439])c.bow(at(leg,U,h),U,.094,.005,'folioBrass',24)
  return c.emit()
}
