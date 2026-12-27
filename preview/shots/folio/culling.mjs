// Suppress the reverse face of a *proved* positive closed component only
// when its entire bounding ellipsoid is beyond the actual near plane.
// The original index order, front-side normals, and every open sheet stay
// intact. The reduced distant index and cut-through views stay two-sided.
import {rows,source,closeRows} from './exterior.mjs'

const registered=new WeakMap()
function outside(geometry,object,camera){
  const ball=geometry.boundingSphere
  if(!ball||!camera?.isPerspectiveCamera)return false
  const e=camera.matrixWorldInverse.elements,w=object.matrixWorld.elements
  const a=e[2],b=e[6],c=e[10],v=ball.center
  const x=a*w[0]+b*w[1]+c*w[2]
  const y=a*w[4]+b*w[5]+c*w[6]
  const z=a*w[8]+b*w[9]+c*w[10]
  const d=a*w[12]+b*w[13]+c*w[14]+e[14]+x*v.x+y*v.y+z*v.z
  return -d>camera.near+.002+ball.radius*Math.sqrt(x*x+y*y+z*z)
}

// Preserve graticule groups and, within each, retain the original material
// id and draw order. A material array also accepts repeated references.
export function shellRanges(g,tier,start,count,passes){
  const index=registered.get(g)
  if(index===undefined)return passes
  const current=passes||[[start,count,0]]
  const runs=(tier==='source'?rows:tier==='room'?closeRows:null)?.get(index)
  if(!runs)return current
  const groups=[]
  for(const [at,size,id]of current){
    const end=at+size
    let cursor=at
    for(let i=0;i<runs.length;i+=2){
      const from=Math.max(at,start+runs[i]*3),until=Math.min(end,start+runs[i+1]*3)
      if(from>=until)continue
      if(from>cursor)groups.push([cursor,from-cursor,id])
      groups.push([from,until-from,id,true])
      cursor=until
    }
    if(cursor<end)groups.push([cursor,end-cursor,id])
  }
  return groups
}
export function shellDraw(T,doc,index,mesh){
  if(doc.sha256!==source||(!rows.has(index)&&!closeRows.has(index)))return
  registered.set(mesh.geometry,index)
  if(!Array.isArray(mesh.material))mesh.material=[mesh.material]
  const before=mesh.onBeforeRender,after=mesh.onAfterRender
  const double=T.DoubleSide,front=T.FrontSide
  let restore=false
  mesh.onBeforeRender=function(renderer,scene,camera,geometry,material,group){
    before.apply(this,arguments)
    if(group?.exterior&&!scene?.overrideMaterial&&material?.side===double&&outside(geometry,this,camera)){
      // A custom, view-aligned normal in the same shader shades both
      // sides. Only affect rasterizer winding for this individual draw.
      material.side=front
      restore=true
    }
  }
  mesh.onAfterRender=function(renderer,scene,camera,geometry,material,group){
    if(restore){
      material.side=double
      restore=false
    }
    after.apply(this,arguments)
  }
}
