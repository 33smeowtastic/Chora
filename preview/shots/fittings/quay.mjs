// Elevations and shop-front sockets are measured from the retained city
// castings, not estimated from the projected frame. X east, Y north, Z up.
// The west face of the first house faces the lift. Its original laundry,
// the glass dome's open slot, both doorways and the receiving bench remain.
import {at,cast,p,X,Y,Z,on,ring,tau,finish} from '../street/metal.mjs'
import {guideLights} from './rail-lights.mjs'
import {beam} from '../works/bench.mjs'
import {sides,bend,arc,pin,bolt} from './lathe.mjs'

const west=p(-1),south=p(0,-1)
const arch=Math.PI
Object.assign(finish,{
  quill:[0xe0a858,146,101,10,211],
  boneWhite:[0xe8d6b8,3,103,11,217],
  clove:[0xb45039,16,136,11,196],
  sill:[0x486a83,43,120,11,182],
  tinBlue:[0x356f7c,127,133,10,204],
  tinShade:[0x306975,129,130,10,194],
  wake:[0xf8c276,8,92,0,205,46],
  amberPort:[0xffca78,6,80,0,225,71],
  fernAsh:[0x89aa8e,1,168,0,201],
  flax:[0xebac65,0,173,0,213],
})

// Local x along the sill, y out of the wall, z above the baseline.
function seat(o,u,v){
  return (x,y,z)=>at(at(at(o,u,x),v,y),Z,z)
}

// A lap of sheet metal with a folded return. Input is counterclockwise
// from the weather side. Uses local colour in the creases and the reveal.
function fold(c,profile,offset,paint,back,shade=1){
  const heel=profile.map(t=>t.clone().add(offset))
  c.face(profile,paint,shade)
  c.face([...heel].reverse(),back,.76)
  for(let i=0;i<profile.length;i++){
    const j=(i+1)%profile.length
    c.face([profile[i],heel[i],heel[j],profile[j]],back,i%2?.87:1)
  }
}

// Hand-cranked edge screens cast different silhouettes on the old lamp
// rectangles. Each narrow roll bears on two cast cheeks in the jamb.
function blind(c,pt,u,v,r,top,drop,paint){
  const half=r-.041,q=pt(0,.184,top)
  c.turn(q,u,[[-r-.063,.027],[-half-.011,.037],[-half,.046,'flax'],
    [half,.046,'bronze'],[half+.011,.037],[r+.063,.027]],'bronze',10)
  for(const s of sides){
    c.block(pt(s*(r+.017),.172,top),u,Z,.069,.113,.108,'satin',.009)
    pin(c,pt(s*(r+.017),.225,top),v,.031)
  }
  const n=10,cloth=(i,h,d=0)=>{
    const t=i/n
    return pt((2*t-1)*half,.188+.012*Math.cos(t*6*arch)+d,top-h*(drop+.041*Math.sin(t*arch)))
  }
  for(let i=0;i<n;i++){
    const l=cloth(i,1),r=cloth(i+1,1)
    fold(c,[l,r,cloth(i+1,0),cloth(i,0)],v.clone().multiplyScalar(-.012),
      paint,'burnt',i%3===0?.82:.99)
    const h=cloth(i+.5,1,.003)
    h.z-=.073
    fold(c,[l,h,r],v.clone().multiplyScalar(-.018),'quill','oak')
  }
  const w=pt(-r+.079,.215,top)
  c.tube([w,at(w,Z,-drop-.175)],.009,'satin',5)
  c.turn(at(w,Z,-drop-.179),Z,[[-.043,.022],[.001,.025],[.036,.01]],'quill',7)
}

