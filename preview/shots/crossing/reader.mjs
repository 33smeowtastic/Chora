// Window III. Dimensions are metres. Z grows towards the cabin, with
// z=0 at the enamel housing (r=2.190). One draw, including the moving parts.
// The same profiles and hinge names are used for the editable workshop file.
import * as T from 'three'
import {Gate} from '../../transit.mjs'
import {readerHeight} from './rings.mjs'
const PI=Math.PI,TAU=2*PI,A=Math.atan(.65)
const {sin,cos,sqrt,abs,min,max}=Math
const clamp=u=>max(0,min(1,u))
const smooth=u=>clamp(u)**2*(3-2*clamp(u))
const origin=[-45.2+cos(A)*2.19,readerHeight,-23.63+sin(A)*2.19]
const piv=-.136,leaves=9
export const axis={origin,yaw:-PI/2-A,piv,leaves}
export const finishes=['Gunmetal','Antique brass','Or pale','Oxidised copper','Night enamel',
  'Gilded fan','Cabochon','Guilloche','Vent','Aperture','Code','Jade']
export function machine(){
  const xyz=[],tri=[],meta=[],parts=[]
  let joint=0
  const start=(name,finish)=>{parts.push({name,finish,joint,start:xyz.length/3,offset:tri.length})}
  function vertex(x,y,z,a=0,b=0){
    xyz.push(x,y,z)
    meta.push(parts.at(-1).finish,joint,a,b)
  }
  function seam(m,n,k){
    for(let i=0;i<k;i++){
      const j=(i+1)%k
      tri.push(m+i,n+i,n+j,m+i,n+j,m+j)
    }
  }
  const lathe=(name,finish,profile,count=80,x=0,y=0,lo=0,hi=TAU)=>{
    const full=hi-lo>TAU-.000001,first=xyz.length/3,K=profile.length
    start(name,finish)
    for(let i=0;i<count+(full?0:1);i++){
      const t=lo+(hi-lo)*i/count,c=cos(t),s=sin(t)
      for(const [r,z]of profile)vertex(x+c*r,y+s*r,z,c,s)
      if(i)seam(first+(i-1)*K,first+i*K,K)
    }
    if(full)seam(first+(count-1)*K,first,K)
    else for(const end of [0,1]){
      const m=first+end*count*K
      for(let i=1;i<K-1;i++){
        if(end)tri.push(m,m+i+1,m+i)
        else tri.push(m,m+i,m+i+1)
      }
    }
  }
  const band=(name,finish,inner,outer,z,f,bevel=.002,segments=80,x=0,y=0,a=0,b=TAU)=>{
    const k=min(bevel,(outer-inner)*.36,(f-z)*.46)
    lathe(name,finish,[[inner,z],[outer,z],[outer,f-k],[outer-.29*k,f-.29*k],
      [outer-k,f],[inner+k,f],[inner+.29*k,f-.29*k],[inner,f-k]],segments,x,y,a,b)
  }
  const dot=(name,finish,x,y,z,r,d,n=20)=>{
    lathe(name,finish,[[.00001,z],[r,z],[r,z+.38*d],[.89*r,z+.65*d],[.68*r,z+.84*d],
      [.38*r,z+.97*d],[.00001,z+d]],n,x,y)
  }
  const pin=(name,x,y,z,r,d)=>{
    band(name+' bezel',1,.53*r,r,z,z+.44*d,.12*r,24,x,y)
    band(name+' wire',2,.69*r,.81*r,z+.35*d,z+.53*d,.0008,24,x,y)
    dot(name+' red spinel',6,x,y,z+.27*d,.63*r,d*.73,22)
  }
  // Flanged bed with turned brass mouldings, blued-steel shoulder and
  // a recessed night-enamel dial. The shoulder covers the jacket curvature.
  band('Bed',0,.0001,.466,.004,.068,.007,108)
  band('Recess',3,.413,.479,.050,.077,.009,120)
  band('Outer bead',1,.454,.472,.070,.086,.006,120)
  band('Engraved bezel',0,.417,.455,.070,.083,.003,120)
  band('Fillet',2,.443,.449,.081,.086,.0014,120)
  band('Seat',1,.407,.422,.076,.095,.004,112)
  band('Dark relief',0,.304,.408,.067,.073,.002,108)
  band('Lacquer',7,.00005,.311,.068,.079,.003,108)
  band('Inner cove',3,.298,.318,.071,.088,.005,108)
  band('Inner wire',2,.297,.302,.085,.09,.0015,112)
  band('Inner shadow',0,.289,.297,.073,.084,.002,108)
  // A single channel, flush with the plate, spans the retaining bridges.
  // The glass lights clockwise from the ruby at twelve o'clock.
  band('Gauge shoulder',3,.463,.531,.055,.114,.005,144)
  band('Gauge bed',0,.474,.524,.112,.120,.003,144)
  band('Gauge outer lip',1,.517,.531,.110,.133,.004,144)
  band('Gauge inner lip',2,.468,.479,.111,.130,.002,144)
  lathe('Seal glass',9,[[.479,.119],[.517,.119],[.517,.126],[.514,.129],
    [.506,.131],[.492,.131],[.482,.129],[.479,.126]],144)
  // A pierced feed wheel. The two brass rails turn together. The tongues
  // pass a fixed pick-up at twelve, exposing the recessed enamel between.
  joint=1
  band('Inner rack',1,.323,.347,.074,.090,.003,120)
  band('Outer rack',1,.388,.404,.074,.090,.002,120)
  band('Turned bright cut',2,.331,.335,.089,.091,.0006,120)
  const slots=60
  for(let i=0;i<slots;i++){
    const a=TAU*i/slots,pattern=(i*7+Math.floor(i/4)*3)%11
    const r=.352+pattern*.0023
    const w=.013+(i%5===0?.012:0)
    band('Tooth '+i,3,.341,.396,.077,.087,.0015,2,0,0,a-w,a+w)
    band('Pin '+i,10,.345,r,.078,.0875,.0012,2,0,0,a+w,a+.077)
    if(i%5===0)dot('Drum rivet '+i,2,.396*cos(a),.396*sin(a),.089,.006,.0035,10)
  }
  joint=0
  // Four silent bearing keepers, not four lamps. The spoke tips overhang
  // the revolving brass by 5 mm and are screwed to the fixed bed.
  for(const i of [1,5,7,11,15,21]){
    const t=TAU*i/24
    band('Keeper '+i,1,.382,.46,.095,.107,.003,5,0,0,t-.026,t+.026)
    band('Keeper foot '+i,3,.426,.46,.083,.099,.003,5,0,0,t-.027,t+.027)
    const x=.437*cos(t),y=.437*sin(t)
    dot('Keeper screw '+i,0,x,y,.106,.012,.006,16)
    dot('Axle '+i,2,x,y,.112,.004,.0016,10)
  }
  // The fixed reading bridge and its loupe. The blackened brass feet
  // straddle the wheel without touching it.
  const north=PI/2
  band('Pick-up foot',3,.412,.457,.085,.112,.005,14,0,0,north-.126,north+.126)
  for(const side of [-1,1]){
    const t=north+side*.083
    band('Slide '+side,2,.361,.449,.106,.112,.0018,4,0,0,t-.012,t+.012)
  }
  joint=-1
  band('Pick-up',1,.314,.444,.099,.116,.004,16,0,0,north-.101,north+.101)
  band('Pick-up recess',0,.337,.414,.115,.120,.002,14,0,0,north-.079,north+.079)
  pin('Reading jewel',0,.372,.118,.031,.026)
  // Fan leaves are rigid, chased in relief. Each pair has its own height
  // on the common pivot. Folded leaves overlap in projection, never in depth.
  for(let k=0;k<leaves;k++)for(const side of [-1,1]){
    joint=side*(k+2)
    const q=(k+.5)/leaves
    const z=.092+(.00385*(leaves-k-1))
    const name='Fan '+(side<0?'L':'R')+(k+1)
    start(name,5)
    const base=xyz.length/3,steps=10
    // Five upper facets carry polished vein, silk, bevel. A rounded tip
    // and a dark return edge make the leaf legible seen through wet glass.
    const section=[[-1,0],[-.955,.43],[-.54,.76],[-.13,.55],[0,1],[.13,.55],[.64,.72],[.954,.37],[1,0],[.9,-.18],[-.9,-.18]].reverse()
    for(let j=0;j<=steps;j++){
      const t=j/steps
      for(const [s,g]of section){
        // Project a single scalloped edge onto the individual lamellae.
        // Keeping the notch circular avoids a straight step at the centre.
        const u=clamp(q+.55*side*s/leaves)
        const cleft=.094*(1-smooth((u+.01)/.22))
        const R=.353+.024*sin(PI*u)-.072*u*u-.015*smooth((u-.57)/.31)-cleft
        const tip=t**5*(.006*(1-s*s)+.0045*sin(27*u+side*.57)+.002*sin(82*u))
        const y=.026+(R-.026)*t+tip
        const width=y*(.040+.044*Math.sqrt(t))
        vertex(s*width+side*(.002*t+.005*sin(t*PI)*q),piv+y,z+.00254*g,s,t)
      }
      const n=base+section.length*j
      if(j)seam(n-section.length,n,section.length)
    }
    for(const end of [0,1]){
      const m=base+end*steps*section.length
      for(let i=1;i<section.length-1;i++){
        if(end)tri.push(m,m+i+1,m+i)
        else tri.push(m,m+i,m+i+1)
      }
    }
  }
  joint=0
  lathe('Fan barrel',3,[[.00001,.077],[.025,.077],[.025,.128],[.048,.128],[.045,.133],[.00001,.134]],48,0,piv)
  pin('Seal',0,piv,.132,.038,.021)
  for(let i=0;i<parts.length;i++){
    const p=parts[i],next=parts[i+1]
    p.count=(next?.start??xyz.length/3)-p.start
    p.indices=(next?.offset??tri.length)-p.offset
  }
  return {xyz,tri,meta,parts}
}

