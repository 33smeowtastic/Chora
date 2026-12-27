// West repair bay. Match the two original driven wheels and the independently
// articulated bronze owl. These dimensions stay in the Quay's local grid.
import {p,X,Y,Z,at,tau,on,cast} from '../street/metal.mjs'
import {arc,bend,bolt,pin,sides,sweep} from './lathe.mjs'

const origin=p(-37.93,11.40,-1.16),right=X.clone().negate()
const q=(x,y,z)=>p(-x,y,z)
// Desk angles follow the ledger, not the facade. The bird remains upright.
const side=p(-.83,.56).normalize(),across=Z.clone().cross(side)
const top=at(p(.296,.11,.967),side,.528)
const desk=(u,v,z)=>at(top,across,u).addScaledVector(side,v).addScaledVector(Z,z)
const shift=-.092,front=.018,lift=.093
const change=at(p(0,0,lift),across,shift).addScaledVector(side,front)
export const perch=Object.freeze({scale:1.54,offset:[change.x,change.y,change.z]})

function lectern(h){
  // Extend the top under both claws, clear of the paper. Two struts return
  // the cantilever load to the existing forward pair of legs.
  const seat=desk(-.335+shift,-.037+front,0)
  h.block(desk(-.52,0,-.034),across,side,.159,.445,.077,'oak',.013)
  for(const s of sides){
    const leg=desk(-.37,s*.145,-.353)
    const edge=desk(-.574,s*.145,-.066)
    h.tube(bend(leg,at(leg,across,-.185),at(edge,Z,-.188),edge,9),.023,'iron',8)
    h.block(leg,across,side,.11,.107,.075,'satin',.01)
    bolt(h,at(leg,across,-.054),across.clone().negate(),.023)
    h.block(desk(-.07,s*.218,-.051),across,side,1.034,.041,.057,'bronze',.009)
    h.block(desk(-.07,s*.18,-.121),across,side,.877,.058,.115,'iron',.013)
    for(const u of [-.37,.37]){
      h.turn(desk(u,s*.145,-.822),Z,[[-.134,.081],[-.076,.079],[-.054,.064],[.054,.061]],'iron',10)
      pin(h,desk(u,s*.209,-.119),side.clone().multiplyScalar(s),.024)
    }
  }
  h.turn(seat,Z,[[-.013,.187,'iron'],[.013,.198,'brass'],[.023,.195,'bronze'],
    [.034,.17,'iron'],[.054,.165,'satin'],[.068,.192,'brass'],
    [.083,.192,'iron'],[lift,.18]],'iron',26)
  for(let i=0;i<12;i++){
    const n=on(X,Y,tau*i/12)
    pin(h,at(at(seat,Z,.044),n,.167),n,.011,'bronze',6)
  }
}

function bearing(h,x,z,r){
  const center=q(x,.48,z)
  const hub=at(center,Y,.192)
  const dia=r>.6?.214:.161
  // Outside the 166.14 mm rotating envelope. An open centre leaves the
  // historical six-sided axle cap visible through the journal.
  h.turn(hub,Y,[[-.009,dia*.92,'iron'],[.003,dia,'bronze'],[.042,dia,'satin'],
    [.064,dia*.94,'iron'],[.066,.126,'brass'],[.025,.105,'iron'],[-.008,.098]],'iron',18,true)
  for(let i=0;i<6;i++){
    const n=on(right,Z,i*tau/6)
    pin(h,at(at(hub,Y,.065),n,(dia+.12)*.49),Y,r>.6?.021:.013,'brass')
  }
  bolt(h,at(hub,Y,.084),Y,.06,'satin')
  // A rolled shroud sits just outside the teeth, on fixed brackets.
  // Leave the meshing quadrant open so the two wheels can be read.
  const large=r>.6
  const a=large?.235:-.567,b=large?2.907:1.816
  const hood=at(center,Y,.012),rim=r+.107
  arc(h,hood,right,Z,rim,a,b,.039,.197,'iron',large?30:20)
  arc(h,at(hood,Y,.203),right,Z,rim,a,b,.041,.016,'satin',large?30:20)
  const atR=(angle,r,y)=>at(at(hood,on(right,Z,angle),r),Y,y)
  const points=sweep(large?30:20,t=>atR(a+(b-a)*t,rim+.032,.218))
  h.tube(points,.012,'brass',7)
  const count=large?7:4
  for(let i=0;i<=count;i++){
    const t=a+(b-a)*i/count
    bolt(h,atR(t,rim-.005,.219),Y,.025)
  }
  for(const t of [a+.084,b-.084]){
    const n=on(right,Z,t)
    const c=atR(t,rim,-.472)
    h.turn(c,Y,[[-.8,.057],[-.648,.041],[.302,.041],[.338,.063]],'iron',9)
    h.turn(c,Y,[[-.806,.088],[-.732,.088],[-.706,.052]],'bronze',10)
    h.tube([at(c,Y,-.677),at(at(c,n,-.109),Y,-.795)],.026,'satin',8)
  }
}

