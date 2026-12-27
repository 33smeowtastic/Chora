import {p,X,Y,Z,at,on,cast,ring,tau} from '../street/metal.mjs'
import {beam,bolts,flange,pin} from './bench.mjs'

// The truck, grooved wheels, running ropes, winch and their swing joint live
// on the original rig. The payload fits the original swept loading outline.
export function post(world,parent){
 const H=p(32.4,18.44,0).normalize(),B=p(-H.y,H.x,0)
 const shell=cast(world,parent,'渡峡 · 双头密封邮舱',p(),false,19,24)
 const ref=(x,y,z)=>p().addScaledVector(H,x).addScaledVector(B,y).addScaledVector(Z,z)
 // A spun pressure drum, with matching packing, collar and latch at both ends.
 const centre=ref(0,0,-1.013)
 shell.turn(centre,H,[
   [-.791,.152,'carbon'],[-.778,.242,'rimGold'],[-.731,.286,'petrol'],
   [-.667,.351,'scarab'],[-.596,.395,'satin'],[-.554,.41,'claret'],
   [.554,.41,'satin'],[.596,.395,'scarab'],[.667,.351,'petrol'],
   [.731,.286,'rimGold'],[.778,.242,'carbon'],[.791,.152]
 ],'carbon',32)
 for(const sign of [-1,1]){
   const end=H.clone().multiplyScalar(sign),out=B.clone().multiplyScalar(sign)
   const cap=at(centre,end,.774)
   shell.turn(cap,end,[[0,.166,'carbon'],[.025,.17,'copperleaf'],[.041,.156,'carbon'],[.05,.124,'peacock'],[.068,.097]],'satin',20)
   flange(shell,at(centre,end,.589),end,.432,.093,'carbon','satin',32,.055)
   flange(shell,at(centre,end,.463),end,.424,.04,'rimGold','rimGold',32,.026)
   bolts(shell,at(centre,end,.637),end,.398,12,.02,'rimGold',.12)
   // Two compression frames give the load a base when read upside down.
   const hub=ref(0,sign*.249,0)
   shell.turn(hub,out,[[-.106,.118],[-.053,.128,'satin'],[.042,.128],[.07,.103],[.07,.071],[-.106,.071]],'carbon',20,true)
   shell.bow(at(hub,out,.058),out,.110,.010,'rimGold',20)
   for(const z of [-1,1]){
     const o=ref(0,sign*.325,-1.013+z*.292)
     beam(shell,at(o,H,-.649),at(o,H,.649),B,.051,.09,'carbon',.012)
     const line=at(o,out,.021)
     shell.tube([at(line,H,-.55),at(line,H,.55)],.013,'rimGold',8)
     for(const face of [-1,1]){
       const joint=at(o,H,.54*face)
       shell.turn(joint,out,[[-.067,.074],[.035,.081,'copperleaf'],[.056,.055]],'satin',14)
       pin(shell,at(joint,out,.061),out,.033)
     }
   }
   for(const face of [-1,1]){
     const brace=ref(face*.535,sign*.337,-.73)
     beam(shell,at(hub,Z,-.10),brace,out,.087,.102,'petrol',.017)
     beam(shell,ref(0,sign*.309,-.093),at(brace,out,.016),out,.023,.038,'rimGold')
     // A hinged keeper across the hatch. The closure works in either gravity.
     const lock=ref(face*.605,sign*.328,-1.013)
     shell.turn(lock,Z,[[-.34,.028],[-.287,.061,'copperleaf'],[-.245,.042],
        [.245,.042,'copperleaf'],[.287,.061],[.34,.028]],'carbon',12)
   }
   const mid=at(centre,out,.409)
   shell.turn(mid,out,[[-.075,.233,'carbon'],[-.011,.239,'satin'],
     [.038,.211,'carbon'],[.063,.193,'rimGold'],[.071,.153,'petrol'],[.054,.131]],'carbon',26)
   shell.turn(mid,out,[[.054,.126],[.077,.117],[.087,.09],[.093,.046]],'honey',22)
   bolts(shell,at(mid,out,.058),out,.209,8,.017,'rimGold')
   for(const j of [-1,0,1]){
     const keeper=at(at(mid,out,.107),H,j*.065)
     const d=j===0?.149:.131
     const foot=at(keeper,out,-.052)
     shell.tube([at(foot,Z,-d),at(keeper,Z,-d+.016),at(keeper,Z,d-.016),at(foot,Z,d)],.009,'satin')
   }
 }
 // Pressure rings carry the circumferential load to the two crossheads.
 for(const x of [-.27,.27]){
   shell.turn(at(centre,H,x),H,[[-.024,.406],[-.016,.429],[.016,.429],[.024,.406]],'copperleaf',32,true)
 }
 // A protective skid at each tangent and two stout seat lugs.
 for(const sign of [-1,1]){
   const o=at(centre,Z,sign*.437)
   beam(shell,at(o,H,-.57),at(o,H,.57),B,.175,.067,'petrol',.014)
   for(const seat of [-1,1]){
     const a=at(o,H,seat*.512)
     shell.turn(a,Z,[[-.048,.084],[-.031,.087],[.034,.087],[.041,.075]],'satin',14)
   }
 }
 const object=shell.emit()
 object.userData.sling=true
 const load=world.moving?.find(({m})=>m.kind==='postbag'&&m.part==='cargo')
 if(load){
   object.removeFromParent()
   const old=load.obj.geometry
   load.obj.geometry=object.geometry
   load.obj.name=object.name
   old.dispose()
 }else if(world.moving)throw Error('The two-ended drum needs the existing haul carrier')
 return object
}
