/** The landed instrument uses the same measured light sources, surface AO,
 * tool marks, E4 return-ray calculation and emulsion UVs as cabinet/optics.js.
 * Its glass is transparent in the shared city pass. No offscreen view of
 * another scene is composed on the table. */
import {installed} from './edition.mjs'
const vertex=[
  'invariant gl_Position;',
  'attribute float clearance,finishIndex;',
  '#ifdef BF_GRATICULE',
  'attribute vec3 inkEdge;',
  'uniform vec4 raster;',
  'varying vec2 stroke;',
  '#endif',
  '#ifndef BF_PHOTO',
  'attribute vec3 cutPoint;',
  '#endif',
  'uniform mat4 dialFromWorld;',
  'varying vec3 P,N,L;',
  'varying vec2 st;',
  'varying float vis,choice;',
  'void main(){',
  ' vec4 world=modelMatrix*vec4(position,1.);',
  ' P=(dialFromWorld*world).xyz;',
  ' N=normalize(mat3(dialFromWorld)*(vec4(normalize(normalMatrix*normal),0.)*viewMatrix).xyz);',
  ' choice=finishIndex;vis=clearance;',
  ' #ifdef BF_PHOTO',
  ' st=uv;L=position;',
  ' #else',
  ' st=vec2(.5);L=cutPoint;',
  ' #endif',
  ' gl_Position=projectionMatrix*viewMatrix*world;',
  // Conservative rasterization on the plate itself. Extend the strip only
  // by the sample footprint and integrate the true coverage below.
  '#ifdef BF_GRATICULE',
  ' stroke=vec2(0.);',
  ' if(abs(inkEdge.z)>.5&&gl_Position.w>.0001){',
  '   vec2 halfEdge=inkEdge.xy*.00475;',
  '   mat4 clipFromPlate=projectionMatrix*modelViewMatrix;',
  '   vec4 q=clipFromPlate*vec4(halfEdge,0.,0.);',
  '   vec4 along=clipFromPlate*vec4(-halfEdge.y,halfEdge.x,0.,0.);',
  '   vec2 v=gl_Position.xy/gl_Position.w;',
  '   vec2 perClip=.5*raster.zw/gl_Position.w;',
  '   vec2 delta=(q.xy-v*q.w)*perClip;',
  '   vec2 tangent=(along.xy-v*along.w)*perClip;',
  '   float px=abs(dot(delta,vec2(-tangent.y,tangent.x)))/max(.000001,length(tangent));',
  '   float grow=min(.66/max(.0001,px),.036/max(.0001,length(halfEdge)));',
  '   gl_Position+=q*grow;',
  '   stroke=vec2(inkEdge.z*(1.+grow),1.);',
  ' }',
  '#endif',
  '}'
].join('\n')
const head=[
  '#ifdef BF_GRATICULE',
  'varying vec2 stroke;',
  '#endif',
  'varying vec3 P,N,L;',
  'varying vec2 st;',
  'varying float vis,choice;',
  'uniform mat4 dialFromWorld;',
  'uniform vec3 core;',
  'uniform float elapsed,brightness,paletteHeight;',
  'uniform sampler2D patina,artwork,palette;',
  'const float t=18.52,inspection=0.,printing=0.,detail=0.,glimpse=0.,act=-1.;',
  'const vec3 part=vec3(0.),hearth=vec3(0.);',
  'const vec2 mountXY=vec2(0.);',
  'vec4 stock(float column){return texture2D(palette,vec2((column+.5)/3.,(floor(choice+.5)+.5)/paletteHeight));}'
].join('\n')
const opaque=[
  'void main(){',
  ' vec3 eye=(dialFromWorld*vec4(cameraPosition,1.)).xyz;',
  ' vec4 material0=stock(0.),material1=stock(1.),material2=stock(2.);',
  ' vec3 albedo=material0.rgb,emit=material1.rgb;',
  ' float metal=material0.a,rough=material1.a,mode=material2.x,lit=material2.y;'
].join('\n')
const glass=[
  'void main(){',
  ' vec3 eye=(dialFromWorld*vec4(cameraPosition,1.)).xyz;',
  ' vec3 V=normalize(eye-P),n=normalize(N);',
  ' if(dot(n,V)<0.)n=-n;',
  ' float ndv=clamp(dot(n,V),0.,1.),f=pow(1.-ndv,3.);',
  ' vec3 r=reflect(-V,n),ref=studio(r,.093,P);',
  ' vec4 params=stock(2.);float kind=params.z;ior=params.w;',
  ' float opticalAxis=0.,a=.22+.73*f;',
  ' vec3 reflection=rolloff(ref*(.071+f*.58)),tint=vec3(.86,.957,.997);',
  ' if(kind==2.){'
].join('\n')
const close=[
  '#include <colorspace_fragment>',
  '}'
].join('\n')
// The master composites a four-sample film with a highlight rejector. Here
// each engraving instead carries the coverage of its real width relative
// to a surface pixel. E4 draws the enamel before its gilding, so the colour
// under the narrow gold comes from the actual plate. Nothing is projected
// over the scene. Preserve the authored response at inspection distance.
const finish=`
 vec3 dx=dFdx(P),dy=dFdy(P);
 float footprint=sqrt(max(1.e-12,length(cross(dx,dy))));
 float small=smoothstep(.0027,.018,footprint);
 float coverage=1.;
 #ifdef BF_GRATICULE
 float hw=1./max(.0001,length(vec2(dFdx(stroke.x),dFdy(stroke.x))));
 #endif
 if(lit==0.&&mode!=6.){
   bool leaf=mode==17.;
   float brass=mode==18.?1.:0.;
   float conductor=smoothstep(.44,.88,metal);
   float weight=max(conductor,max(brass,leaf?1.:0.));
   float gain=mix(.93,.77,weight)-.154*brass;
   float peak=max(radiance.r,max(radiance.g,radiance.b));
   float grainFlag=smoothstep(.002,.061,variance);
   gain*=1.-weight*small*(.19*grainFlag+.074*smoothstep(.19,1.2,peak));
   tone=rolloff(max(radiance,vec3(0.))*(.9*gain));
   // Retain yellow in the hottest polished bevels.
   tone*=1.-weight*smoothstep(.42,1.09,peak)*(.054+.055*small);
   if(material2.z==2.)tone+=vec3(.19,.132,.076)*(.58+.42*edge);
   if(leaf){
     // Gold leaf and the fainter vermeil are 6.8 and 3.5 thousandths
     // wide across the principal azimuth curves in the master mesh.
     float width=metal>.64?.0068:.0035;
     coverage=.209+.791*smoothstep(.04,1.12,width/footprint);
     #ifdef BF_GRATICULE
     if(stroke.y>.5){
       float ink=clamp(min(2.*hw,.5+hw-abs(stroke.x)*hw),0.,1.);
       coverage=pow(ink,.83);
       if(coverage<.004)discard;
     }
     #endif
   }
 }
 gl_FragColor=vec4(tone*brightness,coverage);`
