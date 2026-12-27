// The three front doors, returning walls and sloped repair counter were
// surveyed on the retained full meshes. Local coordinates in metres, Z up.
import {p,Z,at,cast,group,on,ring} from '../../street/metal.mjs'
import {beam,curve,pin} from '../bench.mjs'
import {fitWard} from '../../ritual/ward.mjs'

export const sites=[
  [25.09047255,7.67126472,-.47630429,.87928052,1.03192354,.76662825,5.801,.672,.994626],
  [24.99054092,1.7850828,-.50587686,-.86260571,1.04091173,.84810708,0,.577379,1.002878],
  [30.06626042,4.40456226,.99617081,-.08742831,1.23615411,.77546971,5.781,.672,1.003472],
  [22.64581788,4.67997516,-.9999878,-.00493924,1.38414679,1.29807157]
]
function site([x,y,a,b,w,d,drip,lx,ly]){
  const v=p(a,b).normalize(),t=Z.clone().cross(v)
  const q=(l,r,h)=>at(at(p(0,0,h),t,l),v,r)
  return {base:p(x,y,2.04),q,w,d,t,v,drip,lx,ly}
}

function glassClips(c,{q,lx,ly,v,t}){
  // The existing lamp and bronze hood were separated by 3 mm. Seat the
  // glass into an annulus and lash its bottom cup back to the same rim.
  const o=q(lx,ly,2.03)
  c.turn(o,Z,[[.094,.103],[.105,.118,'brass'],[.122,.128,'satin'],
    [.135,.128],[.143,.112],[.139,.078],[.095,.078]],'satin',12,true)
  c.turn(o,Z,[[-.161,.031],[-.15,.083,'bronze'],[-.128,.094],
    [-.111,.089,'satin'],[-.1,.063]],'graphite',10)
  ring(4,a=>{
    const u=on(t,v,a+.55)
    const eye=(r,h)=>at(at(o,u,r),Z,h)
    c.tube([eye(.078,-.132),eye(.108,-.071),eye(.121,.052),eye(.116,.122)],.009,'satin',5)
  })
}

function drain(c,{q,t,w,d,drip}){
  // Catch the folded side eave immediately over its existing vertical pipe.
  const x=w+.119,y=d-.231
  const o=q(x,y,drip)
  // The walnut fascia sits 150 mm beyond the pipe axis. Roll a short
  // collector under it, with an exposed, curved shoe over the outer edge.
  c.turn(o,Z,[[-.223,.079],[-.215,.096,'bronze'],[-.195,.098],
    [-.184,.091,'satin'],[-.159,.106],[-.153,.116,'copperleaf'],
    [-.132,.116],[-.13,.054],[-.218,.056]],'satin',14,true)
  const sole=(x,z)=>at(at(o,t,x),Z,z)
  c.tube(curve([sole(.072,-.177),sole(.169,-.177),
    sole(.202,-.146),sole(.202,-.052)],7),.038,'graphite',10)
  c.turn(sole(.146,-.052),t,[[-.012,.054],[.013,.067,'bronze'],
    [.028,.066],[.038,.056,'satin'],[.069,.054],[.08,.046],
    [.084,.041,'brass'],[.093,.029]],'satin',12)
}

function vent(c,{q,t,v,d}){
  // Surface intake on the unbroken return above the existing timber diagonal.
  const x=.413,h=2.064
  const atWall=(i,j,depth)=>q(x+i,-d-depth,h+j)
  c.block(atWall(0,0,.012),t,Z,.747,.723,.043,'carbon',.009)
  for(const s of [-1,1]){
    c.block(atWall(s*.338,0,.044),t,Z,.065,.721,.067,'satin',.009)
    c.block(atWall(0,s*.336,.046),t,Z,.648,.058,.059,'bronze',.009)
    const n=v.clone().negate()
    for(const z of [-.263,.263])pin(c,atWall(s*.337,z,.079),n,.024,'brass')
  }
  const along=v.clone().multiplyScalar(.80).addScaledVector(Z,.6)
  for(let j=-2;j<=2;j++){
    c.block(atWall(0,j*.115,.067),t,along,.639,.126,.026,'graphite',.005)
  }
  c.block(atWall(0,.345,.093),t,along,.826,.203,.041,'bronze',.008)
}

