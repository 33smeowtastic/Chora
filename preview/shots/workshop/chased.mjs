// Counter joinery and turned fittings. All profiles are in the local frame
// of a real glTF exhibit, in metres and Z up. The web and editor read the
// same profiles. One draw per counter, regardless of the number of collars.
import {p,cast,X,Y,Z} from '../street/metal.mjs'

const sides=[-1,1]
const widths={intro:1.531,dial:2.29,particles:1.626,meow:1.646,shell:1.488}
const labels={intro:'双轴与刻度环',dial:'机械转盘托架',particles:'字符机调节轴',
  meow:'聚光架与仪盘',shell:'俯仰枢轴',bay:'铜窗与格栅'}
const surface=.861

function shoulder(c,o,n,r,w,material='bronze',segments=16){
  c.turn(o,n,[[-.5*w,.885*r,'rim'],[-.426*w,.966*r,material],[-.29*w,r],
    [.224*w,r,'brass'],[.392*w,.967*r,'satin'],[.5*w,.874*r]],material,segments)
}
function apron(c,w){
  // A rolled brass lip, uninterrupted across drawer divisions. Set the
  // lower bead back slightly so the leading edge can catch the door light.
  const half=w*.5
  c.tube([p(-half+.055,-.426,.797),p(half-.055,-.426,.797)],.008,'bronze',8)
  c.tube([p(-half+.062,-.43,.798),p(half-.062,-.43,.798)],.004,'brass',7)
  for(const s of sides){
    const x=s*(half-.091)
    const centre=s*(w*.381-.054)
    // Handle rings return into the existing wooden drawer fronts.
    for(let i=0;i<4;i++){
      const z=.198+i*.137
      c.turn(p(centre,-.366,z),X,[[-.05,.009,'bronze'],[-.042,.014,'brass'],
        [-.037,.013,'satin'],[.037,.013,'brass'],[.042,.014,'bronze'],[.05,.009]],'brass',9)
    }
    for(const h of [.178,.716]){
      c.turn(p(x,-.371,h),Y,[[-.011,.009,'brass'],[-.009,.016,'satin'],
        [-.007,.021],[-.003,.022],[.003,.022]],'bronze',12)
    }
    // Swept guard around the end of the hardwood worktop.
    c.tube([p(x-s*.032,-.42,.807),p(x+s*.048,-.42,.807),p(x+s*.076,-.403,.807),
      p(x+s*.087,-.374,.807),p(x+s*.087,-.257,.807)],.011,'satin',9)
    c.turn(p(x+.037*s,-.317,.852),Z,[[-.004,.013],[.003,.012],[.005,.008]],'satin',8)
    if(w<2){
      const b=s*(half-.095)
      shoulder(c,p(b,.307,.901),Z,.053,.083,'satin',14)
      shoulder(c,p(b,.307,2.21),Z,.052,.034,'bronze',14)
    }
  }
}

function setting(c,id){
  for(const s of sides){
    const side=X.clone().multiplyScalar(s)
    const root=(x,y,h)=>p(x*s,y,surface+h)
    if(id==='intro'){
      // The old cylinder is the centre of a three-piece gimbal bearing.
      const pivot=root(0,-.027,.527)
      c.turn(pivot,side,[[.298,.026,'bronze'],[.3,.035,'brass'],[.305,.038,'satin'],
        [.314,.038,'rim'],[.316,.034,'bronze'],[.336,.033,'rim'],[.34,.052,'brass'],
        [.344,.062,'bronze'],[.349,.067,'brass'],[.356,.067,'satin'],[.36,.062,'bronze'],
        [.368,.065,'satin'],[.381,.065,'rim'],[.384,.062,'satin'],[.397,.062,'brass'],
        [.4,.066,'satin'],[.42,.066,'rim'],[.424,.063,'satin'],[.431,.067,'brass'],
        [.439,.067,'bronze'],[.446,.061,'rim'],[.453,.053],[.456,.041]],'bronze',24)
      shoulder(c,root(.391,-.027,.143),Z,.058,.055,'bronze',18)
      shoulder(c,root(.391,-.027,.439),Z,.041,.032,'satin',18)
      c.turn(root(.391,-.027,.214),Z,[[-.065,.031],[-.058,.035,'satin'],[-.047,.032],
        [.194,.032,'rim'],[.205,.035,'brass'],[.212,.029]],'bronze',18)
      c.turn(root(.391,-.088,.527),Y,[[-.011,.012,'rim'],[-.01,.017,'brass'],
        [-.006,.021,'satin'],[.003,.02]],'bronze',16)
      // A narrow milled rebate follows the long front of the carbon plinth.
      c.tube([root(.17,-.29,.041),root(.426,-.29,.041)],.0046,'satin',8)
    }else if(id==='dial'){
      shoulder(c,root(.531,.103,.172),Z,.078,.066,'bronze',22)
      shoulder(c,root(.531,.103,.269),Z,.054,.019,'satin',16)
      c.turn(root(.592,-.009,.14),Z,[[-.008,.017],[-.002,.024,'satin'],[.006,.019],
        [.011,.012]],'bronze',12)
      if(s===1)c.tube([root(-.657,-.154,.043),root(.657,-.154,.043)],.006,'bronze',8)
    }else if(id==='particles'){
      // Knob flutes key into the established adjusting screw.
      const o=root(0,.004,.542)
      c.turn(o,side,[[.616,.058,'rim'],[.619,.069,'bronze'],[.625,.074,'brass'],
        [.634,.074,'rim'],[.64,.067],[.645,.061]],'satin',22)
      c.turn(o,side,[[.706,.064,'satin'],[.71,.077,'bronze'],[.718,.077,'brass'],
        [.723,.069,'rim'],[.727,.049,'satin'],[.73,.021]],'bronze',22)
      shoulder(c,root(.575,.016,.156),Z,.067,.038,'bronze')
      if(s===1)c.tube([root(-.591,-.267,.047),root(.591,-.267,.047)],.006,'satin',8)
    }else if(id==='meow'){
      for(const [z,r,h] of [[.03,.072,.038],[.102,.056,.021],[.217,.052,.016],
        [.282,.047,.024],[.469,.059,.021],[.534,.066,.026],[.636,.051,.02]]){
        shoulder(c,root(.465,.139,z),Z,r*1.033,h,'bronze')
      }
      c.turn(root(.465,.139,.598),Z,[[-.001,.053],[.003,.053]],'satin',16)
    }else if(id==='shell'){
      shoulder(c,root(.583,0,.519),X,.066,.058,'bronze',20)
      for(const k of sides){
        shoulder(c,root(.583,k*.193,.065),Z,.026,.016,'satin',12)
        shoulder(c,root(.583,k*.193,.014),Z,.039,.015,'bronze',15)
      }
      c.tube([root(.543,-.201,.047),root(.543,.202,.047)],.005,'satin',8)
    }
  }
  if(id==='meow'){
    for(const h of [.018,.061])c.bow(p(0,-.029,surface+h),Z,.357,.004,'satin',48)
  }
}