function window(c,o,u,v,r,h,rise,shade,paint){
  const pt=seat(o,u,v),spring=h-rise,cap=rise>.2
  c.block(pt(0,.243,-.062),u,Z,r*2+.366,.106,.234,'oak',.015)
  c.block(pt(0,.363,-.029),u,Z,r*2+.337,.038,.037,'quill',.008)
  for(const s of sides){
    const x=s*(r+.068)
    c.block(pt(x,.183,.5*spring),u,Z,.112,spring+.081,.123,paint,.009)
    c.block(pt(s*(r+.023),.244,.5*spring),u,Z,.027,spring-.074,.024,'bronze',.005)
    c.block(pt(x,.186,spring),u,Z,.209,.128,.199,'satin',.01)
    pin(c,pt(x,.278,spring),v,.047,'quill')
    beam(c,pt(x,.043,-.375),pt(x,.299,-.099),v,.097,.073,'bronze')
  }
  if(cap){
    // A shallow segmental arch in the repair room, a semicircular
    // fanlight in the house. Each cut stone sits on the actual curve.
    const surface=(a,b,d)=>pt((r+b)*Math.sin(a),d,spring+(rise+b)*Math.cos(a))
    for(let i=-5;i<=5;i++){
      const a=(i-.484)*arch/11,b=(i+.484)*arch/11
      const cut=i===0?.23:.142
      const d=i===0?.301:.235
      fold(c,[surface(a,.032,d),surface(b,.032,d),surface(b,cut,d),surface(a,cut,d)],
           v.clone().multiplyScalar(-.171), i===0?'quill':i%2?'boneWhite':'vellum','satin')
    }
    c.tube(Array.from({length:17},(_,i)=>surface((i/16-.5)*arch,.018,.248)),.022,'bronze',7)
    c.block(pt(0,.157,spring),u,Z,2*r+.109,.052,.064,'satin',.008)
    for(const i of [-1,0,1]){
      const a=i*.758
      c.tube([pt(0,.157,spring),surface(a,-.023,.157)],.015,'quill',5)
    }
    pin(c,pt(0,.163,spring),v,.059,'brass')
  }else{
    c.block(pt(0,.183,h+.148),u,Z,2*r+.444,.091,.209,'satin',.012)
    c.block(pt(0,.225,h+.075),u,Z,2*r+.401,.044,.214,'quill',.007)
  }
  if(shade)blind(c,pt,u,v,r,spring-.045,shade,paint==='sill'?'sill':'clove')
}

// Sill pots with folded leaves on actual stems, fixed into the shade of
// the lintel. A tempered lip keeps the sill and wet soil separate.
function herbBox(c,o,u,v,w,seed){
  const pt=seat(o,u,v)
  c.block(pt(0,.289,.082),u,Z,w,.216,.279,'clove',.021)
  c.block(pt(0,.289,.177),u,Z,w+.039,.047,.328,'flax',.008)
  c.block(pt(0,.289,.206),u,Z,w-.058,.032,.273,'soil',.006)
  for(const s of sides){
    c.block(pt(w*s*.36,.439,.082),u,Z,.054,.163,.031,'bronze',.006)
    pin(c,pt(w*s*.36,.452,.112),v,.019)
  }
  for(let j=0;j<11;j++){
    const k=j*2.39+seed
    const x=.417*w*Math.sin(k)
    const root=pt(x,.27+.05*Math.cos(k),.203)
    const high=.236+.082*Math.cos(2*k)-.187*(j%4===0)
    const shoot=(a,b,h)=>pt(x+a,.315+b,h+.203)
    const arm=bend(root,shoot(.081*Math.cos(k),.044,.121),
      shoot(.111*Math.cos(k),.089,high+.067),shoot(.162*Math.cos(k),.072*(j%3)+.139,high),4)
    c.tube(arm,.009,'sage',5)
    for(let i=1;i<5;i++){
      const a=k+2.4*i,dir=on(u,v,a),lateral=on(v,u,-a)
      const foot=arm[i],end=at(at(foot,dir,.166),Z,.082*Math.cos(a*.59))
      const lead=foot.clone().lerp(end,.47),fold=at(lead,Z,.031)
      for(const side of sides){
        const l=at(lead,lateral,side*.047),paint=(j+i)%3?'laurel':'fernAsh'
        const f=side===1?[foot,fold,l]:[foot,l,fold]
        c.face(f,paint,.96)
        c.face(side===1?[fold,end,l]:[fold,l,end],paint,1.06)
      }
    }
    if(j%3===0)c.turn(arm.at(-1),Z,[[0,.018],[.046,.061],[.067,.041]],j%2?'clove':'primrose',7)
  }
}

