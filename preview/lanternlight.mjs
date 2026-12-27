/** Light scattered inside the taking lens. Work on the resolved, antialiased
 * image and leave the UI, water handoff and upper renderer untouched.
 */
import * as T from 'three'
import {Shutter} from './shutter.mjs'
import {interruption,interferenceGLSL} from './shots/return/interrupt.mjs'
import {opticsGLSL} from './shots/daylight.mjs'
import {dialCentre} from './stalls-catalog.mjs'
const dial={p:new T.Vector3(...dialCentre)}
const program=fragmentShader=>{
  const g=new T.PlaneGeometry(2,2)
  const m=new T.ShaderMaterial({
    depthTest:false,depthWrite:false,toneMapped:false,
    uniforms:{plate:{value:null},lumen:{value:null},stride:{value:new T.Vector2()},mixing:{value:1}},
    vertexShader:`
      varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D plate;
      uniform sampler2D lumen;
      uniform vec2 stride;
      uniform float mixing;
      ${fragmentShader}
    `
  })
  const obj=new T.Mesh(g,m)
  obj.frustumCulled=false
  return obj
}
const gather=`
  vec3 energy(vec2 at){
    vec3 colour=texture2D(plate,at).rgb;
    float amount=smoothstep(.657,.933,dot(colour,vec3(.517,.379,.104)));
    amount*=mix(.286,1.,smoothstep(-.034,.147,colour.r-colour.b));
    return colour*colour*amount;
  }
  void main(){
    vec2 d=stride*vec2(1.,-1.);
    vec3 a=energy(coord+stride)+energy(coord-stride)+energy(coord+d)+energy(coord-d);
    gl_FragColor=vec4(a*.25,1.);
  }`
const diffuse=`
  void main(){
    vec3 light=texture2D(plate,coord).rgb*.227027;
    light+=(texture2D(plate,coord-1.384615*stride).rgb+texture2D(plate,coord+1.384615*stride).rgb)*.316216;
    light+=(texture2D(plate,coord-3.230769*stride).rgb+texture2D(plate,coord+3.230769*stride).rgb)*.070270;
    gl_FragColor=vec4(light,1.);
  }`
