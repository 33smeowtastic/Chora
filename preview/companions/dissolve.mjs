// One pose, one camera and one simulation tick. Only the forward lighting
// and cast shadow change. No frames from the past, no translucent armour.
import * as T from 'three'

function surface(width,height){
  const target=new T.WebGLRenderTarget(width,height,{
    colorSpace:T.SRGBColorSpace,internalFormat:'RGBA8',
    depthTexture:new T.DepthTexture(width,height,T.UnsignedIntType),stencilBuffer:false})
  target.isXRRenderTarget=true
  target.texture.internalFormat='RGBA8'
  return target
}

const vertexShader=/* glsl */`
  varying vec2 uv0;
  void main(){
    uv0=uv;
    gl_Position=vec4(position.xy,0.,1.);
  }
`
const fragmentShader=/* glsl */`
  uniform sampler2D lamp,blade;
  uniform highp sampler2D lampZ,bladeZ;
  uniform float ink;
  uniform vec4 limits;
  uniform vec2 clipRange;
  varying vec2 uv0;
  float metres(float depth){
    return clipRange.x/max(1.e-7,1.-depth*clipRange.y);
  }
  void main(){
    float a=texture2D(lampZ,uv0).r;
    vec3 light=texture2D(lamp,uv0).rgb;
    vec2 margin=min(gl_FragCoord.xy-limits.xy,limits.zw-gl_FragCoord.xy);
    float section=smoothstep(0.,9.,min(margin.x,margin.y));
    if(section<=0.){
      gl_FragColor=vec4(light,1.);
      gl_FragDepth=a;
      return;
    }
    float b=texture2D(bladeZ,uv0).r;
    float offset=metres(a)-metres(b);
    // The hands and the two poles don't occupy the same silhouette.
    // Soften the outer blade a little sooner and let the lamp emerge
    // a little later. The overlapping costume follows the title exactly.
    float edge=smoothstep(.29,1.25,abs(offset));
    float blend=section*(ink-sign(offset)*edge*.78*ink*(1.-ink));
    vec3 dark=texture2D(blade,uv0).rgb;
    gl_FragColor=vec4(mix(light,dark,blend),1.);
    gl_FragDepth=mix(a,b,blend);
  }
`

function create(lens){
  const {width,height}=lens.negative
  const lamp=surface(width,height),blade=surface(width,height)
  const u={
    lamp:{value:lamp.texture},blade:{value:blade.texture},
    lampZ:{value:lamp.depthTexture},bladeZ:{value:blade.depthTexture},
    ink:{value:1},limits:{value:new T.Vector4()},clipRange:{value:new T.Vector2()}
  }
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:u,vertexShader,fragmentShader,toneMapped:false,
    depthFunc:T.AlwaysDepth,depthWrite:true,depthTest:true,blending:T.NoBlending
  }))
  mesh.frustumCulled=false
  return {lamp,blade,mesh,u}
}
export function prepareDissolve(lens){
  if(lens.costumes)return
  const c=lens.costumes=create(lens)
  const r=lens.r,previous=r.getRenderTarget()
  try{
    r.initRenderTarget(c.lamp)
    r.initRenderTarget(c.blade)
    // Bind under the closed eyelid, never halfway through the title.
    r.setRenderTarget(lens.negative)
    r.render(c.mesh,lens.cam)
  }finally{r.setRenderTarget(previous)}
}

export function releaseDissolve(lens){
  const c=lens.costumes
  if(!c)return
  c.lamp.dispose()
  c.blade.dispose()
  c.mesh.geometry.dispose()
  c.mesh.material.dispose()
  lens.costumes=null
}

// Bound the second forward-lighting pass to the actual figure in this
// camera. The radius includes both weapons and the cast contact shadow.
// The G-buffer, simulation, lens and interface are evaluated only once.
const foot=new T.Vector3()
function frameCostume(camera,man,target,limits){
  const {width:w,height:h}=target
  foot.copy(man.p).applyMatrix4(camera.matrixWorldInverse)
  const unit=.5*h*camera.projectionMatrix.elements[5]/Math.max(.01,-foot.z)
  foot.applyMatrix4(camera.projectionMatrix)
  const x=(.5+.5*foot.x)*w,y=(.5+.5*foot.y)*h
  const x0=Math.floor(x-1.57*unit),x1=Math.ceil(x+1.8*unit)
  const y0=Math.floor(y-.61*unit),y1=Math.ceil(y+2.91*unit)
  limits.set(x0,y0,x1,y1)
  const l=Math.max(0,x0),b=Math.max(0,y0)
  target.scissor.set(l,b,Math.max(0,Math.min(w,x1)-l),Math.max(0,Math.min(h,y1)-b))
  target.scissorTest=true
}

export function dissolve(world,shot){
  const {camera,lens,companions,shade}=world
  prepareDissolve(lens)
  const {lamp,blade,u,mesh}=lens.costumes
  const {width,height}=lens.negative
  lamp.setSize(width,height)
  blade.setSize(width,height)
  u.clipRange.value.set(camera.near,1-camera.near/camera.far)
  u.ink.value=shot.interrupt.blade
  frameCostume(camera,shot.man,blade,u.limits.value)
  const first=world.drawStreet(blade)
  let next
  companions.useScythe(false)
  try{
    shade.update(shot.woman,shot.man,shot.party,shot.courier)
    next=world.drawStreet(lamp,true)
  }finally{
    companions.useScythe(true)
  }
  // Resolve in the camera before focus and bloom. Do not let temporal
  // filtering hold the previous costume as the letters disappear.
  lens.shutter.u.feedback.value=0
  lens.pass(mesh,lens.negative)
  lens.r.setRenderTarget(null)
  return {calls:first.calls+next.calls+1,triangles:first.triangles+next.triangles+2}
}