// Left side, the house behind the sky clock. The 01 deck has a pair
// of tall arches over its foot, and three lights per inhabited floor.
function gallery(world,parent){
  const c=cast(world,parent,'观星台 · 西窗与晾台',p(-23.15,20.75,0),true,12,23)
  const u=south,v=west,pt=seat(p(),u,v)
  for(const s of sides){
    window(c,pt(s*1.1715,0,2.991),u,v,.6535,2.071,.6535,0,'sill')
    // Two racks of slender waxed dividers show through the unlit arches.
    // They are staggered so this level reads as a book store, not shutters.
    const a=pt(s*1.1715,.163,3.058)
    for(const z of [.021,.546,.981]){
      c.block(at(a,Z,z),u,Z,1.275,.041,.144,'satin',.007)
      for(let i=0;i<7;i++){
        const f=7*z+i*1.82+s,h=.191+.145*(.5+.5*Math.cos(f))
        const q=at(at(a,u,.134*(i-3)),Z,z+.016+.5*h)
        if(z===.981&&i>4)continue
        c.block(q,u,Z,.095+.012*Math.sin(f),h,.091,['sill','clove','burnt','oak'][i%4],.006)
        c.block(at(at(q,v,.048),Z,.26*h),u,Z,.076,.032,.011,'vellum',.002)
      }
    }
    herbBox(c,pt(s*1.1715,0,3.018),u,v,.842,1.23+s)
  }
  // The rounded central head and projecting drip rail are cut back at
  // the clothesline. No casing projects as far as the moving cloth.
  for(let storey=0;storey<2;storey++){
    const z=6.612+3.17*storey
    for(let i=-1;i<=1;i++){
      const o=pt(i*1.705,0,z)
      window(c,o,u,v,.519,1.89,i?0:.519,i?(i-.3*storey>0?.355:.533):0,
          i===0?'burnt':(i>0)===!!storey?'sill':'clove')
      if(i&&((i===1)===!!storey))herbBox(c,at(o,Z,.011),u,v,.953,4.08+i)
    }
    for(const i of [-2.613,-.865,.865,2.613]){
      c.block(pt(i,.082,z+.969),u,Z,.093,2.941,.173,'satin',.013)
      for(const d of [-.244,.671,2.005]){
        c.block(pt(i,.158,z+d),u,Z,.135,.128,.093,'iron',.013)
        bolt(c,pt(i,.205,z+d),v,.041,'quill')
      }
    }
  }
  // Window cornices and gallery knees return into the ashlar bed.
  for(const h of [2.079,5.998,9.234,12.204]){
    const d=h===9.234?.895:.428
    c.block(pt(0,d*.44,h),u,Z,5.584,.154,d,'burnt',.013)
    c.block(pt(0,d-.013,h),u,Z,5.658,.071,.103,'copperleaf',.012)
    for(let j=-3;j<=3;j++){
      const x=j*.84
      c.tube(bend(pt(x,.049,h-.511),pt(x,.087,h-.127),pt(x,d-.172,h-.283),
        pt(x,d-.033,h-.058),6),.048,'satin',7)
      c.block(pt(x,d-.024,h),u,Z,.103,.164,.139,'bronze',.011)
      pin(c,pt(x,d+.048,h),v,.035,'quill')
    }
  }
  // Rainwater drains past the corner and down the foundation instead
  // of ending in mid-air beneath the metal roof.
  for(const s of sides){
    const x=2.688*s
    c.tube([pt(x,.329,12.201),pt(x,.327,11.927),pt(x,.461,11.682),
            pt(x,.461,9.538),pt(x,.346,9.263),pt(x,.346,2.739),pt(x,.296,2.16),
            pt(x,.157,1.831),pt(x,-.051,1.698)],.074,'bronze',10)
    for(const h of [2.31,5.14,8.06,11.42]){
      const d=h>10?.461:.346
      c.block(pt(x,d*.54,h),u,Z,.111,.138,d,'oak',.008)
      c.turn(pt(x,d,h),Z,[[-.073,.081],[-.05,.099],[.051,.1],[.064,.079]],'quill',10)
    }
  }
  return c.emit()
}