function handwheel(c,o,n,u,v,r,key){
  c.turn(o,n,[[-.069,.049],[-.041,.074,'bronze'],[.018,.074],
    [.039,.059,'satin'],[.054,.033]],'graphite',10)
  pin(c,at(o,n,.057),n,.032,'brass')
  c.bow(o,n,r,.018,key,20)
  ring(5,a=>{
    const dir=on(u,v,a+.21)
    c.tube([at(o,dir,.056),at(o,dir,r)],.014,'satin',5)
  })
}

function returnValve(c,{q,t,v,d}){
  const n=v.clone().negate(),x=.714
  const u=(r,z)=>q(x,-d-r,z)
  // The isolation valve and the relief elbow have two real wall seats.
  const h=[1.296,2.449]
  for(const [i,z]of h.entries()){
    const s=i?-1:1
    c.turn(u(0,z),n,[[-.029,.098],[-.013,.135,'satin'],
       [.026,.135,'bronze'],[.037,.118],[.054,.069]],'graphite',12)
    c.tube(curve([u(.024,z),u(.074,z),u(.115,z+s*.042),u(.115,z+s*.094)],5),
      .058,'copperleaf',9)
  }
  c.turn(u(.115,1.865),Z,[[-.497,.056],[-.283,.056,'bronze'],
    [-.263,.081],[-.224,.081,'graphite'],[-.209,.056],[-.107,.056],
    [-.063,.119,'bronze'],[.055,.119],[.12,.056,'copperleaf'],
    [.267,.056,'satin'],[.279,.086],[.311,.086],[.328,.057],[.516,.057]],'copperleaf',11)
  c.turn(u(.139,1.87),n,[[0,.077],[.079,.093,'bronze'],[.102,.076],
    [.112,.048],[.163,.04]],'graphite',12)
  handwheel(c,u(.312,1.87),n,t,Z,.166,'wax')
}

function chimney(c,{q}){
  // Retain the ochre bulb and octagonal lantern. Roll its two metal edges
  // and sleeve the real spindle below the weather tip.
  const lamp=q(0,0,4.117)
  for(const [z,r]of [[-.261,.278],[.244,.279]]){
    c.turn(at(lamp,Z,z),Z,[[-.031,r-.036],[-.027,r-.004,'bronze'],
      [.009,r],[.027,r-.025],[.024,r-.06],[-.03,r-.06]],'satin',16,true)
  }
  c.turn(lamp,Z,[[.562,.099],[.581,.136,'satin'],[.62,.137],
    [.657,.119,'bronze'],[.669,.103]],'bronze',12)
}

function gauge(c,{q,v,t}){
  const o=q(-.737,-.249,1.577)
  // A single ivory face, brass retaining nut and pointer. No printed marks.
  c.turn(q(-.737,-.282,1.208),Z,[[-.018,.107],[.024,.101,'bronze'],
    [.047,.072],[.064,.043,'graphite'],[.178,.042],[.218,.065]],'satin',10)
  c.turn(o,v,[[-.104,.169],[-.073,.213,'satin'],[.017,.217,'bronze'],
    [.039,.199],[.04,.175,'carbon'],[.026,.172],[.01,.159,'vellum']],'graphite',20)
  const dial=at(o,v,.01)
  for(let i=-3;i<=3;i++){
    const u=on(Z,t,i*.687)
    c.tube([at(at(dial,u,.113),v,.003),at(at(dial,u,.143),v,.003)],
      i%3===0?.008:.005,'graphite',4)
  }
  const dir=on(Z,t,.87)
  c.tube([at(at(dial,v,.012),dir,-.047),at(at(dial,v,.012),dir,.121)],
    [.013,.005],'wax',6)
  pin(c,at(dial,v,.008),v,.029,'bronze')
}

