// B1-only. The source of each impression is the existing extruded type.
// No DOM, vector font, asset download, extra pass, or screen-facing geometry.
const cache=new WeakMap()
const curve=(a,b,v)=>{
  const t=Math.max(0,Math.min(1,(v-a)/(b-a)))
  return t*t*(3-2*t)
}
function requirePart(test,why){if(!test)throw Error('Atelier lettering / '+why)}

// Return the actual planar triangles in the parent panel's local metres.
// In this GLB the type is extruded in local Y, then oriented to face +Z.
function outline(mesh,T){
  const {position:a}=mesh.geometry.attributes
  const index=mesh.geometry.index.array
  mesh.updateMatrix()
  const v=new T.Vector3(),p=[]
  let depth=-Infinity
  for(let j=0;j<a.count;j++){
    v.fromBufferAttribute(a,j).applyMatrix4(mesh.matrix)
    p.push([v.x,v.y,v.z]);depth=Math.max(depth,v.z)
  }
  const triangles=[]
  let area=0
  const min=[Infinity,Infinity],max=[-Infinity,-Infinity]
  for(let j=0;j<index.length;j+=3){
    const A=p[index[j]],B=p[index[j+1]],C=p[index[j+2]]
    if(Math.min(A[2],B[2],C[2])<depth-1e-6)continue
    const d=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0])
    if(d<=0)continue
    for(let k=0;k<2;k++){
      min[k]=Math.min(min[k],A[k],B[k],C[k]);max[k]=Math.max(max[k],A[k],B[k],C[k])
    }
    triangles.push([A,B,C]);area+=d/2
  }
  requirePart(triangles.length&&area>0,mesh.name+' front')
  return {text:mesh.userData.label,min,max,depth,area,triangles}
}

// Integrate horizontal spans of each triangle. Eight vertical samples per
// texel, exact horizontal coverage. Adjacent triangles share their edges.
function press(outlines,width,height){
  const lo=[0,1].map(i=>Math.min(...outlines.map(f=>f.min[i])))
  const hi=[0,1].map(i=>Math.max(...outlines.map(f=>f.max[i])))
  const scale=Math.min(width/(hi[0]-lo[0]),height/(hi[1]-lo[1]))*.914
  const x0=(lo[0]+hi[0]-width/scale)/2,y0=(lo[1]+hi[1]-height/scale)/2
  const field=new Float32Array(width*height),samples=8
  const xy=p=>[(p[0]-x0)*scale,(p[1]-y0)*scale*samples]
  for(const source of outlines)for(const tri of source.triangles){
    const [A,B,C]=tri.map(xy).sort((a,b)=>a[1]-b[1])
    const start=Math.ceil(A[1]-.5),end=Math.ceil(C[1]-.5)
    for(let k=start;k<end;k++){
      const y=k+.5,L=y<B[1]?A:B,R=y<B[1]?B:C
      const u=A[0]+(C[0]-A[0])*(y-A[1])/(C[1]-A[1])
      const v=L[0]+(R[0]-L[0])*(y-L[1])/(R[1]-L[1])
      const x=Math.min(u,v),X=Math.max(u,v),row=Math.floor(k/samples)*width
      for(let i=Math.floor(x);i<X;i++)
        field[row+i]+=Math.min(X,i+1)-Math.max(x,i)
    }
  }
  const bytes=new Uint8Array(width*height)
  let sum=0
  for(let i=0;i<field.length;i++)sum+=bytes[i]=Math.round(255*Math.min(1,field[i]/samples))
  const area=outlines.reduce((t,f)=>t+f.area,0)
  return {bytes,width,height,x0,y0,scale,area,filteredArea:sum/(255*scale*scale)}
}
function texture(T,mask){
  const image=new T.DataTexture(mask.bytes,mask.width,mask.height,T.RedFormat,T.UnsignedByteType)
  image.name='B1 · 原字面覆盖率'
  image.flipY=false;image.generateMipmaps=true
  image.minFilter=T.LinearMipmapLinearFilter;image.magFilter=T.LinearFilter
  image.needsUpdate=true
  return image
}