// The roof patch of the original inspection room is a single triangle,
// running from a 9.50 m drip line up to the offset hip. Folded seams and
// lapping narrow courses follow that exact rise even on the two side faces.
function roof(c,q){
  const eave=6.614,rise=1.814,pitch=1.16022
  const u=west, width=4.75
  const surface=(x,t,lift)=>q(x,.19-pitch*t+lift,eave+rise*t+lift*.6396)
  const slope=p(0,-pitch,rise).normalize()
  const normal=u.clone().cross(slope).normalize()
  for(let j=0;j<5;j++){
    const count=15-j*3,t=j/5,b=(j+1)/5
    const top=j===4?.986:b
    const x=(i,a)=>(i/count*2-1)*width*(1-a)
    for(let i=0;i<count;i++){
      const l=x(i,t),r=x(i+1,t)
      const pts=[surface(l+.004,t,.046),surface(r-.004,t,.046),
        surface(x(i+1,top)-.003,top,.018),surface(x(i,top)+.003,top,.018)]
      fold(c,pts,normal.clone().multiplyScalar(-.066),
        (i+2*j)%4===2?'tinShade':'tinBlue','graphite',.975+.009*((i*3+j)%4))
    }
    if(j&&j%2===0){
      const r=width*(1-t)
      c.tube([surface(-r,t,.049),surface(r,t,.049)],.022,'copperleaf',7)
    }
  }
  for(const side of sides){
    const seam=(t,a)=>q(side*(width*(1-t)+a*.364),.19-pitch*t+a,eave+rise*t+a)
    c.tube([seam(0,.031),seam(1,.031)],.073,'satin',9)
    c.tube([seam(0,.085),seam(1,.085)],.032,'quill',7)
    // On the end slope the fall is across X, tapering toward the ridge.
    const from=side*width,up=p(side*width,0,rise).normalize()
    for(let j=1;j<=7;j++){
      const t=j/8
      const a=at(q(from*(1-t),.19-pitch*t,eave+rise*t),up,.031)
      const b=at(q(from*(1-t),-2.97+pitch*t,eave+rise*t),up,.031)
      beam(c,a,b,up,.069,.083,j%3===0?'bronze':'tinBlue',.008)
    }
  }
  c.turn(q(0,-1.39,8.434),Y,[[-.612,.095],[-.54,.106,'bronze'],
    [-.431,.116,'satin'],[.438,.115,'bronze'],[.581,.121,'quill'],[.66,.054]],'tinBlue',14)
  const crown=q(0,-.96,8.418)
  c.turn(crown,Z,[[-.032,.161],[.076,.17,'quill'],[.112,.148,'bronze'],
    [.153,.089,'satin'],[.226,.068,'quill'],[.311,.01]],'satin',12)
  c.turn(q(0,.189,6.555),u,[[-4.79,.059],[-4.711,.092],
    [4.693,.092],[4.786,.053]],'satin',12)
  // Two original stacks share a short platform but have different seats.
  for(const [x,z,i]of [[-2.661,9.199,0],[-3.242,8.76,1]]){
    const o=q(x,-1.069,z)
    const r=i?.267:.225
    for(const h of [-.751,-.344,-.105]){
      const center=at(o,Z,h)
      if(i){
        c.block(center,X,Y,.48,.466,.091,'bronze',.014)
        c.block(at(center,Z,.056),X,Y,.466,.457,.037,'quill',.008)
      }else c.turn(center,Z,[[-.08,.188],[-.065,r,'bronze'],[-.016,r],
           [.012,r+.01,'quill'],[.038,r+.006],[.046,.18]],'bronze',14)
    }
    // The neck has a physical gap around its circumference. The cap sits
    // over the terminal in the full city as well as on the packed web flue.
    for(let j=0;j<6;j++){
      const u=on(X,Y,j*tau/6)
      c.tube([at(at(o,Z,-.128),u,r*.88),at(at(o,Z,.047),u,r*.95),
              at(at(o,Z,.268),u,.199)],.024,'bronze',6)
    }
    c.turn(o,Z,[[.191,.212,'rim'],[.225,.278,'quill'],[.275,.278,'tinBlue'],
      [.34,.197,'tinShade'],[.401,.077,'quill'],[.432,.038]],'tinShade',15)
    const heel=q(x,-1.069,eave+rise*(1-Math.abs(x)/width))
    c.turn(heel,Z,[[-.164,.365,'graphite'],[-.061,.374,'bronze'],
      [.061,.328,'satin'],[.106,.269,'quill'],[.128,r]],'graphite',12)
  }
}