// Single-pass counterpart of the master's warm inner lamp. The path runs
// inside the real twenty wedges, from each surface towards the filament,
// so the glow follows rotation and depth and cannot cross a silhouette.
const amber=`
 if(kind==2.){
   vec3 rayIn=normalize(mix(-V,refract(-V,n,1./ior),.17));
   vec3 segment=P-core;
   float travel=max(0.,-dot(segment,rayIn));
   vec3 gap=segment+travel*rayIn;
   float radius2=dot(gap,gap);
   float lamp=.389*exp(-6.45*radius2)+.127*exp(-2.28*radius2);
   float window=max(0.,dot(n,normalize(vec3(-.71,-.64,.98))));
   float flag=dot(n,normalize(vec3(.678,-.51,.567)));
   reflection+=vec3(1.,.685,.356)*lamp*(.79+.30*window+.097*flag);
   reflection+=vec3(.105,.133,.169)*pow(window,5.);
   reflection+=vec3(.168,.161,.147)*pow(max(0.,flag),16.);
   tint=mix(tint,vec3(.974,.978,.98),.34);
   a=.568+.331*f;
 }`
function program(code,isGlass,photo=false){
  if(photo&&code.photo)return [head,code.studio,code.plateSample,opaque,code.photo,
    ' gl_FragColor=vec4(tone*brightness,1.);',close].join('\n')
  if(!isGlass)return [head,code.studio,code.photo?'':code.plateSample,opaque,code.albedo,
    finish,close].join('\n')
  return [head,code.studio,'uniform vec3 faces[20];float ior;',code.wedge,
    glass,code.crystal,amber,
    // In this shared pass the substrate is the actual geometry behind the
    // glass. Avoid drawing an opaque sampled image over the underlying film.
    ' if(kind==3.){a=.046+.18*f;reflection*=.44;}',
    ' if(kind==4.){a=.12+.38*f;reflection=rolloff(ref*(.059+.46*f));}',
    ' gl_FragColor=vec4(clamp(tint*reflection*brightness,0.,1.),a);',close].join('\n')
}

