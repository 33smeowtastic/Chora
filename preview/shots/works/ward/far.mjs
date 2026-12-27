// Light from the opposite side of the ravine. The brass reliefs and
// separate GLBs bypass the city's opaque pass. Reuse its actual daylight,
// suspended mist and gravity here, in linear colour, before tone mapping.
import {bankGLSL} from '../air.mjs'

const normalCache=new WeakMap(),displayCache=new WeakMap()
function layers(city,display=false){
  const cache=display?displayCache:normalCache
  const source=city.materials[0].fragmentShader
  const lit=!!(city.cityDepth&&city.u.streetsMap&&city.u.streetsAt&&city.u.hasRelief)
  const cached=cache.get(city)
  if(cached?.source===source&&cached.lit===lit)return cached
  function section(a,b){
    const i=source.indexOf(a),j=source.indexOf(b,i)
    if(i<0||j<=i)throw Error('Missing city air block '+a)
    return source.slice(i,j)
  }
  function fn(start){
    const i=source.indexOf(start)
    if(i<0)throw Error('Missing city air function '+start)
    let level=0
    for(let j=i;j<source.length;j++){
      if(source[j]==='{')level++
      else if(source[j]==='}'&&--level===0)return source.slice(i,j+1)
    }
    throw Error('Incomplete city air function '+start)
  }
  const uniforms={seconds:city.u.seconds,gravity:city.u.gravity}
  if(lit)for(const k of ['streetsMap','streetsAt','hasRelief'])uniforms[k]=city.u[k]
  const prefix=`
    uniform float seconds,gravity;
    ${fn('vec2 overhead(')}
    ${fn('float sq(float x)')}
    ${lit?`uniform highp sampler2DShadow streetsMap;
    uniform mat4 streetsAt;
    uniform float hasRelief;
    ${fn('vec3 aerial(')}`:''}
    vec3 wardAir(vec3 base,vec3 wp${display?',vec3 unglazed':''}){
      vec3 dv=cameraPosition-wp;
      float distanceToEye=length(dv);
      vec3 e=dv/max(.001,distanceToEye);
      // Only a westward sight line from the east bank. Gain is zero on
      // the near side of the ravine or within 15 m of the actual fragment.
      float gain=smoothstep(15.7,24.89,cameraPosition.x)
                *smoothstep(.24,.57,e.x)*smoothstep(15.,26.,distanceToEye);
      if(gain<=0.)return base;
      vec3 direction=normalize(vec3(.610,.817,.450));
      vec2 windowPos=overhead(wp);
      ${section('vec2 ptr=windowPos*','float topFacing=')}
      ${section('float veil=.000021+','// The remote escarpment')}
      mist=mix(mist,ferric,gravity);
      vec3 shade=${display?'unglazed':'base'};
      ${lit?'shade+=aerial(wp,e,distanceToEye,gravity);':''}
      ${bankGLSL}
      return mix(base,mix(shade,mist,.96*haze),gain);
    }
  `
  const info={source,lit,uniforms,prefix}
  cache.set(city,info)
  return info
}

function receive(city,mat,position,kind){
  if(!city?.u?.seconds||!city.u.gravity)return
  const previous=mat.onBeforeCompile.bind(mat),key=mat.customProgramCacheKey()
  const token='#include <tonemapping_fragment>'
  mat.onBeforeCompile=(shader,renderer)=>{
    previous(shader,renderer)
    if(!city.materials?.[0]?.fragmentShader||!shader.fragmentShader.includes(token))return
    const {uniforms,prefix}=layers(city,kind==='display')
    Object.assign(shader.uniforms,uniforms)
    shader.fragmentShader=prefix+shader.fragmentShader.replace(token,
      'gl_FragColor.rgb=wardAir(gl_FragColor.rgb,'+position+');\n'+token)
  }
  mat.customProgramCacheKey=()=>key+'-east-bank-'+kind
}

export function acrossBank(city,mat,plate=false){
  // The three street signs share the same +90 degree rotation about Y.
  // vViewPosition is the eye vector of the transformed mesh in view space.
  // Both use the live camera (including the lake's reflected view).
  const ray=plate?'vec3(eye.z-loc.z,eye.y-loc.y,loc.x-eye.x)':
                  '(vec4(vViewPosition,0.)*viewMatrix).xyz'
  receive(city,mat,'cameraPosition-'+ray,Number(plate))
}

export function acrossDisplay(city,mat){
  // Keep the close shop tint as the first endpoint. The second endpoint
  // receives fog once, on the lit enamel before that tint was applied.
  receive(city,mat,'world,unfogged','display')
}