// A brass cowl and a duct set through the slope. The fan turns on a
// horizontal spindle. The slow central wheel is offset beyond the blades.
function extractor(world,parent,move,c,q,datum){
  const o=q(0,.307,7.344)
  const frame=seat(o,west,Y)
  c.turn(o,Y,[[-1.064,.526,'carbon'],[-1.021,.592,'tinShade'],[-.153,.592,'satin'],
    [-.117,.633,'quill'],[-.082,.638,'bronze'],[-.044,.602,'satin'],[.007,.598,'quill'],
    [.034,.579,'graphite'],[.034,.511,'bronze'],[-.023,.492,'carbon'],[-.076,.473,'rim'],
    [-.089,.437,'rim'],[-1.028,.396,'carbon']],'carbon',36,true)
  c.turn(at(o,Y,-.071),Y,[[-.082,.513],[.001,.499]],'wake',30)
  ring(12,a=>{
    const q=at(o,on(west,Z,a),.542)
    pin(c,at(q,Y,.038),Y,.026,'quill',7)
  })
  for(const s of sides){
    const base=frame(s*.918,-.171,-.692)
    const neck=frame(s*.569,-.123,-.119)
    c.tube(bend(base,at(base,Z,.519),at(neck,Z,-.408),neck,7),.051,'bronze',7)
    c.block(base,X,Y,.205,.281,.102,'satin',.016)
  }
  const fan=cast(world,parent,'西驿 · 送风轮与偏心铜套',datum.clone().add(o),false,14,18)
  ring(7,a=>{
    const point=(r,t,d)=>on(west,Z,a+t).multiplyScalar(r).addScaledVector(Y,d)
    const wing=[point(.078,-.24,-.026),point(.334,-.103,-.029),
      point(.458,.083,-.012),point(.458,.436,.009),point(.395,.55,.024),point(.11,.23,.013)]
    fold(fan,wing,p(0,-.016,0),'tinShade','satin')
    fan.tube(wing.slice(0,4),.014,'quill',5)
  })
  fan.turn(p(),Y,[[-.09,.074],[-.015,.126,'bronze'],[.02,.116,'quill'],
    [.052,.094,'clove'],[.076,.066],[.089,.027]],'bronze',14)
  move(fan.emit(),'rotation','z',.358,-.83,[.044,1.31,.59])
}

