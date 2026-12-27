// Bench 01 is the DSH intro at rest. The physical case stays in the room,
// while the seed has the plugin's own orientation, pitch and vertical drift.
const phi=(1+Math.sqrt(5))/2
export const corners=[[-1,phi,0],[1,phi,0],[-1,-phi,0],[1,-phi,0],
  [0,-1,phi],[0,1,phi],[0,-1,-phi],[0,1,-phi],
  [phi,0,-1],[phi,0,1],[-phi,0,-1],[-phi,0,1]]
export const facets=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],
  [1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],
  [3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],
  [4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]]
export const angularSpeed=.24
// The inner ends of the case are 274.48 mm from the centre. Leave room
// for a full orbit and the 3.2 px bob measured in the 1280 x 720 original.
export const scale=.254
export const drift=scale*3.2/(216*.49)
export const bobFrequency=1.45
export const pitch=.085
export const pitchRatio=.42

const unit=v=>{const n=Math.hypot(...v);return v.map(x=>x/n)}
const vertices=corners.map(unit)
const centres=facets.map(([a,b,c])=>vertices[a].map((x,j)=>(x+vertices[b][j]+vertices[c][j])/3))
export const planes=centres.map(unit)
export const inradius=Math.hypot(...centres[0])

// DSH faceOnAngles(0). First turn its normal to +Z, then place the
// first vertex at twelve o'clock. Three's intrinsic ZYX applies X first.
const [nx,ny,nz]=planes[0], [x,y,z]=vertices[facets[0][0]]
const ax=Math.atan2(ny,nz), ay=Math.atan2(-nx,Math.hypot(ny,nz))
const u=x*Math.cos(ay)+(y*Math.sin(ax)+z*Math.cos(ax))*Math.sin(ay)
const v=y*Math.cos(ax)-z*Math.sin(ax)
export const start=[ax,ay,Math.PI/2-Math.atan2(v,u)]

export function specimen(T){
  // One closed convex hull, flat shading, exact shared edge positions.
  // A DSH hold shatters this into 140 sectors; looking at the label is
  // not a hold. There is no shaft, backing or second shell in this state.
  const position=[],ids=[]
  facets.forEach((face,k)=>{
    for(const i of face){
      for(const coord of vertices[i])position.push(scale*coord)
      ids.push(k)
    }
  })
  const mesh=new T.BufferGeometry()
  mesh.setAttribute('position',new T.Float32BufferAttribute(position,3))
  mesh.setAttribute('seedFace',new T.Float32BufferAttribute(ids,1))
  mesh.computeVertexNormals()
  mesh.computeBoundingSphere()
  const mat=new T.MeshStandardMaterial({color:0x414141,metalness:0,roughness:1})
  // The DSH faces already carry display-referred sRGB. After our inverse
  // transfer, Three should apply only its output transform; another ACES
  // pass crushed the 18–36 range. Street focus and lens stages still run.
  mat.toneMapped=false
  mat.name='工坊 · 黑曜叠面'
  mat.userData.craft='stone'
  const seed=new T.Mesh(mesh,mat)
  seed.name='01 · 开场动画 · 廿面种'
  seed.userData={faces:20,openingPiece:'shell'}
  return seed
}

export function fitStone(root,T){
  let wheel
  root.traverse(o=>{if(o.userData.role==='icosahedron')wheel=o})
  if(!wheel || wheel.children.length!==2||
    !wheel.children.some(o=>o.userData.role==='petals'&&o.userData.solids===140)||
    !wheel.children.some(o=>o.userData.solids===32))throw Error('Unknown opening bracket')
  const origin=wheel.position.y
  wheel.clear().add(specimen(T))
  return t=>{
    const theta=angularSpeed*t
    wheel.rotation.set(ax+Math.sin(theta*pitchRatio)*pitch,ay+theta,start[2],'ZYX')
    wheel.position.y=origin-drift*Math.sin(t*bobFrequency)
  }
}
