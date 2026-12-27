import * as T from 'three'

const scratch=new T.Vector3()
import {folioAirGLSL} from './shots/works/air.mjs'
import {acrossBank} from './shots/works/ward/far.mjs'
export const sight=Object.freeze({center:[-14.792,9.04,-57.397],width:.963,height:1.541})
export const bases={
  tiles:[-13.869,4.694,-19.96,1.296,.406],
  next:[-13.885,4.817,-25.165,1.351,.433],
  anchor:[-13.907,4.794,-30.28,1.521,.438],
  workshop:[-14.036,4.84,-35.58,1.218,.398],
  folio:[-12.12,9.04,-55.986,1.432,.429]
}
export function placePlate(mesh,base,wall=false){
  // +u is screen right; +v up; +w toward the street. The same cabinet can
  // therefore be projected onto the horizontal street and the wall.
  mesh.position.fromArray(base)
  if(wall)mesh.quaternion.set(.5,.5,.5,.5)
  else mesh.rotation.y=Math.PI/2
  mesh.updateMatrix()
  return mesh
}
export function unpackPlates(raw){
  const view=new DataView(raw),n=view.getUint32(0,true)
  const {schema,nodes,palette}=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,n)))
  if(schema!==1)throw Error('Unknown relief format')
  let off=n+4
  for(const node of nodes){
    const [v,f]=node.size
    let xyz=new Float32Array(v*3),key=new Float32Array(v)
    for(let i=0;i<v;i++,off+=8){
      for(let j=0;j<3;j++)xyz[3*i+j]=view.getInt16(off+j*2,true)*.0001
      key[i]=view.getInt16(off+6,true)
    }
    node.xyz=xyz;node.key=key
    node.index=new Uint16Array(raw.slice(off,off+6*f));off+=6*f
  }
  return {nodes,palette}
}
async function readPlates(){
  const response=await fetch(new URL('./shots/workshop/plaques.bin.gz',import.meta.url))
  if(!response.ok)throw Error('Reliefs '+response.status)
  const packed=await response.arrayBuffer()
  if(new Uint8Array(packed)[0]!==31)return unpackPlates(packed)
  const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
  return unpackPlates(await new Response(stream).arrayBuffer())
}
// Take an impression of the *same* copper shoulders and enamel caps.
// Mip filtering protects letter counters in wide shots without a second font,
// remote type service, sprite or view-facing billboard.
function impression({xyz,index,parts,key,wall,notice}){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=notice?512:320
  const ctx=canvas.getContext('2d',{alpha:false})
  if(!ctx)return
  ctx.fillStyle='#000';ctx.fillRect(0,0,1024,canvas.height)
  // The door notes are fastened within the width of a single leaf. Sample their smaller
  // ink faces at the same optical resolution as a full-size enamel case.
  const scale=notice?866:320,cap=notice ? .00155 : .01595
  ctx.setTransform(scale,0,0,-scale,512,canvas.height*.5)
  // The blue channel holds the occlusion from physical edges, screw heads
  // and letters, cast onto the enamel along the fixed overhead light.
  if(!wall&&!notice){
    ctx.beginPath()
    for(let i=0;i<index.length;i+=3){
      const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3
      const da=Math.max(xyz[a+2]-.001,0),db=Math.max(xyz[b+2]-.001,0),dc=Math.max(xyz[c+2]-.001,0)
      if(Math.max(da,db,dc)<.003)continue
      const x=xyz[a]+da*.46,y=xyz[a+1]-da*.85
      const u=xyz[b]+db*.46,v=xyz[b+1]-db*.85
      const s=xyz[c]+dc*.46,t=xyz[c+1]-dc*.85
      if((u-x)*(t-y)<=(v-y)*(s-x))continue
      ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.lineTo(s,t);ctx.closePath()
    }
    ctx.fillStyle='#0000dc';ctx.fill()
  }
  for(const metal of [true,false]){
    ctx.beginPath()
    for(const [start,count,role] of parts){
      if(role!=='Title'&&role!=='Caption')continue
      for(let i=3*start;i<3*(start+count);i+=3){
        const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3
        if((key[index[i]]===0)!==metal)continue
        if(xyz[a+2]<cap||xyz[b+2]<cap||xyz[c+2]<cap)continue
        ctx.moveTo(xyz[a],xyz[a+1]);ctx.lineTo(xyz[b],xyz[b+1]);ctx.lineTo(xyz[c],xyz[c+1]);ctx.closePath()
      }
    }
    ctx.fillStyle=metal?'#f00':'#ff0'
    ctx.fill()
  }
  return canvas
}

