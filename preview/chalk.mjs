// In preview/brewery.mjs, import {chalkNotices} from './chalk.mjs'.
// Call chalkNotices(T,kit.scene) after lanternOverDoor has been installed,
// just before const hangers=[] in closeBrewery(). No new files to fetch.
// The type in shutters.glb is 2–3 mm wide. Project its actual front triangles
// into metres in the swinging rack, once for all doors. No font substitution.
const width=1024,height=512
function imprint(T,letters){
  const mask=new Uint8Array(width*height),step=2*width/.64
  const points=[0,1,2].map(()=>new T.Vector3())
  for(const {geometry:g} of letters){
    const ix=g.index.array,loc=g.attributes.choraCard
    for(let t=0;t<ix.length;t+=3){
      for(let i=0;i<3;i++)points[i].fromBufferAttribute(loc,ix[t+i])
      if(points.some(p=>p.z<.012))continue // top .01217, back .01123
      for(const p of points){p.x=p.x*step+width;p.y=(p.y+.451)*step+height}
      const [a,b,c]=points.sort((p,q)=>p.y-q.y)
      // A half-open scanline owns its left edge. Adjacent triangles never
      // overlap, and the counters are the actual voids in the relief.
      const at=(p,q,y)=>p.x+(q.x-p.x)*((y-p.y)/(q.y-p.y))
      for(let j=Math.ceil(a.y-.5);j<c.y-.5;j++){
        const y=j+.5,x=at(a,c,y),z=y<b.y?at(a,b,y):at(b,c,y)
        const row=(j>>1)*width
        for(let i=Math.ceil(Math.min(x,z)-.5);i<Math.max(x,z)-.5;i++)
          mask[row+(i>>1)]++
      }
    }
  }
  for(let i=0;i<mask.length;i++)mask[i]=Math.min(255,mask[i]*64)
  const ink=new T.DataTexture(mask,width,height,T.RedFormat)
  ink.name='封窖 · 粉笔字面覆盖率'
  ink.generateMipmaps=true
  ink.minFilter=T.LinearMipmapLinearFilter
  ink.magFilter=T.LinearFilter
  ink.anisotropy=4
  ink.needsUpdate=true
  return ink
}

export function chalkNotices(T,kit){
  let rack
  kit.traverse(o=>{if(o.userData.suspended)rack=o})
  const board=rack?.children.find(o=>o.userData.name==='停业 · 木片')
  const letters=rack?.children.filter(o=>['施工中','敬请期待','Coming soon'].includes(o.userData.name))
  if(!board||letters.length!==3)return
  for(const part of [board,...letters]){
    part.updateMatrix()
    const g=part.geometry
    g.setAttribute('choraCard',g.attributes.position.clone().applyMatrix4(part.matrix))
  }
  const chalk=letters[0].material,wood=board.material
  const stamp=imprint(T,letters)
  const uniforms={choraStamp:{value:stamp},choraWood:{value:wood.color},
    choraInk:{value:chalk.color},choraEmission:{value:chalk.emissive.clone().multiplyScalar(chalk.emissiveIntensity)}}
  for(const m of new Set([wood,...letters.map(o=>o.material)])){
    const compile=m.onBeforeCompile,previous=m.customProgramCacheKey()
    const relief=m!==wood
    m.customProgramCacheKey=()=>previous+(relief?'.relief':'.board')
    m.onBeforeCompile=(s,renderer)=>{
      compile.call(m,s,renderer)
      Object.assign(s.uniforms,uniforms)
      s.vertexShader='attribute vec3 choraCard; varying vec3 choraFace;\n'+s.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\nchoraFace=choraCard;')
      // Preserve real relief at close range. At a distance the original
      // oak receives the mip-filtered chalk *before* the two lanterns, PBR,
      // shadows and fog. The back of the card and hanging twine stay bare.
      s.fragmentShader='varying vec3 choraFace; uniform sampler2D choraStamp; uniform vec3 choraWood,choraInk,choraEmission;\n'+
        s.fragmentShader.replace('#include <map_fragment>',`
          #include <map_fragment>
          {
            vec2 uvChalk=(choraFace.xy+vec2(0.,.451))/vec2(.64,.32)+.5;
            float footprint=max(length(dFdx(choraFace)),length(dFdy(choraFace)));
            float weight=smoothstep(.00078,.00158,footprint);
            float mask=texture2D(choraStamp,uvChalk,-.32).r;
            float small=smoothstep(.0013,.0055,footprint)*(1.-smoothstep(.011,.024,footprint));
            mask/=mix(1.,.34+.66*mask,small);
            ${relief?'if(weight>=1.) discard;':'if(abs(choraFace.z-.0115)<.00002)'}
            {
              float ink=mix(${relief?'1.':'0.'},mask,weight);
              diffuseColor.rgb=mix(choraWood,choraInk,ink);
              totalEmissiveRadiance=choraEmission*ink;
            }
          }`)
    }
    m.needsUpdate=true
  }
  return stamp
}