function counter(c,lot){
  const {q,t,v}=lot
  // Clear the original inner lining by about 10 mm. The shelf is tenoned
  // into the two cheeks of this existing 481 mm deep opening.
  c.block(q(0,-.332,1.177),t,v,2.398,.277,.081,'oak',.013)
  c.block(q(0,-.196,1.155),t,Z,2.357,.042,.031,'satin',.007)
  for(const s of [-1,1]){
    const x=s*1.053
    c.block(q(x,-.462,1.029),t,Z,.096,.28,.063,'graphite',.011)
    beam(c,q(x,-.443,.944),q(x,-.229,1.153),t,.06,.051,'bronze')
    pin(c,q(x,-.176,1.153),v,.022,'brass')
  }
  gauge(c,lot)
  // Fasten the old cedar case. Leave the middle top bay open for daylight.
  c.block(q(-.734,-.054,.733),t,Z,.062,.139,.027,'graphite',.005)
  pin(c,q(-.734,-.039,.756),v,.019,'brass')
  c.tube([q(-.803,-.194,.92),q(-.803,-.194,.976),q(-.664,-.194,.976),
    q(-.664,-.194,.92)],.015,'satin',6)
  // Valve in a bench vise, jaws resting on the wooden sill.
  c.block(q(0,-.259,.523),t,v,.452,.282,.097,'iron',.012)
  c.block(q(0,-.345,.688),t,Z,.163,.264,.119,'graphite',.014)
  c.turn(q(0,-.344,.792),v,[[.001,.084],[.088,.131,'bronze'],
    [.118,.126],[.137,.059,'graphite'],[.204,.04]],'satin',12)
  handwheel(c,q(0,-.146,.792),v,t,Z,.196,'copperleaf')
  // A mismatched pair of machined brass bushings on the service shelf.
  for(const [x,h,r]of [[.61,.258,.126],[.923,.382,.101]]){
    c.turn(q(x,-.336,1.207),Z,[[0,r-.016],[.02,r,'bronze'],[.062,r],
      [.088,r-.023,'satin'],[h-.082,r-.023],[h-.051,r,'brass'],[h-.018,r],
      [h,r-.021],[h-.001,r-.045,'graphite'],[.012,r-.045]],'satin',10,true)
  }
  // A short spare shaft at the right of the opening, seated on two chocks.
  for(const x of [.536,.996])c.block(q(x,-.264,.557),t,v,.113,.259,.167,'oak',.014)
  c.turn(q(.772,-.272,.674),t,[[-.312,.045],[-.267,.048,'satin'],[-.244,.091],
    [-.187,.091,'graphite'],[-.139,.062],[.062,.059,'bronze'],
    [.09,.132],[.138,.132,'satin'],[.161,.057],[.31,.057]],'graphite',12)
}

function marketRoof(c,{q,t,v}){
  c.turn(q(0,.159,2.553),t,[[-1.489,.048],[-1.466,.064,'copperleaf'],
    [1.43,.064,'satin'],[1.466,.072],[1.498,.059]],'satin',10)
  for(const x of [-1.223,-.44,.44,1.223]){
    c.turn(q(x,.159,2.553),t,[[-.031,.068],[-.018,.078,'bronze'],
      [.019,.078],[.031,.069]],'satin',10)
  }
  const foot=q(1.518,-.08,.1)
  c.tube(curve([q(1.456,.159,2.553),q(1.525,.158,2.553),
    q(1.518,-.08,2.478),q(1.518,-.08,2.371)],7),.055,'satin',9)
  c.turn(foot,Z,[[.119,.063],[.16,.063,'satin'],[.18,.05],
    [2.178,.051,'bronze'],[2.257,.062],[2.306,.056]],'copperleaf',9)
  for(const z of [.419,1.392,2.214]){
    c.block(q(1.445,-.069,z),t,Z,.171,.092,.071,'graphite',.01)
    c.turn(q(1.518,-.08,z),Z,[[-.053,.065],[-.021,.077,'brass'],
      [.021,.077],[.053,.061]],'satin',9)
  }
  // This flagstone is 73 mm above the lot origin. Leave a free outlet.
  c.tube(curve([q(1.518,-.08,.266),q(1.518,-.08,.196),
    q(1.518,-.165,.157),q(1.518,-.247,.157)],6),.053,'bronze',8)
}

export function houses(world,shop,move,pulse){
  const root=group(shop,'百井 · 工匠后巷',p())
  const names=['西檐 · 捕水斗和背窗','圆塔 · 灯托和望火台','东檐 · 回气阀和接水斗','内市 · 修阀窗与檐沟']
  for(const [i,row]of sites.entries()){
    const s=site(row)
    const c=cast(world,root,names[i],s.base,true,14,10)
    if(i<3)glassClips(c,s)
    if(i===0||i===2)drain(c,s)
    if(i===0)vent(c,s)
    if(i===1)chimney(c,s)
    if(i===2)returnValve(c,s)
    if(i===3){counter(c,s);marketRoof(c,s)}
    c.emit()
  }
  fitWard(world,root,sites)
  return root
}
