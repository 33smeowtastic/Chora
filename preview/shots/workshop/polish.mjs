// The glTF writer splits every face corner. Restore continuous shading on
// the turned shoulders, while leaving facets, lettering, wood and all hard
// steps of the original joinery alone. No additional render pass.
const turned=/双轴承与精密刻线|壁柜与独立悬灯|榫架与八抽|轴承箱与接头|主轴座与撑杆|机壳、手轮|桌宠光圈|双轴与上弦架|弧顶|铆合弓梁|送气套|双脚铸架|滑轨与嵌入|陶瓷机壳/
// Eight iron flutes used to continue behind the inner bronze return. From
// below their ends cut conspicuous dark notches into its underside. Slide
// the front 22 mm into the existing backing, then cope the end of each post
// to the actual 847 mm bore, 2 mm shy of the curved copper edge.
function fitBore(root){
  const o=root.getObjectByName('调速间_·_铆合弓梁与隔水窗_3')
  if(!o?.material.name.endsWith(' · 铸铁'))return
  const g=o.geometry,p=g.attributes.position
  for(const k of new Set(g.index.array)){
    const x=p.getX(k),h=p.getY(k),d=-p.getZ(k)
    if(Math.abs(x)<.321||Math.abs(x)>.727)continue
    if(Math.min(Math.abs(h-.6165),Math.abs(h-2.6755))>.0001)continue
    if(Math.min(Math.abs(d-.0435),Math.abs(d-.0765))>.0001)continue
    if(d<.05)p.setZ(k,-.0655)
    if(h>2.67)p.setY(k,1.865+Math.sqrt(.845*.845-x*x))
  }
  p.needsUpdate=true
}

export function polish(root){
  fitBore(root)
  const seen=new Set()
  let changed=0
  root.traverse(node=>{
    if(!node.isMesh||!turned.test(node.name+' '+node.parent.name))return
    const {position:p,normal:n}=node.geometry.attributes
    if(!p||!n||seen.has(n)||!n.isBufferAttribute||n.isInterleavedBufferAttribute)return
    seen.add(n)
    const original=n.array.slice(),P=p.array,N=n.array
    const heads=new Map(),links=new Int32Array(p.count)
    const hash=j=>(Math.round(P[j]*8192)*131072+Math.round(P[j+1]*8192))*131072+Math.round(P[j+2]*8192)
    for(let j=0;j<P.length;j+=3){
      const h=hash(j)
      links[j/3]=heads.get(h)??-1
      heads.set(h,j)
    }
    for(let j=0;j<P.length;j+=3){
      const a=original[j],b=original[j+1],c=original[j+2]
      let x=a,y=b,z=c
      for(let k=heads.get(hash(j));k!==-1;k=links[k/3]){
        if(k===j||Math.abs(P[k]-P[j])+Math.abs(P[k+1]-P[j+1])+Math.abs(P[k+2]-P[j+2])>.000008)continue
        const u=original[k],v=original[k+1],w=original[k+2],d=a*u+b*v+c*w
        if(d>.84&&d<.999999){x+=u;y+=v;z+=w}
      }
      if(x===a&&y===b&&z===c)continue
      const length=Math.hypot(x,y,z)
      N[j]=x/length;N[j+1]=y/length;N[j+2]=z/length
      changed++
    }
    n.needsUpdate=true
  })
  return changed
}
