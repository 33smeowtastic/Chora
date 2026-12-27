import {at,cast,group,p,Z,X,Y,on,ring} from './metal.mjs'
import {sprig,trailer} from './garden.mjs'

// Underside of three existing jamb beams. The baskets and spindle are
// behind the sign faces and clear of every companion's crossing line.
export const sockets=[[-14.4,23.106,5.3123],[-14.4,28.291,5.2974],[-14.4,33.402,5.2883]]

function hanger(c){
  c.turn(p(),Z,[[-.148,.024],[-.114,.034],[-.102,.029,'bronze'],[-.061,.03],
    [-.039,.042,'brass'],[-.029,.048,'iron'],[.038,.048]],'brass')
  c.bow(p(0,0,-.177),X,.042,.012,'bronze',12)
}

// A turned vessel with a small reservoir under the bowl. The suspension
// and the flowers share one pivot at the eye bolt rather than at the rim.
function planter(world,parent,move,j){
  const last=j===2
  const c=cast(world,parent,last?'北檐 · 吊盆':'南檐 · 吊盆',p(0,0,-.205),false,9,22)
  const tone=last?'clinker':'glaze',glaze=last?'milk':'ink'
  const o=p(0,0,last?-1.476:-1.579)
  c.turn(o,Z,[[-.071,.026],[-.039,.047],[-.017,.039,'bronze'],[0,.072,'ink'],
    [.029,.106],[.046,.123,'brass'],[.069,.125,glaze],[.092,.151,tone],
    [.146,.193,tone],[.202,.214,'milk'],[.229,.218,tone],[.268,.219,'brass'],
    [.279,.235],[.303,.236,glaze],[.319,.218],[.302,.204,'soil'],
    [.297,.198,'soil']],'brass',16)
  ring(9,a=>{
    const n=on(X,Y,a)
    c.tube([at(o,n,.119).addScaledVector(Z,.062),at(o,n,.178).addScaledVector(Z,.123),
      at(o,n,.207).addScaledVector(Z,.183)],.006,'brass',5)
  })
  c.bow(p(0,0,-.027),Y,.039,.008,'brass',12)
  const l=o.z+.849
  c.tube([p(0,0,-.059),p(0,0,l)],.009,'bronze',7)
  c.turn(p(0,0,l),Z,[[-.051,.024],[.014,.041],[.043,.023,'ink'],
    [.086,.032],[.107,.017]],'brass',8)
  ring(3,a=>{
    const d=on(X,Y,a+.11)
    const lug=at(o,d,.239).addScaledVector(Z,.268)
    const fork=at(o,d,.294).addScaledVector(Z,.56)
    c.bow(lug,d,.028,.009,'brass',10)
    c.tube([at(lug,Z,.022),fork,at(d.clone().multiplyScalar(.011),Z,l-.025)],
      .008,'bronze',6)
    c.tube([at(fork,Z,-.015),at(fork,Z,.018)],[.022,.013],'brass',8)
  })
  const root=at(o,Z,.29)
  sprig(c,root,.972,last?2.1:4.74,last?'cream':'coral',5)
  trailer(c,at(root,Y,-.064),on(X,Y,-1.23),.958,1.42)
  trailer(c,at(root,Y,.063),on(X,Y,.92),1.199,3.6)
  const pot=c.emit(),ph=last?.54:4.2
  move(pot,'rotation','x',0,0,[.017,2.26,ph],[.009,1.69,ph+.56])
}

function wind(world,parent,move){
  const bracket=cast(world,parent,'风轮 · 框与吊轴',p(),true)
  const o=p(0,0,-1.603)
  bracket.tube([p(0,0,-.206),at(o,Z,.31)],.014,'bronze',8)
  bracket.turn(o,Z,[[.296,.034],[.34,.068],[.389,.045,'ink'],[.417,.037,'brass'],
    [.472,.026]],'brass',10)
  bracket.bow(o,X,.312,.018,'brass',24)
  bracket.bow(at(o,X,-.072),X,.306,.013,'iron',24)
  for(const d of [Y,Z,Y.clone().negate(),Z.clone().negate()]){
    const cap=at(o,d,.312)
    bracket.tube([at(cap,X,-.091),at(cap,X,.019)],.017,'ink')
    bracket.tube([at(o,X,-.108),at(o,X,-.108).addScaledVector(d,.236),
      at(cap,X,-.072)],.012,'bronze')
  }
  bracket.turn(o,X,[[-.162,.033],[-.143,.055],[-.095,.049],[-.058,.029,'iron'],[.08,.028]],'brass')
  bracket.turn(o,Z,[[-.51,.019],[-.478,.041],[-.418,.053,'ink'],[-.385,.022],
    [-.352,.06,'bronze'],[-.311,.032]],'brass',8)
  bracket.emit()
  const fan=cast(world,parent,'风轮 · 六枚曲叶',o,false,9,22)
  // A solid pitch to each blade lets it catch light through the full turn.
  ring(6,(a,k)=>{
    const sections=[[.047,.016,0],[.132,.046,.11],[.221,.066,.286],[.264,.042,.4]]
      .map(([r,w,angle])=>{
        const axis=on(Y,Z,a+angle),side=X.clone().cross(axis)
        const mid=axis.clone().multiplyScalar(r)
        const A=at(mid,side,w).addScaledVector(X,-.52*w)
        const B=at(mid,side,-w).addScaledVector(X,.52*w)
        return [A,at(mid,X,.069*w+.009),B,at(mid,X,-.12*w-.008)]
      })
    const paint=k%3===0?'milk':'glaze'
    for(let i=1;i<sections.length;i++)for(let j=0;j<4;j++){
      const a=sections[i-1],b=sections[i],k=(j+1)%4
      fan.face([a[j],a[k],b[k],b[j]],j===0&&i===3?'brass':paint,j>1?.74:1)
    }
    fan.face([...sections[0]].reverse(),paint)
    fan.face(sections[3],'brass')
  })
  fan.turn(p(),X,[[-.053,.05],[-.043,.072,'clinker'],[.043,.072,'brass'],
    [.076,.05,'milk'],[.092,.033]],'brass')
  move(fan.emit(),'rotation','x',.48,1.18,[.33,1.04,1.1],[.112,2.25,.27])
}

export function eaves(world,root,move){
  for(const [j,s] of sockets.entries()){
    const bay=group(root,['日夜有格 · 檐下','下一场 · 檐下','临在之锚 · 檐下'][j],p(...s))
    const seat=cast(world,bay,'吊耳 · '+(j+1),p(),true)
    hanger(seat)
    seat.emit()
    if(j===1)wind(world,bay,move)
    else planter(world,bay,move,j)
  }
}
