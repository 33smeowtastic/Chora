// Fluted gold, ivory and ink from the Folio entrance. The new cabinets
// occupy the existing book bays, outside the mechanism of the desk.
import {X,Y,Z,p,at,on,cast,group,ring} from '../street/metal.mjs'
import {pin,rosette} from '../works/bench.mjs'
import {panel} from './joinery.mjs'
import {instruments} from './armillary.mjs'

const up=p(0,-1,0),pi=Math.PI
function lunette(c,moon){
  const {q,arc,slab}=panel(c,p(),Z,up)
  const colour=moon?'saltGlass':'honeycomb',tint=moon?'wellGlass':'heliotrope'
  // A recessed fan over a cabinet. The pie fan is faceted separately
  // from the gold leading and stone surround, and returns into the books.
  const h=.286
  slab(0,-.316,-.068,1.438,1.228,.185,'blackwood',.022)
  for(let j=-2;j<=2;j++){
    slab(j*.257,-.295,.034,.254,1.168,.037,j===0?tint:Math.abs(j)===1?colour:'wellGlass')
    if(j!==2)slab((j+.5)*.257,-.297,.065,.024,1.175,.036,'goldInk')
  }
  for(const y of [-.633,-.515,-.061])slab(0,y,.083,1.327,.031,.028,'satin')
  slab(0,-.527,.075,1.281,.079,.033,'midnightBlue')
  for(const side of [-1,1]){
    const x=side*.714
    slab(x,-.319,.008,.152,1.245,.31,'lapis',.014)
    slab(x,-.315,.162,.091,1.24,.042,'beatenGold',.009)
    for(const a of [-1,1])slab(x+a*.029,-.328,.19,.014,1.179,.022,'trace')
    for(const y of [-.821,.257]){
      slab(x,y,.128,.209,.102,.2,'satin',.012)
      slab(x,y,.213,.173,.061,.053,'beatenGold')
      pin(c,q(x,y,.252),X,.033,'parchment')
    }
  }
  slab(0,-.907,.019,1.718,.118,.373,'umber',.017)
  slab(0,-.829,.009,1.754,.054,.442,'rimGold',.011)
  slab(0,-.73,.087,1.389,.147,.086,'lapis')
  for(let j=-4;j<=4;j++)pin(c,q(j*.145,-.733,.138),X,j%2?.018:.024,j?'goldInk':'amberFlint')
  arc(0,h,-.034,.039,.704,.109,0,pi,24,k=>k%4<2?tint:colour)
  for(const [a,b,d,w,material] of [[.664,.807,.0,.233,'midnight'],
        [.726,.791,.116,.063,'beatenGold'],[.666,.684,.125,.048,'trace'],
        [.43,.456,.055,.048,'satin']]){
    arc(0,h,d,a,b,w,0,pi,28,material)
  }
  slab(0,h,.099,1.447,.068,.081,'rimGold',.011)
  const eye=q(0,h,.13)
  for(let i=1;i<12;i++){
    const radial=on(Z,up,i*pi/12)
    c.tube([at(eye,radial,.23),at(eye,radial,.673)],i%2?.008:.014,i%2?'satin':'rimGold',5)
  }
  c.turn(eye,X,[[-.18,.217,'blackwood'],[0,.231,'satin'],[.025,.229,'beatenGold'],
    [.038,.207,'lapis'],[.035,.183]],'midnight',36)
  if(moon){
    c.turn(eye,X,[[.036,.142],[.046,.142],[.055,.129]],'parchment',28)
    // An enamel inset occludes the lunar disc and leaves a thin crescent.
    c.turn(at(at(eye,Z,.042),up,.031),X,[[.05,.123],[.062,.126],[.071,.119]],'midnight',28)
    rosette(c,at(at(eye,Z,.067),X,.082),X,.065,'sunline',4)
  }else{
    rosette(c,at(eye,X,.042),X,.169,'sunline',12)
    pin(c,at(eye,X,.057),X,.052,'amberFlint')
  }
  for(const s of [-1,1]){
    const rib=a=>q(s*(.543-.104*Math.sin(a)),-.115+.406*Math.cos(a),.146)
    c.tube(Array.from({length:13},(_,k)=>rib(pi*k/12)),.021,'beatenGold',7)
    const pt=q(s*.243,-.219,.099)
    c.tube([at(pt,up,.519),at(pt,up,.052)],.009,'satin',5)
    rosette(c,pt,X,.095,'trace',4)
  }
}

