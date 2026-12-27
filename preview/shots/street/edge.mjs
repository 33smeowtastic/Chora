import {at,cast,group,p,Z,ring,on,X,Y} from './metal.mjs'
import {sprig,trailer} from './garden.mjs'

// Post feet surveyed 124 mm inside the painted outer arris on separate
// planks. Positions include the existing shoulder drop at the sleepers.
export const seats=[
  [-7.2635,10.944,1.2791],[-8.3839,11.3078,1.435],[-9.7045,11.5917,1.5786],
  [-10.87,11.9018,1.6833],[-12.0789,12.398,1.7767],[-13.2445,13.1623,1.8564],
  [-14.2401,14.2259,1.919],[-15.1601,15.6881,1.9629]
]
function bed(world,parent,move,a,b,even){
  const u=b.clone().sub(a);u.z=0
  const w=u.length()-.188
  u.normalize()
  const v=Z.clone().cross(u),o=a.clone().lerp(b,.5).addScaledVector(v,.352).addScaledVector(Z,.468)
  const c=cast(world,parent,even?'北槽 · 釉蓝':'南槽 · 琥珀',o,true)
  const paint=even?'glaze':'ochre'
  c.block(p(),u,v,w,.356,.296,paint,.055)
  c.block(p(0,0,.119),u,v,w+.035,.392,.06,'milk',.018)
  c.block(p(0,0,.056),u,v,w+.007,.365,.023,'brass',.007)
  c.block(p(0,0,-.126),u,v,w-.053,.329,.063,'ink',.017)
  c.block(p(0,0,.144),u,v,w-.042,.338,.039,'soil',.013)
  // The inner face is the one seen from the curved approach. Fit
  // matching hoops and an actual drain boss on both sides of the vessel.
  for(const face of [-1,1]){
    const out=v.clone().multiplyScalar(face)
    const plug=at(p(0,0,-.029),out,.174)
    c.turn(plug,out,[[0,.054],[.018,.054,'brass'],[.027,.047,'ink'],
      [.034,.037],[.037,.018,'brass'],[.045,.012]],'bronze',10)
    for(const sign of [-1,1]){
      const strap=at(p(),u,sign*(w*.5-.137))
      c.tube([at(strap,out,.111).addScaledVector(Z,-.145),
        at(strap,out,.172).addScaledVector(Z,-.107),
        at(strap,out,.187).addScaledVector(Z,-.082),
        at(strap,out,.187).addScaledVector(Z,.082),
        at(strap,out,.204).addScaledVector(Z,.113),
        at(strap,out,.178).addScaledVector(Z,.148)],.012,'brass',7)
    }
  }
  for(const side of [-1,1]){
    const post=(side<0?a:b).clone().sub(o),q=at(p(),u,side*(w*.5-.107))
    const heel=at(q,v,.168).addScaledVector(Z,-.151)
    c.tube([at(post,Z,.205),at(q,v,-.297).addScaledVector(Z,-.159),
      heel,at(q,v,.196).addScaledVector(Z,-.116),at(q,v,.196).addScaledVector(Z,.12),
      at(q,v,.158).addScaledVector(Z,.142),at(post,Z,.597)],.017,'bronze',7)
    c.tube([at(post,Z,.118),at(q,v,.112).addScaledVector(Z,-.155)],.016,'iron')
    c.turn(at(q,v,.185),v,[[0,.04],[.031,.036],[.045,.022]],'brass',8)
  }
  c.emit()
  const c2=cast(world,parent,even?'北槽 · 白花':'南槽 · 落霞',at(o,Z,.154))
  for(let i=0;i<3;i++){
    const t=(i-1)*(w*.5-.182)
    sprig(c2,at(p(),u,t),.913+i*.041,i*2.623+(even?2.1:.34),i===1?'primrose':even?'cream':'coral')
  }
  for(const side of [-1,1])trailer(c2,at(v.clone().multiplyScalar(.092),u,side*(w*.5-.223)),
    v,1.084,even?1.3:3.4)
  const flowers=c2.emit()
  const phase=even?4.14:1.29
  move(flowers,'rotation','x',0,0,[.033,1.89,phase],[.027,2.7,phase+3.5],[.01,5.11,.03])
}

export function deck(world,root,move){
  const bridge=group(root,'入巷 · 扇形栈桥',p(...seats[0]))
  const pts=seats.map(a=>p(...a).sub(p(...seats[0])))
  const c=cast(world,bridge,'压脚、双栏与弯头',p(),true)
  for(const [i,q] of pts.entries()){
    c.turn(q,Z,[[-.04,.088],[.032,.088,'bronze'],[.057,.076],[.091,.076,'iron'],
      [.137,.043],[.214,.042,'brass'],[.243,.045,'iron'],[.26,.033],[.717,.033,'glaze'],
      [.733,.047],[.795,.049,'brass'],[.827,.055],[.861,.032,'ink']],'iron',10)
    if(i%3===1)c.turn(at(q,Z,.845),Z,[[.008,.018],[.048,.049],[.084,.055],[.12,.023]],'milk',9)
    ring(4,t=>{
      const v=at(q,on(X,Y,t+.82),.064)
      c.tube([at(v,Z,.039),at(v,Z,.059)],.009,'brass',5)
    })
    if(i===0||i===3||i===6){
      // Suspended braces stop just inside each stanchion.
      const a=pts[i],b=pts[i+1]
      c.tube([at(a,Z,.252),at(a.clone().lerp(b,.25),Z,.28),at(a.clone().lerp(b,.45),Z,.32),
        at(a.clone().lerp(b,.63),Z,.414),at(a.clone().lerp(b,.817),Z,.562),
        at(b,Z,.721)],.014,'ink')
    }
  }
  const joint=p(-15.443,16.209,1.993).sub(p(...seats[0]))
  for(const [height,r,key] of [[.752,.032,'brass'],[.226,.018,'bronze']]){
    const rails=pts.map(q=>at(q,Z,height))
    const end=at(joint,Z,height)
    const direction=rails.at(-1).clone().sub(end).normalize()
    rails.push(end)
    c.tube(rails,r,key,9)
    // Clamp to the existing 70 mm iron upright with a cast elbow. The
    // two rails have different diameters, and share the same socket.
    c.turn(end,Z,[[-.069,.046],[-.054,.061,'brass'],[-.037,.064,'bronze'],
      [.036,.064,'brass'],[.05,.061],[.059,.047]],'bronze',10)
    c.turn(end,direction,[[.022,.047],[.109,.052,'brass'],[.127,.052],[.137,r]],'ink',9)
    c.turn(end,X,[[.045,.027],[.07,.027],[.078,.017]],'brass',6)
  }
  c.emit()
  bed(world,bridge,move,pts[2],pts[3],false)
  bed(world,bridge,move,pts[5],pts[6],true)
}
