/** One surface evaluation per visible pixel. The first pass keeps true depth,
 * pigment, metallurgy, light, UV and direction. The animated glass and cast
 * then share the depth of the resolved street in the normal forward pass. */
import * as T from 'three'
import {sectionGLSL} from './section.mjs'
import {FOLIO_MASK} from './shots/folio/cover.mjs'
const SURFACE=24
const recordVert=`
  in vec2 texel;
  in vec4 albedo;
  in vec4 physical;
  in vec4 sun;
  out vec3 axis;
  out vec4 tint;
  out vec4 bounced;
  out vec4 kind;
  out vec2 chart;
  void main(){
    mat4 transform=modelMatrix;
    #ifdef USE_INSTANCING
      transform=modelMatrix*instanceMatrix;
    #endif
    axis=mat3(transform)*normal;
    tint=albedo;
    bounced=sun;
    kind=physical;
    chart=texel*(1./768.);
    #ifdef USE_INSTANCING
      chart+=fract(instanceMatrix[3].xz*vec2(.641,.833));
    #endif
    gl_Position=projectionMatrix*viewMatrix*(transform*vec4(position,1.));
  }`
const recordFrag=`
  in vec3 axis;
  in vec4 tint;
  in vec4 bounced;
  in vec4 kind;
  in vec2 chart;
  layout(location=0) out vec4 pigment;
  layout(location=1) out vec4 frame;
  layout(location=2) out vec4 baked;
  layout(location=3) out vec4 place;
  void main(){
    vec3 v=axis/max(.000001,dot(abs(axis),vec3(1.)));
    vec2 projected=v.z>=0.?v.xy:(1.-abs(v.yx))*mix(vec2(-1.),vec2(1.),step(vec2(0.),v.xy));
    pigment=vec4(tint.rgb,kind.b);
    frame=vec4(.5+.5*projected,kind.rg);
    baked=bounced;
    place=vec4(chart,kind.a,1.);
  }`
export const screenInputs=`
  uniform highp sampler2D pigmentMap,axisMap,bakedMap,placeMap,surfaceMap;
  uniform mat4 unproject;
  uniform vec2 invScreen;
  vec3 wp,wn;
  vec4 kd,study,mr;
  vec2 grain;
  #define NEAR_DEPTH
  float metrePixel;
  // Screen-space contact term in metres, not an outline. The G buffer
  // comes from the actual opaque surfaces. Reject depth jumps over a
  // tabletop's width and never darken a surface for its own thickness.
  float joinShadow(vec3 axis,float reach){
    float visibility=1.-smoothstep(6.3,13.8,reach);
    if(visibility<=0.||hasRelief<.5)return 1.;
    vec2 pixel=gl_FragCoord.xy;
    vec2 edge=vec2(textureSize(surfaceMap,0)-1);
    float unitScale=max(.00002,metrePixel);
    float scale=mix(.092,.296,smoothstep(.81,5.,reach));
    float radius=min(scale/unitScale,81.);
    float bias=.00071+.193*metrePixel;
    // The same three radii in each quadrant, paired around the centre.
    const vec2 radial[6]=vec2[6](vec2(.765,.644),vec2(-.906,.423),
        vec2(.264,-.965),vec2(.955,.296),vec2(-.465,.885),vec2(-.251,-.968));
    float da=0.;
    float dir=fract(dot(floor(pixel),vec2(.75487766,.56984029)));
    float a=dir*2.891;
    vec2 ori=vec2(cos(a),sin(a));
    for(int i=0;i<6;i++){
      float x=(float(i)+.574)/6.;
      vec2 tap=mat2(ori.x,ori.y,-ori.y,ori.x)*radial[i]*(1.466+radius*x*x);
      for(int side=0;side<2;side++){
        vec2 q=clamp(floor(pixel+(side==0?tap:-tap)),vec2(0.),edge);
        float z=texelFetch(surfaceMap,ivec2(q),0).x;
        vec4 uv=unproject*vec4((q+.5)*invScreen*2.-1.,z*2.-1.,1.);
        // Keep differential arithmetic in homogeneous space until the end.
        vec3 v=(uv.xyz-wp*uv.w)/max(.00001,uv.w);
        float d2=max(.0000001,dot(v,v));
        float incident=max(0.,(dot(axis,v)-bias)*inversesqrt(d2)-.067);
        da+=incident*max(.0,1.-d2/(scale*scale));
      }
    }
    return mix(1.,max(.397,exp2(-da*.347)),visibility);
  }
  bool muster(){
    ivec2 px=ivec2(gl_FragCoord.xy);
    float depth=texelFetch(surfaceMap,px,0).x;
    if(depth>=.9999999)discard;
    gl_FragDepth=depth;
    vec4 place=texelFetch(placeMap,px,0);
    // An opaque moving part covers this wall. Copy its conservative
    // depth to the forward pass, without altering the wall depth used
    // by joinShadow. The real coloured surface is drawn in that pass.
    if(place.a<.5){
      gl_FragDepth=min(1.,(place.x+place.y/2048.)/2048.);
      return true;
    }
    vec3 clip=vec3(gl_FragCoord.xy*invScreen,depth)*2.-1.;
    vec4 world=unproject*vec4(clip,1.);
    wp=world.xyz/world.w;
    metrePixel=length(unproject[1].xyz)*(2.*invScreen.y)/world.w;
    vec4 pigment=texelFetch(pigmentMap,px,0);
    vec4 frame=texelFetch(axisMap,px,0);
    study=texelFetch(bakedMap,px,0);
    vec2 n=2.*frame.xy-1.;
    vec3 decoded=vec3(n,1.-abs(n.x)-abs(n.y));
    decoded.xy+=-sign(n)*max(.0,-decoded.z);
    wn=normalize(decoded);
    kd=vec4(pow(max(pigment.rgb,vec3(.0001)),vec3(2.2)),1.);
    mr=vec4(frame.zw,pigment.a,place.b);
    grain=place.xy;
    return false;
  }`