const depth=`
  uniform highp sampler2D cameraDepth;
  // Redistanced eye space in metres. circle.x/y are signed CoC in px.
  // Keep all distances on one side of the focus plane at occluder edges.
  uniform vec4 circle;
  uniform vec4 stop;
  // Rear falloff in metres. Only the positive circle is widened; do not
  // enlarge the occluding pupil at a sleeve, railing or a passing lamp.
  uniform vec4 rearField;
  float eyeZ(float z){
    return stop.x/max(1.e-7,1.-z*stop.y);
  }
  float unprojectZ(vec2 uv){
    return eyeZ(texture2D(cameraDepth,uv).x);
  }
  // The taking lens is measured at 1080 lines. Scale the transition bands
  // together with the lens, leaving a reconstruction floor at small sizes.
  float pupilStep(){return clamp(.25+.75/(1080.*stride.y),.72,1.);}
  float pupil(float signedRadius){
    // A narrow in-focus interval keeps two faces, window glass and
    // painted letters readable without flattening the rest of the street.
    float a=abs(signedRadius);
    float u=pupilStep();
    signedRadius=sign(signedRadius)*max(0.,a-.49*u*smoothstep(0.,.91*u,a));
    return clamp(signedRadius,-circle.z,circle.w);
  }
  float coc(float d){
    return pupil((1.-circle.x/max(.021,d))*circle.y);
  }
  float rearWeight(float d){
    return smoothstep(rearField.y,rearField.z,d-circle.x);
  }
  // The minimum sampled distance is the near plane. If even that
  // pupil is below the half-resolution pass threshold, no foreground
  // tap can affect a pixel, including across depth discontinuities.
  bool frontEmpty(float u){
    return -coc(stop.x)<.40*u;
  }
  float fieldCircle(float d){
    // The foreground sampling mask uses coc(). Far samples have no
    // coverage of their own, so the two centre rays alone need this term.
    float spread=1.+rearField.x*rearWeight(d);
    return pupil((1.-circle.x/max(.021,d))*circle.y*spread);
  }
`
// Reconstruct the front pupil separately from the field behind it. A blur
// disk belongs to the occluder, even on a sharp receiving background. Keep
// this value in alpha through the half-resolution resolve. Rejecting the
// composite at a depth step would bring the sharp contour back.
const disks=depth+`
  float rim(vec2 uv,float z){
    float a=max(0.,-z);
    if(a>=circle.z-.16)return a;
    vec2 d=stride*circle.z*.721;
    // Both diagonals sample long uprights and the transverse rail.
    // Both eyeZ and coc are monotone. Only the nearest texel can
    // increase this mask, so reconstruct its eye-space radius just once.
    float nearest=min(texture2D(cameraDepth,uv+d).x,texture2D(cameraDepth,uv-d).x);
    vec2 crossD=vec2(-d.x,d.y);
    nearest=min(nearest,min(texture2D(cameraDepth,uv+crossD).x,texture2D(cameraDepth,uv-crossD).x));
    if(circle.z>4.){
      vec2 dx=vec2(d.x*.49,0.),dy=vec2(0.,d.y*.49);
      nearest=min(nearest,min(texture2D(cameraDepth,uv+dx).x,texture2D(cameraDepth,uv-dx).x));
      nearest=min(nearest,min(texture2D(cameraDepth,uv+dy).x,texture2D(cameraDepth,uv-dy).x));
    }
    return max(a,-coc(eyeZ(nearest)));
  }
  void main(){
    vec3 centre=texture2D(plate,coord).rgb;
    float depth=unprojectZ(coord),origin=fieldCircle(depth),u=pupilStep();
    float size=abs(origin)+stop.z;
    bool clearFront=frontEmpty(u);
    float reach=0.;
    if(!clearFront)reach=rim(coord,origin);
    float radius=max(size,reach);
    if(radius<.41*u){
      gl_FragColor=vec4(centre,0.);
      return;
    }
    float disc=max(.76,radius);
    float here=smoothstep(.62*u,1.69*u,-origin);
    float pin=1.84-smoothstep(.41*u,1.33*u,size);
    // A single in-focus texel cannot supply a whole background. Keep that
    // plane sharp where there is one, reconstruct behind wide front disks
    // from the neighbouring field where the centre ray is occluded.
    vec4 front=vec4(centre*centre,1.)*here*.72;
    vec4 rear=vec4(centre*centre,1.)*((1.-here)*pin);
    float solid=here*.72,area=mix(pin,.72,here);
    int taps=(stop.w<1.5||radius<2.)?9:radius<4.4?15:23;
    float soften=smoothstep(4.4,8.8,reach);
    vec2 polar=vec2(.931783,.363016);
    // Interleave four rotations of a single aperture, without frame noise.
    // Repeated bright wires must not resolve as copies of the aperture pattern.
    if(reach>3.4&&taps>9){
      vec2 quadrant=mod(floor(gl_FragCoord.xy),2.);
      if(quadrant.x>.5)polar=vec2(-polar.y,polar.x);
      polar*=1.-2.*quadrant.y;
    }
    for(int j=0;j<23;j++){
      if(j>=taps)break;
      float u2=(float(j)+.67)/float(taps);
      vec2 disk=polar*vec2(1.,.956)*sqrt(u2);
      polar=mat2(-.73736888,.67549029,-.67549029,-.73736888)*polar;
      vec2 st=coord+disk*stride*disc;
      float neighbour=unprojectZ(st);
      float cr=clearFront?0.:coc(neighbour);
      float d=length(disk)*disc;
      float nearPart=smoothstep(.62*u,1.69*u,-cr);
      // Taper the entrance pupil only for wide foreground footprints. A
      // narrow wire then fades naturally toward either side of its image.
      float radial=mix(1.,(1.-u2)*(1.-u2),soften);
      float projected=nearPart*smoothstep(-.83,.43,-cr-d)*radial;
      float bkg=(1.-nearPart)*smoothstep(-.73,.69,mix(size,disc,here)-d);
      float delta=(depth-neighbour)/max(.22,depth);
      bkg*=mix(1.-smoothstep(.028,.193,delta),1.,max(here,smoothstep(.4,2.99,stop.z)));
      vec3 p=texture2D(plate,st).rgb;
      vec4 ink=vec4(p*p,1.)*(1.+.66*smoothstep(.68,.993,dot(p,vec3(.42,.46,.12))));
      front+=ink*projected;
      rear+=ink*bkg;
      solid+=projected;
      area+=mix(1.,smoothstep(-.83,.43,-cr-d),nearPart)*radial;
    }
    float cover=clamp(solid/max(.001,area),0.,1.);
    vec3 fore=front.a>.001?front.rgb/front.a:centre*centre;
    vec3 back=rear.a>.001?rear.rgb/rear.a:fore;
    vec3 blurred=sqrt(max(vec3(0.),mix(back,fore,cover)));
    gl_FragColor=vec4(blurred,cover);
  }`
