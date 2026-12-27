// Keep the exact warped grid at the waterline. Far below it only a sliver
// intersects the window. Cull in *world* space, copying the original row
// spans so the two sides, alpha ordering, UVs and wave density are unchanged.
import * as T from 'three'

export function lakeWindow(surface){
  const g=surface.geometry,original=g.index.array,points=g.attributes.position
  const {widthSegments:cols,heightSegments:rows}=g.parameters
  const clipped=new original.constructor(original.length)
  const block=16,items=[],clip=new T.Frustum(),pv=new T.Matrix4()
  // Warp is monotone in both axes. Extrema are the two opposing corners,
  // with the shader's +/-66 mm displacement plus a generous guard band.
  const corner=(x,y)=>new T.Vector3().fromBufferAttribute(points,y*(cols+1)+x).add(surface.position)
  for(let y=0;y<rows;y+=block){
    const group=[]
    for(let x=0;x<cols;x+=block){
      const x1=Math.min(x+block,cols),y1=Math.min(y+block,rows)
      const bound=new T.Box3().setFromPoints([corner(x,y),corner(x1,y1)]).expandByScalar(.48)
      group.push({x,x1,bound,visible:true})
    }
    items.push({y,last:Math.min(rows,y+block),group})
  }
  // An inactive camera sees the complete index, including on takeover.
  g.setIndex(new T.BufferAttribute(clipped,1).setUsage(T.DynamicDrawUsage))
  clipped.set(original)
  let cropped=false
  return (camera,active)=>{
    if(!active&&!cropped)return
    if(active)clip.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    let changed=false
    for(const {group} of items)for(const box of group){
      const visible=!active||clip.intersectsBox(box.bound)
      if(visible!==box.visible){box.visible=visible;changed=true}
    }
    if(!changed)return
    let n=0
    for(const {y,last,group} of items){
      let start=-1,end
      const spans=[]
      for(const {x,x1,visible} of group){
        if(visible){if(start<0)start=x;end=x1}
        else if(start>=0){spans.push([start,end]);start=-1}
      }
      if(start>=0)spans.push([start,end])
      for(let j=y;j<last;j++)for(const [a,b] of spans){
        const row=j*cols
        clipped.set(original.subarray(6*(row+a),6*(row+b)),n)
        n+=6*(b-a)
      }
    }
    g.setDrawRange(0,n)
    g.index.clearUpdateRanges()
    if(n){g.index.addUpdateRange(0,n);g.index.needsUpdate=true}
    cropped=n!==original.length
  }
}
