import {at,cast,group,on,p,ring,X,Y,Z} from '../street/metal.mjs'
import {route,frame,seat,stops,length,ramp} from './rail.mjs'

const end0=2.14,end1=length-.566
const sheaveRadius=.313
const groove=-.586
const bottom=groove-2*sheaveRadius
const hub=groove-sheaveRadius
const zones=['东绞盘','西绞盘']

function wheel(w,host,name,drive,radius,spokeCount,ratio=1){
  const c=cast(w,host,name,p(),false,8,5)
  const scale=radius/.313
  const lane=(a,b)=>a.map(q=>[q[0]*scale,q[1]*scale,q[2]||b])
  const rim=lane([[-.061,.293],[-.057,.340,'bronze'],[-.023,.340],
    [-.018,.304],[.018,.304],[.023,.340,'bronze'],[.057,.340],
    [.061,.293,'satin'],[.041,.261],[-.041,.261]],'iron')
  c.turn(p(),Y,rim,'iron',22,true)
  c.turn(p(),Y,lane([[-.099,.061],[-.091,.082],[-.035,.103],[.035,.103],[.091,.082],[.099,.061]],'bronze'),'iron',10)
  for(const dir of ring(spokeCount,a=>on(X,Z,a))){
    c.tube([dir.clone().multiplyScalar(.087*scale),dir.clone().multiplyScalar(.277*scale)],
      [.037*scale,.027*scale],'iron',7)
  }
  for(const side of [-1,1])c.turn(p(0,.094*side*scale),Y.clone().multiplyScalar(side),
    [[-.007*scale,.048*scale],[.015*scale,.048*scale]],'brass',6)
  const mesh=c.emit()
  // Local +Y corresponds to web -Z. The upper tangent goes west as
  // the tender leaves the city, and reverses with the actual carriage.
  drive(mesh,'shaft:'+ratio+'/'+radius,s=>{mesh.rotation.z=-(s-stops.first)*ratio/radius})
}

function windlass(world,host,drive,side){
  const label=zones[side],a=seat(host,'临渊 · '+label,side?end1:end0)
  const c=cast(world,a,label+' · 托架和退缆护圈',p(),true,8,7)
  const z=hub
  const base=group(a,label+' · 主轴',p(0,0,z))
  wheel(world,base,label+' · 回绳槽轮',drive,sheaveRadius,7)
  for(const i of [-1,1]){
    c.block(p(0,i*.184,-.395),X,Y,.257,.144,.229,'iron',.018)
    c.block(p(0,i*.184,-.27),X,Y,.362,.213,.072,'bronze',.012)
    c.block(p(0,i*.184,-.192),X,Y,.355,.195,.12,'iron',.016)
    c.turn(p(0,i*.184,z),Y,[[-.071,.115],[-.053,.132],[.053,.132],[.071,.115]],'iron',12)
    c.turn(p(0,i*.184,z),Y,[[-.089,.073],[.089,.073]],'bronze',11)
    c.tube([p(0,i*.184,z),p(0,i*.184,-.472)],[.093,.081],'iron',9)
    c.tube([p(i*.312,i*.184,-.132),p(0,i*.184,z+.114)],.036,'satin',8)
    c.turn(p(0,i*.259,z),Y.clone().multiplyScalar(i),[[0,.087],[.021,.091],[.027,.067]],'bronze',10)
  }
  c.tube([p(0,-.315,z),p(0,.315,z)],.041,'iron',10)
  // The two returns are tangent to the drum, never through the shaft.
  c.tube(Array.from({length:17},(_,i)=>{
    const a=i*Math.PI/16
    return p((side?1:-1)*sheaveRadius*Math.sin(a),0,hub+sheaveRadius*Math.cos(a))
  }),.018,'satin',7)
  c.emit()
}

export function ropeway(world,parent,drive){
  for(let i=0;i<2;i++)windlass(world,parent,drive,i)
  // The centre groove clears the moving bogie, while the return line is
  // slung under the ties. The direction-changing fairleads sit on the
  // actual tie pitch, so no cable is suspended by a fictitious walkway.
  const pitch=length/Math.ceil(length/.477)
  for(let bay=0;bay<3;bay++){
    const start=end0+(end1-end0)*bay/3
    const stop=end0+(end1-end0)*(bay+1)/3
    const origin=route((start+stop)/2)
    const c=cast(world,parent,'临渊 · 双程牵引索和导缆座 '+(bay+1),origin,true,7,4)
    const local=(s,k,h)=>route(s,k,h).sub(origin)
    for(const z of [groove,bottom]){
      const path=Array.from({length:73},(_,i)=>local(start+(stop-start)*i/72,0,z))
      c.tube(path,.018,'satin',7)
    }
    for(let i=7;i<Math.ceil(length/.477)-4;i+=5){
      const d=pitch*(i+.5)
      if(d<start||d>=stop)continue
      const {u,v}=frame(d)
      c.block(local(d,0,-.717),u,v,.172,.421,.069,'iron',.01)
      for(const sign of [1,-1]){
        const p=local(d,sign*.147,groove)
        c.turn(p,Z,[[-.108,.043],[-.064,.065,'bronze'],[-.038,.073],
          [.028,.073,'bronze'],[.038,.079],[.046,.079],[.055,.056]],'iron',9)
        c.turn(p,Z,[[.051,.027],[.066,.026]],'brass',6)
        c.tube([local(d,sign*.111,-.864),local(d,sign*.111,bottom-.055)],.022,'iron')
      }
      c.turn(local(d,0,bottom-.059),v,[[-.123,.024],[-.093,.024],[-.083,.045],
        [.083,.045],[.093,.024],[.123,.024]],'bronze',8)
    }
    c.emit()
  }
}

