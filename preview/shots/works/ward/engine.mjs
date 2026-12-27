// Mill 20. All levels follow the native deck, blower axle and roof springs.
// The opening between the three houses is the view onto the actual engine.
import {group,cast,finish,p,at,on,tau,ring,X,Y,Z} from '../../street/metal.mjs'
import {installMeter} from './meter.mjs'
import {curve,flange,pin,bolts} from '../bench.mjs'

const site=p(26.7,4.7,0),foot=7.70358,blower=8.976979
const first=Math.atan2(.6307795644,-.7759620547)
const bay=a=>on(X,Y,first+a),tangent=a=>on(X,Y,first+a+tau/4)
const loc=(a,r,h,b=0)=>at(at(p(0,0,h),bay(a),r),tangent(a),b)
const level=z=>p(0,0,z)
const samples=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))
// Unique emission keys. The three runs have separate thermal inertia.
Object.assign(finish,{
 furnaceRed:[0x9d3021,65,125,11,188],
 flue:[0x2a4142,133,134,6,179],
 scale:[0x0c5459,104,106,11,174],
 heart:[0xe0631c,19,95,39,191,74],
 liquid:[0xff9c31,21,117,0,195,88],
 seam:[0xffdf85,27,87,0,210,99],
 vent:[0xed6729,12,124,0,181,48],
 porcelain:[0xd0caa9,17,91,11,219]
})

function boiler(c){
  // Cast firebox on the existing full-thickness stone floor. The bellmouth
  // below the luminous glass narrows to a removable firebrick throat.
  c.turn(p(),Z,[
   [foot-.033,1.228],[7.746,1.254,'bronze'],[7.804,1.24],[7.86,1.161],
   [7.96,1.11,'satin'],[8.021,1.11],[8.038,1.086,'scale'],[9.267,1.086],
   [9.307,1.124,'copperleaf'],[9.34,1.14],[9.409,1.129,'flue'],
   [9.52,1.047],[9.595,.976,'furnaceRed'],[9.685,.866,'copperleaf'],
   [9.713,.815,'flue'],[9.768,.787],[9.82,.787,'rimGold'],[9.86,.765],
   [9.958,.683],[10.018,.654,'scale'],[10.051,.646]
  ],'carbon',40)
  for(const z of [8.17,9.19])c.bow(level(z),Z,1.089,.022,'copperleaf',36)
  // The original ventilator is driven from inside. The common shaft stops
  // at the bearing face. The blades and rim still belong to the native drive.
  const fan=level(blower),n=bay(0)
  c.turn(fan,n,[[.994,.386],[1.201,.447,'satin'],[1.26,.58],
    [1.343,.755,'bronze'],[1.367,.799],[1.461,.799,'rimGold'],
    [1.48,.78],[1.481,.69],[1.49,.666,'carbon'],[1.492,.165,'brass'],
    [1.522,.144],[1.565,.139,'iron'],[1.572,.077],[1.682,.077]],'flue',32)
  c.bow(at(fan,n,1.49),n,.713,.0145,'brass',36)
  bolts(c,at(fan,n,1.482),n,.755,12,.023)
  ring(10,a=>{
    const d=on(tangent(0),Z,a),atBearing=at(fan,n,1.493)
    c.tube([at(atBearing,d,.151),at(atBearing,d,.672)],.017,'satin',6)
  })
  // Firebrick inspection doors on the other five faces. Recessed hot slots
  // are the only light at foot level. Handles sit on two lock bars.
  ring(6,(a,i)=>{
    if(!i)return
    const d=bay(a),u=tangent(a)
    const atBay=(r,z,x=0)=>loc(a,r,z,x)
    c.block(atBay(1.061,8.697),u,Z,.878,.965,.151,'flue',.029)
    c.block(atBay(1.154,8.72),u,Z,.771,.87,.086,'satin',.022)
    c.block(atBay(1.204,8.711),u,Z,.674,.768,.074,'carbon',.018)
    for(const sign of [-1,1]){
      c.turn(atBay(1.237,8.71,.33*sign),Z,[[-.433,.023],[-.395,.043],[-.316,.043,'bronze'],
          [-.307,.021],[.307,.021],[.316,.043],[.392,.043],[.425,.023]],'iron',8)
    }
    for(let j=0;j<4;j++){
      c.block(atBay(1.241,8.56+j*.102),u,Z,.463,.04,.02,'vent',.004)
      c.block(atBay(1.254,8.591+j*.102),u,Z,.501,.033,.044,'bronze',.006)
    }
    c.tube([atBay(1.216,8.4,-.14),atBay(1.315,8.4,-.14),atBay(1.343,8.4,-.117),
      atBay(1.343,8.4,.117),atBay(1.315,8.4,.14),atBay(1.216,8.4,.14)],.017,'rimGold',8)
    pin(c,atBay(1.247,9),d,.039,'brass')
  })
}