function clerestory(c){
  // A recessed rose in the high shelf. The spokes align with the mullions
  // of the adjoining cabinets, even as local gravity turns through 90°.
  const o=p()
  const {slab}=panel(c,o,Z,up)
  // Brass stiles tie the rose to the shelf uprights and take the
  // rotational load off the thin glazing. Their backs enter the recess.
  for(const s of [-1,1]){
    slab(s*1.065,0,-.09,.145,2.57,.345,'blackwood',.016)
    slab(s*1.065,0,.088,.031,2.468,.017,'beatenGold')
    slab(0,s*1.077,-.11,2.173,.093,.239,'lapis',.009)
    slab(0,s*1.077,.013,2.16,.023,.026,'rimGold')
    for(const end of [-1,1]){
      slab(s*.904,end*.598,-.058,.32,.105,.159,'satin',.012)
      pin(c,p(.038,-end*.598,s*.974),X,.041)
    }
  }
  c.turn(o,X,[[-.18,.96,'blackwood'],[-.01,1.02,'satin'],[.027,1.018,'beatenGold'],
    [.068,.98,'lapis'],[.063,.905,'rimGold'],[.035,.887,'midnightBlue'],[.027,.853]],'midnightBlue',44)
  c.turn(o,X,[[.01,.292,'satin'],[.092,.27,'beatenGold'],[.104,.227,'teaLight'],
    [.172,.147],[.183,.052]],'amberFlint',24)
  for(const r of [.491,.865])c.bow(at(o,X,.073),X,r,.021,'beatenGold',40)
  ring(12,(a,i)=>{
    const v=on(Z,up,a),u=on(Z,up,a+pi/2)
    const point=(d,w)=>at(at(at(o,v,d),u,w),X,.064)
    c.tube([point(.261,0),point(.479,0),point(.889,0)],.018,'goldInk',5)
    const r=on(Z,up,a+pi/12)
    const stem=(d,h)=>at(at(o,r,d),X,h)
    c.tube([stem(.32,.04),stem(i%2?.59:.733,.063)],.017,i%2?'parchment':'saltGlass',5)
    pin(c,stem(i%2?.59:.733,.064),X,i%2?.029:.043,i%2?'teaLight':'parchment')
  })
}

function orders(c){
  const {slab,q}=panel(c,p(),Z,up)
  // Each run sits on the surveyed 54.07–55.22 pier. The gaps are occupied
  // by the old risers, suspension bow and ladder. No overlay on the sign.
  for(const [a,b] of [[3.64,6.223],[6.881,9.714],[12.117,12.743],[13.215,14.638]]){
    const w=b-a,h=(a+b)*.5
    slab(h,0,-.023,w,.692,.127,'petrol',.012)
    slab(h,0,.041,w-.107,.398,.031,'midnight')
    for(const s of [-1,1]){
      slab(h,s*.327,.049,w+.013,.068,.111,'beatenGold',.01)
      slab(h,s*.232,.053,w-.068,.028,.044,'trace')
    }
    const count=Math.max(2,Math.round(w/.31)),pitch=w/count
    const controls=[]
    for(let i=0;i<count;i++){
      const u=a+pitch*(i+.5),amp=Math.sin(i*1.77+h)
      const gem=q(u,.094*amp,.093)
      controls.push(at(gem,X,-.017))
      if(i%3===0)rosette(c,gem,X,.105,'sunline',8)
      pin(c,gem,X,i%3?.029:.036,i%3?'sunline':'parchment')
      for(const s of [-1,1])slab(u,s*.281,.049,.019,.064,.031,'rimGold')
    }
    c.tube(controls,.009,'goldInk',5)
  }
}

// District 13, wall 33818. The iron collector and its fired jacket share a
// four-sided bore at the UV seam (vertices 73341–45 / 73346–52). Keep the
// original pipe entirely inside the socket, including its quantized corners.
function union(world,parent){
  const c=cast(world,parent,'弦廊 · 集流管黄铜活接',p(-8.591925,59.239975,10.103789),true,10,6)
  // Millimetres along the pipe. Two rolled lips, recessed packing and
  // six wrench flats. The return course is the inside of the same casting.
  const bore=a=>86.56/(Math.abs(Math.cos(a))+Math.abs(Math.sin(a)))
  const flats=a=>94/Math.cos(a-Math.round(a*3/pi)*pi/3)
  const courses=[
    [-69,bore,'satin'],[-69,91,'bronze'],[-65,97,'brass'],
    [-60,105,'brass'],[-56,109,'brass'],[-42,109,'bronze'],
    [-38,103,'satin'],[-36,94,'rim'],[-31,94,'bronze'],
    [-25,flats,'brass'],[25,flats,'bronze'],
    [31,94,'rim'],[36,94,'satin'],[38,103,'bronze'],
    [42,109,'brass'],[56,109,'brass'],[60,105,'brass'],
    [65,97,'bronze'],[69,91,'satin'],[69,bore,'rim'],
  ]
  const rows=courses.map(([z,r])=>ring(36,a=>{
    const radius=(typeof r==='number'?r:r(a))*.001
    return p(radius*Math.cos(a),radius*Math.sin(a),z*.001)
  }))
  for(const [i,row] of rows.entries()){
    const next=rows[(i+1)%rows.length]
    for(let j=0;j<row.length;j++){
      const k=(j+1)%row.length
      c.face([row[j],row[k],next[k],next[j]],courses[i][2])
    }
  }
  c.emit()
}

export function gallery(world,parent,move){
  const root=group(parent,'弦廊 · 日月书壁')
  instruments(world,root,move)
  for(const [name,x,y,z,build] of [
    ['朝窗 · 日轮',-15.066,56.948,5.087,c=>lunette(c,false)],
    ['夕窗 · 弦月',-15.061,56.956,13.746,c=>lunette(c,true)],
    ['上阁 · 十二辐星窗',-15.082,52.558,8.916,clerestory],
    ['横楣 · 刻度与星链',-14.383,54.815,0,orders],
  ]){
    const c=cast(world,root,name,p(x,y,z),true,12,23)
    build(c)
    c.emit()
  }
  union(world,root)
  return root
}
