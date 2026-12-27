// The observer's bench is struck from the existing azimuth bearing. A
// reverse fillet eases both ends into the straight cabinets by the wall.
import {ShapeUtils,Vector2} from 'three'
import {at,on} from '../street/metal.mjs'
import {B,R,F,U,screw} from './lathe.mjs'
export const axle=.161, origin=-.845, radius=.82
const rolled=.154, shoulder=.537, reach=radius+rolled
const spring=Math.sqrt(reach*reach-shoulder*shoulder)
const tangent=radius*shoulder/reach

export function line(x){
  const u=Math.abs(x-axle)
  if(u<tangent)return origin-Math.sqrt(radius*radius-u*u)
  const r=Math.max(0,shoulder-u)
  return origin-spring+Math.sqrt(rolled*rolled-r*r)
}
export function radial(angle,r,z){
  return B(axle+r*Math.sin(angle),origin-r*Math.cos(angle),z)
}

// Extrude each closed section, retaining the concave front, rounded shoulders,
// undercut reveals and back. The fourth field fixes a point to the back plane.
function course(c,x0,x1,profile,key,step=.025){
  const cut=x=>profile.map(([w,z,,fixed])=>B(x,fixed?w:line(x)+w,z))
  const cap=(row,end)=>{
    const poly=row.map(q=>new Vector2(q.x,-q.y))
    for(const face of ShapeUtils.triangulateShape(poly,[])){
      const a=face.map(i=>row[i])
      c.face(end?a.reverse():a,key)
    }
  }
  const cuts=[x0,axle-shoulder,axle-tangent,axle+tangent,axle+shoulder,x1]
    .filter((x,i)=>i===0||i===5||x>x0+.0001&&x<x1-.0001)
  let left=cut(x0)
  cap(left,false)
  for(let a=1;a<cuts.length;a++){
    const x=cuts[a-1],y=cuts[a],r=Math.abs((x+y)/2-axle)
    const n=r>shoulder?1:Math.max(1,Math.ceil((y-x)/(r>tangent?.52*step:step)))
    for(let k=1;k<=n;k++){
      const right=cut(x+(y-x)*k/n)
      for(let j=0;j<left.length;j++){
        const h=(j+1)%left.length
        c.face([left[j],right[j],right[h],left[h]],profile[j][2]??key)
      }
      left=right
    }
  }
  cap(left,true)
}

// Countersunk rosettes and the two ends of a swinging bail both land
// against the actual curved drawer, rather than on a chord through it.
function pull(c,x,z,half){
  const q=(a,d,h)=>B(x+a,line(x+a)+d,z+h)
  for(const s of [-1,1]){
    const pin=q(s*half,-.011,0)
    c.turn(pin,F,[[-.008,.019],[-.002,.024,'folioBrass'],[.002,.023],
      [.004,.017,'folioGold'],[.008,.013],[.017,.009],
      [.024,.014,'folioGold'],[.028,.012]],'folioBronze',15)
    screw(c,at(pin,F,.028),F,R,U,.007,'folioSteel',s*.8)
  }
  const rail=Array.from({length:16},(_,i)=>{
    const t=Math.PI*i/15
    return q(half*Math.cos(t),.009+.017*Math.sin(t),-.048*Math.sin(t))
  })
  c.tube(rail,.0051,'folioBrass',7)
  c.tube(rail.slice(4,12),.0072,'folioSteel',8)
}
function tray(c,x0,x1,z){
  const low=z-.117,high=z+.117
  course(c,x0,x1,[
    [-.035,low,'folioBronze'],[-.019,low+.009,'folioSteel'],
    [-.019,low+.021,'folioBrass'],[-.013,low+.026,'folioDial'],
    [-.013,high-.026,'folioGold'],[-.019,high-.021,'folioSteel'],
    [-.019,high-.009,'folioBronze'],[-.035,high],[-.103,high],[-.103,low]
  ],'folioStile',.046)
  const width=x1-x0
  for(const x of [x0+.018,x1-.018]){
    const angle=Math.atan2(line(x+.004)-line(x-.004),.008)
    c.block(B(x,line(x)-.013,z),on(R,F,angle),U,.007,.185,.005,'folioBrass',.0015)
  }
  if(width>.7){
    for(const s of [-1,1])pull(c,axle+s*.234,z+.012,.076)
    const p=B(axle,line(axle)-.013,z)
    c.turn(p,F,[[-.003,.038],[.003,.039,'folioGold'],[.006,.036,'folioSteel'],
      [.007,.029,'folioBrass'],[.009,.021]],'folioBronze',24)
    screw(c,at(p,F,.01),F,R,U,.011,'folioGold',.663)
  }else pull(c,(x0+x1)*.5,z+.012,.074)
}

