import {at,cast,group,on,p,ring,X,Y,Z} from '../street/metal.mjs'

// Bay 15, between the two sealed doors. Local +Y points into the cellar.
// The glass, drying cloth, inspection lamp and bottles on the front ledge
// stay where they are. All working parts stand behind the existing counter.
const a=Math.PI/8
export const vatOrigin=at(p(24.782,45.68,-.895),on(X,Y,-Math.PI/2-a),5.96*Math.cos(a/2))
const face=p(0,-1)
const kettle=p(.094,1.058),riser=p(-.411,.784)
const saddle=at(riser,Z,1.618).addScaledVector(face,.112).addScaledVector(X,.04)
const spindle=p(kettle.x,.612,1.338)

// The same pressure cycle rocks the regulator, lifts the liquid tell-tale
// and, a fraction later, deflects the fine pointer.
function driven(move,o,channel,key,base,gain,phase){
  move(o,channel,key,base,0,[gain,1.757,1.91+phase],[gain*.176,3.514,3.44+2*phase])
}

function boiler(world,bank){
  const c=cast(world,bank,'发酵池 · 铜收集罐与回流弯管',p(),true)
  // Rolled copper shoulders above a contrasting enamel waist. The warm
  // round upper silhouette is visible over the bottles in the window.
  c.turn(kettle,Z,[[.00089,.303,'iron'],[.034,.303,'satin'],[.068,.271,'marine'],
    [.236,.259,'bronze'],[.274,.293,'brass'],[.312,.293,'satin'],[.375,.259],
    [.413,.277],[.468,.305,'bronze'],[.528,.323],[.65,.329,'brass'],[.679,.328,'ink'],
    [.736,.325,'glaze'],[.958,.325,'brass'],[.988,.329,'bronze'],[1.069,.332],
    [1.413,.332],[1.539,.321],[1.582,.313,'satin'],[1.606,.331,'brass'],
    [1.639,.331,'bronze'],[1.661,.298],[1.718,.27],[1.766,.221],[1.797,.161],
    [1.817,.105,'brass'],[1.836,.099,'satin'],[1.886,.095,'brass'],[1.914,.083]],'bronze',26)
  for(const z of [.704,1.616]){
    ring(12,t=>{
      const d=on(X,Y,t)
      c.turn(at(kettle,d,.318).addScaledVector(Z,z),d,
        [[0,.011],[.014,.016,'brass'],[.019,.011]],'iron',6)
    })
  }
  // Bent pipe from the top cap to the float chamber, with real union
  // nuts on the straight sections and no self-intersecting tight elbows.
  const A=p(kettle.x,kettle.y,2.033),B=p(riser.x,riser.y,2.033)
  const drift=B.clone().sub(A).normalize(),r=.112
  const route=[at(kettle,Z,1.866)]
  for(let i=0;i<=6;i++){
    const t=i*Math.PI/12
    route.push(at(A,drift,r*(1-Math.cos(t))).addScaledVector(Z,r*(Math.sin(t)-1)))
  }
  for(let i=0;i<=6;i++){
    const t=i*Math.PI/12
    route.push(at(B,drift,r*(Math.sin(t)-1)).addScaledVector(Z,r*(Math.cos(t)-1)))
  }
  route.push(at(riser,Z,1.831))
  c.tube(route,.044,'bronze',12)
  for(const x of [.24,.75]){
    c.turn(A.clone().lerp(B,x),drift,
      [[-.033,.047],[-.024,.061,'ink'],[.021,.061,'brass'],[.032,.047]],'brass',8)
  }
  // Return elbow entering the base and the lower buffer of the tell-tale.
  const angle=kettle.clone().sub(riser).normalize()
  c.tube([at(riser,Z,.56),at(riser,angle,.17).addScaledVector(Z,.56),
    at(riser,angle,.268).addScaledVector(Z,.56)],.047,'bronze',10)
  c.turn(at(riser,Z,.56),angle,[[.131,.049],[.14,.063,'brass'],[.194,.063],[.2,.049]],'iron',8)
  c.emit()
}