// Clockwise feed under the north jewel. One revolution presents five
// lobes of the cam. It is deliberately independent of network progress.
export function works(t,active,amount,clearance,quiet=false){
  const turn=quiet?0:-.392*t
  const phase=-5*turn
  const up=quiet?.58:.5+.5*sin(phase-.28)
  const pulse=quiet?.5:.5+.5*cos(phase+.52)
  const spread=.486+active*(.027+.133*amount+.353*up)
  const jaw=-.029*clearance-.0038*pulse*active
  const angle=(side,k)=>{
    const travel=(quiet?0:.077*side*sin(phase+.4)*active+.040*sin(phase-1.54*k/leaves))
    return -side*(.096+k/(leaves-1)*((1-clearance)*(spread+travel)+clearance*1.114))
  }
  return {turn,pulse,spread,angle,phase,jaw}
}

const vertex=String.raw`
  attribute vec4 art;
  uniform vec4 feed,readings;
  uniform float jaw;
  varying vec3 p,q,axis,sp;
  varying vec4 pattern;
  void main(){
    p=position;
    vec3 n=normal;
    pattern=art;
    float joint=art.y;
    float turn=0.;
    float y=0.;
    if(joint==1.)turn=feed.x;
    if(joint==-1.)p.y+=jaw;
    if(abs(joint)>1.5){
      float side=sign(joint),k=abs(joint)-2.;
      float travel=(.077*side*sin(feed.w+.4)*readings.w+.040*sin(feed.w-1.54*k/9.))*readings.z;
      turn=-side*(.096+k/8.*mix(feed.y+travel,1.114,readings.y));
      y=-.136;
    }
    vec2 rotor=vec2(cos(turn),sin(turn));
    mat2 r=mat2(rotor.x,rotor.y,-rotor.y,rotor.x);
    p.xy=r*(p.xy-vec2(0.,y))+vec2(0.,y);
    n.xy=r*n.xy;
    vec4 wp=modelMatrix*vec4(p,1.);
    axis=n;
    sp=wp.xyz;
    q=position;
    gl_Position=projectionMatrix*viewMatrix*wp;
  }
`
const fragment=String.raw`
  uniform vec4 feed,readings;
  uniform vec2 dial;
  uniform float seconds;
  uniform vec3 lamp;
  varying vec3 p,q,axis,sp;
  varying vec4 pattern;
  float speck(vec2 st){
    vec3 n=fract(st.xyx*vec3(.117,.117,.113));n+=dot(n,n.zyx+17.15);
    return fract((n.x+n.z)*n.y);
  }
  float silk(vec2 st){
    vec2 g=floor(st),f=fract(st);f=f*f*(3.-2.*f);
    return mix(mix(speck(g),speck(g+vec2(1,0)),f.x),
      mix(speck(g+vec2(0,1)),speck(g+vec2(1,1)),f.x),f.y);
  }
  vec3 local(vec3 ray){
    return vec3(dot(ray,vec3(-.54498835,0.,.83844362)),ray.y,
      dot(ray,vec3(-.83844362,0.,-.54498835)));
  }
  float glint(float t,float width){return 1.-smoothstep(.0,width,abs(t));}
  void main(){
    vec3 V=local(normalize(cameraPosition-sp)),L=local(normalize(lamp-sp));
    vec3 N=normalize(axis);
    if(dot(N,V)<0.)N=-N;
    vec3 R=reflect(-V,N);
    float grade=pattern.x;
    float r=length(p.xy),az=atan(p.y,p.x);
    float t=seconds;
    float strength=readings.w,release=readings.y,ca=feed.z;
    float tooth=sin(60.*(az-feed.x));
    float scan=sin(feed.w+1.1);
    float seek=fract((feed.w+.22)*.15915494);
    float answer=sin(min(1.,release)*3.14159);
    float wave=.46*sin(t*.87+p.y*16.+p.x*6.)+.36*sin(10.*p.x-t*1.1);
    float grain=silk(vec2(az*86.,r*620.))-.5;
    float patina=silk(q.xy*43.)-.5;
    float px=length(fwidth(p));
    float close=1.-smoothstep(.003,.008,px);
    float brush=close*grain*.18+patina*.076;
    float hi=.5+.5*R.y;
    float glimmer=glint(R.y-.50+.08*wave,.13)+.43*glint(R.y-.75,.045);
    float point=pow(max(.0,dot(L,R)),50.);
    float sky=glint(R.x+.35+.068*wave,.136)*smoothstep(-.56,.46,R.y);
    float sun=glint(R.x-.61+.04*wave,.18)*smoothstep(-.46,.79,R.y);
    float edge=.69*pow(1.-max(.0,dot(N,V)),2.);
    float shine=.155+.36*hi+.27*max(.0,dot(N,L))+.56*glimmer+.84*point+.57*sky+.34*sun+edge;
    vec3 steel=vec3(.094,.143,.158),gold=vec3(.99,.676,.332),brass=vec3(.68,.393,.185);
    vec3 glintColor=vec3(1.,.875,.642);
    vec3 ink=steel;
    if(grade>.5)ink=brass;
    if(grade>1.5)ink=gold;
    if(grade>2.5)ink=vec3(.394,.210,.098);
    float ambient=smoothstep(-.48,.38,p.y)*.23+.77;
    vec3 c=ink*(shine+brush)*ambient;
    c+=vec3(.48,.67,.69)*.33*glimmer+glintColor*(.34*point+.18*sky+.26*sun);
    c*=.90+.10*sin(6.*az+.52*wave+1.8*r);
    // Fine chasing on the flange. This is not emissive type or a HUD.
    if(grade<.5&&r>.425&&r<.454){
      float mark=pow(max(.0,cos(az*84.)),3.)*glint(r-.432,.008);
      c+=mark*vec3(.154,.113,.055)*close;
    }
    if(grade>4.5&&grade<5.5){
      // Each blade is gilded on one face, with a shell comb and bright-cut
      // veins. Its raised edge casts a narrow shadow on the leaf beneath.
      float s=pattern.z,v=pattern.w,k=abs(pattern.y)-2.;
      float w=(abs(s)*5.+.41*v+.22*sin(v*6.+.82*k));
      float barb=smoothstep(.4,.95,cos(w*3.14159))*smoothstep(.09,.81,v);
      float split=.08+.46*smoothstep(.22,.89,v);
      float branch=glint(abs(s)-split,.117)*smoothstep(.26,.56,v);
      float bud=split+.30*smoothstep(.61,.91,v);
      branch+=glint(abs(s)-bud,.116)*smoothstep(.63,.81,v);
      float filigree=glint(abs(s),.123)+.545*branch+.17*barb*close;
      // A narrow reflection runs away from the spindle and up the leaf.
      // While a code is in the fork the flash is local. On acceptance it
      // reaches every tip and is caught by the descending upper catch.
      float index=k/8.;
      float stroke=glint(seek-(.113+.341*v+.218*index),.116);
      float echo=glint(seek-(.709+.161*(1.-index)),.1)*smoothstep(.75,1.,v);
      float sweep=glint(v-(release*1.35-.1),.37)*answer;
      float light=glint(p.x+.067*p.y-.196*scan,.114)*strength;
      float glintPath=(.31*stroke+.21*echo)*strength*(1.-release)*readings.z+.56*sweep;
      float flight=.65+.35*abs(sin(.81*k-.625*feed.w));
      float height=.22+.60*smoothstep(.05,.93,v);
      vec3 gilt=mix(vec3(.483,.183,.047),vec3(1.,.687,.301),height);
      float lobe=(.85+.23*sin(.97*k+1.45*s+.4*feed.w))*flight;
      float face=.53+.34*hi+.13*N.z+.28*glimmer+.72*point+.16*filigree;
      c=gilt*(face+grain*.085+.13*patina+.22*light)*lobe;
      c+=glintColor*(.196*filigree+.165*light*height+.222*release*height);
      c+=glintColor*glintPath*(.64+.39*filigree);
      c+=glintColor*.18*glint(v-.971,.034);
      c*=.47+.53*smoothstep(.0,.54,v);
      c*=1.-.35*smoothstep(.74,1.,abs(s));
    }
    if(grade>5.5&&grade<6.5){
      // Cabochon cuts catch a slit of skylight as the plate rises.
      float lim=max(0.,N.z);
      vec3 body=mix(vec3(.114,.025,.012),vec3(.888,.324,.047),pow(lim,3.3));
      float flash=glint(R.x+.39,.28)*glint(R.y-.48,.52);
      c=body*(.71+.08*ca+.28*strength+.3*release)+glintColor*(.82*flash+.44*glimmer+.25*sun);
      float readHead=p.y>.2?glint(release-.8,.6):glint(seek-.109,.105)*(1.-release)*readings.z;
      c+=glintColor*strength*readHead*(.27+.43*lim);
      c+=vec3(1.,.54,.15)*smoothstep(.94,.998,lim)*(.23+.43*release);
    }
    if(grade>6.5&&grade<7.5){
      float petals=sin(24.*az+18.*r);
      float chase=.5+.5*cos(160.*r+3.1*petals+2.2*cos(24.*az-10.*r));
      float fleck=pow(speck(floor(q.xy*112.)),46.)*close;
      vec3 enamel=mix(vec3(.012,.031,.046),vec3(.037,.169,.193),.39+.43*hi+.18*wave);
      c=enamel*(.78+patina*.22+.18*chase+.17*grain);
      c+=vec3(.054,.048,.025)*chase*close+vec3(.19,.17,.105)*fleck;
      float rad=length(p.xy+vec2(.0,.136));
      float boundary=abs(atan(p.x,p.y+.136));
      float angle=mix(.096+feed.y,1.21,release);
      float inside=(1.-smoothstep(angle,angle+.14,boundary))*(1.-smoothstep(.306,.398,rad));
      c*=1.-.69*inside;
      c*=.24+.76*(1.-smoothstep(.25,.298,r));
      c+=vec3(.118,.087,.035)*glint(r-.266,.002);
      // A pair of wet reflections slides over the lacquer.
      float streak=glint(p.x+.44*p.y-.18*wave-.26*V.x,.086);
      c+=vec3(.16,.275,.28)*(.20+.12*ca)*streak;
      c+=vec3(.15,.049,.013)*exp(-4.3*rad)*strength;
    }
    if(r>.466&&p.z>.110){
      float u=fract(.25-az*.15915494309);
      float front=dial.x-u;
      float width=clamp(px*.18,.00035,.004);
      float filled=dial.x>=1.?1.:dial.x<=0.?0.:smoothstep(-width,width,front);
      float light=dial.y*filled;
      float tip=glint(front,.039)*(1.-release);
      if(grade>8.5&&grade<9.5){
        // The bevel catches sky even when dark. Fine cuts give the glass
        // a scale without turning the arc into a row of blinking dots.
        float lens=glint(r-.498,.023);
        float notch=smoothstep(.88,.996,cos(az*20.))*smoothstep(.493,.51,r);
        float rim=glint(r-.51,.005);
        float fibre=glint(r-.493+.002*wave,.007);
        vec3 smoke=vec3(.030,.021,.014)*(.62+.67*hi)+vec3(.026,.020,.011)*lens;
        smoke+=vec3(.108,.077,.037)*(.64*glimmer+.33*sky+.45*rim);
        // Warm gold under the bevel, with a narrow pale filament and a brighter leading edge.
        vec3 glow=mix(vec3(.56,.244,.043),vec3(1.,.764,.311),lens);
        glow+=vec3(.31,.266,.106)*rim+vec3(.23,.178,.146)*fibre;
        glow*=.93+.105*wave+.05*patina;
        glow+=vec3(.178,.137,.045)*(.5+.5*wave);
        glow+=glintColor*(.67*tip+.21*release+.11*glimmer);
        c=mix(smoke,glow,light)*(1.-.66*notch)+notch*vec3(.19,.10,.04);
      }else{
        c+=vec3(.48,.23,.061)*light*(.36+.65*tip)*glint(r-.498,.032);
      }
    }
    if(grade>9.5&&grade<10.5){
      // The burnished code pins pass under the ruby pick-up. Only the
      // pins in its narrow beam shine; the teeth remain dark in the slot.
      float read=glint(p.x,.132)*smoothstep(.12,.34,p.y);
      c=gold*(.44+.34*hi+brush+.32*glimmer+.48*edge);
      c+=glintColor*(.73*read*strength+.24*release+.08*ca);
    }
    if(r>=.316&&r<.407&&p.z<.096){
      float d=length(p.xy-vec2(.0,.372));
      c*=.84+.16*sin(az*9.+.35*wave);
      c+=vec3(.83,.296,.075)*(.78+.18*tooth)*strength*glint(d,.117);
    }
    float fog=1.-exp(-.000329*dot(cameraPosition-sp,cameraPosition-sp));
    gl_FragColor=vec4(mix(c,vec3(.034,.081,.099),fog*.88),1.);
  }
`

