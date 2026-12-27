/** 小问答机, sampled from the new right-rail assembly. The shoe is in metres.
 * Supply the ordinary qbody transform of the rail frame, not a camera rotation.
 * Distance (fifth parameter) is odometry along the right strip, including bends.
 */
import * as T from 'three'
import {mountDisplay} from './a6_display.mjs'
import {guideGaze} from './shots/cast/guide.mjs'
import {PLAYERS,shadowGLSL,contactGLSL} from './occlusion.mjs'

const vertexShader=`
  attribute vec4 pigment;
  attribute vec4 surface;
  uniform vec2 tide;
  varying vec3 wp;
  varying vec3 wn;
  varying vec3 part;
  varying vec4 paint;
  varying vec4 alloy;
  void main(){
    part=position;
    int tag=int(floor(pigment.a*255.+.5));
    if(tag==1||tag==8||tag==10){
      // Two poses of the actual surface lattice, floating particles and pulp.
      // One byte per axis, signed around 128 at 48 steps per mm.
      part+=((pigment.rgb*255.-128.)*tide.x+(surface.rgb*255.-128.)*tide.y)/48000.;
    }
    wp=(modelMatrix*vec4(part,1.)).xyz;
    wn=normalize((normalMatrix*normal)*mat3(viewMatrix));
    paint=vec4(pow(pigment.rgb,vec3(2.2)),pigment.a*255.);
    alloy=surface;
    gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
  }`

const common=`
  varying vec3 wp;
  varying vec3 wn;
  varying vec3 part;
  varying vec4 paint;
  varying vec4 alloy;
  float grain(vec2 p){
    vec3 s=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    s+=dot(s,s.yzx+33.33);
    return fract((s.x+s.y)*s.z);
  }
  float strip(float v,float radius,float softness){
    return 1.-smoothstep(radius,radius+softness,abs(v));
  }
  // Broad sky, warm lower stalls, and high narrow lights reflected in the
  // curved glass and bright edges. Reflection moves with the observer.
  vec3 glints(vec3 r,float rough,float sun){
    vec3 c=mix(vec3(.21,.13,.07),vec3(.029,.022,.018),smoothstep(-.72,-.19,r.y));
    c+=vec3(.722,.898,1.)*smoothstep(.08,.7,r.y)*(.332+.548*sun);
    float soft=.027+rough*.341;
    vec2 panel=r.xz+wp.xz*.004;
    float bar=strip(r.y-.53+.064*panel.y,.103,soft);
    float mullion=smoothstep(.041,.089+rough*.08,abs(fract(2.724*panel.x+.37*panel.y)-.51));
    c+=vec3(.846,.904,.968)*bar*(.32+.68*mullion)*(.65+.815*sun);
    c+=vec3(2.66,1.377,.449)*strip(r.y+.19+.12*r.x,.036,soft)*(.38+.62*r.z*r.z);
    c+=vec3(1.96,1.767,1.371)*strip(r.x+.72,.05,soft)*smoothstep(-.32,.242,r.y);
    c+=vec3(.245,.559,.86)*strip(r.z-.21,.019,soft)*smoothstep(.01,.74,r.y);
    return c;
  }`

