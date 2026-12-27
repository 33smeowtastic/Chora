import {Vector3,Raycaster,Box3,Sphere} from 'three'
import {quarter} from '../../../neighbour.mjs'

// The city worker knows the original hill, balconies, galleries and roof.
// Register only the new static solids in the same metre grid. The inner
// guard encloses the swept volume of the iris, not the surrounding gallery.
export function installMeter(world,plant){
  if(!world.sectors?.air)return
  const hull=world.sectors.air
  function seal(ix,position){
    const box=new Box3()
    const v=new Vector3()
    for(let i=0;i<position.length;i+=3)box.expandByPoint(v.fromArray(position,i))
    const tile={ix,position,desc:{name:'engine',motion:{kind:'wall'},
        center:box.getCenter(v).toArray(),extent:box.getSize(v).multiplyScalar(.5).toArray()}}
    quarter(tile)
    hull.add(tile)
  }
  plant.updateWorldMatrix(true,true)
  for(const m of plant.children){
    if(!m.geometry||m.userData.streetMotion||m.userData.streetLight)continue
    const v=m.geometry.attributes.position.clone().applyMatrix4(m.matrixWorld)
    seal(m.geometry.index.array.slice(),v.array)
  }
  const xyz=[],index=[]
  for(let i=0;i<24;i++){
    const a=Math.PI*i/12,c=26.7+.922*Math.cos(a),s=-4.7+.922*Math.sin(a)
    xyz.push(c,9.917,s,c,12.331,s)
    const j=2*i,k=(j+2)%48
    index.push(j,k,k+1,j,k+1,j+1)
  }
  seal(new Uint16Array(index),new Float32Array(xyz))
  // Follow the actual visible surface. A small acceptance angle lets the
  // observer follow a moving spoke through the gaps on either side of it.
  const pick=new Raycaster(),reach=new Sphere(new Vector3(26.7,10.228,-4.7),3.026)
  // wetPlate moves opaque city meshes off layer 0. Only the plant is
  // queried, so include its fixed, moving and opaque surface layers.
  pick.layers.enableAll()
  const aim=new Vector3(),normal=new Vector3(),cross=new Vector3(),hit=[]
  world.engineDepth=(start,ray,max)=>{
    if(reach.distanceToPoint(start)>max)return max
    pick.set(start,ray)
    if(!pick.ray.intersectsSphere(reach))return max
    aim.copy(reach.center).sub(start)
    const axial=aim.dot(ray)
    if(axial<0)return max
    const skew=normal.copy(aim).addScaledVector(ray,-axial).length()
    if(skew>2.04+Math.max(0,axial)*.167)return max
    pick.far=max
    hit.length=0
    pick.intersectObject(plant,true,hit)
    if(hit.length)return hit[0].distance
    if(skew>0&&skew<.96+axial*.19){
      cross.copy(aim).normalize()
      pick.set(start,cross)
      pick.intersectObject(plant,true,hit)
      if(hit.length)return hit[0].distance*cross.dot(ray)
    }
    return max
  }
}

// The coarse slabs have been removed from the worker. Put the actual stair
// treads, braces, ladder rungs, cabin and window fittings in their place.
// Work on private vertices. The flight grid must never reorder draw indices.
export function registerWard(world,groups){
  const air=world.sectors?.air
  if(!air)return
  const box=new Box3(),zone=new Box3(),v=new Vector3()
  const nearby=[]
  for(const group of groups){
    group.updateWorldMatrix(true,true)
    group.traverse(o=>{
      if(!o.isMesh||!o.geometry?.index)return
      const g=o.geometry
      const position=g.attributes.position.clone().applyMatrix4(o.matrixWorld).array
      box.setFromArray(position)
      zone.union(box)
      const tile={ix:g.index.array.slice(),position,desc:{name:o.name,motion:{kind:'wall'},
        center:box.getCenter(v).toArray(),extent:box.getSize(v).multiplyScalar(.5).toArray()}}
      quarter(tile)
      air.add(tile)
      nearby.push(o)
      if(!('hoistClock' in o.userData))return
      // The carriage translates without rotation. Keep the
      // support frame and guide ropes still. Only its own cell travels.
      const cage=air.blocks.at(-1)
      const rest=o.position.y,base=position.slice(),cy=cage.centre.y
      zone.expandByScalar(4.44)
      o.userData.travelHull=y=>{
        const dy=y-rest
        for(let k=1;k<position.length;k+=3)position[k]=base[k]+dy
        cage.centre.y=cy+dy
        if(air.origin.distanceToSquared(cage.centre)<(air.reach+cage.radius+4.45)**2)air.reach=0
      }
    })
  }
  const core=world.engineDepth
  const pick=new Raycaster(),hits=[],up=new Vector3(0,1,0),right=new Vector3(),vertical=new Vector3()
  const ray=new Vector3(),end=new Vector3(),target=new Vector3()
  pick.layers.enableAll()
  function distance(start,heading,limit){
    hits.length=0
    pick.set(start,heading)
    pick.far=limit
    pick.intersectObjects(nearby,false,hits)
    return hits.length?hits[0].distance:limit
  }
  const frame=groups[0]
  frame.updateWorldMatrix(true,true)
  const lift=frame.children.find(o=>'hoistClock' in o.userData)
  if(lift)lift.getWorldPosition(target)
  world.engineDepth=(start,aim,max)=>{
    const depth=core?.(start,aim,max)??max
    if(zone.distanceToPoint(start)>=depth)return depth
    const object=distance(start,aim,depth)
    if(!lift||object<8||start.distanceToSquared(target)>106)return object
    // Aiming through a truss should not send the lens to the farthest
    // wall for every open cell. Prefer an actual cluster of nearby surfaces
    // inside the central field. Looking clear of them restores the long view.
    right.crossVectors(aim,up)
    if(right.lengthSq()<1e-7)return object
    right.normalize()
    vertical.crossVectors(right,aim).normalize()
    const depths=[]
    for(const [u,v] of [[-.083,0],[.083,0],[-.142,-.055],[.142,-.055],[-.142,.055],[.142,.055]]){
      ray.copy(aim).addScaledVector(right,u).addScaledVector(vertical,v).normalize()
      end.copy(start).addScaledVector(ray,8)
      const d=distance(start,ray,Math.min(8,world.sectors.test(start,end)))
      if(d<7.99)depths.push(d*ray.dot(aim))
    }
    if(depths.length<2)return object
    depths.sort((a,b)=>a-b)
    return Math.min(object,depths[depths.length>>1])
  }
}