const print=depth+opticsGLSL+interferenceGLSL+`
  uniform sampler2D disks;
  vec3 aperture(vec2 at,vec3 centre,out float coverage){
    coverage=0.;
    if(stop.w<.5)return centre;
    float disk=fieldCircle(unprojectZ(at)),size=abs(disk)+stop.z;
    float u=pupilStep();
    if(frontEmpty(u)&&size<=.45*u)return centre;
    vec4 blurred=texture2D(disks,at);
    // Average a single period of the pupil on partial coverage only.
    // Texture bilinear interpolation integrates adjacent samples, leaving
    // a sharp plane outside the foreground footprint entirely untouched.
    if(stop.w>1.5&&circle.z>3.4&&blurred.a>.002&&blurred.a<.994){
      vec2 a=stride,b=stride*vec2(-1.,1.);
      vec4 layer=.25*(texture2D(disks,at+a)+texture2D(disks,at-a)+
                      texture2D(disks,at+b)+texture2D(disks,at-b));
      float weight=smoothstep(0.,.105,blurred.a)*(1.-smoothstep(.79,1.,blurred.a));
      blurred=mix(blurred,layer,weight);
    }
    coverage=blurred.a;
    float field=smoothstep(.45*u,1.73*u,size);
    float nearside=smoothstep(.0,.246,coverage);
    return mix(centre,blurred.rgb,max(nearside,field));
  }
  float streetY(vec3 c){return dot(c,vec3(.247,.666,.087));}
  // Span detection in display light. Follow the edge up to four pixels,
  // but reject samples outside the local luminance interval.
  vec3 resolve(vec2 q){
    vec3 m=texture2D(plate,q).rgb;
    float y=streetY(m);
    vec2 xy=stride, xY=stride*vec2(1.,-1.);
    float a=streetY(texture2D(plate,q-xy).rgb);
    float b=streetY(texture2D(plate,q+xY).rgb);
    float c=streetY(texture2D(plate,q-xY).rgb);
    float d=streetY(texture2D(plate,q+xy).rgb);
    float lo=min(y,min(min(a,b),min(c,d)));
    float hi=max(y,max(max(a,b),max(c,d)));
    float contrast=hi-lo;
    if(contrast<max(.029,hi*.108))return m;
    vec2 dir=vec2((a+b)-(c+d),(b+d)-(a+c));
    float gain=.025*(a+b+c+d)+.004;
    dir*=1./(min(abs(dir.x),abs(dir.y))+gain);
    dir=clamp(dir,vec2(-5.5),vec2(5.5))*stride;
    vec3 one=.5*(texture2D(plate,q-.16667*dir).rgb+texture2D(plate,q+.16667*dir).rgb);
    vec3 two=.5*one+.25*(texture2D(plate,q-.5*dir).rgb+texture2D(plate,q+.5*dir).rgb);
    float y2=streetY(two);
    vec3 chosen=y2<lo||y2>hi ? one : two;
    vec3 cage=.25*(texture2D(plate,q+.577*xy).rgb+texture2D(plate,q-.577*xy).rgb+
             texture2D(plate,q-.577*xY).rgb+texture2D(plate,q+.577*xY).rgb);
    float line=abs((a+b+c+d)*.25-y)/contrast;
    return mix(chosen,cage,.36*smoothstep(.26,.96,line));
  }
  void main(){
    vec3 source=texture2D(plate,coord).rgb;
    if(mixing<.0001){gl_FragColor=vec4(source,1.);return;}
    float coverage;
    vec3 original=mix(source,aperture(coord,resolve(coord),coverage),mixing);
    vec3 soft=texture2D(lumen,coord).rgb;
    float radius=dot(coord-.5,coord-.5);
    float y=dot(original,vec3(.263,.652,.085));
    vec3 colour=original*mix(vec3(.951,.982,1.046),vec3(1.041,1.008,.985),smoothstep(.055,.645,y));
    colour+=.021*smoothstep(vec3(.0),vec3(.431),original)*(1.-original);
    // Keep shadow separation under the overhang; a softer shoulder rolls
    // the metal glints into the warm pools around them.
    float middle=smoothstep(.063,.699,y);
    colour*=mix(vec3(.924,.954,.936),vec3(1.034,1.022,1.009),middle);
    colour+=vec3(.007,.003,.0)*(1.-middle);
    colour*=1.-.336*radius;
    colour+=(1.-colour)*soft*vec3(1.159,.863,.546);
    gl_FragColor=vec4(mix(original,colour,mixing),1.);
    gl_FragColor.rgb=interference(throughLens(gl_FragColor.rgb,radius,coverage));
  }`