function springs(c){
  // Six cast piers carry the old copper roof through the new open lantern.
  // The original supply pipes and short wooden corbels stay on the outside.
  ring(6,a=>{
    const t=a+tau/12,n=bay(t),u=tangent(t),k=1.407
    const o=loc(t,k,0)
    c.turn(o,Z,[
      [7.555,.124],[7.748,.123,'bronze'],[7.786,.108,'flue'],
      [7.902,.079],[9.503,.079,'copperleaf'],[9.55,.099],[9.605,.099,'flue'],
      [9.697,.064,'scale'],[11.93,.064],[12.045,.092,'bronze'],
      [12.123,.103,'flue'],[12.194,.088],[12.576,.089],[12.69,.136,'bronze'],
      [12.74,.136,'carbon'],[12.966,.135]
    ],'carbon',12)
    c.tube([loc(t,1.466,9.62),loc(t,1.466,12.078)],.015,'brass',7)
    c.block(loc(t,1.374,7.675),u,n,.302,.343,.159,'satin',.026)
    c.block(loc(t,1.411,12.73),u,n,.282,.236,.133,'satin',.017)
    // A narrow transverse lintel and two skinned haunches, with a revealed
    // moulding on the outside. The valves are indexed to the old hexagon.
    const r=k*Math.cos(tau/12)
    c.block(loc(a,r,12.78),tangent(a),bay(a),k,.173,.238,'flue',.018)
    const path=h=>curve([loc(a,r+h,11.984,-.698),loc(a,r+h,12.523,-.65),
         loc(a,r+h,12.592,-.319),loc(a,r+h,12.696,0)],10)
    const arc=h=>{
      const half=path(h),normal=tangent(a)
      return [...half,...half.slice(0,-1).reverse().map(v=>v.clone().reflect(normal))]
    }
    c.tube(arc(0),.059,'scale',8)
    c.tube(arc(.053),.021,'rimGold',6)
    c.block(loc(a,r+.035,12.687),tangent(a),Z,.152,.266,.184,'bronze',.015)
    pin(c,loc(a,r+.133,12.677),bay(a),.046,'brass')
  })
  // Caps on the two existing blower returns under the north-east eaves.
  const a=-tau/4
  c.block(loc(a,1.593,10.286),tangent(a),Z,.562,.152,.268,'flue',.031)
  for(const side of [-1,1]){
    const b=side*.177
    c.turn(loc(a,1.676,10.34,b),Z,[[-.09,.063],[.015,.062],[.029,.049]],'bronze',10)
    pin(c,loc(a,1.736,10.285,b),bay(a),.038,'rimGold')
    c.block(loc(a,1.352,12.447,b),tangent(a),Z,.152,.12,.192,'satin',.014)
    pin(c,loc(a,1.45,12.447,b),bay(a),.033,'brass')
  }
  c.tube([loc(a,1.675,10.276),loc(a,1.416,10.276)],.073,'copperleaf',10)
  const collar=loc(a,1.407,10.28)
  c.turn(collar,Z,[[-.135,.081],[-.12,.105],[.117,.105],[.135,.08]],'satin',12)
  c.tube([loc(a,1.39,10.28),loc(a,1.286,10.28),loc(a,1.22,10.207),
         loc(a,1.221,9.62),loc(a,1.169,9.552),loc(a,.975,9.49)],.056,'bronze',10)
}

