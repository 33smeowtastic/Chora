import {forkGLSL} from './fork.mjs'

// Shared, stationary meshes for both the city and its upper native view.
// The through-water proxy and the two dry LODs all meet the same collar.
const base=new URL('./',import.meta.url)
const types={'<f4':Float32Array,'<u4':Uint32Array,'<u2':Uint16Array,'<i2':Int16Array,'|u1':Uint8Array,'|i1':Int8Array}
const cache=new Map()
let lower
function check(value,message){if(!value)throw Error('Atelier · ginkgo: '+message)}
async function read(name){
  const response=await fetch(new URL(name,base))
  check(response.ok,name)
  let data=await response.arrayBuffer()
  if(new Uint8Array(data)[0]===31)
    data=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const n=new DataView(data).getUint32(0,true)
  const {version,sets,meta}=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,n)))
  check(version===1,'unexpected mesh format')
  for(const fields of Object.values(sets)){
    for(const [key,[type,shape,start]]of Object.entries(fields)){
      const ctor=types[type]
      check(ctor, 'unsupported stream '+type)
      fields[key]=new ctor(data,4+n+start,shape.reduce((a,b)=>a*b,1))
    }
  }
  return {sets,meta}
}
function resource(filename){
  if(!cache.has(filename)){
    const job=read(filename).catch(error=>{
      if(cache.get(filename)===job)cache.delete(filename)
      throw error
    })
    cache.set(filename,job)
  }
  return cache.get(filename)
}
// The wet proxy stays separate. Request the two levels used by the dry
// scene once the passenger commits to the lift, before its scene is built.
export function prepareDryBark(){
  return Promise.all(['high','low'].flatMap(key=>[resource(key+'.bin.gz'),resource('grain/'+key+'.bin.gz')]))
}
export async function warmArbor(){lower=await resource('basal.bin.gz')}
export function needsBark(name){return !lower||!!lower.sets[name]}

// Wrap the existing city frag string before throughSection(). No extra
// textures, time effects or screen-space reconstruction. Keep the other
// wood, water, carriage, lamps, roofs and architectural finishes untouched.
export function dryBark(source){
  const add=(marker,replacement)=>{
    check(source.includes(marker),'bark shader marker '+marker)
    source=source.replace(marker,replacement)
  }
  // The same shoulder response is used on the adjoining thin twigs.
  // Restrict it to the bark block directly above the old wet rim.
  add('uniform float gravity;',forkGLSL+'uniform float gravity;')
  add('float nearWater=smoothstep(29.91,32.931,wp.y+.32*wave);',`
      shade=ginkgoFork(shade,wp,0.);
      float nearWater=smoothstep(29.91,32.931,wp.y+.32*wave);
  `)
  add('rough=clamp(.87-.215*wet+.114*dew,.5,.959);',`
      float trunk=smoothstep(6.1,15.2,wp.y)*(1.-smoothstep(13.3,20.,length(wp.xz-vec2(6.,5.))));
      rough=clamp(.87-.215*wet+.114*dew+.194*trunk,.5,.959);
      vec2 cambiumScale=vec2(1.713,.846);
      vec3 barkChips=textureGrad(pieces,vec3(groundUV*cambiumScale+vec2(.612,.253),1.),
                   ux*cambiumScale,uy*cambiumScale).rgb;
      float scars=dot(barkChips,vec3(.317,.486,.197));
      float fissure=smoothstep(.07,.47,scars);
      colour*=mix(vec3(1.),vec3(.907,.971,.994)*(.622+.896*fissure)*(.932+.138*dew),trunk);
  `)
  add('shade+=shoulders*(.183+.982*sunEdge)*scattered*',`
      float underbark=clamp((luma+.032)*2.84-.186*cleft+.139*dew,.126,1.07);
      // The old screen-facing rim added gold even to cavities in shadow.
      // Let diffuse wood and local occlusion break that long highlight.
      shade*=mix(1.,.756+.273*underbark,shoulders);
      shade+=shoulders*(.146+.286*sunEdge)*scattered*underbark*mix(.48,1.,study.r)*
  `)
  return source
}
function keep(ix,patch,vertices,realm=globalThis){
  const drop=patch.drop, add=patch.triangles
  const ctor=vertices>65534?realm.Uint32Array:realm.Uint16Array
  const dst=new ctor(ix.length-3*drop.length+add.length)
  let a=0,n=0
  for(let k=0;k<drop.length;k++){
    const b=3*drop[k]
    check(b>=a&&b<ix.length,'raw face order')
    if(b>a){dst.set(ix.subarray(a,b),n);n+=b-a}
    a=b+3
  }
  dst.set(ix.subarray(a),n);n+=ix.length-a
  dst.set(add,n)
  return dst
}
function checked(p,ix,m){
  check(m.vertices===p.length/3&&m.faces===ix.length/3,'source size')
  for(const [i,j] of m.samples)check(ix[i]===j,'base index changed')
}
function attach(a,b){
  if(!b?.length)return a
  const out=new a.constructor(a.length+b.length)
  out.set(a);out.set(b,a.length)
  return out
}