function gearbox(h){
  bearing(h,2.636,1.824,.942)
  bearing(h,2.636+.8*1.416,1.824-.6*1.416,.471)
  // Exposed oil reservoir under the drive. Its tubes run behind both
  // wheels, returning into the existing support plinth.
  h.block(q(2.636,.112,.273),right,Z,1.506,.39,.116,'iron',.031)
  for(const s of sides){
    const x=2.636+s*.367
    h.block(q(x,.166,.273),right,Z,.656,.291,.061,'satin',.019)
    h.block(q(x,.195,.273),right,Z,.574,.222,.042,'marine',.014)
    for(let i=0;i<3;i++)h.block(q(x,.221,.202+.067*i),right,Z,.398,.03,.038,'iron',.006)
    for(const d of sides)pin(h,q(x+.259*d,.216,.273),Y,.023)
  }
  const x=4.005,y=-.207
  h.turn(q(x,y,1.827),Z,[[-.253,.061,'bronze'],[-.191,.135,'iron'],
    [-.13,.138,'ochre'],[.155,.138,'bronze'],[.189,.135,'satin'],
    [.221,.088,'iron'],[.253,.065]],'bronze',14)
  h.block(q(x,-.478,1.841),right,Z,.159,.176,.45,'iron',.024)
  h.tube(bend(q(x,y,2.056),q(x,y,2.756),q(2.64,y,2.763),q(2.64,y,1.854),16),.027,'bronze',8)
  h.tube(bend(q(x,y,1.582),q(x,y,1.411),q(3.769,y,1.453),q(3.769,y,.98),8),.023,'satin',8)
  for(let i=0;i<3;i++)h.turn(q(x,y,1.761+.083*i),Z,[[0,.141],[.025,.141]],'iron',12)
}

function portals(h){
  // Socketed oak pilasters and copper knees across the three open bays.
  // Keep the live travel pointer and the glass of the backboard clear.
  for(const x of [-4.56,-1.52,1.52,4.56]){
    h.block(q(x,.167,1.529),right,Z,.15,2.28,.058,'oak',.019)
    for(const z of [.45,.673,2.55]){
      const w=z===.673?.244:.27
      h.block(q(x,.071,z),right,Y,w,.285,.103,'iron',.015)
      h.block(q(x,.209,z),right,Z,w-.014,.068,.034,'satin',.007)
      bolt(h,q(x,.224,z),Y,.033)
    }
    h.block(q(x,.199,1.581),right,Z,.054,1.668,.023,'soil',.006)
    h.tube([q(x,.211,.752),q(x,.211,2.398)],.012,'bronze',7)
    for(const s of sides){
      if(Math.abs(x+s)>4.56)continue
      const run=(u,z)=>q(x+s*u,.192,z)
      h.tube(bend(run(.055,2.523),run(.361,2.582),run(.354,3.249),run(.98,3.363),12),
             .038,'bronze',9)
      h.tube(bend(run(.089,2.678),run(.273,2.888),run(.43,3.13),run(.612,3.275),7),
             .018,'iron',7)
    }
  }
  const lintel=q(0,1.065,3.456)
  h.block(lintel,right,Z,9.532,.105,.049,'oak',.012)
  for(let i=-4;i<=4;i++){
    const x=i*1.105
    h.block(q(x,1.111,3.472),right,Z,.119,.184,.054,'iron',.01)
    pin(h,q(x,1.138,3.47),Y,.034,'bronze')
  }
  // Counter, shallow service drawers and extended cable spool in the
  // otherwise empty parcel bay. Kept above and behind the existing crates.
  h.block(q(-3.04,-.489,1.464),right,Y,2.704,.582,.131,'oak',.019)
  for(const x of [-4.14,-1.94]){
    h.tube(bend(q(x,-.66,1.039),q(x,-.585,1.227),q(x,-.244,1.194),
                q(x,-.239,1.433),8),.029,'iron',8)
  }
  for(let i=0;i<3;i++){
    const x=-3.069+.41*i
    for(let j=0;j<2;j++){
      const z=1.645+.228*j
      h.block(q(x,-.51,z),right,Y,.404,.466,.226,'soil',.011)
      h.block(q(x,-.269,z),right,Z,.375,.192,.052,'oak',.012)
      h.block(q(x,-.238,z),right,Z,.144,.077,.024,'iron',.007)
      pin(h,q(x,-.205,z),Y,.034,'brass')
    }
  }
  const reel=q(-3.788,-.48,1.852)
  h.turn(reel,Y,[[-.232,.287,'satin'],[-.199,.316,'bronze'],[-.15,.316,'iron'],
    [-.148,.219,'satin'],[.148,.219,'iron'],[.15,.316,'bronze'],
    [.199,.316,'satin'],[.232,.287]],'oak',20)
  for(let j=-2;j<=2;j++)h.turn(at(reel,Y,.056*j),Y,[[-.028,.225],[0,.248],[.027,.225]],'satin',16)
  h.turn(reel,Y,[[.22,.105],[.265,.084],[.273,.064]],'bronze',12)
  bolt(h,at(reel,Y,.273),Y,.056,'iron')
}

export function installBench(world,owl){
  owl.scale.setScalar(perch.scale)
  owl.position.add(p(change.x,change.z,-change.y))
  const h=cast(world,world.lower,'西驿 · 铜鸮台座、护瓦与油路',origin,true,6,14)
  lectern(h)
  gearbox(h)
  portals(h)
  return h.emit()
}