export function installReader(group,w){
  const {xyz,tri,meta}=machine()
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geometry.setAttribute('art',new T.Float32BufferAttribute(meta,4))
  geometry.setIndex(tri)
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  const feed=new T.Vector4(),readings=new T.Vector4(),dial=new T.Vector2(),jaw={value:0}
  const material=new T.ShaderMaterial({
    vertexShader:vertex,fragmentShader:fragment,depthTest:true,depthWrite:true,
    transparent:true,blending:T.NoBlending,side:T.DoubleSide,
    uniforms:{jaw,dial:{value:dial},feed:{value:feed},readings:{value:readings},seconds:w.u.seconds,lamp:w.u.lamp}
  })
  material.forceSinglePass=true
  const mesh=new T.Mesh(geometry,material)
  mesh.name='水镜 · 读令机'
  mesh.position.fromArray(origin)
  mesh.rotation.y=axis.yaw
  mesh.renderOrder=w.waterline.lens.renderOrder+1
  mesh.updateMatrix()
  mesh.matrixAutoUpdate=false
  group.add(mesh)
  let latch=0,run=0,gauge=0,clock=0,held=0
  let sleeping=false
  const step=shot=>{
    const quiet=!!shot.calm
    const time=shot.liftTime??0
    const on=shot.seal!=null&&time>Gate.below-1.35&&time<Gate.below+1.42
    if(!on&&sleeping)return
    sleeping=!on&&run===0&&latch===0&&gauge<.001
    const arrival=on?smooth((time-Gate.below+1.12)/.92)*smooth((Gate.below+1.36-time)/.91):0
    const dt=min(.16,max(0,shot.delta??0))
    // Seat the clutch as the window enters, not when a label appears.
    // Short trips have no artificial pause or chime. On withdrawal the
    // reader backs out rather than celebrating an interrupted crossing.
    const release=on&&!shot.down&&shot.seal===1
    latch=clamp(latch+(release?5.1:-3.8)*dt)
    run=clamp(run+(arrival>.001?3.5:-2.5)*dt)
    clock+=quiet?0:dt*(.064+.936*run)*(1-.79*smooth(latch))
    const target=on&&!shot.down?clamp(shot.seal):0
    gauge+=(target-gauge)*(1-Math.exp(-dt*(release?27:5)))
    const amount=release&&latch>=1?1:gauge
    const open=arrival*smooth(latch),active=arrival*run
    // Wait only at Window III. Unmask the actual reading once, then
    // follow the receiver, even if it spends a long time on the same byte.
    // An already paired or descending lift passes a dark pane.
    const stopped=on&&!shot.down&&time>=Gate.below-.0001&&!release
    if(stopped)held=min(1,held+dt)
    else if(!release||held<=.215)held=0
    if(held>.215){
      const entry=held-.215
      const arc=release?dial.x+(1-dial.x)*smooth(latch):min(target,amount)*(quiet?1:smooth(entry/.66))
      dial.set(arc,active*(release?smooth((entry+latch*.21)/.2):smooth(entry/.2)))
    }else dial.set(0,0)
    const state=works(clock,active,amount,open,quiet)
    jaw.value=state.jaw
    feed.set(state.turn,state.spread,state.pulse,state.phase)
    readings.set(amount,open,quiet?0:1,active)
    // Send the visible leading edge to the mixer, independent of the free-running cam.
    if(on&&!quiet)return dial.x
  }
  step({calm:true})
  return {mesh,step}
}
