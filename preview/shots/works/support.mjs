import {p,Y,at,cast} from '../street/metal.mjs'
import {pin,bolts} from './bench.mjs'

// Bearing on the far arch where it meets the folded dome. Locally, x runs
// along the rib, s is across its two leaves and y is depth from the roof.
export function support(world,parent,{native=false}={}){
 const c=cast(world,parent,'渡桥 · 司阀室穿瓦拱座',p(-5.60,41.135,12.095),true,17,9)
 const a=p(.42,0,Math.sqrt(1-.42*.42)),side=a.clone().cross(Y)
 // Both spans follow the same elevation. The editable bridge offsets its
 // outer rib away from the curved roof, requiring a deeper cast cheek.
 const fall=native?.232:.159,lift=native?.91:.24
 const y=x=>lift-fall*x
 const pt=(x,s,d)=>at(at(at(p(),a,x),side,s-.025),Y,d)
 const top=(x,s,h=0)=>pt(x,s,y(x)+h)
 const L=at(a,Y,-fall).normalize(),N=at(Y,a,fall).normalize()
 function boot(courses,web,edge){
   let before
   for(const [x,w,back,front,bevel,band]of courses){
     const d=bevel,corner=[
       [-w+d,back],[w-d,back],[w,back+d],[w,front-d],
       [w-d,front],[-w+d,front],[-w,front-d],[-w,back+d]
     ].map(([s,h])=>pt(x,s,h))
     if(!before)c.face(corner,web)
     else for(let j=0;j<8;j++){
       const k=(j+1)%8
       const mat=band||(j%2?edge:web)
       c.face([before[j],corner[j],corner[k]],mat)
       c.face([before[j],corner[k],before[k]],mat)
     }
     before=corner
   }
   c.face([...before].reverse(),web)
 }
 // A pitched skirt lies beneath the lap joints of the roof. Its internal
 // return encloses the full thickness of both leaves where they emerge.
 const skirt=[
   [-.604,.257,.036,.235],[-.544,.367,.011,.242],
   [-.31,.50,-.066,.211],[-.061,.548,-.142,.181],
   [.222,.519,-.218,.099],[.481,.485,-.303,.006],
   [.736,.421,-.417,-.112],[.878,.364,-.463,-.169]
 ]
 boot(skirt.map(([x,w,r,f])=>[x,w,r,f,.044]),'petrol','copperleaf')
 // The shoe follows the actual cast rib. Its throat narrows to a band at
 // the exit, leaving the original span visible on either side.
 const body=[
   [-.557,.224,.156],[-.489,.316,.128,'satin'],[-.342,.389,.077],
   [-.121,.462,.016],[.156,.469,-.095],[.391,.416,-.208],
   [.687,.351,-.321],[.82,.342,-.364],[.919,.33,-.366],[.947,.316,-.343,'satin']
 ]
 boot(body.map(([x,w,r,k])=>[x,w,r,y(x),.033,k]),'midnight','satin')
 // Two webs and their rolled lips carry the load past the pivot.
 for(const sign of [-1,1]){
   const spine=body.slice(1,-1).map(([x,w])=>top(x,sign*(w-.057),.004))
   c.tube(spine,.026,'copperleaf',9)
   for(const [x,s] of [[-.33,.258],[.15,.365],[.54,.265]]){
     const atSeat=top(x,sign*s)
     c.turn(atSeat,N,[[-.025,.058],[.016,.059,'copperleaf'],[.027,.044]],'satin',12)
     pin(c,at(atSeat,N,.036),N,.036,'rimGold')
   }
 }
 // Solid keeper with a dry bronze bush, a keyed axle and a retaining pin.
 const pivot=top(.078,0)
 c.turn(pivot,N,[[-.026,.253],[.009,.277,'satin'],[.044,.278,'copperleaf'],
   [.063,.259,'petrol'],[.064,.188,'carbon'],[.075,.175,'satin'],
   [.097,.176,'rimGold'],[.106,.157,'carbon'],[.109,.117]],'midnight',30)
 bolts(c,at(pivot,N,.069),N,.222,8,.022,'bronze',.09)
 c.turn(pivot,N,[[.093,.114],[.128,.113,'copperleaf'],[.146,.093]],'satin',8)
 c.block(at(pivot,N,.144),L,side,.126,.031,.024,'midnight',.006)
 boot([[.803,.362,-.368,y(.803)+.022,.021],
       [.839,.373,-.38,y(.839)+.052,.032,'copperleaf'],
       [.892,.373,-.38,y(.892)+.052,.032],
       [.919,.36,-.374,y(.919)+.022,.021,'copperleaf']],'satin','bronze')
 for(const s of [-1,1])pin(c,top(.86,s*.224,.063),N,.046,'rimGold')
 return c.emit()
}