export function casework(c){
  // Closed box body, recessed drawers, stepped toe and a thin fluted ledge.
  course(c,-.357,1.557,[[-.092,.041],[-.092,.909],[-2.368,.909,,true],
    [-2.368,.041,,true]],'folioZero',.042)
  course(c,-.373,1.571,[[-.03,-.002],[-.03,.051,'folioSteel'],
    [-.014,.071,'folioBrass'],[-.013,.081,'folioRing'],[-.019,.098],
    [-2.371,.098,,true],[-2.371,-.002,,true]],'folioRack',.041)
  for(const z of [.111,.372,.633,.894]){
    course(c,-.36,1.56,[[-.031,z-.013,'folioBronze'],[-.023,z-.009],
      [-.023,z+.007,'folioBrass'],[-.032,z+.013],[-.109,z+.013],
      [-.109,z-.013]],'folioHeart',.04)
  }
  for(const x of [-.343,.665,1.104,1.541]){
    const y=line(x)
    c.panel(x,y-.062,.504,.04,.123,.786,'folioHeart',.007)
    c.panel(x,y-.002,.504,.017,.012,.755,'folioSteel',.004)
    for(const z of [.147,.863]){
      c.panel(x,y-.017,z,.052,.056,.061,'folioBronze',.005)
      screw(c,B(x,y+.011,z),F,R,U,.009,'folioGold',z+x)
    }
  }
  for(let j=0;j<3;j++){
    const z=.242+j*.261
    tray(c,-.316,.638,z)
    tray(c,.692,1.077,z)
    tray(c,1.131,1.514,z)
  }
  // The trailing arris is dead straight against the bindery. The leading
  // edge has nickel and veined brass beads on either side of an ink trough.
  course(c,-.383,1.589,[
    [.009,.897,'folioBronze'],[.031,.906,'folioGold'],[.036,.911,'folioRing'],
    [.036,.924,'folioSteel'],[.025,.931,'folioZero'],[.025,.960,'folioBrass'],
    [.033,.967,'folioSteel'],[.034,.976,'folioNickel'],[.036,.978,'folioSteel'],
    [.036,.986,'folioBrass'],[.042,.991,'folioEdge'],[.044,.995,'folioGold'],
    [.044,1.005,'folioBronze'],[.042,1.009,'folioSteel'],[.036,1.017,'folioNickel'],
    [.030,1.021,'folioSteel'],[.022,1.0255,'folioBrass'],[.011,1.0255,'folioZero'],
    [.007,1.0255,'folioGold'],[.004,1.0255,'folioDial'],
    [-2.39,1.0255,'folioRing',true],[-2.39,.897,'folioHeart',true]
  ],'folioSteel',.017)
  for(let j=0;j<40;j++){
    const x=-.351+j*.0487,angle=Math.atan2(line(x+.005)-line(x-.005),.01)
    const axis=on(R,F,angle)
    const centre=B(x,line(x)+.026,.946)
    c.block(centre,axis,U,.019,.022,.005,'folioRack',.001)
    if(j%5===0)screw(c,at(centre,F,.0025),on(F,R,-angle),axis,U,.005,'folioGold',j)
  }
}
