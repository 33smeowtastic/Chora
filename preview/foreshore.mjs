import * as T from 'three'

// The simplified B78 bank leaves a gap beneath two stones. Seat each
// whole stone, including the split vertices at the UV seams.
// Centroids and distances are in the original island frame, before dressing.
function bedStones(bank){
  const {position:p}=bank.geometry.attributes,ix=bank.geometry.index.array
  const v=new T.Vector3(),seated=new Set()
  for(let i=0;i<ix.length;i+=3){
    const a=ix[i],b=ix[i+1],c=ix[i+2]
    v.set((p.getX(a)+p.getX(b)+p.getX(c))/3,0,(p.getZ(a)+p.getZ(b)+p.getZ(c))/3)
      .applyMatrix4(bank.matrixWorld)
    if((v.x+.483)**2+(v.z-3.575)**2<.42**2 || (v.x-1.78)**2+(v.z-3.68)**2<.42**2){
      seated.add(a);seated.add(b);seated.add(c)
    }
  }
  // The front crest is at .220 and its underlying sill at -.073.
  const dy=.318/bank.matrixWorld.elements[5]
  for(const i of seated)p.setY(i,p.getY(i)-dy)
  bank.geometry.computeBoundingSphere()
}

// Retain the bank's original shoreline and upper cliff. Only deepen its
// submerged outer rim, which can be seen briefly from below at the crest.
function shelf(mesh){
  if(!mesh)return
  const {position:p,normal:n,uv}=mesh.geometry.attributes,m=mesh.matrixWorld.elements
  const island=!uv.normalized
  const v=new T.Vector3()
  for(let i=0;i<p.count;i++){
    const y=p.getY(i)*m[5]+m[13]
    if(y>=-.21)continue
    const x=p.getX(i)*m[0]+m[12],z=p.getZ(i)*m[10]+m[14]
    const falloff=1-T.MathUtils.smoothstep((x+.45)**2+(z-4.5)**2,4,9)
    if(!falloff)continue
    // Turn the beach normal under the ledge. Continue its planar texture
    // by the length of the descending slope, instead of stretching it.
    const turn=T.MathUtils.smoothstep(-y,.21,.334)*falloff
    v.fromBufferAttribute(n,i)
    const angle=turn*(island?1.97:.437)
    const c=Math.cos(angle),s=Math.sin(angle)
    n.setXYZ(i,v.x,c*v.y-s*v.z,s*v.y+c*v.z)
    if(y>=-.24-.21/2.3)continue
    const draft=(.737+.072*Math.cos(4*x+1.3*z)+.044*Math.sin(7*z))*falloff
    const run=draft*(.253+.157*Math.sin(8.2*x+z))*(1-T.MathUtils.smoothstep(z,4.4,4.95))
    p.setY(i,p.getY(i)-draft/m[5])
    p.setZ(i,p.getZ(i)-run/m[10])
    if(island)uv.setY(i,uv.getY(i)-Math.hypot(draft,run)/3.4)
    else uv.setX(i,Math.max(.001,uv.getX(i)-draft*.34))
  }
  mesh.geometry.computeBoundingSphere()
}

// Call after updateMatrixWorld, before the submerged stem is narrowed.
// Carry a compact piece of the original G6 buttress on the existing B78 bank.
// It inherits exactly the bank's visibility and uses the trunk's own UVs,
// normals and material. No image, second camera or per-frame callback.
export function seatForeshore(scene){
  const tree=scene.getObjectByName('Continuous_living_wood_low_V5')
  const bank=scene.getObjectByName('B78_碎石坡')
  if(!tree||!bank||bank.getObjectByName('Ginkgo buttress'))return
  const {position:p,normal:n,uv}=tree.geometry.attributes
  const a=p.array,b=n.array,c=uv.array
  if(!(a instanceof Int16Array && b instanceof Int8Array && c instanceof Uint16Array)
    ||p.count>65535||!p.normalized||!n.normalized||!uv.normalized)return
  bedStones(bank)
  shelf(scene.getObjectByName('B78_银杏岛与浅滩'))
  shelf(scene.getObjectByName('B78_埋岸岩群'))
  // The common collar now ties the living trunk to the lower tree.
}