function heart(world,parent,c,move,pulse){
  // Pressurised vessel. A central amber meniscus, a pair of rising copper
  // helices and a winding ribbon of hot glass turn at different speeds.
  const make=(name,origin=level(11.12))=>cast(world,parent,'20 号 · '+name,origin,false,14,53)
  const bulb=make('炽芯')
  bulb.turn(p(),Z,[
    [-1.19,.244,'heart',.64],[-.882,.282,'heart',.86],[-.697,.376,'heart',1.0],
    [-.492,.472,'heart',1.13],[-.211,.527,'heart',1.22],[.008,.544,'heart',1.36],
    [.202,.536,'heart',1.3],[.429,.489,'heart',1.15],[.621,.397,'heart',1.05],
    [.802,.257,'heart',.9],[.956,.213,'heart',.71],[1.15,.213,'heart',.68]
  ],'heart',36)
  pulse(bulb.emit(),74,[9.3,2.79,.1],[4.4,5.58,.15],[1.9,9.3,1.4])
  const stream=make('回火玻璃'),liquid=make('螺旋火道')
  ring(2,phase=>{
    const sweep=offset=>samples(46,k=>{
      const r=.338+.322*Math.pow(Math.sin(k*Math.PI),1.43)
      return loc(phase+k*5.54+offset,r,-1.083+k*2.2)
    })
    liquid.tube(sweep(0),samples(46,k=>.038+.035*Math.sin(k*Math.PI)),'liquid',10)
    stream.tube(sweep(.326),.0265,'seam',7)
  })
  for(const [part,light,phase] of [[stream,99,1],[liquid,88,1.6]]){
    const obj=part.emit()
    pulse(obj,light,[11,2.79,phase],[5,5.58,phase*.5])
    move(obj,'rotation','y',0,-.93)
  }
  // Bearing races carry six open copper leaves. The facing edges describe
  // an iris, keeping a line of sight onto the core between successive pairs.
  const tulip=make('离心铸铜花瓣')
  for(const s of [-1,1]){
    flange(tulip,level(s*1.006),Z,.716,.094,'scale','rimGold',36,.224)
    tulip.bow(level(s*.959),Z,.552,.018,'copperleaf',32)
    ring(6,a=>{
      const start=a+(s>0?.35:0)
      const k=loc(start,.561,s*.969)
      const end=loc(start+.34,.848,s*.478)
      const t=curve([k,loc(start+.023,.704,s*.825),loc(start+.209,.817,s*.736),end],10)
      tulip.tube(t,samples(10,u=>.063-.035*u),'copperleaf',8)
      const line=curve([k,loc(start-.21,.801,s*.787),loc(start+.17,.854,s*.588),end],10)
      tulip.tube(line,.021,'brass',7)
      tulip.turn(end,Z,[[-.047,.043],[0,.077],[.047,.043]],'satin',8)
    })
    tulip.bow(level(s*.478),Z,.848,.029,'bronze',42)
    tulip.bow(level(s*.521),Z,.848,.013,'rimGold',42)
  }
  move(tulip.emit(),'rotation','y',0,.31)
  // The return bell and three stepped base mouldings close the full height
  // between the two shaft bearings and the underside of the copper cap.
  c.turn(p(),Z,[
    [12.144,.268,'copperleaf'],[12.204,.298],[12.214,.537,'scale'],
    [12.278,.59],[12.303,.73,'brass'],[12.337,.739,'carbon'],
    [12.386,.722],[12.434,.819,'furnaceRed'],[12.537,.933],
    [12.646,1.018,'flue'],[12.702,1.108],[12.876,1.108,'bronze'],[12.991,1.232]
  ],'flue',42)
  c.bow(level(12.369),Z,.731,.023,'satin',36)
  c.bow(level(12.651),Z,1.016,.028,'copperleaf',36)
  // The outer races run on two stationary thrust collars. The contact
  // faces are at 10.067 and 12.173 metres. The open centres clear the coil.
  c.turn(p(),Z,[[10.024,.603],[10.053,.61,'satin'],[10.067,.591],
    [10.067,.535],[10.051,.526],[10.024,.524]],'iron',36,true)
  c.turn(p(),Z,[[12.173,.583],[12.186,.595,'satin'],[12.241,.582],
    [12.24,.523],[12.19,.516],[12.173,.538]],'iron',36,true)
  // Common spindle. It sits inside the annular bearings and carries the
  // glass vessel at each end. Neither the decorative lip nor the inner
  // rim of the rotating race can strike the free helices.
  for(const z of [10.042,12.181])
    c.turn(level(z),Z,[[-.108,.252],[-.084,.274],[.093,.274],[.103,.265]],'satin',24)
}