function finish(u,transparent,tide){
  const active=Boolean(u?.streetsMap&&u?.figuresMap&&u?.hearth)
  const base=active?shadowGLSL+contactGLSL+`
    uniform vec4 hearth[15];
    float sunlit(vec3 p,vec3 n){
      vec3 axis=normalize(vec3(figuresAt[0].z,figuresAt[1].z,figuresAt[2].z));
      float self=contour(p+n*.009-axis*.009);
      return weather(p,n,1.)*(.43+.57*self);
    }
    float fire(vec3 p,vec3 n){
      float value=0.;
      for(int i=0;i<15;i++){
        vec3 v=hearth[i].xyz-p;
        float rr=dot(v,v);
        if(rr<20.)value+=hearth[i].w*(1.-rr/20.)*(.23+max(0.,dot(n,v)*inversesqrt(rr+.01)))/(1.+rr);
      }
      return value;
    }`:`
    float sunlit(vec3 p,vec3 n){return .94;}
    float fire(vec3 p,vec3 n){return .118;}`
  const shader=transparent?`
    vec3 highlights=glints(r,.049,k);
    float contrast=max(max(highlights.r,highlights.g),highlights.b);
    float opacity=.026+.569*edge+.243*smoothstep(.38,1.95,contrast);
    if(kind==4){
      highlights*=vec3(.23,.253,.262);
      opacity=.036+.29*edge+.072*smoothstep(.38,1.95,contrast);
    }else if(kind==8){
      // Thin internal film. The caps of the outer shell have a separate lobe.
      highlights=mix(vec3(.77,.985,.53),highlights,.53);
      opacity=.024+.28*edge+.07*smoothstep(.43,1.9,contrast);
    }
    gl_FragColor=vec4(highlights,opacity);`:`
    float metal=alloy.x;
    float rough=alloy.y;
    float lum=alloy.z*255./56.;
    vec3 col=paint.rgb;
    vec3 key=normalize(vec3(.61,.817,.45));
    float d=max(dot(n,key),0.);
    vec3 irradiance=mix(vec3(.234,.135,.08),vec3(.39,.41,.438),.5+.5*n.y);
    irradiance+=vec3(1.,.796,.544)*(.15+.811*k)*d;
    irradiance+=fire(wp,n)*vec3(.774,.319,.112);
    float lobe=pow(max(0.,dot(normalize(toEye+key),n)),mix(172.,14.,rough));
    vec3 reflection=glints(r,rough,k);
    float broad=pow(max(0.,dot(n,normalize(vec3(-.42,.76,-.49)))),3.);
    float ao=alloy.w;
    vec3 outLight=col*irradiance*(1.-metal*.91)*ao;
    outLight+=col*vec3(.069,.083,.098)*broad*ao;
    outLight+=reflection*mix(vec3(.036+.184*edge),col,metal)*(.98-.64*rough)*(.24+.76*ao);
    outLight+=vec3(1.,.86,.64)*lobe*(.414+metal*1.58)*k*(.28+.72*ao);
    outLight+=col*lum;
    if(kind==1){
      float h=clamp((part.z-.052)/.273,0.,1.);
      vec2 p=vec2(part.x*666.,part.z*636.);
      float jitter=.964+.061*grain(floor(p*2.7));
      vec3 lime=mix(vec3(.773,1.414,.243),vec3(.335,1.228,.032),smoothstep(.071,.57,h));
      lime=mix(lime,vec3(.098,.448,.016),smoothstep(.678,.985,h));
      float point=step(.985,grain(floor(p*.24)))*strip(length(fract(p*.24)-.5),.051,.14);
      float glimmer=pow(max(0.,dot(n,normalize(toEye+normalize(vec3(-.35,.85,.18))))),19.);
      outLight=lime*jitter*(.926+.061*k-.32*edge)+point*vec3(.69,.802,.766)
        +.12*pow(h,3.)*reflection+vec3(.14,.18,.165)*glimmer;
    }else if(kind==9){
      float satin=clamp(dot(n,toEye),0.,1.);
      vec3 ink=mix(vec3(.22,1.18,.069),vec3(.566,1.62,.284),satin);
      outLight=ink+vec3(.62,.52,.53)*pow(satin,5.)+.11*reflection;
    }else if(kind==10){
      outLight=vec3(1.48,1.76,.77);
    }else if(kind==2){
      outLight=vec3(.003,.003,.006)+reflection*(.018+edge*.107)+lobe*.071;
    }else if(kind==5)outLight=col*.27;
    else if(kind==7)outLight+=vec3(.008,.017,.006);
    else if(kind==0&&lum>.81)outLight=.138*outLight+pow(col,vec3(1.35))*min(2.67,1.02*lum);
    float fog=1.-exp(-.000357*range*range);
    gl_FragColor=vec4(mix(outLight,vec3(.32,.475,.512),fog),1.);`
  const fragmentShader=common+base+`
    void main(){
      vec3 n=normalize(wn);
      vec3 toEye=cameraPosition-wp;
      float range=length(toEye);
      toEye/=max(.001,range);
      if(dot(n,toEye)<0.)n=-n;
      vec3 r=reflect(-toEye,n);
      float edge=pow(1.-clamp(dot(n,toEye),0.,1.),3.);
      float k=sunlit(wp,n);
      int kind=int(floor(paint.w+.5));
      ${shader}
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  const uniforms={tide}
  if(active)for(const key of ['streetsAt','streetsMap','sunStep','figuresAt','figuresMap','figuresOn','hearth'])uniforms[key]=u[key]
  return new T.ShaderMaterial({name:'问答机 · '+(transparent?'水晶':'装配'),uniforms,vertexShader,fragmentShader,
    side:T.DoubleSide,transparent,forceSinglePass:true,depthWrite:!transparent})
}

const actions=new WeakMap()
const spinAxis=new T.Vector3(0,.315,1).normalize()
export async function loadCourier(u=null){
  const source=await fetch(new URL('./geometry/courier.bin.gz',import.meta.url))
  if(!source.ok)throw Error('无法读取问答机')
  const bytes=await source.arrayBuffer()
  const buffer=new Uint8Array(bytes)[0]===31?
    await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():bytes
  const view=new DataView(buffer)
  if(view.getUint32(0)!==0x43513031)throw Error('问答机数据格式不符')
  const n=view.getUint32(4,true),offset=8+n
  const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,n)))
  if(meta.a6!==1)throw Error('问答机数据与装配版本不一致')
  const body=new T.Group(),stage=new T.Group(),joint={}
  body.name='小问答机 · 右轨引路'
  stage.rotation.x=-Math.PI*.5
  body.add(stage)
  const tide={value:new T.Vector2(0,0)}
  const enamel=finish(u,false,tide),glass=finish(u,true,tide)
  for(const slot of meta.parts){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(new Int16Array(buffer,offset+slot.pos,slot.n*3),3,true))
    g.setAttribute('normal',new T.BufferAttribute(new Int8Array(buffer,offset+slot.norm,slot.n*3),3,true))
    g.setAttribute('pigment',new T.BufferAttribute(new Uint8Array(buffer,offset+slot.rgb,slot.n*4),4,true))
    g.setAttribute('surface',new T.BufferAttribute(new Uint8Array(buffer,offset+slot.coat,slot.n*4),4,true))
    g.setIndex(new T.BufferAttribute(new Uint16Array(buffer,offset+slot.idx,slot.indices),1))
    g.computeBoundingSphere()
    const optical=slot.name==='crystal'||slot.name==='dew'
    const part=joint[slot.name]=new T.Mesh(g,optical?glass:enamel)
    if(!optical)part.layers.enable(PLAYERS)
    else part.renderOrder=slot.name==='dew'?2:3
    part.position.fromArray(slot.p)
    part.name='courier.'+slot.name
    part.rotation.order='ZYX'
    const parent=slot.parent?joint[slot.parent]:stage
    parent.add(part)
  }
  const table=new Int16Array(buffer,offset+meta.poses,(meta.frames+1)*meta.width)
  const bogies=new Int16Array(buffer,offset+meta.bogies,(meta.steps+1)*14)
  const knots=meta.knots!=null?new Float32Array(buffer,offset+meta.knots,meta.steps+1):null
  const display=mountDisplay(joint.body,{T,uniforms:u,meta,joint,enamel,glass,players:PLAYERS})
  actions.set(body,{joint,meta,table,bogies,knots,display,tide,glass,enamel,aim:guideGaze(),
    channels:new Float32Array(meta.width),time:null,distance:0,speed:0,elapsed:0,clock:u?.seconds})
  return poseCourier(body,body.position,body.quaternion,0,0)
}

export function poseCourier(body,p,q,t,d=0,shot=null){
  const rig=actions.get(body)
  if(!rig)return body
  const {joint:j,meta,table,bogies,channels,knots}=rig
  body.position.copy(p);body.quaternion.copy(q)
  const u=Math.min(meta.frames,Math.max(0,t*meta.fps))
  const i=Math.min(meta.frames-1,Math.floor(u)),k=u-i
  for(let l=0;l<meta.width;l++){
    const h=i*meta.width+l
    channels[l]=((1-k)*table[h]+k*table[h+meta.width])/8192
  }
  const [nativeYaw,pitch,roll,arm,wrist,other,blink,smile,wink,lip,gaze,tuck,twist=0,second=-.082+.063*other,lt=0,lz=0]=channels
  const time=Number.isFinite(rig.clock?.value)?rig.clock.value:t
  const span=rig.time==null?0:Math.abs(time-rig.time)
  const dt=span<=.25?span:0
  const yaw=rig.aim(nativeYaw,p,q,shot,time)
  j.deck.rotation.z=yaw
  j.body.rotation.set(pitch,roll,0,'ZYX')
  const wave=Math.max(0,Math.min(1,(Math.max(arm,other)-.34)/1.46))
  const lean=Math.max(-.55,Math.min(.55,roll*12.+pitch*2.))
  const answer=Math.max(blink*.22,wink*.51,smile*.72,wave*.26)
  rig.tide.value.set(lean,answer)
  const heave=.00121*lean-.00069*answer
  // Rotate the body about its own 125 mm suspension pivot, never the wheels.
  j.body.position.set(0,0,.324).applyQuaternion(j.body.quaternion)
  j.body.position.z+=.047+heave
  // The hand gesture reverses and slows down independently of the wheels.
  // The street's animation clock is set before poseCourier, including seeks.
  rig.elapsed=dt?rig.elapsed+dt:span?time:rig.elapsed
  const rotor=rig.elapsed*(Math.PI*.2)
  j.rotor.quaternion.setFromAxisAngle(spinAxis,rotor)
  j.mouth.scale.z=1+.58*(lip-1)
  j.mouth.position.set(.00086*lean-.00039*answer,
    .177930+.00044*lean+.001*answer,.13-.00073*lean+.00056*answer)
  const run=((d%meta.length)+meta.length)%meta.length
  let segment=0,a
  if(knots){
    let end=meta.steps
    while(end>segment+1){
      const mid=(segment+end)>>1
      if(knots[mid]<=run)segment=mid
      else end=mid
    }
    a=Math.min(1,(run-knots[segment])/Math.max(.000001,knots[end]-knots[segment]))
  }else{
    const at=run*meta.steps/meta.length
    segment=Math.min(meta.steps-1,Math.floor(at))
    a=at-segment
  }
  for(let n=0;n<2;n++){
    const side=n?1:-1
    const st=segment*14+n*7
    const channel=h=>bogies[st+h]*(1-a)+bogies[st+h+14]*a
    const truck=j['truck'+side]
    truck.position.set(channel(0)/100000,channel(1)/100000,channel(2)/100000)
    truck.quaternion.set(channel(4),channel(5),channel(6),channel(3)).normalize()
    j['axle'+side].rotation.x=-d/meta.radius
    j['arm'+side].rotation.x=n?arm:other
    j['wrist'+side].rotation.set(n?wrist:second,n?tuck:lt,n?twist:lz,'ZYX')
    const eye=j['eye'+side],arc=j['arc'+side]
    const happy=n?smile:Math.max(wink,smile)
    eye.scale.set(1-.9999*happy,1-.9999*happy,1-.854*Math.max(blink,happy)-.1459*happy)
    const drift=gaze*.01
    const ex=side*.084+drift+.00076*lean-.00022*answer
    const ey=.175629-.078*side*drift+.00031*lean+.00105*answer
    const ez=.16222-.00063*lean+.00057*answer
    eye.position.set(ex,ey,ez)
    // Retract the smile's outer corners under the film. The articulated
    // high-resolution shape keys are folded into this guided lens seat.
    arc.position.set(ex,ey-.00185,ez)
    arc.scale.setScalar(Math.max(.0001,happy))
  }
  const step=d-rig.distance
  const speed=dt>0&&Math.abs(step)<.75?Math.abs(step/dt):0
  const action=wave>.26?'WAVE':speed>.015?'MOVE':Math.abs(Math.atan2(Math.sin(yaw),Math.cos(yaw)))>.56?'LOOK':'HOLD'
  rig.time=time
  rig.distance=d
  rig.speed=speed
  rig.display.update({time:rig.elapsed,dt,distance:d,speed,heave,action,blink,smile,wink,lip,yaw,pitch,roll,rotor})
  return body
}

export function disposeCourier(body){
  const rig=actions.get(body)
  if(!rig)return
  actions.delete(body)
  rig.display.dispose()
  for(const part of Object.values(rig.joint))part.geometry.dispose()
  rig.glass.dispose()
  rig.enamel.dispose()
  body.removeFromParent()
}