function windowTrim(c){
  for(const hand of sides){
    const x=hand*1.717
    // These are leaded lights in front of the actual six rows of glass.
    for(const s of sides){
      const u=x+s*.321
      c.tube([p(u,5.231,1.04),p(u,5.231,2.66)],.013,'satin',10)
      c.tube([p(u-s*.024,5.255,1.04),p(u-s*.024,5.255,2.66)],.008,'bronze',9)
      for(let k=1;k<=5;k++){
        const z=1.112+.236*k
        c.turn(p(u,5.211,z),Y,[[-.004,.01,'brass'],[.001,.015],[.024,.014]],'bronze',12)
      }
      const pipe=hand*(1.201+s*.078)
      for(const z of [1.093,1.385,2.346,2.589])shoulder(c,p(pipe,5.249,z),Z,.054,.021,'satin',18)
      c.tube([p(x+s*.0965,5.315,1.119),p(x+s*.0965,5.315,2.518)],.012,'satin',10)
    }
    for(let k=0;k<7;k++){
      const h=1.112+.236*k
      c.tube([p(x-.316,5.31,h),p(x+.316,5.31,h)],.012,'bronze',10)
    }
    const vase=p(hand*1.57,5.133,0)
    for(const z of [.953,1.011,1.224,1.378,1.421]){
      shoulder(c,vase.clone().setZ(z),Z,.137,.015,'bronze',24)
    }
    c.turn(vase,Z,[[1.417,.132,'brass'],[1.431,.132,'satin'],[1.439,.121,'bronze'],
      [1.464,.079,'rim'],[1.47,.072,'satin'],[1.497,.062,'brass'],[1.506,.051],
      [1.511,.033]],'bronze',26)
  }
}

export function fitCases(root,T){
  const rig=root.getObjectByName('Atelier04')
  const tables=rig.children.filter(o=>o.userData.exhibit)
  if(tables.length!==5)throw Error('Unknown display case kit')
  const metal=new T.MeshStandardMaterial({vertexColors:true,metalness:.748,roughness:.278})
  metal.name='工坊 · 分色车削黄铜'
  metal.userData.craft='brass'
  metal.envMapIntensity=.14
  for(const target of [rig,...tables]){
    const key=target.userData.exhibit??'bay'
    const c=cast({materials:[metal]},target,'精工 · '+labels[key],p())
    if(key==='bay')windowTrim(c)
    else{apron(c,widths[key]);setting(c,key)}
    const piece=c.emit()
    piece.userData.inlay=key
    const g=piece.geometry,attr=g.attributes
    const uv=[],tint=[],v=new T.Color()
    for(let i=0;i<attr.position.count;i++){
      uv.push(attr.texel.getX(i)/768,attr.texel.getY(i)/768)
      v.fromBufferAttribute(attr.albedo,i).convertSRGBToLinear()
      tint.push(v.r,v.g,v.b)
    }
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
    for(const k of ['texel','sun','physical','albedo'])g.deleteAttribute(k)
  }
}