const slots=['tiles','next','anchor','folio']
async function preparePlates(){
  const {nodes,palette}=await readPlates()
  const plates=nodes.filter(node=>slots.includes(node.id))
  // The glyphs are triangles in the archive. No font, scene or GPU state
  // is needed here. Press each face before its hangers are extended.
  for(const node of plates){
    node.titlePart=node.parts.find(part=>part[2]==='Title')
    if(!node.titlePart)continue
    await new Promise(resume=>setTimeout(resume,0))
    node.imprint=impression(node)
  }
  return {plates,palette}
}

let pendingCases
export function prepareCases(){
  if(!pendingCases){
    pendingCases=preparePlates()
    // Loading can fail before the street is assembled. Leave the rejection
    // on the original promise for installStalls' existing fallback.
    pendingCases.catch(()=>{})
  }
  return pendingCases
}

const vertex=`
  attribute float finish;
  varying vec3 loc;
  varying float alloy;
  void main(){
    loc=position;
    alloy=finish;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`
const fragment=`
  uniform vec3 swatch[15];
  uniform vec3 eye;
  uniform float glow;
  uniform float wallGravity;
  uniform float edition;
  uniform float incline;
  uniform vec3 substrate;
  uniform float imprint;
  uniform sampler2D press;
  varying vec3 loc;
  varying float alloy;
  float hashS(vec2 p){
    vec3 q=fract(vec3(p.xyx)*vec3(.1419,.1173,.1099));q+=dot(q,q.yzx+31.41);
    return fract((q.x+q.y)*q.z);
  }
  float age(vec2 p){
    vec2 j=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hashS(j),hashS(j+vec2(1.,0.)),f.x),mix(hashS(j+vec2(0.,1.)),hashS(j+vec2(1.,1.)),f.x),f.y);
  }
  void main(){
    vec3 n=normalize(cross(dFdx(loc),dFdy(loc)));
    vec3 e=normalize(eye-loc);
    if(dot(n,e)<0.)n=-n;
    vec3 sky=normalize(vec3(-.38,.76,.63));
    float top=clamp(dot(n,sky),0.,1.);
    vec3 mirror=reflect(-e,n);
    float gloss=pow(max(.0,dot(mirror,sky)),17.);
    float grazing=pow(1.-clamp(dot(n,e),0.,1.),3.);
    float bar=exp(-abs(mirror.x+.17*sin(loc.x*2.13)-.24)*8.);
    float t=age(loc.xy*vec2(13.,18.))+.43*age(loc.xy*vec2(53.,84.));
    int id=int(alloy+.5);
    vec3 ink=swatch[id];
    float fall=min(1.,.92-.12*loc.x*loc.x+.17*loc.y);
    float spot=exp(-3.*abs(abs(loc.x)-.81)-1.8*abs(loc.y-.36));
    vec3 result;
    if(edition<-.5){
      // The little door notes are unvarnished offcuts. No lamp response
      // or metallic shoulder on their lettering. Keep grain along the cut.
      vec2 grainCoord=mat2(cos(incline),-sin(incline),sin(incline),cos(incline))*loc.xy;
      float ripple=2.6*age(grainCoord*vec2(6.,13.))+.42*age(grainCoord*vec2(17.,51.));
      float grain=age(grainCoord*vec2(7.,216.)+vec2(0.,ripple));
      float diffuse=.229+.358*top+.032*t;
      vec3 warmth=vec3(1.,.924,.821);
      vec3 paper=ink*warmth*diffuse;
      vec3 letters=swatch[10]*warmth*diffuse;
      if(id==6||id==3){
        result=paper*(.824+.27*grain+.047*t);
        if(id==6&&imprint>.001&&abs(loc.z-.001)<.00012&&e.z>.03){
          vec2 uv=(loc.xy+.0006*e.xy/e.z)*vec2(866./1024.,866./512.)+.5;
          float mask=texture2D(press,uv,-.314).g;
          // Preserve the counters inside construction notices at about 1 px/stroke.
          float inkCover=smoothstep(.064,.82,mask);
          result=mix(result,letters,imprint*mix(inkCover,mask,.38));
        }
      }else if(id==10)result=letters;
      else if(id==7||id==9)result=paper*(.84+.19*t);
      else result=paper+ink*(.016*bar+.08*gloss+.024*grazing);
    }else if(edition>1.5){
      float wash=.39+.80*top+.06*t+glow*(.61*spot+.13);
      float glint=bar*(.24+.31*t)+gloss*.41+.13*grazing;
      vec3 substrateLight=substrate*wash*(.91+.15*t)*(.84+.46*fall)
                             +vec3(.029,.021,.013)*(glint+glow*spot);
      vec3 copper=swatch[0]*(wash*(.71+.24*t)+glint*1.63)+vec3(.152,.048,.017)*glow;
      vec3 cream=swatch[9]*(.98+.15*fall+.09*t+.77*glow)+vec3(.42,.29,.15)*glow;
      if(id==0)result=copper;
      else if(id==1||id==2||id==8)result=ink*(wash*(.64+.27*t)+glint*1.84)+vec3(.051,.037,.016)*glow;
      else if(id==9||id==10)result=cream;
      else if(id>=11&&id<=13)result=ink*(1.63+2.3*glow+.28*gloss);
      else if(id==14)result=ink;
      else result=substrateLight;
      if(imprint>.001&&loc.z>=-.0001&&loc.z<.023&&e.z>.02&&abs(loc.y)<.338&&abs(loc.x)<1.30){
        vec2 st=loc.xy+(.021-loc.z)*e.xy/e.z;
        vec2 mask=texture2D(press,st/vec2(3.2,1.)+.5).rg;
        vec3 filtered=substrateLight*(1.-mask.r)+copper*max(0.,mask.r-mask.g)+cream*mask.g;
        result=mix(result,filtered,imprint);
      }
    }else{
      // Hand-worked metal receives a narrow moving highlight. On enamel the
      // same light is broad and weak, including on the faces of the letters.
      vec3 sun=vec3(1.,.88,.68);
      float under=clamp((.018-loc.z)*4.2,0.,.62);
      float patina=1.-.33*under;
      float aged=.79+.27*t;
      float light=(.19+.38*top+.045*t)*(.72+.28*fall);
      light*=1.+glow*(.50+.29*spot);
      vec3 key=mix(vec3(.91,.909,.89),sun,.41+glow*.46);
      float f=clamp(.53+.51*n.y+.15*n.z,.12,1.);
      float polished=(bar*.12+gloss*.72+.084*grazing)*(.57+.55*f)*(.8+glow*.52);
      vec3 copper=swatch[0]*((light+.048)*aged+polished*1.29);
      vec3 inlay=edition<.5?swatch[10]:vec3(.896,.888,.805);
      vec3 pigment=inlay*key*(light*.92+.021)+sun*.004*gloss;
      if(id<=2||id==8){
        result=ink*((light+.048)*aged+polished*1.29);
        if(id==1)result+=sun*(.056*bar+.093*gloss)*f;
      }else if(id==9||id==10)result=pigment;
      else if(id==14)result=ink*(.67+.34*top)+vec3(.09,.068,.043)*(bar+gloss);
      else {
        float grain=age(loc.xy*vec2(4.,112.)+vec2(0.,2.4*t));
        float stain=id==6?.71+.48*grain:.90+.14*t;
        float sheen=(id==6?.016:.031)*polished;
        vec3 base=ink*key*(light*stain)+sun*sheen;
        result=base;
        if(abs(loc.z-.001)<.0003&&e.z>.02){
          vec2 st=loc.xy+.020*e.xy/e.z;
          vec3 mask=texture2D(press,st/vec2(3.2,1.)+.5,-.34).rgb;
          float shadow=texture2D(press,loc.xy/vec2(3.2,1.)+.5,.36).b;
          base*=1.-.51*shadow;
          float face=smoothstep(.056,.91,mask.g);
          float foot=clamp(mask.r-mask.g,0.,1.);
          result=mix(base,mix(mix(base,copper,.59*foot),pigment,face),imprint);
        }
      }
      result*=patina;
    }
    gl_FragColor=vec4(result,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

function brasswork(node,swatches,city){
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',new T.BufferAttribute(node.xyz,3))
  geom.setAttribute('finish',new T.BufferAttribute(node.key,1))
  geom.setIndex(new T.BufferAttribute(node.index,1))
  const slot=slots.indexOf(node.id)
  const surface=({next:3,anchor:4,tiles:5,bench:4,folio:7})[node.id]??6
  const first=node.titlePart
  const transfer=node.imprint?new T.CanvasTexture(node.imprint):null
  if(transfer)transfer.anisotropy=node.wall?2:4
  const finishes=node.notice?swatches.map((col,i)=>{
    const entry=node.notice.finishes[i]
    return entry?new T.Color('#'+entry[1]):col
  }):swatches
  const material=new T.ShaderMaterial({
    uniforms:{wallGravity:city?.u?.gravity??{value:0},swatch:{value:finishes},eye:{value:new T.Vector3()},glow:{value:0},
      edition:{value:node.notice?-1:node.wall?2:node.id==='anchor'?0:1},substrate:{value:finishes[surface]},
      incline:{value:node.notice?.incline??0},
      imprint:{value:0},press:{value:transfer}},
    vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide
  })
  // Extend the two brass hangers to meet their new spring points without
  // scaling the embossed letters or changing the original enamel profile.
  const posts=({tiles:[.421,.195],anchor:[.439,.023]})[node.id]
  if(posts){
    const p=geom.attributes.position
    for(let n=0;n<p.count;n++)if(p.getX(n)<0&&p.getY(n)>posts[0])p.setY(n,p.getY(n)+posts[1])
  }
  material.fragmentShader=material.fragmentShader.replace('gl_FragColor=vec4(result,1.);',
    node.id==='folio'?folioAirGLSL:
    'result*=mix(.57,'+(node.id==='anchor'?'.70':'1.08')+',glow);gl_FragColor=vec4(result,1.);')
  if(!node.wall&&slot>=0)acrossBank(city,material,true)
  const obj=placePlate(new T.Mesh(geom,material),bases[node.id]||node.origin,node.wall)
  obj.name='market / '+node.id
  // Use the off-axis observer in each pass, including the surface reflection.
  const inv=obj.matrix.clone().invert()
  obj.onBeforeRender=(renderer,scene,camera)=>{
    const u=material.uniforms
    const dist=u.eye.value.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inv).length()
    if(transfer){
      const mix=T.MathUtils.smoothstep(dist,2.52,4.42)
      u.imprint.value=mix
      geom.setDrawRange(0,mix>=1?first[0]*3:node.index.length)
    }
    material.uniformsNeedUpdate=true
  }
  return {obj,slot}
}
export async function installCases(city,group){
  // The mounting step adjusts the backing geometry. Each scene consumes
  // its own batch exactly once, including direct loads without a warm-up.
  const batch=prepareCases()
  pendingCases=null
  const {plates,palette}=await batch
  const colours=palette.map(([,hex])=>new T.Color('#'+hex))
  const works=plates.map(node=>brasswork(node,colours,city))
  for(const {obj} of works)group.add(obj)
  return (values,camera)=>{
    scratch.copy(camera.position)
    for(const {obj,slot} of works){
      obj.visible=obj.position.distanceToSquared(scratch)<(city.quality==='light'?35*35:58*58)
      if(slot>=0)obj.material.uniforms.glow.value=values.getComponent(slot)
    }
  }
}
