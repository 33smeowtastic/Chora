/** Local tangent-space grain, with the same tile orientation as the master.
 * The two terrain layers keep actual millimetre scale across every turn.
 */
import * as T from 'three'
export function reliefUniforms(){
  const v=new T.DataArrayTexture(new Uint8Array([128,128,155,255]),1,1,1)
  v.needsUpdate=true
  return {relief:{value:v},hasRelief:{value:0}}
}
export async function reliefSet(list,renderer,u){
  const size=Math.min(renderer.capabilities.maxTextureSize,innerWidth<601||matchMedia('(pointer:coarse)').matches?640:1024)
  let pack=new Uint8Array(list.length*size*size*4)
  const stripe=async name=>{
    const r=await fetch('./scans/'+name+'-nr.jpg',{priority:'low'})
    if(!r.ok)throw Error('No finish layer')
    const img=await createImageBitmap(await r.blob(),{imageOrientation:'flipY',colorSpaceConversion:'none'})
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=size
    const ctx=canvas.getContext('2d',{willReadFrequently:true,alpha:false})
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(img,0,0,size,size)
    img.close()
    pack.set(ctx.getImageData(0,0,size,size).data,list.indexOf(name)*size*size*4)
    canvas.width=canvas.height=1
  }
  // Two decodes at a time. The walk and the entrance work without these maps.
  for(let i=0;i<list.length;i+=2)await Promise.all(list.slice(i,i+2).map(stripe))
  const tex=new T.DataArrayTexture(pack,size,size,list.length)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.magFilter=T.LinearFilter
  tex.anisotropy=4
  tex.generateMipmaps=true
  tex.needsUpdate=true
  u.relief.value.dispose()
  u.relief.value=tex
  u.hasRelief.value=1
  return true
}
export const reliefGLSL=`
  uniform float hasRelief;
  uniform sampler2DArray relief;
  // Inverse texture jacobian with the sign of the actual tangent basis.
  // Handles mirrored UVs, reversed faces and both rims of the eclipse walk.
  vec3 fettle(vec3 n,vec3 dx,vec3 dy,vec2 uvx,vec2 uvy,vec2 signal,float weight){
    vec3 a=cross(dy,n),b=cross(n,dx);
    vec3 tangent=a*uvx.x+b*uvy.x;
    vec3 bitangent=a*uvx.y+b*uvy.y;
    float l=dot(tangent,tangent),m=dot(bitangent,bitangent);
    float side=dot(dx,a)>0.?1.:-1.;
    float valid=smoothstep(2.e-16,2.e-13,min(l,m));
    vec3 delta=tangent*(signal.r*inversesqrt(max(1.e-16,l)))+bitangent*(signal.g*inversesqrt(max(1.e-16,m)));
    return normalize(n+delta*(side*weight*valid));
  }
  float pitchPhase(float phase){
    return fract(phase*(43.7971+phase*151.731));
  }
  vec2 boardGrain(vec2 local,float phase,bool wood){
    vec2 p=fract(phase*vec2(362.459,746.24)+.452);
    float t=fract(phase*567.84);
    vec2 u=wood?local.yx:local;
    u+=vec2(.052*(p.y-.5)*u.y,.026*(t-.5)*u.x);
    vec2 size=wood?vec2(.244,1.314):vec2(.504,.825);
    float direction=phase>.5?1.:-1.;
    return p+(u-.5)*direction*size*(.83+.342*t);
  }
  // Lapped edge of one piece. Wear falls away from the foot path towards
  // its gutter, and the bruising below each clip is in the board's own UVs.
  void wear(inout vec3 colour,inout float rough,inout float bright,vec2 uv,float phase,
      bool oak,float luma,vec3 scan,vec3 patina,vec3 n,vec3 world){
    vec2 edge=.5-abs(uv-.5);
    vec2 cm=edge*(oak?vec2(248.,34.):vec2(51.,93.));
    float d=min(cm.x,cm.y);
    float dirt=1.-smoothstep(.29,3.21,d+(patina.b-.52)*1.27);
    float arris=smoothstep(.1,.94,d)*(1.-smoothstep(.967,1.64,d));
    float rnd=pitchPhase(phase);
    vec3 clean=vec3(1.);
    if(oak){
      float crease=1.-smoothstep(.15,.39,luma);
      float walk=smoothstep(.2,.382,edge.x);
      float distance=length(vec2(max(0.,abs(edge.x-.183)*2.47-.127),max(0.,abs(uv.y-.5)*.345-.084)));
      float stain=1.-smoothstep(.0,.077,distance+.032*(luma-.437));
      float wiped=walk*clamp(.52+1.61*(patina.r-.49),0.,1.);
      vec3 pale=mix(vec3(.61,.766,.896),vec3(.927,.906,.891),.5+wiped*.5);
      clean=mix(vec3(.647,.553,.472),pale,.876-.445*crease);
      clean*=clamp(1.+1.473*(luma-.394)+.717*(patina.r-.495),.413,1.288);
      clean*=mix(vec3(1.),vec3(.267,.187,.12),.833*stain);
      clean*=mix(vec3(1.),vec3(.423,.36,.334),.891*dirt);
      colour=mix(colour,vec3(.156,.103,.080),.137)*clean;
      colour+=vec3(.041,.023,.012)*arris*(.627+.371*rnd);
      rough=clamp(.689-.205*wiped+.113*crease+.159*dirt+.049*(rnd-.46),.36,.9);
      bright=.567+.387*walk;
    }else{
      float brushed=smoothstep(.235,.9,1.-abs(world.x+12.927)*.608);
      float wheel=smoothstep(.24,.736,patina.g+.138*(luma-.558));
      float soaked=smoothstep(.461,.822,.356*patina.r+.127*patina.g+.544*patina.b+.261*dirt+.032*rnd);
      float quartz=mix(.784,1.203,wheel);
      vec3 quarry=vec3(.977,.995,1.021)*(.614+.519*rnd);
      float fleck=clamp(.812+1.63*(luma-.384)+.581*(patina.r-.451),.427,1.482);
      clean=quarry*quartz*fleck*mix(vec3(1.),vec3(.236,.214,.161),dirt*(.837+.139*wheel));
      clean*=1.-.281*soaked;
      vec3 old=mix(colour,vec3(.168,.184,.201),.32+.237*(1.-brushed));
      colour=old*clean;
      colour+=vec3(.037,.031,.021)*arris*(.486+.506*rnd);
      rough=clamp(.719-.195*brushed-.264*soaked+.127*(rnd-.54)+.127*dirt,.284,.856);
      bright=.647+.347*brushed;
    }
  }`