function circuits(world,parent,c,move){
  // Three return pumps share a camshaft with the 0.93 rad/s exterior drive.
  // The polished rods telescope into both sleeves at either dead centre.
  ring(3,(phase,i)=>{
    const a=phase+tau/6,n=bay(a),u=tangent(a),r=1.136
    const path=(h,b=0,s=r)=>loc(a,s,h,b)
    const pipe=curve([path(9.47,0,.946),path(9.47,0,1.117),path(9.52),path(9.684)],8)
    c.tube(pipe,.089,'copperleaf',10)
    c.turn(path(0),Z,[[9.61,.103],[9.661,.144],[9.726,.144,'bronze'],[9.731,.133],
      [9.827,.121,'scale'],[10.057,.121,'satin'],[10.063,.138],[10.104,.138,'rimGold'],
      [10.115,.111],[10.162,.101,'carbon'],[10.167,.072]],'flue',14)
    c.turn(path(0),Z,[[10.782,.065],[10.817,.116,'bronze'],[10.875,.116],
      [10.899,.087,'flue'],[11.11,.087,'brass'],[11.143,.085],[11.159,.06]],'flue',14)
    for(const sign of [-1,1]){
      const off=sign*.153
      c.tube([path(9.706,sign*.097),path(9.782,off),path(10.778,off),path(10.842,sign*.085)],
          .024,'rimGold',7)
    }
    const head=path(10.474)
    const ram=cast(world,parent,'20 号 · 回流泵 '+(i+1),head,false,13,32)
    ram.turn(p(),Z,[[-.492,.045],[-.101,.045,'satin'],[-.083,.085],[-.062,.102,'furnaceRed'],
          [.053,.102,'bronze'],[.062,.105],[.076,.088],[.09,.043,'porcelain'],[.48,.043]],'porcelain',12)
    ram.bow(p(),Z,.104,.008,'rimGold',12)
    move(ram.emit(),'position','y',head.z,0,[.149,2.79,phase])
    const intake=curve([path(11.135),path(11.306),path(11.155,.428),path(11.424,.442)],10)
    const outlet=curve([path(11.424,.442),path(12.232,.442),path(12.374,.348),path(12.489,0,.826)],12)
    c.tube([...intake,...outlet.slice(1)],.041,'copperleaf',9)
    c.turn(path(11.589,.442),Z,[[-.061,.045],[-.045,.063],[.043,.063],[.061,.045]],'brass',10)
    c.tube([path(11.589,.442),path(11.589,.699,1.22)],.022,'carbon',7)
    // A mechanical pressure dial projects from the main casting.
    const dock=path(9.882,0,1.262)
    c.turn(dock,n,[[-.046,.095],[.001,.141,'bronze'],[.063,.143,'rimGold'],
      [.071,.125,'carbon'],[.062,.108,'porcelain'],[.063,.105]],'iron',18)
    for(let j=-4;j<=4;j++){
      const d=on(Z,u,j*.487)
      c.tube([at(at(dock,n,.064),d,.079),at(at(dock,n,.064),d,.098)],.005,'carbon',5)
    }
    c.tube([at(dock,n,.069),at(at(dock,n,.069),on(Z,u,i*.45-.48),.083)],.009,'claret',5)
    pin(c,at(dock,n,.074),n,.014,'satin')
  })
}

export function engine(world,shop,move,pulse){
  const plant=group(shop,'百井栈城 · 20 号核心动力炉',site)
  const frame=cast(world,plant,'20 号 · 承柱与拱廊',p(),true,13,22)
  springs(frame)
  frame.emit()
  const c=cast(world,plant,'20 号 · 风箱与调压管',p(),true,10,34)
  boiler(c)
  heart(world,plant,c,move,pulse)
  circuits(world,plant,c,move)
  c.emit()
  installMeter(world,plant)
}