export const fromVertices=`
  in vec3 wp;
  in vec3 wn;
  in vec4 kd;
  in vec4 study;
  in vec4 mr;
  in vec2 grain;`
function panel(){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  return geo
}
export function wetPlate(world,fragment) {
  const {renderer:r,scene,camera,lower,materials,u}=world
  const gl=r.getContext()
  if(globalThis.__bakingRadiance||!r.extensions.has('EXT_color_buffer_float')||gl.getParameter(gl.MAX_DRAW_BUFFERS)<4)return
  const ink=new T.WebGLRenderTarget(1,1,{count:4,
    minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:true,stencilBuffer:false,
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
  ink.textures[3].type=T.HalfFloatType
  world.cityDepth=ink
  const uniform=(value)=>({value})
  const screen=uniform(new T.Vector2(1,1)),reverse=uniform(new T.Matrix4())
  const clear=new T.ShaderMaterial({side:T.DoubleSide,glslVersion:T.GLSL3,toneMapped:false,
      vertexShader:recordVert,fragmentShader:recordFrag})
  const section=new T.ShaderMaterial({side:T.DoubleSide,glslVersion:T.GLSL3,toneMapped:false,
      uniforms:u,vertexShader:recordVert,fragmentShader:sectionGLSL+recordFrag.replace('void main(){','void main(){if(sectionGate.w>.001)stageGate();')})
  const print=new T.Mesh(panel(),new T.ShaderMaterial({
    glslVersion:T.GLSL3,
    uniforms:{...u,invScreen:screen,unproject:reverse,surfaceMap:uniform(ink.depthTexture),
      pigmentMap:uniform(ink.textures[0]),axisMap:uniform(ink.textures[1]),
      bakedMap:uniform(ink.textures[2]),placeMap:uniform(ink.textures[3])},
    depthFunc:T.AlwaysDepth,depthWrite:true,depthTest:true,
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:fragment.replace(fromVertices,screenInputs).replace('void main(){','void main(){if(muster()){finalColour=vec4(0.);return;}')
  }))
  print.frustumCulled=false
  const size=new T.Vector2()
  world.surfaceProof={clear,section,print}
  const cuts=world.sectionSurfaces=[]
  world.attachPlate=()=>{
    // Some lamps and room uniforms are installed by the district loaders.
    Object.assign(print.material.uniforms,u)
    lower.traverse(o=>{
      if(o.isMesh&&o.material===materials[0]){
        // Reuse the actual layout for each variant of the cutaway shader.
        // This view only goes to compile(), never to the scene graph.
        const slot=Number(!!o.isInstancedMesh)
        if(!cuts[slot])cuts[slot]=Object.assign(Object.create(o),{material:section,children:[]})
        o.layers.enable(SURFACE)
        o.layers.disable(0)
      }
    })
  }
  let opening=true
  return (negative=world.lens.negative,reuse=false)=>{
    const old=scene.background,normal=scene.overrideMaterial,mask=camera.layers.mask,auto=r.autoClear,update=scene.matrixWorldAutoUpdate
    r.getDrawingBufferSize(size)
    if(size.x!==ink.width||size.y!==ink.height){
      ink.setSize(size.x,size.y)
      screen.value.set(1/size.x,1/size.y)
    }
    camera.updateMatrixWorld()
    reverse.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
    let first={triangles:0,calls:0}
    r.autoClear=false
    try{
      scene.background=null
      // No city surfaces above this point. Preserve the depth test for
      // the actual uprights, glass, lamplight and the live lake behind.
      if(!lower.visible){
        r.setRenderTarget(negative||null)
        r.setClearColor(old,1)
        r.clear(true,true,false)
        r.render(scene,camera)
        return {triangles:r.info.render.triangles,calls:r.info.render.calls}
      }
      // Only the two costumes differ. Resolve the street geometry once
      // per camera sample, then relight it with the two actual silhouettes.
      if(!reuse){
        r.setRenderTarget(ink)
        r.clear(true,true,false)
        // ANGLE finalises each instanced pipeline on its first real draw.
        // Use the first of the two existing stationary exposures with the
        // inactive cut shader. Its output is identical while the gate is off.
        scene.overrideMaterial=opening||u.sectionGate.value.w>.001?section:clear
        opening=false
        camera.layers.set(SURFACE)
        r.render(scene,camera)
        // These passes only change layers/materials, not transforms.
        // A costume blend with reuse=true still gets its own scene update.
        scene.matrixWorldAutoUpdate=false
        first={...r.info.render}
        if(world.folioCover){
          // Only the broad opaque faces of the actual instrument, never
          // etched lines, glass, hands, scenery or UI. No extra target.
          scene.overrideMaterial=null
          camera.layers.set(FOLIO_MASK)
          r.render(scene,camera)
          first.triangles+=r.info.render.triangles
          first.calls+=r.info.render.calls
        }
      }
      camera.layers.mask=mask
      scene.overrideMaterial=normal
      r.setRenderTarget(negative||null)
      r.setClearColor(old,1)
      r.clear(true,true,false)
      r.render(print,camera)
      r.render(scene,camera)
      return {triangles:r.info.render.triangles+first.triangles,calls:r.info.render.calls+first.calls+1}
    }finally{
      r.setRenderTarget(null)
      r.autoClear=auto
      scene.matrixWorldAutoUpdate=update
      scene.background=old
      scene.overrideMaterial=normal
      camera.layers.mask=mask
    }
  }
}