// Worker calls this after dressScarps, before quarter / refine / silhouette.
// All output arrays own distinct transferable buffers. Keep the cache intact.
export function twist(tile){
  check(lower,'call await warmArbor() before decoding')
  const {name}=tile.desc,patch=lower.sets[name]
  if(!patch)return
  checked(tile.position,tile.ix,lower.meta.tiles[name])
  check(!tile.pack,'must precede visibility partitioning')
  for(let j=0;j<patch.move.length;j++){
    const k=3*patch.move[j]
    for(let a=0;a<3;a++){
      tile.position[k+a]=patch.xyz[3*j+a]
      tile.nrm[k+a]=patch.normals[3*j+a]
    }
  }
  for(const attr of ['position','uv','nrm','lighting','properties'])tile[attr]=attach(tile[attr],patch[attr])
  tile.ix=keep(tile.ix,patch,tile.position.length/3)
  const extent=tile.desc.extent.slice(),c=tile.desc.center,p=tile.position
  for(let j=0;j<p.length;j+=3)for(let a=0;a<3;a++)extent[a]=Math.max(extent[a],Math.abs(p[j+a]-c[a]))
  // Preserve n, indices and byte size for the source decode and the city counters.
  tile.desc={...tile.desc,extent}
}

// Call before any narrowing or copying of the original root mesh. The
// registered shore and the dry-side preview have different mesh encodings.
// WebGLAttributes checks typed arrays with instanceof. Create the actual
// arrays in the receiving document, just like the BufferAttribute itself.
export async function joinCrown(T,root,realm=globalThis){
  const bodies=[]
  let branch
  root.traverse(obj=>{
    if(obj.isMesh&&/^Continuous_living_wood_(high|low_V5)$/.test(obj.name))bodies.push(obj)
    if(obj.isMesh&&/^Ancient[ _]primary[ _]fork[ _]1$/.test(obj.name))branch=obj.material
  })
  check(bodies.length,'living wood not found')
  check(branch?.isMaterial,'photographed branch bark not found')
  // The two dry meshes and their bark charts have no transfer dependencies.
  // Read them together, then fit in traversal order. Keep the wet proxy on
  // its existing startup path and share successful reads across retries.
  const level=obj=>obj.geometry.attributes.position.normalized?'port':obj.name.endsWith('high')?'high':'low'
  const dry=new Set(bodies.filter(obj=>!obj.userData.atelierBole).map(level))
  dry.delete('port')
  if(dry.size)await Promise.all([...dry].flatMap(key=>[resource(key+'.bin.gz'),resource('grain/'+key+'.bin.gz')]))
  for(const obj of bodies){
    if(obj.userData.atelierBole)continue
    const geo=obj.geometry, attr=geo.attributes.position
    const key=level(obj)
    const {sets,meta}=await resource(key+'.bin.gz')
    const patch=sets[key],ix=geo.index.array
    checked(attr.isInterleavedBufferAttribute?{length:attr.count*3}:attr.array,ix,meta)
    const count=patch.position.length/3
    const append=new Map()
    for(const [name,a]of Object.entries(geo.attributes)){
      const size=a.itemSize
      check(a.count===attr.count,name+' count')
      const values=new realm.Float32Array((a.count+count)*size)
      if(a.isInterleavedBufferAttribute||a.normalized){
        for(let i=0;i<a.count;i++)for(let k=0;k<size;k++)values[size*i+k]=a.getComponent(i,k)
      }else values.set(a.array)
      const extra=patch[name]
      if(extra?.length){
        check(extra.length===count*size,name+' addition')
        values.set(extra,a.count*size)
      }else if(name.toLowerCase().includes('saddlegrowth')){
        for(let i=a.count;i<a.count+count;i++)values[size*i]=1
      }
      append.set(name,new T.BufferAttribute(values,size))
    }
    for(const [name,a]of append)geo.setAttribute(name,a)
    geo.setIndex(new T.BufferAttribute(keep(ix,patch,attr.count+count,realm),1))
    // The upper saddle uses a sparse source atlas. Keep it on the actual
    // surviving triangles and use repeating photographic bark on the loft.
    const tail=3*meta.bridgeFaces
    geo.clearGroups()
    geo.addGroup(0,geo.index.count-tail,0)
    geo.addGroup(geo.index.count-tail,tail,1)
    obj.material=[obj.material,branch]
    geo.computeBoundingBox()
    geo.computeBoundingSphere()
    obj.userData.atelierBole=key
    const link={source:obj.material,key,T,realm}
    const {values,count:fitted}=await fit(link,obj)
    geo.setAttribute('b1Collar',new T.BufferAttribute(values,4))
    obj.material=link.restored
    obj.userData.atelierBark={chart:key,vertices:fitted,active:true}
  }
  return bodies.length
}