function loft(c,q){
  // The window returns are .341 / .246 m deep. Place silhouettes
  // between the original projection wall and the glazing bars.
  const u=west,v=Y
  for(let i=0;i<4;i++){
    const x=2.28*(i-1.5),detail=i%2===0,r=detail?.93252:.75354
    const high=detail?1.822:1.761
    window(c,q(x,0,4.366),u,v,r,high,.247,0,i%2?'sill':'burnt')
    const origin=q(x,detail?-.219:-.147,4.411)
    const pt=seat(origin,u,v)
    for(const side of sides){
      c.tube([pt(side*(r-.075),.012,0),pt(side*(r-.075),.012,high-.223)],.028,'satin',7)
    }
    c.block(pt(0,0,.22),u,Z,2*r,.072,.128,'oak',.01)
    c.block(pt(0,0,high-.403),u,Z,2*r,.041,.058,'oak',.007)
    for(let j=-1;j<=1;j++){
      const h=.172+.181*(1+Math.cos(1.73*i+3*j))
      const a=pt(j*.27-.12,0,.241)
      if((i+j)%2===0)c.turn(a,Z,[[-.012,.076],[h*.64,.082,'satin'],[h*.79,.043],
        [h*.93,.044,'brass'],[h,.057]],'ink',7)
      else c.block(at(a,Z,.5*h),u,Z,.132,h,.094,'burnt',.008)
    }
    for(const s of sides){
      const t=detail?.51:.398
      beam(c,pt(r*s,0,high-.402),pt(t*s,0,high-.776),v,.037,.042,'satin')
    }
    if(i===0||i===2)herbBox(c,q(x+.062,.054,4.378),u,v,.957,1.629*i+.412)
  }
  for(let i=0;i<=4;i++){
    const x=2.28*(i-2)
    c.block(q(x,.097,5.086),u,Z,.137,2.968,.196,'wenge',.013)
    c.block(q(x,.189,5.081),u,Z,.063,2.617,.037,'copperleaf',.006)
    for(const h of [3.711,4.296,6.433]){
      c.block(q(x,.093,h),u,Z,.276,.143,.266,'bronze',.012)
      pin(c,q(x,.232,h),v,.044,'quill')
    }
    for(const side of sides){
      if(Math.abs(x+.275*side)>4.55)continue
      c.tube(bend(q(x,.205,6.072),q(x+side*.01,.23,6.345),q(x+side*.147,.23,6.438),
             q(x+side*.326,.227,6.481),6),.042,'satin',7)
    }
    const a=q(x,.258,6.535)
    c.turn(a,Y,[[-.106,.081],[.061,.092],[.083,.063]],'satin',9)
  }
  c.block(q(0,.164,3.713),X,Z,9.236,.164,.203,'burnt',.012)
  c.tube([q(-4.618,.258,3.738),q(4.618,.258,3.738)],.044,'quill',8)
  // Carry the gutter down behind the outer corbel and into the apron.
  for(const s of sides){
    const x=s*4.59
    c.tube([q(x,.235,6.568),q(x,.386,6.515),q(x,.405,6.334),
      q(x,.405,4.14),q(x,.473,3.826),q(x,.473,3.508),q(x,.273,3.317),
      q(x,.176,3.234),q(x,.176,.075),q(x,.17,-.047)],.079,'bronze',10)
    for(const h of [1.743,3.913,5.921]){
      const reach=h<3?.176:.42
      c.block(q(x,reach*.49,h),u,Z,.114,.134,reach,'oak',.013)
      c.turn(q(x,reach,h),Z,[[-.064,.081],[-.044,.114],[.012,.114,'quill'],
        [.042,.102],[.066,.092]],'satin',11)
    }
  }
}

function workshop(world,parent,move){
  const datum=p(-37.93,11.40,-1.16)
  const c=cast(world,parent,'西驿 · 检修间铜瓦与开窗',datum,true,12,17)
  const q=seat(p(),west,Y)
  roof(c,q)
  extractor(world,parent,move,c,q,datum)
  loft(c,q)
  guideLights(c,datum)
  return c.emit()
}

