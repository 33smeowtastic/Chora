// Edges and cut directions on the original furniture. The glTF stores
// one longitudinal wood coordinate, but folds both transverse directions
// onto one axis. Reconstruct the missing cross-grain from each *flat*
// connected face, in metres. Never draw the triangulation as a seam.
const step=8/65535
export function joinery(root,T){
  const data=new WeakMap()
  root.traverse(o=>{
    if(!o.isMesh||!['wood','felt'].includes(o.material.userData.craft))return
    const g=o.geometry,{position:points,normal,uv}=g.attributes
    const ix=g.index?.array
    if(!ix||!points||!normal||!uv)throw Error('Missing board coordinates '+o.name)
    let attr=data.get(points)
    if(!attr){
      attr=new T.Uint16BufferAttribute(new Uint16Array(points.count*4),4,true)
      data.set(points,attr)
    }
    g.setAttribute('shopCut',attr)
    const up=new Map(),clusters=new Map()
    const find=x=>{
      if(!up.has(x))up.set(x,x)
      while(up.get(x)!==x)x=up.get(x)
      return x
    }
    for(let j=0;j<ix.length;j+=3){
      const a=find(ix[j]),b=find(ix[j+1]),c=find(ix[j+2])
      up.set(b,a);up.set(c,a)
    }
    for(let j=0;j<ix.length;j+=3){
      const key=find(ix[j])
      if(!clusters.has(key))clusters.set(key,[])
      clusters.get(key).push(j)
    }
    const read=i=>new T.Vector3().fromBufferAttribute(points,i)
    for(const faces of clusters.values()){
      const i=faces[0],a=ix[i],b=ix[i+1],c=ix[i+2]
      const n=new T.Vector3().fromBufferAttribute(normal,a)
      if(!faces.every(j=>n.dot(new T.Vector3().fromBufferAttribute(normal,ix[j]))>.9998))continue
      const x=read(a),u=read(b).sub(x),v=read(c).sub(x)
      const du=uv.getX(b)-uv.getX(a),dv=uv.getX(c)-uv.getX(a)
      const t=v.clone().cross(n).multiplyScalar(du).addScaledVector(n.clone().cross(u),dv)
      if(t.lengthSq()<1e-14)t.copy(u.lengthSq()>v.lengthSq()?u:v)
      t.normalize()
      const q=n.clone().cross(t).normalize()
      const range=new T.Box2(),offsets=new Map()
      for(const j of faces)for(let z=j;z<j+3;z++){
        const k=ix[z],w=read(k).sub(x)
        const d=new T.Vector2(t.dot(w),q.dot(w))
        range.expandByPoint(d)
        offsets.set(k,d)
      }
      for(const [k,d] of offsets){
        const a=[d.x-range.min.x,d.y-range.min.y,range.max.x-d.x,range.max.y-d.y]
        for(let n=0;n<4;n++)attr.array[k*4+n]=Math.min(65535,Math.round(a[n]/step))
      }
    }
  })
}