// Share the same incidence, occlusion and light falloff as the actual
// workshop. Reconstruct coverage at the raised type face, not underneath it.
const declarations=`
uniform sampler2D typePress;
uniform mat4 worldToPanel;
uniform vec4 typeRegion;
uniform vec3 typePlane;
`
const stage='#include <lights_physical_fragment>'
const pack=a=>'vec3('+a.map(x=>x.toFixed(8)).join(',')+')'
function finish(T,paper,letters,source,raised,state,dial){
  const m=source.clone(),before=source.onBeforeCompile.bind(source)
  const key=source.customProgramCacheKey()+'-registered-type-'+(dial?'02':'05')+(raised?'-rim':'-face')
  const colour=k=>pack(k.color.toArray())
  const glow=k=>pack(k.emissive.toArray().map(x=>x*k.emissiveIntensity))
  const vs=raised?'1.0':'0.0'
  const patch=`
    vec3 glyphP=(worldToPanel*vec4(shopXYZ,1.)).xyz;
    vec3 glyphV=(worldToPanel*vec4(cameraPosition,1.)).xyz-glyphP;
    vec2 glyphXY=glyphP.xy+(typePlane.y-glyphP.z)*glyphV.xy/max(glyphV.z,.001);
    vec2 glyphUV=(glyphXY-typeRegion.xy)*typeRegion.zw;
    float glyphMask=texture2D(typePress,clamp(glyphUV,0.,1.),-.32).r;
    if(typePlane.z>0. && glyphV.z>.001 && ${raised?'true':'abs(glyphP.z-typePlane.x)<.00010'}){
      // A narrow shoulder keeps the counters open during minification.
      float ink=mix(glyphMask,smoothstep(.055,.92,glyphMask),.36);
      ${dial?'ink+=.46*ink*(1.-ink);':''}
      float face=mix(${vs},ink,typePlane.z);
      diffuseColor.rgb=mix(${colour(paper)},${colour(letters)},face);
      roughnessFactor=mix(${paper.roughness.toFixed(8)},${letters.roughness.toFixed(8)},face);
      metalnessFactor=mix(${paper.metalness.toFixed(8)},${letters.metalness.toFixed(8)},face);
      totalEmissiveRadiance=mix(${glow(paper)},${glow(letters)},face);
    }
  `
  m.onBeforeCompile=(shader,renderer)=>{
    before(shader,renderer)
    requirePart(shader.fragmentShader.includes(stage)&&shader.fragmentShader.includes('shopXYZ'),'lighting hook')
    Object.assign(shader.uniforms,state)
    shader.fragmentShader=declarations+shader.fragmentShader.replace(stage,patch+'\n'+stage)
  }
  m.customProgramCacheKey=()=>key
  return m
}

