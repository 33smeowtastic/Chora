/**
 * Keep the A4 dorsal regulator in contact with its three drops.
 * Six short bronze cords follow the original jewel-back paths in bind mm.
 * The lower counterweight, coat, lamp, fingers and clips are independent.
 */
import {BufferGeometry,Float32BufferAttribute,Uint16BufferAttribute,SkinnedMesh,Skeleton,Vector3,MathUtils} from 'three'

const links=[
  // The left and right arcs meet in one uninterrupted bend. The first
  // ring on either bank seats in the retained lip of the lighter web dial.
  ['58+97',1.37,[
    [43.3,1359,254.7],[48.6,1355,254.3],[50.29,1346.52,255.58],[49.66,1328.15,260.69],
    [45.89,1311.36,266.72],[37.8,1296.34,274.9],[25.87,1284.48,282.37],
    [8.54,1278.84,286.27],[.33,1276.65,287.87],[-7.91,1278.87,286.42],
    [-25.29,1284.56,282.84],[-37.34,1296.49,275.68],[-45.53,1311.61,267.79],
    [-49.4,1328.48,262.06],[-50.12,1346.93,257.27],[-48.6,1355,256.4],[-43,1359,255.8]
  ]],
  ['65',1.79,[[24.5,1283.6,282.83],[24.5,1194.52,284.97],[24.5,1105.35,287.1],[24.5,1035.8,288.77],
    [24.5,1031,288.77,.9],[24.5,1012,289,.9],[22.7,1003,288.6,.9]]],
  ['104',1.79,[[-23.91,1283.68,283.27],[-23.91,1206.69,285.13],[-23.91,1129.67,286.99],[-23.91,1068,288.44],
    [-23.91,1063,288.44,.9],[-23.91,1046,289,.9],[-25.7,1037,288.6,.9]]],
  ['126',2.15,[
    [.08,1323.6,266.4],[.08,1310.1,267.15],[.08,1297.72,273],[.07,1285.34,278.86],
    [.07,1279.16,281.78],[.07,1272.72,283.87],[.05,1231.77,284.24],[.03,1149.44,284.97],[0,1065.8,285.68]
  ]],
  ['140',2.22,[[0,1030,286.93],[0,999.01,287.8],[0,971.45,288.67],[0,950.03,289.35],
    [0,944,291,1],[0,921,297,1],[0,911,299.1,1]]]
]
const name='随身_背盘垂绳'
const seen=new WeakSet()
const tip=[['随身_watch',3558,3567],['随身_brass',906,912],['随身_eye',179,185]]

function liftTip(o,lo,hi) {
  const g=o.geometry
  if(seen.has(g))return
  const p=g.attributes.position.clone(),n=g.attributes.normal.clone()
  const tilt=13*Math.PI/180,c=Math.cos(tilt),s=Math.sin(tilt)
  // One rigid swing about the existing eye, preserving the glass,
  // socket and tassel as a unit. It clears the train at full stride.
  for(let i=lo;i<=hi;i++){
    const y=p.getY(i)-.953,z=p.getZ(i)-.289,a=n.getY(i),b=n.getZ(i)
    p.setXYZ(i,p.getX(i),.953+c*y+s*z,.289-s*y+c*z)
    n.setXYZ(i,n.getX(i),c*a+s*b,-s*a+c*b)
  }
  g.setAttribute('position',p)
  g.setAttribute('normal',n)
  seen.add(g)
}

export function suspendDial(scene) {
  if(!scene.getObjectByName('M_·_lantern')||scene.getObjectByName(name))return
  const bronze=scene.getObjectByName('随身_brass')
  const {bones,boneInverses}=bronze.skeleton
  const chest=bones.findIndex(o=>o.name==='M_·_chest')
  const fall=bones.indexOf(bones[chest],chest+1)
  if(chest!==2||fall!==67||tip.some(([id,a,b])=>{
    const o=scene.getObjectByName(id),p=o?.geometry.attributes.position
    if(!p||p.count<=b)return true
    for(let i=a;i<=b;i++){
      if(Math.abs(p.getX(i))>.011||p.getZ(i)<.28||p.getZ(i)>.326||p.getY(i)<.86||p.getY(i)>.96)return true
    }
    return false
  }))return
  for(const [id,a,b]of tip)liftTip(scene.getObjectByName(id),a,b)
  const rgb=new Vector3().fromBufferAttribute(bronze.geometry.attributes.color,800)
  const positions=[],normals=[],colours=[],indices=[],weights=[],triangles=[],paths=[]
  const sides=8
  for(const [source,radius,path]of links){
    const line=path.map(([x,y,z])=>new Vector3(x,y,z).multiplyScalar(.001))
    const start=positions.length/3,first=triangles.length/3
    for(let k=0;k<line.length;k++){
      const p=line[k]
      const tangent=line[Math.min(k+1,line.length-1)].clone().sub(line[Math.max(0,k-1)]).normalize()
      const u=new Vector3(0,0,1).projectOnPlane(tangent).normalize()
      const v=new Vector3().crossVectors(tangent,u)
      for(let i=0;i<sides;i++){
        const phi=i*2*Math.PI/sides
        const n=u.clone().multiplyScalar(Math.cos(phi)).addScaledVector(v,Math.sin(phi))
        const point=p.clone().addScaledVector(n,.001*(path[k][3]??radius))
        const w=MathUtils.smoothstep(point.y,.48,1.52)
        positions.push(point.x,point.y,point.z)
        normals.push(n.x,n.y,n.z)
        colours.push(rgb.x,rgb.y,rgb.z)
        indices.push(chest,fall,0,0)
        weights.push(w,1-w,0,0)
        const a=start+k*sides+i,b=start+k*sides+(i+1)%sides
        if(k)triangles.push(a-sides,b-sides,b,a-sides,b,a)
      }
    }
    const end=positions.length/3-sides
    for(let i=1;i<sides-1;i++)triangles.push(start,start+i+1,start+i,end,end+i,end+i+1)
    paths.push({source,start,end:end+sides,first,count:triangles.length/3-first})
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(positions,3))
  g.setAttribute('normal',new Float32BufferAttribute(normals,3))
  g.setAttribute('color',new Float32BufferAttribute(colours,3))
  g.setAttribute('skinIndex',new Uint16BufferAttribute(indices,4))
  g.setAttribute('skinWeight',new Float32BufferAttribute(weights,4))
  g.setIndex(triangles)
  const cord=new SkinnedMesh(g,bronze.material)
  cord.name=name
  cord.userData.paths=paths
  cord.frustumCulled=false
  cord.castShadow=bronze.castShadow
  cord.receiveShadow=bronze.receiveShadow
  // Share the authored chest and the live fall inverse, without entering
  // the transfer of the original garment weights a second time.
  cord.bind(new Skeleton(bones,boneInverses.slice()),bronze.bindMatrix)
  bronze.parent.add(cord)
  return cord
}