// The v3 upper tree carries the V5 atlas plus the original weathering
// callbacks. Wrap both original shaders after those layers, before light
// transport. The same locally unwrapped phasor drives pigment AND relief.
// Evaluate screen derivatives before any divergent branch, including at
// the back cut of the wood. No dependency on the camera or current time.
const bandGLSL=`
  vec2 joinDir=vB1Root.xy;
  vec2 joinDx=dFdx(joinDir),joinDy=dFdy(joinDir);
  const float joinTurns=17.0/6.283185307179586;
  float joinScale=joinTurns/max(dot(joinDir,joinDir),1.e-8);
  vec2 joinUx=vec2(dot(vec2(-joinDir.y,joinDir.x),joinDx)*joinScale,dFdx(vB1Root.z));
  vec2 joinUy=vec2(dot(vec2(-joinDir.y,joinDir.x),joinDy)*joinScale,dFdy(vB1Root.z));
  vec3 joinEx=dFdx(-vViewPosition),joinEy=dFdy(-vViewPosition);
  float joinMask=clamp(vB1Root.w,0.,1.);
  if (joinMask>0.) {
    vec2 joinUv=vec2(atan(joinDir.y,joinDir.x)*joinTurns,vB1Root.z);
    vec3 joinPigment=textureGrad(b1RootBark,joinUv,joinUx,joinUy).rgb;
    vec3 joinRelief=textureGrad(b1RootNormal,joinUv,joinUx,joinUy).xyz*2.-1.;
    vec3 joinX=cross(joinEy,nonPerturbedNormal);
    vec3 joinY=cross(nonPerturbedNormal,joinEx);
    vec3 joinT=joinX*joinUx.x+joinY*joinUy.x;
    vec3 joinB=joinX*joinUx.y+joinY*joinUy.y;
    float joinNorm=max(dot(joinT,joinT),dot(joinB,joinB));
    float joinAmp=joinNorm>1.e-12 ? .88*inversesqrt(joinNorm) : 0.;
    #ifdef DOUBLE_SIDED
      joinAmp*=faceDirection;
    #endif
    vec3 joinN=normalize(nonPerturbedNormal*max(.01,joinRelief.z)
                       +joinAmp*(joinT*joinRelief.x+joinB*joinRelief.y));
    normal=normalize(mix(normal,joinN,joinMask));
    diffuseColor.rgb=mix(diffuseColor.rgb,joinPigment,joinMask);
    roughnessFactor=mix(roughnessFactor,.85,joinMask);
  }
`
function barkMaterial(original,maps,slot){
  const result=original.clone()
  const inherited=original.onBeforeCompile,key=original.customProgramCacheKey()
  result.customProgramCacheKey=()=>key+'|B1-root-growth-v1:'+slot
  result.onBeforeCompile=function(program,engine){
    inherited.call(this,program,engine)
    const v='#include <begin_vertex>',f='#include <lights_physical_fragment>'
    check(program.vertexShader.includes(v)&&program.fragmentShader.includes(f),'wood shader stage changed')
    program.uniforms.b1RootBark={value:maps[0]}
    program.uniforms.b1RootNormal={value:maps[1]}
    program.vertexShader='attribute vec4 b1Collar; varying vec4 vB1Root;\n'+
      program.vertexShader.replace(v,v+'\nvB1Root=b1Collar;\n')
    program.fragmentShader='uniform sampler2D b1RootBark,b1RootNormal; varying vec4 vB1Root;\n'+
      program.fragmentShader.replace(f,bandGLSL+f)
  }
  return result
}
// The submerged shore always uses the port mesh. Share the existing
// retryable jobs with joinCrown while the larger GLB is in flight.
export function preparePortBark(T){
  return Promise.all([resource('port.bin.gz'),resource('grain/port.bin.gz'),fetchBark(T,null,'port')])
}
let portMaps
async function fetchBark(T,branch,key){
  if(key!=='port'){
    check(branch.map&&branch.normalMap,'source branch maps unavailable')
    return [branch.map,branch.normalMap]
  }
  // port.glb uses a solid branch material. Supply exactly the two images
  // already in the dry grove for this short band only, leaving its other
  // branches and the source material unchanged.
  if(!portMaps)portMaps=Promise.all(['twig.webp','twig-normal.webp'].map(async(s,i)=>{
    const tex=await new T.TextureLoader().loadAsync(new URL(s,base).href)
    if(!i)tex.colorSpace=T.SRGBColorSpace
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.anisotropy=4
    tex.needsUpdate=true
    return tex
  })).catch(error=>{portMaps=undefined;throw error})
  return portMaps
}
async function fit(link,obj){
  const {key,T,source}=link
  const [{sets,meta},maps]=await Promise.all([
    resource('grain/'+key+'.bin.gz'),
    fetchBark(T,source[1],key)
  ])
  const geo=obj.geometry
  check(meta.level===key&&meta.repeat===17&&meta.vertices===geo.attributes.position.count&&
        meta.triangles*3===geo.index.count,'growth chart registration '+key)
  const {index,growth}=sets[key]
  check(growth.length===4*index.length&&index[index.length-1]<meta.vertices,'invalid growth chart')
  const values=new link.realm.Float32Array(4*meta.vertices)
  for(let i=0;i<values.length;i+=4)values[i]=1
  for(let i=0;i<index.length;i++)values.set(growth.subarray(4*i,4*i+4),4*index[i])
  if(!link.restored)link.restored=source.map((mat,i)=>barkMaterial(mat,maps,i))
  return {values,count:index.length}
}
