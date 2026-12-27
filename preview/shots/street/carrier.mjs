// The high span already carries a travelling bookstall and a cable box.
// The narrow service deck below is unobstructed between x=-3 and 19.9.
import {cast,group,p,at,on,ring,X,Y,Z,tau} from './metal.mjs'
import {sprig} from './garden.mjs'

function wheelset(world,truck,x,rad){
  const c=cast(world,truck,x<0?'后轮与曲柄':'前轮与曲柄',p(x,0,rad))
  c.tube([p(0,-.467),p(0,.467)],.03,'bronze')
  for(const side of [-1,1]){
    const n=Y.clone().multiplyScalar(side),o=at(p(),n,.4)
    c.turn(o,n,[[-.053,.191],[-.038,rad],[.038,rad],[.053,.191,'brass'],
       [.048,.171,'iron'],[-.048,.171,'iron']],'rim',20,true)
    c.turn(o,n,[[-.046,.056],[-.035,.072],[.053,.072,'brass'],
      [.073,.055],[.081,.041,'ink']],'bronze',10)
    ring(6,a=>{
      const u=on(X,Z,a)
      c.tube([at(o,u,.053),at(o,u,.178)],[.022,.014],'brass',5)
    })
    c.tube([at(o,n,.055).addScaledVector(Z,.096),at(o,n,.094).addScaledVector(Z,.096)],
      .021,'iron',7)
    c.tube([at(o,n,.045),at(o,n,.061).addScaledVector(Z,.098)],.024,'glaze',7)
  }
  return c.emit()
}

export function carrier(world,root,move){
  const truck=group(root,'下桥 · 花木养护车')
  const slope=.074,length=Math.hypot(1,slope),rad=.216
  const center=8.625,span=9.725,w=tau*10/(6748/24),ph=.046
  // Both travel directions have a lamp. Slow at each terminus, reverse the
  // pump and wheels there, with no teleport through the end piers.
  const reciprocate=(item,channel,k,a,b)=>move(item,channel,k,a,0,[b,w,ph])
  truck.rotation.z=Math.atan(slope)
  truck.position.z=-37.60
  reciprocate(truck,'position','x',center,span)
  reciprocate(truck,'position','y',6.4+.074*8.2+.079*length+center*slope,span*slope)
  for(const x of [-.572,.572]){
    const axle=wheelset(world,truck,x,rad)
    reciprocate(axle,'rotation','z',-center*length/rad,-span*length/rad)
    if(x<0){
      // The same eccentric drives both cranks. Its opposite local angle
      // keeps the rod parallel to the sloping deck even in reverse.
      const bar=cast(world,axle,'双侧连杆',p(0,0,.096),false,19,10)
      for(const side of [-1,1]){
        const n=Y.clone().multiplyScalar(side)
        const a=at(p(),n,.502),b=at(a,X,-2*x)
        bar.tube([a,b],.018,'brass',7)
        for(const pin of [a,b]){
          bar.turn(pin,n,[[-.021,.027],[-.018,.036,'brass'],[.016,.036,'clinker'],
            [.021,.023],[.026,.012]],'bronze',10)
        }
      }
      reciprocate(bar.emit(),'rotation','z',center*length/rad,span*length/rad)
    }
  }
  const c=cast(world,truck,'珐琅车架 · 压力罐',p(),false,23,8)
  c.block(p(0,0,.401),X,Y,1.68,.656,.164,'ink',.038)
  c.block(p(0,0,.491),X,Y,1.812,.954,.056,'brass',.018)
  c.block(p(0,0,.552),X,Y,1.74,.912,.086,'glaze',.022)
  for(const side of [-1,1]){
    for(const x of [-.572,.572]){
      c.block(p(x,.273*side,.286),X,Y,.17,.1,.18,'bronze',.026)
    }
    const a=X.clone().multiplyScalar(side),o=at(p(0,0,.554),a,.854)
    c.turn(o,a,[[.0,.131],[.045,.128,'brass'],[.087,.11,'iron'],[.093,.083,'lamp'],
      [.126,.068],[.141,.028]],'ink',12)
    const rail=[-.83,-.827,-.787,.787,.827,.83]
    c.tube(rail.map((x,i)=>p(x,.421*side,[.567,.785,.834,.834,.785,.567][i])),.022,'brass')
  }
  // The low pressure vessel rides at the front. Its fill line meets the
  // watering trough at the rear, protected by a pair of brass side bows.
  const o=p(.503,0,.59)
  c.turn(o,Z,[[0,.253],[.061,.299,'brass'],[.098,.299,'milk'],[.499,.293,'brass'],
    [.529,.296,'clinker'],[.628,.263],[.715,.139,'bronze'],[.729,.12],[.812,.12,'brass'],
    [.832,.16],[.881,.159],[.902,.056]],'ink',16)
  c.bow(p(.503,0,.886),Z,.296,.015,'glaze')
  for(const side of [-1,1]){
    const axis=Y.clone().multiplyScalar(side)
    c.turn(at(p(.503,0,1.07),axis,.261),axis,[[0,.131],[.064,.136,'brass'],
      [.088,.121,'ink'],[.09,.096,'milk']],'bronze')
    const v=at(p(.503,0,1.07),axis,.353)
    c.tube([at(v,X,-.035).addScaledVector(Z,-.031),at(v,X,.043).addScaledVector(Z,.064)],
      .012,'clinker')
    c.tube([p(.46,.21*side,.71),p(.24,.247*side,.71),p(.178,.28*side,.794),
      p(.178,.28*side,.906),p(.124,.28*side,.967),p(.078,.28*side,.967)],.023,'bronze')
  }
  c.block(p(-.334,0,.798),X,Y,.917,.764,.419,'milk',.066)
  c.block(p(-.334,0,.7),X,Y,.954,.79,.068,'clinker')
  c.block(p(-.334,0,.979),X,Y,.965,.816,.085,'glaze')
  c.block(p(-.334,0,1.017),X,Y,.851,.724,.038,'soil',.015)
  c.emit()
  const box=cast(world,truck,'养护车 · 苗圃',p(-.334,0,1.022),false,21,9)
  for(const [x,y,f,t] of [[-.19,.155,.61,'cream'],[-.19,-.155,1.58,'coral'],
    [.155,.155,3.4,'coral'],[.155,-.155,4.9,'primrose']]){
    sprig(box,p(x,y,0),1.194,f,t,5)
  }
  const blooms=box.emit()
  move(blooms,'rotation','x',0,0,[.032,2.29,3.4],[.016,3.86,.4])
}
