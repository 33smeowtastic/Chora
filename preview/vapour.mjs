/** Condensed water in air. The valve mouths, tea surfaces and the three
 * chimney shields register their true surveyed axes in Blender. This is a
 * local optical density integrated in metres; there are no camera-facing
 * quads or recorded steam movies. */
import * as T from 'three'
import {vec} from './city.mjs'
const V=T.Vector3
function lattice(){
  let seed=6589466
  const n=32,bytes=new Uint8Array(4*n*n*n)
  for(let i=0;i<bytes.length;i++){
    seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5
    bytes[i]=(seed>>>16)&255
  }
  const cloud=new T.Data3DTexture(bytes,n,n,n)
  cloud.format=T.RGBAFormat
  cloud.type=T.UnsignedByteType
  cloud.wrapR=cloud.wrapS=cloud.wrapT=T.RepeatWrapping
  cloud.minFilter=cloud.magFilter=T.LinearFilter
  cloud.needsUpdate=true
  return cloud
}
const vertex=`
uniform float metres;
varying vec3 ray,base,direction;
varying float axial;
void main(){
  vec4 view=modelViewMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*view;
  // No scale: only a rigid change of basis. Local y points out of the lip.
  base=-(modelViewMatrix[3].xyz*mat3(modelViewMatrix))/metres;
  ray=position/metres-base;
  direction=(modelMatrix*vec4(ray,0.)).xyz;
  axial=-view.z/metres;
}
`
const fragment=`
precision highp sampler3D;
uniform sampler3D lattice;
uniform float seconds,gravity,metres;
uniform vec3 clipFilm,cold;
uniform vec2 spread,wind,shutter;
uniform vec4 chamber,valve;
varying vec3 ray,base,direction;
varying float axial;
#ifdef SOFT_EXITS
  uniform sampler2D screenDepth;
#endif
vec4 eddy(vec3 x){
  // Smooth, periodic, differentiable trilinear value noise.
  vec3 u=fract(x);
  return textureLod(lattice,(floor(x)+u*u*(3.-2.*u)+.5)/32.,0.);
}
float extinction(vec3 x,float t){
  float z=clamp(x.y,.0,1.);
  float lag=valve.z*(z+.396*z*z);
  float release=1.;
  if(shutter.x>0.){
    float dt=mod(t-lag,shutter.x);
    release=smoothstep(0.,min(.2,.193*shutter.y),dt)*
            (1.-smoothstep(shutter.y*.67,shutter.y,dt));
  }
  if(release<.0001)return .0;
  float sigma=mix(spread.x,spread.y,z);
  vec2 v=x.xz-wind*z*z;
  // A parcel sheds small curls as the pressure plume slows. Advect the
  // coordinate field rather than the finished extinction or colour.
  float age=t-lag;
  vec2 offset=vec2(sin(age*2.149+valve.y+z*2.02),cos(age*1.594+valve.y-z*2.47));
  v-=offset*(.407*sigma*z);
  if(dot(v,v)>4.96*sigma*sigma)return .0;
  vec3 foot=vec3(v/max(.049,sigma)*.907,age*1.85);
  vec4 f=eddy(foot+vec3(3.5,-.3,valve.y));
  vec4 g=eddy(foot*2.114+vec3(3.74,-5.62,t*.416)+f.wyx*1.66);
  vec4 h=eddy(foot*4.413+vec3(1.641,t*-.441,7.11)+g.wyz*.76);
  vec2 curl=(f.zx-.5)*1.984+(g.xy-.5)*1.13+(h.yz-.5)*.41;
  vec2 radius=v/sigma+curl*mix(.364,1.42,smoothstep(0.,.54,z));
  float core=exp2(-2.38*dot(radius,radius));
  float visible=smoothstep(.002,.098,z)*(1.-smoothstep(.305,.967,z));
  float flecks=.12+1.377*smoothstep(.26,.708,f.y*.56+g.z*.284+h.w*.156);
  // The first condensate appears in very thin sheets. Follow two
  // interleaving folds as the laminar thread spills into the draught.
  vec2 sheets=(v/sigma)*.693+vec2(sin(age*3.87+z*2.622),cos(age*2.81-z*1.65))*.38;
  vec2 seam=sheets+.66*curl+.599*(g.yx-.5)+.382*(h.xz-.5);
  float narrow=exp2(-dot(seam,seam)*18.8);
  float filaments=exp2(-36.5*seam.x*seam.x)+exp2(-25.8*seam.y*seam.y);
  float billow=mix(.53,1.,smoothstep(.1,.64,z));
  float stream=core*(.428+1.215*filaments)+narrow*(1.89-billow);
  return release*visible*stream*flecks*valve.x/max(sigma,.001);
}
void main(){
  float end=length(ray);
  vec3 dir=ray/max(.00001,end);
  vec3 lo=vec3(chamber.x,0.,chamber.y),hi=vec3(chamber.z,1.,chamber.w);
  vec3 b0=(lo-base)/dir,b1=(hi-base)/dir,b=min(b0,b1);
  float zView=metres*axial/end;
  float nearPlane=clipFilm.x,farPlane=clipFilm.y;
  float first=max(max(b.x,max(b.y,b.z)),nearPlane/zView);
  float last=end;
  #ifdef SOFT_EXITS
    float z=texelFetch(screenDepth,ivec2(gl_FragCoord.xy),0).x;
    last=min(last,nearPlane*farPlane/(farPlane+(nearPlane-farPlane)*z)/zView);
  #endif
  if(last<=first)discard;
  float t=seconds+valve.y;
  float density=0.;
  float enter=last;
  int count=clamp(int((last-first)/max(.013,spread.x)*3.8)+8,11,int(clipFilm.z));
  float stepLen=(last-first)/float(count);
  for(int i=0;i<34;i++){
    if(i>=count)break;
    float s=first+(float(i)+.5)*stepLen;
    float v=extinction(base+s*dir,t);
    if(v>.002)enter=min(enter,s);
    density+=v;
  }
  float alpha=(1.-exp(-stepLen*density*(metres<.4?1.13:1.04)))*valve.w;
  if(alpha<.001)discard;
  vec3 light=normalize(vec3(.61,.817,.45));
  float l=pow(max(0.,dot(light,normalize(direction))),4.);
  vec3 rgb=mix(cold,vec3(.57,.57,.655),gravity*.704)*(.71+1.722*l);
  // Write the front depth so the nearest non-deferred traveller or cart can
  // still occlude the mist. Do not modify the depth buffer for subsequent draws.
  float visibleZ=max(nearPlane,enter*zView);
  gl_FragDepth=clamp((1.-nearPlane/visibleZ)*farPlane/(farPlane-nearPlane),0.,1.);
  gl_FragColor=vec4(rgb,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`
