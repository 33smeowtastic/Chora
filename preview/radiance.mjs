/** Specular radiance sampled from inside this city. Positions are Y-up metres.
 * The eye selects a small, continuous set. Nearby highlights are reprojected
 * against each room instead of rotating a common sphere around the camera. */
import * as T from 'three'
export const width=768,height=384
export const volumes=[
  // centre, half extent of the local box
  [-13.88,3.48,-19.654,6,2.31,4.1],[-13.91,3.43,-25.020,6,2.33,4.1],
  [-13.892,3.63,-30.122,6,2.42,4.1],[-13.9,3.46,-35.45,6,2.51,4.1],[-13.86,3.52,-40.5,6,2.37,4.1],
  [1.14,1.64,-.71,6,3.4,6],[-8.94,1.657,-.097,2.12,1.566,2.12],
  [-6.19,2.886,-13.997,7,4,8],[-10,3.661,-50.92,4.1,4.28,7.7],
  [-10.02,8.933,-57.316,4.2,7.,3.67],[-9.937,14.51,-48.08,4.19,3.37,6.5],
  [3.39,14.818,-42.01,8.,4.74,5.97],[17.31,8.52,-41.26,6.01,5.73,7.3],
  [11.72,3.652,-22.4,6.04,3.749,8.531],[10.435,3.36,-5.96,6.07,4.1,7],
  [-7.773,12.31,.775,5.32,5.219,6.71],[-7.742,23.87,.761,6.44,6.02,6.4],
  [3.7,3.857,-46.715,7.427,4.495,7.78],[-9.63,2.219,-2.413,4.263,3.91,5.31],
  // Views from the underside of the lake. Reprojected independently from
  // the moving observer and from the material on the street being reflected.
  [-10.,31.193,-6.,12,15,16],[14.,31.193,-6.,12,15,16],
  [-10.,31.193,-45.,12,15,16],[14.,31.193,-45.,12,15,16],
  // Crown glass on the two bends looks down the street, not across it.
  [-20.8168,3.56,-16.51,3.88,2.78,5.9],[-17.7911,3.56,-45.51,3.88,2.78,5.9]
]
export const url=n=>'./light/'+('0'+n).slice(-2)+'.webp'
const count=3
export const lampUniforms=()=>({
  wells:{value:null},lit:{value:0},
  boxMid:{value:Array.from({length:count},()=>new T.Vector4())},
  boxDim:{value:Array.from({length:count},()=>new T.Vector4())}
})
export class RoomLight{
  constructor(w){
    this.u=w.u
    this.probes=volumes.slice(0,19).map((p,i)=>({at:new T.Vector3(...p.slice(0,3)),size:new T.Vector3(...p.slice(3)),dist:0,i}))
  }
  async load(){
    if(globalThis.__bakingRadiance)return
    const size=width*height*4
    const result=new Uint8Array(size*volumes.length)
    const box=document.createElement('canvas')
    box.width=width;box.height=height
    const ctx=box.getContext('2d',{willReadFrequently:true})
    const add=async i=>{
      const r=await fetch(url(i))
      if(!r.ok)throw Error('缺少采光点 '+i)
      const bmp=await createImageBitmap(await r.blob(),{colorSpaceConversion:'none'})
      if(bmp.width!==width||bmp.height!==height)throw Error('采光点尺寸错误')
      ctx.drawImage(bmp,0,0)
      result.set(ctx.getImageData(0,0,width,height).data,i*size)
      bmp.close()
    }
    await Promise.all(volumes.map((_,i)=>add(i)))
    const tex=new T.DataArrayTexture(result,width,height,volumes.length)
    tex.wrapS=T.RepeatWrapping
    tex.wrapT=T.ClampToEdgeWrapping
    tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
    tex.needsUpdate=true
    this.u.wells.value=tex
    this.u.lit.value=1
  }
  focus(eye){
    if(!this.u.lit.value)return
    const list=this.probes
    for(const p of list)p.dist=eye.distanceToSquared(p.at)
    list.sort((a,b)=>a.dist-b.dist)
    let sum=0
    for(let i=0;i<count;i++){
      const p=list[i]
      const weight=((list[count].dist-p.dist)/(p.dist+5.88))**2
      this.u.boxMid.value[i].copy(p.at).setW(p.i)
      this.u.boxDim.value[i].copy(p.size).setW(weight)
      sum+=weight
    }
    for(let i=0;i<count;i++)this.u.boxDim.value[i].w/=Math.max(sum,.0000001)
  }
}
export const localGLSL=`
  uniform sampler2DArray wells;
  uniform float lit;
  uniform vec4 boxMid[3],boxDim[3];
  vec3 surroundings(vec3 w,vec3 ray,vec3 plain,float blur,float dist){
    if(lit<.5||dist>=23.2)return plain;
    vec3 c=vec3(0.);
    vec3 inv=sign(ray)/max(vec3(.00001),abs(ray));
    for(int i=0;i<3;i++){
      vec3 relative=w-boxMid[i].xyz;
      vec3 ext=boxDim[i].xyz;
      vec3 limit=(sign(ray)*ext-relative)*inv;
      float t=max(.1,min(limit.x,min(limit.y,limit.z)));
      vec3 edge=abs(relative)/ext;
      float prox=1.-smoothstep(.84,1.279,max(max(edge.x,edge.y),edge.z));
      vec3 d=normalize(mix(ray,normalize(relative+t*ray),prox*.781));
      vec2 uv=vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.318309886+.5);
      float band=.42+blur*(5.193+2.68*blur);
      vec3 enc=textureLod(wells,vec3(uv,boxMid[i].w),band).rgb;
      c+=((exp2(enc*5.735)-1.)*.125)*boxDim[i].w;
    }
    return mix(c,plain,smoothstep(11.3,23.2,dist));
  }`



export const undersideGLSL=`
  precision highp sampler2DArray;
  uniform sampler2DArray wells;
  uniform float lit;
  vec3 lowView(float i,vec3 d,float band){
    d=normalize(d);
    vec2 uv=vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.318309886+.5);
    vec3 enc=textureLod(wells,vec3(uv,i),band).rgb;
    return (exp2(enc*5.735)-1.)*.125;
  }
  vec3 underGlass(vec3 p,vec3 ray,float band){
    ray.y=-max(.031,abs(ray.y));
    vec3 ground=p+ray*min(86.,(p.y-6.33)/-ray.y);
    vec2 f=smoothstep(vec2(-10.,6.),vec2(14.,45.),vec2(p.x,-p.z));
    vec3 d=ground-vec3(-10.,31.193,-6.);
    vec3 x=vec3(24.,0.,0.),z=vec3(0.,0.,39.);
    vec3 a=mix(lowView(19.,d,band),lowView(20.,d-x,band),f.x);
    vec3 b=mix(lowView(21.,d+z,band),lowView(22.,d-x+z,band),f.x);
    return mix(a,b,f.y);
  }`
