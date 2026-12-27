/** Conservative visibility for the opaque, static wall packets.
 * The decode order and every vertex, index and full shadow remain intact.
 * Certify only exact, vertical masonry panels (two triangles, one shared
 * complete diagonal, four corners all bit-identical in the same packet).
 * Extract on worker after quarter, before silhouette. */
export function refine(tile,step=112){
  if(!tile.pack)return
  const {desc,ix,position:p}=tile
  tile.sieve=slivers(tile,step)
  if(desc.motion.kind!=='wall'||desc.glass||desc.motion.pivot.some(e=>e!==0)||desc.extent[0]<3||desc.extent[1]<1.5)return
  const masks=new Map(),panels=[]
  for(let j=0;j<ix.length;j+=3){
    const a=ix[j]*3,b=ix[j+1]*3,c=ix[j+2]*3,z=p[a+2]
    if(p[b+2]!==z||p[c+2]!==z)continue
    const x0=Math.min(p[a],p[b],p[c]),x1=Math.max(p[a],p[b],p[c])
    if(x1-x0<6)continue
    const y0=Math.min(p[a+1],p[b+1],p[c+1]),y1=Math.max(p[a+1],p[b+1],p[c+1])
    if(y1-y0<3||y0<-.5)continue
    let mask=0
    for(let k=j;k<j+3;k++){
      const w=ix[k]*3,x=p[w],y=p[w+1]
      if((x!==x0&&x!==x1)||(y!==y0&&y!==y1)){mask=0;break}
      mask|=1<<((x===x1?1:0)+(y===y1?2:0))
    }
    if(mask!==7&&mask!==11&&mask!==13&&mask!==14)continue
    const key=[z,x0,x1,y0,y1].join(',')
    const before=masks.get(key)||0,other=mask===7?14:mask===14?7:mask===11?13:11
    if(before&(1<<other))panels.push({z,x0,x1,y0,y1})
    masks.set(key,before|(1<<mask))
  }
  if(!panels.length)return
  // Choose one real face of each doubled party wall. Never merge panels.
  panels.sort((a,b)=>(b.x1-b.x0)*(b.y1-b.y0)-(a.x1-a.x0)*(a.y1-a.y0))
  tile.panels=panels.filter((r,i,list)=>!list.slice(0,i).some(m=>Math.abs(r.z-m.z)<.5&&Math.abs(r.x0-m.x0)<1&&Math.abs(r.y0-m.y0)<1))
}
// Split contiguous runs, retaining the exact existing triangle order.
const slivers=(t,count)=>{
 const {pack,position:v,ix}=t
 if(!pack)return
 let entries=0
 for(let k=0;k<pack.length;k+=8)entries+=Math.ceil((pack[k+7]-pack[k+6])/(3*count))
 if(entries*8===pack.length)return
 const out=new Float32Array(entries*8)
 for(let k=0,o=0;k<pack.length;k+=8){
  let start=pack[k+6],end=pack[k+7]
  if(end-start<=3*count){for(let j=0;j<8;j++)out[o+j]=pack[j+k];o+=8;continue}
  let stride=Math.ceil((end-start)/(3*Math.ceil((end-start)/(3*count))))*3
  for(let i=start;i<end;i+=stride,o+=8){
   let x=Infinity,y=x,z=x,X=-x,Y=X,Z=X
   const last=Math.min(i+stride,end)
   for(let j=i;j<last;j++){
    const l=ix[j]*3
    x=Math.min(x,v[l]);y=Math.min(y,v[l+1]);z=Math.min(z,v[l+2])
    X=Math.max(X,v[l]);Y=Math.max(Y,v[l+1]);Z=Math.max(Z,v[l+2])
   }
   out[o]=x;out[o+1]=y;out[o+2]=z;out[o+3]=X;out[o+4]=Y;out[o+5]=Z;out[o+6]=i;out[o+7]=last
  }
 }
 return out
}

/** A ray from eye p to any point q in the box crosses the wall at z
 * with x=(A*q.x+B*p.x)/(A+B), A=abs(p.z-z), B=abs(q.z-z).
 * For the left bound l, (q.x-l) + B*(p.x-l)/A must be positive.
 * Take the minimum ratio on the entire cached eye cube, and the
 * worst of both B extremes. Repeat for each wall edge. No depth
 * probes, screen samples, assumptions about filled holes, or LOD. */
export function guards(panels,c,shift,sweep,w,h,nearest=c.near,furthest=c.near){
 const p=c.position,v=c.matrixWorld.elements,dx=-v[8],dy=-v[9],dz=-v[10],out=[]
 const m=c.projectionMatrix.elements
 const pixel=.06/Math.min(w*m[0],h*m[5])
 for(const {z,x0,x1,y0,y1} of panels){
   const A=Math.abs(p.z-z)
   if(A<shift+1)continue
   const depth=dz*(z-p.z)+dx*((dx>0?x0:x1)-p.x)+dy*((dy>0?y0:y1)-p.y)
   const R=Math.sqrt(A*A+Math.max((x0-p.x)**2,(x1-p.x)**2)+Math.max((y0-p.y)**2,(y1-p.y)**2))
   // Exclude near-plane crossings for all allowed rotations of the eye.
   if(depth<furthest+shift+sweep*R+.03)continue
   const edge=.023+R*(1+R/(A-shift))*pixel
   const left=x0+edge,right=x1-edge,bottom=y0+edge,top=y1-edge
   if(right<=left||top<=bottom)continue
   const lower=x=>x/(A+(x>=0?shift:-shift))
   const l=lower(p.x-left-shift),r=lower(right-p.x-shift)
   const b=lower(p.y-bottom-shift),t=lower(top-p.y-shift)
   // Test wall clearance at the far stop and depth precision at the near stop.
   const precision=8e-7*(A+shift)/nearest
   out.push({left,right,bottom,top,l,r,b,t,z,front:p.z>z,precision})
 }
 return out
}
export function screened(cones,a,k,dist){
 for(let h=0;h<cones.length;h++){
  const o=cones[h],u=o.front?o.z-a[k+5]:a[k+2]-o.z
  // At least ~13 depth levels of separation on a 24-bit buffer.
  if(u<.05+o.precision*(dist+.5))continue
  const v=o.front?o.z-a[k+2]:a[k+5]-o.z
  if(a[k]-o.left+o.l*(o.l>0?u:v)>0&&o.right-a[k+3]+o.r*(o.r>0?u:v)>0&&
    a[k+1]-o.bottom+o.b*(o.b>0?u:v)>0&&o.top-a[k+4]+o.t*(o.t>0?u:v)>0)return true
 }
 return false
}