export function installVapour(world,vents){
  if(!vents?.length||globalThis.__bakingRadiance)return null
  const shared={lattice:{value:lattice()},seconds:world.u.seconds,gravity:world.u.gravity,
    clipFilm:{value:new V(.039,395,26)}}
  const soft=world.cityDepth
  if(soft)shared.screenDepth={value:soft.depthTexture}
  const plumes=[]
  const tones={silver:[1.12,1.147,1.09],cream:[1.48,1.228,.989],pearl:[1.,1.16,1.33]}
  const U=value=>({value})
  for(const v of vents){
    const p=vec(v.p),normal=vec(v.v).normalize()
    const rotation=new T.Quaternion().setFromUnitVectors(new V(0,1,0),normal)
    const shift=vec(v.drift).applyQuaternion(rotation.clone().invert()).divideScalar(v.length)
    const r=v.radius/v.length,limit=r+v.spread
    const margin=Math.max(r*1.58,limit*1.28)
    const a=Math.min(0,shift.x)-margin,b=Math.min(0,shift.z)-margin
    const c=Math.max(0,shift.x)+margin,d=Math.max(0,shift.z)+margin
    const h=v.length
    const hull=new T.BoxGeometry((c-a)*h,h,(d-b)*h)
    hull.translate((a+c)*h*.5,h*.5,(b+d)*h*.5)
    const valve=new T.Vector4(v.density,v.offset,h/v.speed,1.)
    const material=new T.ShaderMaterial({
      vertexShader:vertex,fragmentShader:fragment,
      defines:soft?{SOFT_EXITS:1}:{},
      uniforms:{...shared,metres:U(h),cold:U(new V(...tones[v.tint])),
        valve:U(valve),spread:U(new T.Vector2(r,limit)),
        wind:U(new T.Vector2(shift.x,shift.z)),shutter:U(new T.Vector2(...v.pulse)),
        chamber:U(new T.Vector4(a,b,c,d))},
      side:T.BackSide,transparent:true,depthWrite:false,depthTest:true
    })
    const mesh=new T.Mesh(hull,material)
    mesh.name=v.name;mesh.position.copy(p);mesh.quaternion.copy(rotation)
    mesh.renderOrder=-2
    world.lower.add(mesh)
    plumes.push({p,h,mesh,v,valve})
  }
  return (camera,t)=>{
    const quality=world.quality==='light'
    shared.clipFilm.value.set(camera.near,camera.far,quality?16:31)
    for(const {p,h,mesh,v,valve} of plumes){
      const [cycle,open]=v.pulse
      const sec=t+v.offset
      const live=!cycle||(sec%cycle)<open+1.41*h/v.speed
      const distance=p.distanceTo(camera.position)
      const far=(quality?37:55)*h
      valve.w=1-T.MathUtils.smoothstep(distance,far*.782,far)
      mesh.visible=live&&valve.w>.001&&camera.position.y<32.6
    }
  }
}
