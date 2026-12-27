import {X,Z,p,at,group,ring} from '../street/metal.mjs'
import {pin,rosette} from './bench.mjs'
import {mill,grip} from '../folio/lathe.mjs'
import {cabinet,deck} from '../folio/bench.mjs'
import {regulator} from '../folio/regulator.mjs'
import {joineryLight} from '../folio/lightwell.mjs'

// The local floor of the upstairs reading room is vertical in the city.
// Normal to it is -Y. The camera, instrument and coupler retain their places.
const U=p(0,-1,0),R=Z,F=X
const atBay=(x=0,y=0,z=0)=>p(y,-z,x)
const sweep=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n))
function leaf(world,root,s){
 const width=.6985
 const forward=at(p(),F,s),slope=s===1?.036:-.073
 const n=R.clone().multiplyScalar(-s).addScaledVector(forward,slope).normalize()
 const a=U.clone().cross(n)
 const hinge=atBay(s*.7095,.035,.035)
 const centre=at(hinge,forward,width*.5).addScaledVector(R,s*slope*width*.5)
 const c=mill(world,root,'造物集 · '+(s<0?'夜航':'晨星')+'门心、包角与把手',centre,true,11,5)
 const point=(x,z,k=0)=>p().addScaledVector(a,x).addScaledVector(U,z).addScaledVector(n,k)
 const box=(x,z,k,w,h,d,m,b=.005)=>c.block(point(x,z,k),a,U,w,h,d,m,b)
 // Raised and fielded panel, shoulders of blackwood and a narrow gilded
 // quirk. Gold is confined to the secondary bevel.
 box(0,.5,.052,.445,.591,.022,'blackwood',.009)
 box(0,.5,.063,.401,.527,.016,'satin',.006)
 box(0,.5,.071,.386,.512,.011,'lapis',.005)
 box(0,.5,.077,.337,.461,.003,'midnight',.0012)
 for(const side of [-1,1]){
   const x=.294*side
   box(x,1.121,.047,.078,2.202,.019,'wenge',.006)
   box(x,1.121,.058,.025,2.149,.009,'blackwood',.003)
   box(x-side*.023,1.124,.059,.005,2.062,.004,'satin',.001)
   for(const z of [.178,.798,1.01,1.772,2.15]){
     box(x,z,.059,.087,.061,.017,'graphite',.006)
     for(const offset of [-.025,.025])pin(c,point(x+offset,z,.071),n,.008,'rimGold')
   }
   box(side*.207,.495,.075,.032,.588,.023,'satin',.008)
   box(side*.207,.495,.087,.007,.532,.006,'rimGold',.002)
   for(const z of [.25,.747])pin(c,point(side*.207,z,.09),n,.012)
   for(const r of [.029,.045]){
     c.tube(sweep(9,t=>point(side*(.109+r*Math.sin(t*1.571)),.366-r*Math.cos(t*1.571),.08)),.0027,'copperleaf',6)
     c.tube(sweep(9,t=>point(side*(.109+r*Math.sin(t*1.571)),.634+r*Math.cos(t*1.571),.08)),.0027,'copperleaf',6)
   }
   c.tube([point(-.109,.5+.179*side,.08),point(.109,.5+.179*side,.08)],.0024,'rimGold')
   c.tube([point(.154*side,.366,.08),point(.154*side,.634,.08)],.0024,'rimGold')
 }
 for(const z of [.149,.848,.957,1.541,2.079]){
   box(0,z,.059,.532,.041,.018,'blackwood',.007)
   box(0,z-.006,.07,.513,.006,.005,'satin',.002)
 }
 const heart=point(0,.5,.081)
 c.bow(heart,n,.128,.0036,'rimGold',36)
 c.bow(heart,n,.116,.0019,'copperleaf',36)
 c.tube(ring(30,t=>point(.113*Math.cos(t),.055*Math.sin(t)+.05*Math.cos(t)+.5,.082)),.0026,'satin',6,true)
 rosette(c,point(0,.5,.082),n,.093,'rimGold',8,s*.14)
 pin(c,point(0,.5,.087),n,.013,'bronze')
 grip(c,point,width*.5-.142,n,a,U,s)
 // Fine leaded arch, following the existing pane on its outside face.
 for(const side of [-1,1]){
   const arch=[point(side*.219,1.01,.039),point(side*.219,1.79,.039),
     ...sweep(14,t=>point(side*.219*Math.cos(t*1.571),1.81+.199*Math.sin(t*1.571),.039))]
   c.tube(arch,.009,'satin',8)
 }
 c.bow(point(0,1.905,.041),n,.068,.007,'rimGold',28)
 pin(c,point(0,1.905,.036),n,.024,'peacock')
 for(const z of [.201,1,2.023])c.turn(hinge.clone().sub(centre).addScaledVector(U,z),U,
   [[-.109,.04],[-.096,.051,'satin'],[-.078,.052,'graphite'],[.058,.05,'satin'],
    [.076,.053,'rimGold'],[.093,.051],[.117,.031]],'bronze',18)
 return c.emit()
}
export function reading(world,parent){
 const room=group(parent,'星门 · 造物集内阁',p(-13.361,58.883,8.998))
 const material=joineryLight(world)
 for(const s of [-1,1])leaf(world,room,s)
 deck(world,room)
 regulator(world,room)
 cabinet(world,room)
 for(const o of room.children)o.material=material
 return room
}