function setBody(mesh,s){
  const {o,yaw}=frame(s,true)
  mesh.position.set(o.x,o.z,-o.y)
  mesh.rotation.y=yaw
}
export function tender(world,parent,drive){
  const host=group(parent,'引渡台 · 随车传动')
  setBody(host,stops.first)
  drive(host,'tender',s=>setBody(host,s))
  const c=cast(world,host,'引渡台 · 夹索器和栏杆轴套',p(),false,11,8)
  // A cross-slide below the car allows the two jaws to follow the cable,
  // including the 89 mm sagitta between the trucks on the sharpest bend.
  c.tube([p(0,-.179,-.277),p(0,.179,-.277)],.029,'satin',9)
  const foot=group(parent,'引渡台 · 夹索横滑座')
  const slide=s=>{
    const {o,yaw}=frame(s)
    foot.position.set(o.x,o.z,-o.y)
    foot.rotation.y=yaw
  }
  drive(foot,'cable',slide)
  slide(stops.first)
  const jaw=cast(world,foot,'引渡台 · 压绳钳',p(),false,7,6)
  jaw.turn(p(0,0,-.277),Y,[[-.052,.039],[-.039,.056],[.039,.056],[.052,.039]],'iron',8)
  for(const side of [-1,1]){
    const y=side*1.184
    c.block(p(0,.186*side,-.218),X,Y,.32,.058,.171,'iron',.011)
    jaw.tube([p(0,.023*side,-.294),p(0,.029*side,groove+.027)],[.021,.018],'bronze',8)
    jaw.block(p(0,.029*side,groove),X,Y,.231,.024,.063,'iron',.006)
    // Keep the top handhold open. Lightly scalloped knees brace the four
    // real posts; the mesh never extends through the passenger envelope.
    for(const x of [-1.83,-.676,.676,1.83]){
      c.turn(p(x,y),Z,[[.14,.037],[.151,.041],[.166,.038]],'brass',9)
      c.turn(p(x,y),Z,[[.266,.03],[.302,.036],[.354,.036],[.372,.03]],'satin',9)
      const sign=Math.sign(-x)
      c.tube([p(x,y,.145),p(x+sign*.052,y,.211),p(x+sign*.181,y,.297),
        p(x+sign*.287,y,.33)],.017,'bronze',7)
    }
    // The telegraph is geared to one of the bogie axles. It is carried
    // inside the clear gap between the car posts and the bridge rail.
    const bearing=p(0,side*1.288,.356)
    c.block(p(0,y,.161),X,Y,.155,.077,.351,'iron',.013)
    c.tube([p(-.676,y,.089),p(-.196,side*1.212,.32),p(.196,side*1.212,.32),
      p(.676,y,.089)],.018,'bronze',8)
    c.turn(bearing,Y,[[-.069,.049],[.069,.049]],'satin',9)
    const axis=group(host,'引渡台 · 传动轴 '+(side>0?'南':'北'),bearing)
    wheel(world,axis,'引渡台 · 随动开轮 '+(side>0?'南':'北'),drive,.184,6,.077)
  }
  c.emit()
  jaw.emit()
}