// Back of the white dome, Z measured from the original rotating drum.
// The slit and refractor remain untouched on the opposite face.
function dome(world,parent){
  const c=cast(world,parent,'观星台 · 瓷穹子午仪与气窗',p(-18.083,20.75,13.325),true,22,13)
  const start=arch*.5-1.271+.238,increment=(tau-.476)/12
  for(let i=3;i<=8;i++){
    const angle=start+increment*i
    const radial=on(X,Y,angle)
    const profile=[[2.775,.601],[2.942,1.078],[2.975,1.521],[2.907,1.964],
      [2.784,2.388],[2.516,2.875],[2.164,3.211],[1.754,3.504],[1.253,3.731],[.831,3.873]]
    c.tube(profile.map(([r,z])=>at(p(0,0,z),radial,r+.046)),.038,'satin',8)
    for(const j of [1,3,5,7]){
      const [r,z]=profile[j]
      const o=at(p(0,0,z),radial,r+.027)
      c.turn(o,radial,[[-.086,.062],[-.011,.093],[.061,.094,'quill'],[.084,.074]],'bronze',9)
      bolt(c,at(o,radial,.083),radial,.046,'quill')
    }
  }
  for(const [r,z]of [[2.764,.421],[2.774,2.472],[1.762,3.518]]){
    arc(c,p(0,0,z),X,Y,r,start+3*increment,start+8*increment,.031,.027,'copperleaf',32)
  }
  // Three tilted viewing ports nest in the curved porcelain. A central
  // opening has a pressure hand and the smaller cheeks have real louvers.
  for(let i=0;i<3;i++){
    const radial=on(X,Y,start+increment*(4.5+i))
    const u=Z.clone().cross(radial),v=at(Z,radial,-.367).normalize()
    const n=u.clone().cross(v),r=i===1?.389:.248
    const o=at(p(0,0,2.279),radial,2.918)
    c.turn(o,n,[[-.228,r*1.17,'satin'],[-.135,r*1.19,'tinBlue'],[-.037,r*1.17,'bronze'],
      [.021,r*1.096,'quill'],[.050,r*1.025,'satin'],[.052,.881*r,'graphite'],
      [.011,.81*r],[-.145,.79*r]],'bronze',24,true)
    c.turn(o,n,[[-.145,.871*r],[.004,.891*r]],i===1?'wake':'ink',21)
    ring(8,a=>pin(c,at(at(o,n,.052),on(u,v,a),r*.967),n,.024,'quill',7))
    if(i===1){
      for(let j=-5;j<=5;j++){
        const d=on(v,u,j*.328)
        c.tube([at(at(o,n,.017),d,.241),at(at(o,n,.017),d,.329)],.016,'burnt',5)
      }
      c.tube([at(at(o,n,.031),v,-.074),at(at(o,n,.031),on(v,u,-.784),.219)],.023,'clove',6)
      c.turn(o,n,[[-.024,.035],[.018,.043,'bronze'],[.044,.036]],'satin',10)
      pin(c,at(o,n,.047),n,.048,'quill',9)
    }else for(const j of [-1,0,1]){
      const a=at(at(o,n,.029),v,j*r*.396)
      c.block(a,u,at(v,n,-.42).normalize(),r*(j?1.54:1.71),.047,.039,'satin',.008)
    }
  }
  // Crimped band clamped over the lower drum. Ends butt against the
  // existing seams and leave both service tubes clear.
  for(let j=0;j<17;j++){
    const a=start+increment*(3+j*.31)
    const d=on(X,Y,a)
    const foot=at(p(0,0,.573),d,2.827)
    c.block(foot,d,Z,.118,j%3===0?.241:.187,.059,j%3===0?'quill':'bronze',.01)
  }
  return c.emit()
}

function coppertop(world,parent){
  // The far blue dome has twelve stamped meridians on its web skin.
  // Bridge the broad bare gores with brackets and a narrow folded rim.
  const c=cast(world,parent,'栈城 02 · 铜顶气楼与采光带',p(-20.8,-10.1,2.4),true,16,12)
  const path=[[2.325,13.402],[2.304,13.679],[2.020,13.861],
    [1.96,14.219],[1.806,15.101],[1.234,15.713],[.690,15.982],[.325,16.20]]
  ring(12,(angle,i)=>{
    const n=on(X,Y,angle+.2945243),t=Z.clone().cross(n)
    const route=path.map(([r,z])=>at(p(0,0,z),n,r+.043))
    c.tube(route,.058,i%2?'quill':'bronze',7)
    c.block(route[1],t,Z,.161,.176,.155,'bronze',.011)
    pin(c,at(route[1],n,.078),n,.046)
    c.block(route[4],t,Z,.139,.127,.147,'satin',.012)
    if(i%2===0){
      const outward=on(X,Y,angle+.2945243+tau/24)
      const pos=at(p(0,0,14.511),outward,1.867)
      const axis=at(outward,Z,.227).normalize()
      c.turn(pos,axis,[[-.156,.293],[-.065,.276,'bronze'],[.109,.246,'quill'],
        [.121,.226,'bronze'],[.128,.201,'graphite'],[.056,.189],[-.139,.189]],'satin',15,true)
      c.turn(pos,axis,[[.013,.209],[.079,.204]],'wake',14)
      c.tube([at(at(pos,axis,.114),t,-.217),at(at(pos,axis,.114),t,.217)],.021,'satin',6)
    }
  })
  c.turn(p(),Z,[[13.481,2.271],[13.505,2.386,'quill'],[13.61,2.379,'bronze'],
     [13.721,2.323],[13.718,2.241],[13.5,2.217]],'satin',36,true)
  c.turn(p(),Z,[[16.071,.43],[16.123,.628,'quill'],[16.182,.637,'bronze'],
     [16.217,.512],[16.204,.342],[16.082,.332]],'satin',20,true)
  return c.emit()
}

export function quay(world,parent,move){
  gallery(world,parent)
  dome(world,parent)
  workshop(world,parent,move)
  coppertop(world,parent)
}
