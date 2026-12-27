// Four suspended orreries, in city metres (Z up). The western pair use
// their final, shifted centres from the scene authoring tools, not hall.py.
// The axle and upper suspension are stationary. Annular races driven on
// three shoes clear the bookcases and preserve all twelve planetary gears.
import {X,Y,Z,p,at,on,cast,group,finish,ring} from '../street/metal.mjs'
import {beam,pin} from '../works/bench.mjs'
import {panel} from './joinery.mjs'

export const orreries=[
  // pivot, sphere scale, distance of the running face, start angle, rad / s
  [-13.214,49.064, 6.598,.946, .173, .623, .467],
  [-13.576,54.056,10.913,1.141,.173,2.403,-.423],
  [ -5.510,48.760, 7.980,.644,-.532,4.774,-.531],
  [ -5.532,56.964,12.240,.736, .173,1.119, .497],
]
Object.assign(finish,{
  sunline:[0xffd98c,106,103,10,224,35],
  sunspot:[0xffd790, 22, 86, 0,227,89],
  moonglass:[0x9ccfde,37, 99, 0,214,55],
})

export function instruments(world,parent,move){
  const root=group(parent,'行星历 · 四组行度圈')
  for(const [i,[x,y,z,r,offset,origin,speed]] of orreries.entries()){
    const label=['西廊初刻','西廊过中','东廊初刻','东廊过中'][i]
    const axle=p(x,y,z),toward=Math.sign(offset),seat=Math.abs(offset)
    const rail=(a,rho,h=0)=>at(on(Y,Z,a).multiplyScalar(r*rho),X,h*toward*r)

    const stationary=cast(world,root,label+' · 三座托轮',axle)
    // Forks pick up the static 1.075R meridian. Each flanged roller
    // bears on the back surface, leaving the embellished face free.
    ring(3,t=>{
      const a=t+.31,dir=on(Y,Z,a)
      const heel=rail(a,1.075),fork=rail(a,1.069,seat-.081)
      beam(stationary,heel,fork,dir,.055*r,.058*r,'satin')
      stationary.turn(heel,dir,[[-.033*r,.036*r],[.022*r,.036*r],[.033*r,.028*r]],'rimGold',8)
      const foot=rail(a,1.068,seat-.070)
      stationary.turn(foot,dir,[[-.026*r,.029*r],[.079*r,.029*r,'carbon'],
        [.089*r,.051*r,'rimGold'],[.131*r,.051*r],[.142*r,.034*r]],'bronze',10)
      pin(stationary,rail(a,1.068,seat-.040),X,.013*r)
    })
    stationary.emit()

    const face=at(axle,X,offset*r)
    const wheel=cast(world,root,label+' · 日月行度圈',face)
    const axis=X.clone().multiplyScalar(toward)
    const atArc=(a,rho,d=0)=>rail(a,rho,d)
    const profile=[[-.019,1.194,'satin'],[-.013,1.206,'brass'],[.012,1.206,'sunline'],
      [.021,1.198,'midnight'],[.021,1.161,'rimGold'],[.013,1.153,'satin'],[-.019,1.153,'graphite']]
    wheel.turn(p(),axis,profile.map(([h,d,key])=>[h*r,d*r,key]),'bronze',64,true)
    // The graduated, unequal arcs keep their sense of rotation visible
    // edge-on, even if the viewer cannot resolve the tiny minute marks.
    for(const [angle,length,colour] of [[.39,1.07,'sunline'],[2.04,.63,'rimGold'],[4.61,.46,'moonglass']]){
      const n=Math.ceil(length*13)
      wheel.tube(Array.from({length:n+1},(_,j)=>atArc(angle+j*length/n,1.181,.022)),.013*r,colour,6)
    }
    ring(24,(a,k)=>{
      if(k%6===0)return
      const u=on(Y,Z,a),v=on(Y,Z,a+Math.PI/2)
      const anchor=atArc(a,1.180,.022)
      const end=at(anchor,u,(k%3===0?.044:.027)*r),foot=at(anchor,u,-.026*r)
      const mid=at(anchor,axis,.014*r),left=at(anchor,v,-.013*r),right=at(anchor,v,.013*r)
      const corners=toward===1?[end,right,foot,left]:[end,left,foot,right]
      corners.forEach((q,j)=>wheel.face([q,corners[(j+1)%4],mid],j<2?'sunline':'brass'))
      wheel.face(corners.reverse(),'bronze')
    })
    // Twin staggered, graduated sectors and a long mechanical pointer
    // on the drive rim. Their sweep is visible against the fixed globe
    // at street scale. All the hairlines are actual brass section.
    const {arc}=panel(wheel,p(),Y,Z)
    for(const [a,b,inner,outer,key] of [
      [-1.07,-.8,1.155,1.208,'brass'],[-.764,-.62,1.153,1.215,'sunline'],
      [-.584,-.191,1.141,1.219,'beatenGold'],[-.533,-.232,1.159,1.201,'saltGlass'],
      [2.748,3.372,1.151,1.212,'sunline'],
    ]){
      arc(0,0,(key==='saltGlass'?.063:.041)*toward*r,inner*r,outer*r,
          (key==='saltGlass'?.015:.044)*r,a,b,Math.max(3,Math.ceil((b-a)*16)),key)
    }
    const nose=[-.185,-.142,-.078,-.014,.033,.099,.211,.269,.323]
    wheel.tube(nose.map(a=>atArc(a,1.178,.049)),
        [.022,.032,.043,.052,.049,.038,.027,.018,.009].map(d=>d*r),'sunline',8)
    wheel.tube(nose.slice(1,-2).map((a,i)=>atArc(a,1.178,[.079,.087,.093,.089,.082,.074][i])),
        [.013,.018,.028,.025,.022,.009].map(d=>d*r),'sunspot',7)
    for(const [angle,size,key] of [[0,.049,'sunspot'],[Math.PI,.043,'moonglass'],[4.95,.03,'sunspot']]){
      const home=atArc(angle,1.181,.004)
      wheel.turn(home,axis,[[-.024*r,size*r*.86,'rimGold'],[-.019*r,size*r,'brass'],
        [.022*r,size*r,'sunline'],[.025*r,size*.82*r,key],[.036*r,size*.67*r,key],
        [.044*r,size*.33*r,key]],key,12)
    }
    const o=wheel.emit()
    move(o,'rotation','x',origin,speed)
  }
  return root
}