function pressure(world,bank,move){
  const c=cast(world,bank,'发酵池 · 液位管与表盘',p(),true)
  // A sight tube set between rails. Only the small float changes height.
  c.turn(riser,Z,[[.00089,.134,'iron'],[.039,.134],[.082,.098,'marine'],
    [.47,.096,'satin'],[.497,.123],[.622,.123,'brass'],[.639,.116,'ink'],[.694,.096,'brass'],
    [.718,.105],[.773,.108,'satin'],[.804,.081,'ochre'],[1.638,.081,'brass'],
    [1.669,.105],[1.745,.101,'satin'],[1.862,.093,'ink'],[1.876,.084,'brass'],
    [1.894,.082]],'bronze',16)
  for(const s of [-1,1]){
    const post=at(riser,X,s*.128)
    c.tube([at(riser,Z,.744),at(post,Z,.744)],.018,'brass',7)
    c.tube([at(post,Z,.744),at(post,Z,1.716)],.013,'brass',6)
    c.tube([at(post,Z,1.716),at(riser,Z,1.716)],.018,'brass',7)
  }
  for(let i=0;i<10;i++){
    const z=.846+i*.082
    c.tube([at(riser,Z,z).add(p(-.128,-.006)),
      at(riser,Z,z).add(p(i%3?-.151:-.174,-.006))],.006,'milk',5)
  }
  const bob=cast(world,bank,'发酵池 · 液位浮标',at(riser,Z,1.27))
  bob.turn(p(),Z,[[-.043,.085],[-.033,.107,'milk'],[.029,.107,'brass'],[.042,.085],
    [.039,.083,'iron'],[-.042,.083]],'brass',18,true)
  driven(move,bob.emit(),'position','y',1.27,.091,-.29)

  c.turn(saddle,face,[[-.105,.075],[-.063,.136,'marine'],[-.015,.158],
    [.012,.161,'brass'],[.026,.148,'milk'],[.027,.13]],'bronze',20)
  for(let i=0;i<=12;i++){
    const vec=on(X,Z,Math.PI*(1.211-i*.117))
    const tick=at(saddle,face,.03)
    c.tube([at(tick,vec,i%3?.11:.091),at(tick,vec,.123)],i%3?.003:.005,'ink',5)
  }
  const needle=cast(world,bank,'发酵池 · 表针',at(saddle,face,.041))
  needle.turn(p(),face,[[-.021,.022],[.008,.021],[.016,.013,'brass']], 'iron',10)
  needle.tube([p(0,0,-.041),p(),p(0,0,.109)],[.012,.009,.004],'clinker',6)
  driven(move,needle.emit(),'rotation','z',.28,.633,-.41)
  // A round packing plate seals the valve boss into the copper shell.
  c.turn(spindle,face,[[-.168,.137],[-.116,.148,'brass'],[-.099,.128,'ink'],
    [-.088,.113,'bronze'],[-.065,.079,'brass'],[-.048,.054,'iron'],[.016,.032]],'satin',16)
  c.emit()
}

function valve(world,bank,move){
  // Handwheel with three curved spokes, a crank grip and a register key.
  // The rotation is about the actual outboard spindle, not the world axis.
  const c=cast(world,bank,'发酵池 · 三辐调压阀',spindle)
  c.turn(p(),face,[[-.03,.052],[.013,.06,'brass'],[.038,.041,'marine'],[.054,.023]],'bronze',12)
  c.bow(p(),face,.186,.024,'clinker',24)
  ring(3,t=>{
    const pt=(r,q)=>on(X,Z,t+q).multiplyScalar(r)
    c.tube([pt(.043,0),pt(.083,.06),pt(.126,.196),pt(.168,.378),pt(.185,.505)],
      [.024,.018,.016,.019,.02],'brass',7)
  })
  const grip=on(X,Z,.505).multiplyScalar(.186)
  c.turn(grip,face,[[-.024,.024],[.018,.031,'brass'],[.032,.024,'milk'],
    [.053,.024],[.084,.034],[.097,.024],[.103,.013]],'bronze',10)
  driven(move,c.emit(),'rotation','z',.21,.61,.06)
}

export function cellar(world,root,move){
  const bank=group(root,'发酵池 · 十五号取样窗',vatOrigin)
  bank.rotation.y=-a
  boiler(world,bank)
  pressure(world,bank,move)
  valve(world,bank,move)
}
