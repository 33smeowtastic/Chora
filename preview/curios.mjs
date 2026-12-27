// Street automata. The compressed, indexed meshes and Blender objects are
// both made by the scene authoring tools. No third-party model loading here.
import * as T from 'three'
import {display,startDisplay} from './anchor-led/display.mjs'
import {acrossDisplay} from './shots/works/ward/far.mjs'

const vertex=`
  #ifdef ENTITY_ANCHOR
    attribute vec2 plate;
    varying vec2 aperture;
  #endif
  attribute vec3 enamel;
  attribute vec3 response;
  attribute float shelter;
  varying vec3 paint;
  varying vec3 pbr;
  varying vec3 n;
  varying vec3 world;
  varying float ao;
  void main(){
    paint=enamel;
    pbr=response;
    ao=shelter;
    world=(modelMatrix*vec4(position,1.)).xyz;
    #ifdef ENTITY_ANCHOR
      aperture=plate;
    #endif
    n=(normalMatrix*normal)*mat3(viewMatrix);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`
const fragment=`
  #ifdef ENTITY_ANCHOR
    varying vec2 aperture;
    uniform sampler2D leds;
  #endif
  uniform float lightUp;
  uniform float phase;
  uniform vec3 origin;
  uniform float modelId;
  varying vec3 paint;
  varying vec3 pbr;
  varying vec3 n;
  varying vec3 world;
  varying float ao;
  vec3 localFrame(vec3 w){return vec3(-w.z,w.y,w.x);}
  float caseSq(float a){return a*a;}
  void main(){
    vec3 p=localFrame(world-origin);
    vec3 eye=normalize(localFrame(cameraPosition-world));
    vec3 normal=normalize(localFrame(n));
    if(dot(eye,normal)<0.)normal=-normal;
    vec3 ray=reflect(-eye,normal);
    vec3 hot=normalize(vec3(-.2,2.11,.54)-p);
    vec3 cool=normalize(vec3(.72,.44,.9));
    vec3 rim=normalize(vec3(.46,1.,-.85));
    float metal=pbr.x;
    float blur=pbr.y;
    float front=max(.0,dot(normal,hot));
    float window=max(.0,dot(normal,cool));
    float edge=pow(max(.0,1.-abs(dot(normal,eye))),3.);
    float wick=.97+.018*sin(phase*1.34)+.012*sin(phase*3.31);
    float warm=wick*(.89+.47*lightUp);
    vec3 lamp=vec3(1.,.706,.391);
    vec3 skylight=vec3(.757,.89,1.);
    vec3 light=vec3(.201,.173,.149)
       +lamp*(.16+.82*front)*warm
       +skylight*(.331*window+.361*max(.0,dot(rim,normal)));
    // The broad sky and shop lamp are visible through the bent window.
    // Long vertical soft reflections follow the true view in all passes.
    float rail=exp(-caseSq((abs(ray.x-.096)-.429)/(.057+.201*blur)));
    float reflection=(.29+.71*max(.0,ray.z))*rail;
    float source=pow(max(.0,dot(ray,hot)),mix(114.,8.,blur));
    float sun=pow(max(.0,dot(ray,cool)),mix(94.,6.,blur));
    float minSpec=.034+.026*pow(1.-blur,2.);
    vec3 coat=mix(vec3(minSpec),paint,metal);
    float fresnel=.19*edge*(1.-.52*blur);
    vec3 env=(coat+vec3(fresnel))*(lamp*warm*source*3.6
       +skylight*(sun*1.95+reflection*(.24+.42*metal)+.17*max(.0,ray.y)));
    // Preserve occlusion in the cavities of the porcelain folds when the
    // hanging lantern comes up. Let black chrome catch a cool rim opposite.
    float china=smoothstep(.35,.68,paint.r)*(1.-metal);
    float oxide=metal*(1.-smoothstep(.025,.22,paint.r));
    float shade=mix(ao,ao*(.52+.48*ao),china);
    vec3 body=paint*light*(1.-.54*metal)*shade;
    body+=env*(.27+.73*ao)+vec3(1.,.73,.52)*edge*(.022+.067*metal);
    vec3 reveal=normalize(vec3(.85,.48,-.08));
    body+=skylight*oxide*ao*(.018+.126*caseSq(max(0.,dot(normal,reveal))));
    float weave=sin(127.*p.y+21.*sin(p.x*7.))+sin(133.*p.z-46.*p.x);
    float grain=1.-smoothstep(.0015,.008,length(fwidth(p)));
    body*=1.+.014*grain*weave*china;
    body+=paint*pbr.z*(.93+.17*lightUp);
    if(modelId<.5){
      // The turning central crystal lights the adjacent fingertips.
      vec3 prismDelta=p-vec3(.0,.583,.401);
      float shimmer=(.308+.064*sin(phase*3.216))/(1.+125.*dot(prismDelta,prismDelta));
      body+=vec3(.56,.81,.20)*shimmer*(.14+max(.0,dot(normal,-normalize(prismDelta))));
    }
    #ifdef ENTITY_ANCHOR
      // Official RGB light behind the existing specular surface.
      if(all(greaterThanEqual(aperture,vec2(0.)))&&all(lessThanEqual(aperture,vec2(1.)))) {
        body+=texture2D(leds,aperture).rgb;
      }
    #endif
    float dist=length(world-cameraPosition);
    vec3 unfogged=body*mix(.52,1.03,lightUp);
    body=mix(body,vec3(.34,.31,.242),smoothstep(9.,49.,dist)*.68);
    body*=mix(.52,1.03,lightUp);
    gl_FragColor=vec4(body,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export function readCurios(raw){
  const bytes=new Uint8Array(raw),view=new DataView(raw)
  const length=view.getUint32(0,true)
  const spec=JSON.parse(new TextDecoder().decode(bytes.subarray(4,4+length)))
  if(spec.schema!==1)throw new Error('Vitrines schema')
  const glass=Object.keys(spec.materials).indexOf('glass')
  const palette=Object.values(spec.materials).map(([hex,metal,rough,glow])=>({
    color:new T.Color('#'+hex),pbr:[metal,rough,glow]
  }))
  let cursor=4+length
  const eat=n=>{
    if(cursor+n>bytes.length)throw new Error('Vitrines length')
    const r=bytes.subarray(cursor,cursor+n)
    cursor+=n
    return r
  }
  for(const part of spec.parts){
    const geom=part.geometry=new T.BufferGeometry()
    const n=part.points,p=new Float32Array(n*3),normal=new Int8Array(n*3)
    const paint=new Float32Array(n*3),response=new Float32Array(n*3)
    const packet=eat(11*n)
    for(let k=0;k<n;k++){
      for(let j=0;j<3;j++){
        const low=packet[2*j*n+k],hi=packet[(2*j+1)*n+k]
        p[k*3+j]=(((hi<<8|low)<<16)>>16)*.0001
        normal[k*3+j]=packet[(6+j)*n+k]
      }
      const metal=palette[packet[9*n+k]]
      metal.color.toArray(paint,k*3)
      response.set(metal.pbr,k*3)
    }
    if(part.slot===1 && packet.subarray(9*n,10*n).includes(glass)){
      // Material boundaries are split in the Blender export. Interpolate UV
      // on the original glass triangles only. All other surfaces opt out.
      const plate=new Float32Array(n*2).fill(-1)
      for(let k=0;k<n;k++)if(packet[9*n+k]===glass){
        plate[k*2]=.5+(p[k*3]-display.cx)/display.span
        plate[k*2+1]=.5-(p[k*3+1]-display.cy)/display.span
      }
      geom.setAttribute('plate',new T.BufferAttribute(plate,2))
    }
    const indices=eat(part.faces*6)
    geom.setAttribute('position',new T.BufferAttribute(p,3))
    geom.setAttribute('normal',new T.BufferAttribute(normal,3,true))
    geom.setAttribute('enamel',new T.BufferAttribute(paint,3))
    geom.setAttribute('response',new T.BufferAttribute(response,3))
    geom.setAttribute('shelter',new T.BufferAttribute(packet.slice(10*n),1,true))
    geom.setIndex(new T.BufferAttribute(new Uint16Array(indices.slice().buffer),1))
  }
  if(cursor!==bytes.length)throw new Error('Vitrines trailing data')
  return spec.parts
}

async function fetchCurios(){
  const response=await fetch(new URL('./curios/vitrines.bin.gz',import.meta.url))
  if(!response.ok)throw new Error('Vitrines '+response.status)
  let bytes=await response.arrayBuffer()
  if(new Uint8Array(bytes)[0]===31){
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
    bytes=await new Response(stream).arrayBuffer()
  }
  return readCurios(bytes)
}

function attachDisplay(material){
  const stage=startDisplay()
  const {side}=display
  const data=new Uint8Array(side*side*4).fill(255)
  const image=new T.DataTexture(data,side,side,T.RGBAFormat,T.UnsignedByteType)
  image.name='Entity Anchor / Qin V10'
  image.colorSpace=T.SRGBColorSpace
  image.flipY=false
  image.generateMipmaps=true
  image.minFilter=T.LinearMipmapLinearFilter
  image.magFilter=T.NearestFilter
  const glass=material.clone()
  glass.defines.ENTITY_ANCHOR=1
  glass.uniforms={...material.uniforms,leds:{value:image}}
  glass.addEventListener('dispose',()=>image.dispose())
  function upload(rgb){
    let changed=false
    for(let i=0,j=0;i<rgb.length;i+=3,j+=4){
      if(data[j]===rgb[i] && data[j+1]===rgb[i+1] && data[j+2]===rgb[i+2])continue
      data[j]=rgb[i]
      data[j+1]=rgb[i+1]
      data[j+2]=rgb[i+2]
      changed=true
    }
    if(changed)image.needsUpdate=true
  }
  upload(stage.first)
  return {glass,update(now,distanceSquared){
    const frame=stage.advance(now,distanceSquared)
    if(frame)upload(frame)
  }}
}

export function mountCurios(city,group,stores,pieces){
  const booths=['next','anchor'].map(id=>stores.find(s=>s.id===id)).map(({id,start,width},index)=>{
    // These two cases now sit in bays 2 and 3, clear of the corner pier.
    const along=start+width*(.5-.193)
    const stand=new T.Group()
    stand.name='market / '+id+' / display'
    stand.position.set(-15.55,2.702,-along)
    stand.rotation.y=Math.PI/2
    const mat=new T.ShaderMaterial({
      vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,
      uniforms:{
        phase:{value:0},lightUp:{value:0},
        modelId:{value:index},origin:{value:stand.position}
      }
    })
    let screen
    const moving=[]
    for(const piece of pieces){
      if(piece.slot!==index)continue
      const hasScreen=piece.geometry.hasAttribute('plate')
      if(hasScreen)screen=attachDisplay(mat)
      const mesh=new T.Mesh(piece.geometry,hasScreen?screen.glass:mat)
      mesh.name=piece.title
      mesh.position.fromArray(piece.pivot)
      stand.add(mesh)
      if(piece.motion==='turn')moving.push(mesh)
    }
    // The LED face is a distinct material clone. Bind both once, after
    // cloning, so its live texture and shared light uniforms stay intact.
    acrossDisplay(city,mat)
    if(screen)acrossDisplay(city,screen.glass)
    group.add(stand)
    return {stand,mat,moving,screen}
  })
  return (light,camera,now)=>{
    for(let i=0;i<booths.length;i++){
      const {stand,mat,moving,screen}=booths[i]
      const distance=stand.position.distanceToSquared(camera.position)
      stand.visible=distance<(city.quality==='light'?38*38:55*55)
      screen?.update(now,distance)
      if(!stand.visible)continue
      mat.uniforms.phase.value=now
      mat.uniforms.lightUp.value=light.getComponent(i+1)
      for(const mesh of moving)mesh.rotation.y=.804*now
    }
  }
}

export async function installCurios(city,group,stores){
  return mountCurios(city,group,stores,await fetchCurios())
}
