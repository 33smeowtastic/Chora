/** Write the broad opaque E4 surfaces into the same street buffer before
 * the expensive lighting pass. All faces use their original indexed
 * positions and current parent matrix. Never rely on a fitted proxy. */
export const FOLIO_MASK=27
const vertex=`
  invariant gl_Position;
  void main(){
    vec4 world=modelMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*viewMatrix*world;
  }`
const fragment=`
  layout(location=0) out vec4 pigment;
  layout(location=1) out vec4 frame;
  layout(location=2) out vec4 baked;
  layout(location=3) out vec4 place;
  void main(){
    // RGBA16F stores each integer up to and including 2048 exactly.
    // Round away from the lens. The actual opaque fragment wins even
    // if a driver includes no polygon offset in gl_FragCoord.z.
    float d=min(1.,gl_FragCoord.z+16./16777216.)*2048.;
    place=vec4(floor(d),ceil(fract(d)*2048.),0.,0.);
    pigment=vec4(0.);frame=vec4(0.);baked=vec4(0.);
  }`

// The packet contains ranges, never invented vertices or independent
// depth geometry. Extract the exact source triplets from each active tier.
function broadFaces(T,change,full,room){
  const C=change.original.index.array.constructor
  const indices=new C((full[0]+room[0])*3)
  let cursor=0
  function copy(tier,[triangles,ranges]){
    const begin=cursor,{index,start,count}=tier
    for(let j=0;j<ranges.length;j+=2){
      const pos=ranges[j],n=ranges[j+1]
      if(pos%3||n%3||pos<0||n<=0||pos+n>count)throw Error('Folio face range')
      indices.set(index.array.subarray(start+pos,start+pos+n),cursor)
      cursor+=n
    }
    if(cursor-begin!==triangles*3)throw Error('Folio face count')
    return {begin,size:cursor-begin,tier}
  }
  const source=copy(change.original,full),inspection=copy(change.room,room)
  const g=new T.BufferGeometry()
  g.setAttribute('position',change.g.attributes.position)
  g.setIndex(new T.BufferAttribute(indices,1))
  g.boundingSphere=change.g.boundingSphere
  return {g,source,inspection}
}

// Only this room's verified, solid joinery uses the same projection as
// the dial. Never derive cover from a building's name or bounding box.
const joineries=new WeakSet()
export function markJoinery(material){
  joineries.add(material)
  return material
}
function boards(T,body){
  const g=body.geometry,x=g.attributes.position.array,ix=g.index?.array
  if(!ix||g.groups.length||g.drawRange.start||g.drawRange.count<ix.length)return
  const subset=[]
  // Ten square centimetres at the native metric scale. Ignore all small
  // screws, metal curls and trim, even where they would be good occluders.
  for(let j=0;j<ix.length;j+=3){
    const a=3*ix[j],b=3*ix[j+1],c=3*ix[j+2]
    const u=x[b]-x[a],v=x[b+1]-x[a+1],w=x[b+2]-x[a+2]
    const q=x[c]-x[a],h=x[c+1]-x[a+1],l=x[c+2]-x[a+2]
    const dx=v*l-w*h,dy=w*q-u*l,dz=u*h-v*q
    if(dx*dx+dy*dy+dz*dz>=.000004)subset.push(ix[j],ix[j+1],ix[j+2])
  }
  if(!subset.length)return
  const copy=new T.BufferGeometry()
  copy.setAttribute('position',g.attributes.position)
  copy.setIndex(subset)
  copy.boundingSphere=g.boundingSphere
  const tier={index:g.index,start:0,count:g.drawRange.count}
  return {g:copy,source:{begin:0,size:subset.length,tier}}
}

export function installCover(T,table,city,changes,solids){
  if(!city?.cityDepth||!solids?.length)return
  const material=new T.ShaderMaterial({
    name:'Folio / opaque depth',glslVersion:T.GLSL3,toneMapped:false,
    vertexShader:vertex,fragmentShader:fragment,side:T.FrontSide,
    // Preserve surfaceMap for the existing contact-shadow taps.
    depthTest:true,depthWrite:false,polygonOffset:true,polygonOffsetUnits:8
  })
  const masks=[]
  function attach(body,{g,source,inspection=source},name,order){
    const surface=body.geometry
    const mesh=new T.Mesh(g,material)
    mesh.name='Folio / cover '+name
    mesh.layers.set(FOLIO_MASK)
    mesh.renderOrder=order
    mesh.matrixAutoUpdate=false
    mesh.raycast=()=>{}
    // Parent and child share transforms, visibility and bounds. Exclude
    // cutaways, other lenses and altered geometry. In particular, the
    // street's section shader belongs to layer 24, never to these bodies.
    const finishes=body.material,materials=[finishes].flat()
    const validFinish=m=>m.visible&&!m.transparent&&m.depthWrite&&m.depthTest&&
      m.colorWrite&&!m.wireframe&&!m.clippingPlanes?.length&&!m.alphaTest&&!m.alphaHash
    mesh.onBeforeRender=(renderer,scene,camera)=>{
      const selected=surface.index===source.tier.index?source:inspection
      const {index,start,count}=selected.tier
      const valid=city.folioCover&&camera.layers.mask===(1<<FOLIO_MASK)&&
        (!city.camera||camera===city.camera)&&renderer.getRenderTarget()===city.cityDepth&&
        !scene.overrideMaterial&&!renderer.clippingPlanes?.length&&body.layers.isEnabled(0)&&
        !body.layers.isEnabled(24)&&body.material===finishes&&materials.every(validFinish)&&
        body.geometry===surface&&surface.attributes.position===g.attributes.position&&
        surface.index===index&&surface.drawRange.start===start&&surface.drawRange.count===count
      g.setDrawRange(selected.begin,valid?selected.size:0)
    }
    g.setDrawRange(inspection.begin,inspection.size)
    body.add(mesh)
    masks.push(mesh)
  }
  for(const [order,[id,full,room]]of solids.entries()){
    const body=table.meshes[id]
    const data=changes.find(row=>row.g===body.geometry)
    attach(body,broadFaces(T,data,full,room),id,order)
  }
  // Supply the furniture first. The desk can then replace it where the
  // front-facing subset overlaps. Both original surfaces stay double-sided.
  const wood=[]
  city.street?.root?.traverse(o=>{
    if(o.isMesh&&joineries.has(o.material))wood.push(o)
  })
  for(const [i,body]of wood.entries()){
    const data=boards(T,body)
    if(data)attach(body,data,'joinery '+i,-1-i)
  }
  table.depthFaces=masks
  const dispose=table.dispose
  table.dispose=()=>{
    city.folioCover=false
    for(const mesh of masks){
      mesh.removeFromParent()
      mesh.geometry.dispose()
    }
    material.dispose()
    dispose()
  }
  return true
}