function instrument(panel,T,dial){
  const kind=dial?'command':'shell'
  const labels=panel.children.filter(m=>m.isMesh&&m.userData.label)
  requirePart(labels.length===(dial?2:8),kind+' captions')
  const letters=labels[0].material
  requirePart(labels.every(m=>m.material===letters&&m.visible),kind+' original type material')
  const plates=[]
  panel.traverse(m=>{
    if(!m.isMesh||!m.material?.name.endsWith(dial?'白陶瓷':'仪器盘'))return
    // Other controls in the shell use this material too. Find the actual
    // continuous two-panel carrier, never a slider or a speaker cavity.
    if(!dial&&!m.name.includes('陶瓷机壳'))return
    plates.push(m)
  })
  requirePart(plates.length===1,kind+' carrier')
  const plate=plates[0],paper=plate.material
  const glyphs=labels.map(n=>outline(n,T))
  const mask=press(glyphs,dial?512:2048,dial?256:1024)
  const image=texture(T,mask)
  const {width,height,x0,y0,scale}=mask
  const wordHeight=Math.min(...glyphs.map(g=>g.max[1]-g.min[1]))
  const depth=glyphs.reduce((d,g)=>d+g.depth,0)/glyphs.length
  const point=new T.Vector3(x0+.5*width/scale,y0+.5*height/scale,depth)
  const state={
    typePress:{value:image},
    worldToPanel:{value:new T.Matrix4()},
    typeRegion:{value:new T.Vector4(x0,y0,scale/width,scale/height)},
    typePlane:{value:new T.Vector3(dial?.1015:.119,depth,0)}
  }
  const base=finish(T,paper,letters,paper,false,state,dial)
  const raised=finish(T,paper,letters,letters,true,state,dial)
  const eye=new T.Vector3(),ray=new T.Vector3()
  const report={
    name:panel.name,kind,mask,wordHeight,depth,glyphs:glyphs.map(({triangles,...g})=>({...g,faces:triangles.length})),
    pixels:0,angle:0,blend:0
  }
  function apply(amount){
    report.blend=amount
    state.typePlane.value.z=amount
    plate.material=amount>0?base:paper
    for(const node of labels){
      node.visible=amount<1
      node.material=amount>0&&amount<1?raised:letters
    }
  }
  function update(o,h){
    if(!o?.p||!o?.mm||!h){apply(0);return}
    // Positions and lengths are panel-local. Uniform object scales cancel.
    const inverse=state.worldToPanel.value.copy(panel.matrixWorld).invert()
    eye.fromArray(o.p).applyMatrix4(inverse)
    ray.subVectors(eye,point)
    const d=Math.max(1e-5,ray.length())
    const px=wordHeight*o.mm*h/(24*d)
    const angle=ray.z/d
    report.pixels=px;report.angle=angle
    // Back and grazing views keep the actual relief. Transition by surface
    // coverage, not by dissolving an image over the visitor's view.
    apply(curve(.16,.43,angle)*(1-curve(28,46,px)))
  }
  function dispose(){
    apply(0);base.dispose();raised.dispose();image.dispose()
  }
  return {update,dispose,report,variants:[[plate.geometry,base],[labels[0].geometry,raised]]}
}

// Call immediately after places.place on both inspection and director paths.
// Public input is the same (o.p, o.mm) as view(). Repeated calls are cheap.
export function mountReading(shop,T){
  if(!shop?.root)return null
  if(cache.has(shop.root))return cache.get(shop.root)
  const list=[]
  shop.root.traverse(n=>{
    if(n.userData.bearing==='command')list.push(instrument(n,T,true))
    else if(n.children.some(m=>m.userData.shellControl))list.push(instrument(n,T,false))
  })
  requirePart(list.length===3,'two dials and one shared shell')
  const api={
    panels:list.map(v=>v.report),
    variants:list.flatMap(v=>v.variants),
    update(o,height){for(const item of list)item.update(o,height)},
    dispose(){for(const item of list)item.dispose();cache.delete(shop.root)}
  }
  cache.set(shop.root,api)
  return api
}

// For the B1 contour pass only. Reuse the existing BSDF highlight guard,
// leaving the workshop lamps, controls, body texture and exposure alone.
// The registered outward walk is in seconds. Camera holds and visits with
// free exploration before departure do not shift this interval.
export function doorwayLight(o){
  const a=o.atelier
  if(!a?.exit||!a.actor||!Number.isFinite(a.walk)||o.cinema?.cap)return o
  const gain=curve(2.5,3.82,a.walk)*(1-curve(4.40,5.95,a.walk))
  if(!gain)return o
  const lamp=o.cinema||{power:0,blue:0,bright:1,bounce:0}
  return {...o,cinema:{...lamp,cap:[.77*gain,.29]}}
}