// Western dock. The catch is still rigidly tied to the rail. A separate
// spring-mounted sight checks the car and then the open lift door. Its
// callipers close on the original axle when the tram pulls away.
export function lookout(elapsed,seat){
  const t=elapsed%12.65
  const stroke=(a,b,c,d)=>ramp(t,a,b)*(1-ramp(t,c,d))
  const gate=stroke(.28,1.02,2.31,3.14)
  const rail=stroke(3.58,4.34,5.06,5.93)
  const window=stroke(6.19,7.12,8.16,8.98)
  const comb=stroke(9.22,9.91,10.79,11.86)
  const nod=stroke(1.18,1.52,1.64,2.16)+stroke(7.29,7.64,7.74,8.33)
  const lean=seat*(.15*gate-.188*rail+.178*window-.089*comb)
  const yaw=seat*(-.44*gate+.249*rail-.396*window-.263*comb)
  const pitch=seat*(.021*gate-.221*rail+.038*window-.271*comb-.166*nod)
  return [lean,yaw,pitch]
}
function westSight(world,arm){
  // Flanged spherical bearing at the top of the rigid 325 mm stem.
  const c=cast(world,arm,'西台 · 复核镜',p(0,0,.325),false,13,12)
  c.turn(p(),Z,[[.004,.03],[.039,.026,'brass'],[.054,.04],[.073,.055]],'iron',16)
  const lens=p(0,0,.152)
  c.turn(lens,X,[[-.076,.073],[-.064,.088,'brass'],[-.056,.095],
    [-.043,.097,'satin'],[-.036,.097],[.031,.097],[.042,.098,'brass'],
    [.052,.099],[.061,.096],[.071,.084]],'bronze',28)
  for(const side of [-1,1]){
    const dir=X.clone().multiplyScalar(side)
    c.turn(lens,dir,[[.066,.078],[.074,.081,'brass'],[.081,.076,'satin'],
      [.083,.071,'opal'],[.085,.058,'iron'],[.091,.054,'marine'],[.093,.048,'ink'],
      [.099,.031,'rim'],[.101,.018]],'marine',24)
    c.bow(at(lens,dir,.08),dir,.078,.0035,'brass',24)
    c.turn(at(at(lens,dir,.097),Z,.014).addScaledVector(Y,side*.019),dir,
      [[0,.007],[.004,.006,'opal'],[.005,.004]],'milk',10)
  }
  const sight=c.emit()
  return (s,elapsed)=>{
    const locked=1-ramp(stops.last-s,.014,.6)
    const [a,b,c]=lookout(elapsed,locked)
    sight.rotation.set(a,b,c,'YXZ')
  }
}
export function release(world,parent,drive){
  let observe
  for(let end=0;end<2;end++){
    const side=end?1:-1,name=end?'西台':'东台'
    const base=seat(parent,name+' · 到站联锁',end?length-.907:2.213)
    const y=side*1.905
    const c=cast(world,base,name+' · 偏心轴与弹簧座',p(),true,11,12)
    // Two shoes clamp the outside inspection rail, not the tram body.
    c.block(p(0,side*1.744,-.189),X,Y,.34,.545,.102,'iron',.015)
    c.block(p(0,y,-.094),X,Y,.241,.218,.112,'bronze',.015)
    const post=p(0,y)
    c.turn(post,Z,[[-.052,.103],[-.015,.127],[.039,.119,'satin'],
      [.148,.092],[.171,.093,'brass'],[.183,.092],[.196,.065],
      [.717,.064,'bronze'],[.763,.102],[.817,.103]],'iron',10)
    const eye=p(0,y,.862)
    c.turn(eye,X,[[-.117,.108],[-.103,.14,'satin'],[-.078,.15],
      [.078,.15,'satin'],[.103,.14],[.117,.108]],'iron',16)
    for(const i of [-1,1]){
      const through=X.clone().multiplyScalar(i)
      c.turn(eye,through,[[.113,.092],[.127,.083,'brass'],[.145,.069]],'bronze',12)
      c.tube([p(.126*i,side*1.658,-.207),p(.061*i,y,.047)],.026,'satin',7)
    }
    // An exposed spring and the index rod stay on the outer face.
    c.tube([p(0,y+side*.086,.132),p(0,y+side*.086,.777)],.013,'brass',7)
    const coil=Array.from({length:49},(_,k)=>{
      const a=k*Math.PI/4
      return p(.032*Math.cos(a),y+side*(.086+.032*Math.sin(a)),.238+k*.0058)
    })
    c.tube(coil,.007,'satin',5)
    c.emit()
    const index=cast(world,base,name+' · 入座臂',eye,false,12,10)
    if(!end){
      index.turn(p(),Z,[[.098,.064],[.172,.052,'satin'],[.36,.037],[.431,.081]],'iron',9)
      index.turn(p(0,0,.477),X,[[-.072,.074],[-.053,.099],[.053,.099],[.072,.074]],'bronze',15)
      for(const i of [-1,1])index.turn(p(0,0,.477),X.clone().multiplyScalar(i),
        [[.067,.069],[.078,.065,'opal'],[.086,.054]],'marine',12)
    }else{
      index.turn(p(),Z,[[.098,.064],[.172,.052,'satin'],[.277,.036],[.296,.042,'brass'],
        [.306,.044],[.319,.043,'iron'],[.335,.037],[.347,.027]],'iron',16)
    }
    const arm=index.emit()
    if(end)observe=westSight(world,arm)
    const update=s=>{
      const gap=end?stops.last-s:s-stops.first
      arm.rotation.x=-side*(.119+1.129*ramp(gap,.018,1.82))
    }
    drive(arm,'catch:'+end,update)
    update(stops.first)
  }
  return observe
}
