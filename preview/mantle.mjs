/** Gas-mantle lighting in the south galleries. Trilinear interpolation
 * of the direction and energy of the visible wicks in each 24 cm cell.
 * Only the physical light volume is stored. No screen or camera coordinates. */
import * as T from 'three'
const dims=[226,92,150]
function volume(array,size){
  const v=new T.Data3DTexture(array,...size)
  v.format=T.RGBAFormat
  v.type=T.UnsignedByteType
  v.minFilter=v.magFilter=T.LinearFilter
  v.generateMipmaps=false
  v.unpackAlignment=1
  v.needsUpdate=true
  return v
}
export function wickUniforms(){
  return {mantles:{value:volume(new Uint8Array([128,128,128,0]),[1,1,1])},warmOn:{value:0}}
}
export async function lightWicks(u){
  try{
    // This auxiliary pass is optional on a slow or interrupted connection.
    const source=await fetch('./geometry/mantle.bin.gz',{priority:'low'})
    if(!source.ok)return false
    const data=await source.arrayBuffer()
    const raw=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    if(raw.byteLength!==dims[0]*dims[1]*dims[2]*4)return false
    const old=u.mantles.value
    u.mantles.value=volume(new Uint8Array(raw),dims)
    u.warmOn.value=1
    old.dispose()
    return true
  }catch{return false}
}
export const mantleGLSL=`
  uniform highp sampler3D mantles;
  uniform float warmOn;
  vec4 nearbyWicks(vec3 p,vec3 n,float clock){
    if(warmOn<.001||p.z>-26.24||p.x< -22.96||p.y>19.95)return vec4(0.);
    vec3 grid=(p+vec3(22.9,2.2,62.5)+.144*n)/vec3(54.24,22.08,36.);
    vec4 r=texture(mantles,grid);
    vec3 dir=(r.rgb-vec3(128./255.))*(255./127.)/max(r.a,.059);
    float flicker=.95+.024*sin(.37*p.z+.16*p.y+2.084*clock)+.030*sin(3.593*clock+1.76*p.x+.01*p.z);
    float energy=(exp2(r.a*r.a/.239)-1.)*flicker;
    return vec4(dir,energy);
  }
`
