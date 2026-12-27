import {cast,p,at,Z} from '../street/metal.mjs'

// Each head is the actual outer shoulder of a sleeper in wall 33694,
// after grading. The pedestrian deck runs under the first four heads.
// Its original edge was visually indistinguishable from a broken board.
// Caps run down to the tee at the joint. Nothing rises over the rail.
const arris=[
  [12.138,32.220,.906],[12.292,31.957,.779],
  [12.336,31.910,.751],[12.486,31.652,.624],
  [12.518,31.603,.603],[12.670,31.346,.478],
  [12.671,31.271,.449],[12.822,31.011,.325],
  [12.884,30.977,.307],[12.976,30.822,.231]
]
const tangent=p(.505,-.863,0).normalize()
const normal=Z.clone().cross(tangent)
function cap(c,q){
  // Stepped scarf. The vertical tongue is sunk into the old truss. A
  // machined bronze lip wraps only the new cheek, clear of the tread.
  const row=(h,i)=>{
    const dz=i<4?.227:i<7?.173:.116
    return [[-.031,-.036],[-.011,-.012],[.020,-.012],[.034,-.024],
      [.033,-.054],[.023,-.059],[.023,-dz+.012],[.011,-dz],
      [-.027,-dz],[-.031,-dz+.012]].map(([w,z])=>at(h,normal,w).addScaledVector(Z,z))
  }
  let a=row(q[0],0)
  c.face(a,'iron')
  for(let i=1;i<q.length;i++){
    const b=row(q[i],i)
    for(let j=0;j<b.length;j++){
      const k=(j+1)%b.length
      const m=j===2||j===3?'satin':j===1?'bronze':'iron'
      c.face([a[j],b[j],b[k]],m)
      c.face([a[j],b[k],a[k]],m)
    }
    a=b
  }
  // Keep the same fan centre for the rebated lip at the far end.
  for(let j=1;j<a.length-1;j++)c.face([a[0],a[j+1],a[j]],'iron')
}
export function heel(world,parent){
  const base=p(13,31,.3)
  const c=cast(world,parent,'南岸合流 · 斜接承靴与沉头螺栓',base,true,10,8)
  const q=arris.map(pt=>p(...pt).sub(base))
  cap(c,q)
  for(let i=0;i<q.length;i+=2){
    const centre=q[i].clone().lerp(q[i+1],.5)
    const h=i<4?.194:i<6?.158:.088
    const middle=at(centre,Z,-h*.65)
    c.block(at(middle,normal,.022),normal,tangent.clone().negate(),.052,.106,h,'iron',.011)
    c.turn(at(middle,normal,.045),normal,
      [[-.008,.034],[.006,.033,'satin'],[.011,.027],[.016,.022]],'bronze',8)
    c.turn(at(middle,normal,.054),normal,[[0,.018],[.009,.015]],'brass',6)
    if(i>=8)continue
    const low=at(centre,Z,-h-.038)
    c.block(at(low,normal,-.118),normal,tangent.clone().negate(),.301,.138,.056,'iron',.009)
    c.tube([at(low,normal,.018),at(middle,normal,.026)],.022,'bronze',8)
  }
  // A dropped tie lands on the side of the footbridge, carrying the first
  // two projecting sleepers. The inner iron face bridges the original void.
  const a=p(12.232,32.125,.058).sub(base),b=p(12.674,31.32,.116).sub(base)
  const arm=b.clone().sub(a).normalize()
  const side=Z.clone().cross(arm).normalize()
  c.block(a.clone().lerp(b,.5),arm,side,a.distanceTo(b)+.15,.153,.138,'iron',.016)
  for(let i=0;i<3;i++){
    const top=q[i*2].clone().lerp(q[i*2+1],.5)
    const low=a.clone().lerp(b,.051+i*.417)
    const foot=at(low,Z,.05),head=at(top,Z,i<2?-.23:-.18)
    c.tube([foot,head],.053,'iron',9)
    c.turn(foot,Z,[[-.024,.081],[.02,.085],[.042,.062]],'bronze',8)
    if(i<2)c.tube([head,at(a.clone().lerp(b,.42+i*.417),Z,.04)],.029,'satin',8)
  }
  c.emit()
}