// Two live cameras at the same time. Let the lens pass through soft focus
// across the visual seam, without fading the street or the interface out.
const returnFocus=`
  vec3 focus(sampler2D camera,vec2 uv,float circle){
    vec2 d=stride*circle;
    vec3 c=.148*texture2D(camera,uv).rgb;
    for(int i=0;i<12;i++){
      float a=float(i)*2.399963;
      vec2 p=d*sqrt((float(i)+.5)/12.)*vec2(cos(a),sin(a));
      c+=.071*texture2D(camera,uv+p).rgb;
    }
    return c;
  }
  void main(){
    float t=mixing;
    float blur=4.*t*(1.-t);
    vec3 air=focus(plate,coord,blur*(.38+t));
    vec3 street=focus(lumen,coord,blur*(1.38-t));
    gl_FragColor=vec4(mix(air,street,smoothstep(.18,.82,t)),1.);
  }`
export class LanternLight {
  constructor(renderer){
    this.r=renderer
    this.shutter=new Shutter()
    this.cam=new T.OrthographicCamera(-1,1,1,-1,.01,3)
    this.cam.position.z=1
    this.start=program(gather)
    this.blur=program(diffuse)
    this.end=program(print)
    this.diskPass=program(disks)
    this.disks=new T.WebGLRenderTarget(2,2,{depthBuffer:false})
    this.end.material.uniforms.disks={value:this.disks.texture}
    Object.assign(this.end.material.uniforms,{
      tear:{value:new T.Vector4(0,0,0,0)},
      cameraDepth:{value:null},circle:{value:new T.Vector4()},stop:{value:new T.Vector4()}})
    // Use a display-referred colour attachment and a sampled unsigned
    // depth attachment. Three uses its screen colour transform for
    // presentation targets. No XR session or device is involved.
    const target=this.negative=new T.WebGLRenderTarget(2,2,{
      internalFormat:'RGBA8',colorSpace:T.SRGBColorSpace,
      depthTexture:new T.DepthTexture(2,2,T.UnsignedIntType),stencilBuffer:false})
    target.isXRRenderTarget=true
    target.texture.internalFormat='RGBA8'
    this.end.material.uniforms.cameraDepth.value=target.depthTexture
    this.end.material.uniforms.rearField={value:new T.Vector4(0,1,3,0)}
    for(const id of ['cameraDepth','circle','stop','stride','plate','rearField'])
      this.diskPass.material.uniforms[id]=this.end.material.uniforms[id]
    this.size=new T.Vector2()
    this.one=new T.WebGLRenderTarget(2,2,{depthBuffer:false})
    this.two=this.one.clone()
  }
  resize(){
    const r=this.r
    const {x,y}=r.getDrawingBufferSize(this.size)
    if(this.frame&&this.frame.image.width===x&&this.frame.image.height===y)return
    this.negative.setSize(x,y)
    this.disks.setSize(Math.ceil(x/2),Math.ceil(y/2))
    this.frame?.dispose()
    this.frame=new T.FramebufferTexture(x,y)
    this.frame.minFilter=this.frame.magFilter=T.LinearFilter
    this.one.setSize(Math.max(2,Math.round(x/3)),Math.max(2,Math.round(y/3)))
    this.two.setSize(this.one.width,this.one.height)
    const u=this.start.material.uniforms
    u.plate.value=this.frame
    u.stride.value.set(.833/x,.833/y)
    this.end.material.uniforms.plate.value=this.frame
    this.end.material.uniforms.stride.value.set(1./x,1./y)
    this.end.material.uniforms.lumen.value=this.one.texture
  }
  pass(mesh,output){
    this.r.setRenderTarget(output)
    this.r.render(mesh,this.cam)
  }
  hold(){
    this.resize()
    if(this.outgoing?.image.width!==this.size.x||this.outgoing?.image.height!==this.size.y){
      this.clearHold()
      this.outgoing=new T.FramebufferTexture(this.size.x,this.size.y)
      this.outgoing.minFilter=this.outgoing.magFilter=T.LinearFilter
    }
    this.r.copyFramebufferToTexture(this.outgoing)
  }
  clearHold(){
    if(!this.outgoing)return
    this.outgoing.dispose()
    this.outgoing=null
    if(this.rejoin)this.rejoin.material.uniforms.plate.value=null
  }
  join(t){
    this.rejoin??=program(returnFocus)
    const u=this.rejoin.material.uniforms
    this.r.copyFramebufferToTexture(this.frame)
    u.plate.value=this.outgoing
    u.lumen.value=this.frame
    u.mixing.value=t
    const aspect=this.size.y/this.size.x
    u.stride.value.set(.00818*aspect,.00818)
    this.pass(this.rejoin,null)
  }
  setFocus(shot,world){
    this.resize()
    const camera=world.camera
    const {circle,stop,tear}=this.end.material.uniforms
    const fault=interruption(shot.interrupt)
    tear.value.set(fault?.level??0,40+(fault?.t??0),0,fault?.red??0)
    const d=shot.cam.p.distanceTo(shot.woman.p)
    const height=this.size.y/1080,light=world.quality==='light'
    const start=shot.starting??0
    const blur=shot.pullFocus??0
    const scale=Math.min(1.6,height,this.size.x/870)
    // Focus in optical depth. On the tram the nearest face is often
    // three metres away, with the clock and cliffs far behind. Start
    // changing focus only as the eye passes the vestibule rail.
    const m=camera.matrixWorldInverse.elements
    const distance=(body,rise)=>{
      const p=body.p,u=body.u||camera.up
      return -(m[2]*(p.x+rise*u.x)+m[6]*(p.y+rise*u.y)+m[10]*(p.z+rise*u.z)+m[14])
    }
    let focus=12.5
    if(!shot.flying){
      const first=distance(shot.woman,.831),other=shot.party?.[0]??shot.man
      const second=other?.u&&!other.hide?distance(other,other===shot.man?1.762:.831):first
      const faces=Number.isFinite(first+second)&&Math.min(first,second)>.63
        ?(.54*first+.46*second):Math.max(1.82,d-.17)
      focus=Math.max(1.45,faces)
      // Eyeline stays with the lead traveller as the nearest shoulder departs.
      if(shot.followEye)focus=T.MathUtils.lerp(focus,Math.max(1.45,first),shot.followEye)
    }
    const curve=T.MathUtils.smoothstep,blend=T.MathUtils.lerp
    const street=shot.d??0,travel=shot.liftTime??0
    const window=curve(street,13.8,19.3)*(1-curve(street,44.3,47.9))
    const high=curve(street,46.,55.)*(1-curve(street,138.,146.))
    const panorama=curve(street,147.,155.)*(1-curve(street,169.,178.))
    const cabin=curve(travel,68.23,70.35)
    const close=shot.room==='folio'?curve(shot.roomAt||0,.65,2.9):0
    // A small pull through the glass during the parallel dolly. The
    // street plane is at 9 m, the figures in the cases sit at 11.5 m.
    // During the climb move past the rail and settle on the far shore.
    let aperture=blend(6.56,5.05,high)
    // Close the iris as the distant inverted water fills the view.
    // Keep the walkers in focus and let individual silver crests separate.
    const waterVista=curve(street,80.6,86.5)*(1-curve(street,112.6,118.4))
    aperture=blend(aperture,3.18,waterVista)
    aperture=blend(aperture,3.79,panorama)
    if(shot.onLift){
      aperture=blend(blend(5.79,4.34,curve(travel,48.,52.)),3.116,cabin)
      // Interpolate in dioptres. Hold the last face until we actually reach it.
      focus=1/blend(1/blend(focus,2.68,curve(travel,68.,68.63)),1/21.,cabin)
    }else{
      const show=window*(1-curve(shot.person||0,0,.54))
      focus*=1+.132*show
      aperture=blend(aperture,4.84,show)
      if(close>.001){
        // Optical-axis distance to the little orrery, even on a side view.
        const object=distance(dial,0)
        focus=blend(focus,Math.max(1.39,object),close)
        aperture=blend(aperture,4.23,close)
      }
      if(shot.flying)aperture=2.87
      else aperture=blend(aperture,3.24,curve(shot.person||0,.03,.9))
    }
    // The unscored camera remains the optical base during a dissolve of
    // the two rigs. Daylight applies the authored stop exactly once.
    if(!shot.cue||shot.cue.mix===1)focus=shot.focalPlane??focus
    // Establish the upper bridge, then gather attention onto the hands
    // well before the dolly finishes. Each angle keeps a physical near rim.
    const wide=curve(start,.06,1)
    focus*=1+.296*wide
    const amount=blend(aperture,2.54,wide)
    const quiet=world.noLens?0:light?1:2
    circle.value.set(focus,amount*scale,scale*(light?4.31:8.85),scale*(light?3.1:5.84))
    this.reading=[focus,amount,scale]
    stop.value.set(camera.near,1-camera.near/camera.far,blur*scale*.86,quiet)
  }
  expose(opacity){
    if(globalThis.__bakingRadiance)return
    this.resize()
    const old=this.frame
    this.frame=this.negative.texture
    const plate=this.shutter.combine(this)
    this.frame=old
    this.start.material.uniforms.plate.value=this.end.material.uniforms.plate.value=plate
    if(opacity<.0001){
      this.end.material.uniforms.mixing.value=opacity
      this.pass(this.end,null)
      return
    }
    if(this.end.material.uniforms.stop.value.w>.5)this.pass(this.diskPass,this.disks)
    this.pass(this.start,this.one)
    const p=this.blur.material.uniforms
    const stride=Math.max(.909,this.size.y/671.)
    for(const scale of [1.14,2.49]){
      p.plate.value=this.one.texture
      p.stride.value.set(stride*scale/this.one.width,0.)
      this.pass(this.blur,this.two)
      p.plate.value=this.two.texture
      p.stride.value.set(0.,stride*scale/this.one.height)
      this.pass(this.blur,this.one)
    }
    this.end.material.uniforms.mixing.value=opacity
    this.pass(this.end,null)
  }
}