export function surface(T,doc,{images,patina,shading},options){
  const pat=new T.DataTexture(new Uint8Array(patina),1024,1024,T.RGBAFormat)
  pat.wrapS=pat.wrapT=T.RepeatWrapping
  pat.generateMipmaps=true
  pat.anisotropy=4
  pat.magFilter=T.LinearFilter
  pat.minFilter=T.LinearMipmapLinearFilter
  pat.needsUpdate=true
  const packed=new Float32Array(doc.mats.length*12)
  for(const [i,m] of doc.mats.entries())
    packed.set([...m.base,m.metal,...m.emit,m.rough,m.mode,m.lit,m.kind,m.ior],12*i)
  const palette=new T.DataTexture(packed,3,doc.mats.length,T.RGBAFormat,T.FloatType)
  palette.needsUpdate=true
  const u=value=>({value}),vec=()=>new T.Vector3()
  const common={dialFromWorld:u(new T.Matrix4()),core:u(vec()),elapsed:u(0),
    faces:u(doc.panes.map(vec)),palette:u(palette),paletteHeight:u(doc.mats.length),
    patina:u(pat),brightness:u(options.brightness??1)}
  const cache=new Map(),seedInDial=new T.Matrix4()
  const code=installed(doc,shading)
  const shaders={metal:program(code,false),glass:program(code,true),photo:program(code,false,true)}
  function forPart(part,gridded=false,batch,blend){
    const gilt=blend??part.spans.some(s=>doc.mats[s[5]].mode===17)
    const key=batch||(gridded?'graticule':gilt?'engraved':part.texture||part.surface)
    if(cache.has(key))return cache.get(key)
    const pane=part.surface==='glass'
    const material=new T.ShaderMaterial({
      name:'Folio / '+key,
      defines:gridded?{BF_GRATICULE:1}:pane?{BF_WEDGE:1}:part.texture?{BF_PHOTO:1}:{},
      uniforms:{...common,artwork:u(part.texture?images.get(part.texture):null),
        ...(gridded?{raster:u(new T.Vector4())}:{})},
      vertexShader:vertex,fragmentShader:pane?shaders.glass:part.texture?shaders.photo:shaders.metal,
      side:pane?T.FrontSide:T.DoubleSide,transparent:pane,depthWrite:!pane,toneMapped:false
    })
    if(gilt){
      // Keep the opaque pass, draw order and depth test for the same solid
      // bodies. Only the subpixel metal mixes with its underlying enamel.
      material.blending=T.CustomBlending
      material.blendSrc=T.SrcAlphaFactor
      material.blendDst=T.OneMinusSrcAlphaFactor
      material.blendSrcAlpha=T.OneFactor
      material.blendDstAlpha=T.OneMinusSrcAlphaFactor
    }
    cache.set(key,material)
    return material
  }
  function update(t,origin,seed){
    common.dialFromWorld.value.copy(origin.matrixWorld).invert()
    seedInDial.multiplyMatrices(common.dialFromWorld.value,seed.matrixWorld)
    common.elapsed.value=t
    common.core.value.setFromMatrixPosition(seedInDial)
    common.faces.value.forEach((f,i)=>f.fromArray(doc.panes[i]).transformDirection(seedInDial))
  }
  function dispose(){
    for(const m of cache.values())m.dispose()
    for(const tex of images.values()){
      tex.dispose()
      tex.image?.close?.()
    }
    pat.dispose();palette.dispose()
  }
  return {forPart,update,dispose}
}
