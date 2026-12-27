// Keep the old basalt and its rooted gravel as a single continuous surface.
// The vertical compression meets the undisturbed cliff with unit derivative.
// Web Y is height. Blender witness and installer: district/skirt.py.
const streams=new Set(['wall -40','wall 33568','wall 33632'])
const fade=(x,a,b)=>{
  const s=Math.max(0,Math.min(1,(b-x)/(b-a)))
  return s*s*(3-2*s)
}
function above(x,y,z){
  // Same 19–22 bearing as the existing stair. Carry the small 19-side
  // abutment under its toe, then return to the original slope.
  const s=-.13188505*x+.99126502*z
  const t=Math.abs(.99126502*x+.13188505*z)
  const level=fade(Math.hypot(x,z),8.15,9.19)
  const foot=fade(t,1.07,2.32)*fade(s,11.65,13.42)*(1-fade(s,5.54,6.4))
  const h=Math.max(0,y-1.13-.44*Math.max(0,Math.min(5,s-7.73)))
  return y-(level+foot-level*foot)*h*h/(h+1.89)
}
function geology(a,k){
  // Original Cliff, Basalt, Peat, Lichen and four leaf tints. Neither
  // the sandstone landing nor the bronze posts share these signatures.
  const r=a[k],g=a[k+1],b=a[k+2]
  switch(a[k+7]){
    case 3:return r===104&&g===86&&b===71||r===60&&g===61&&b===68
    case 5:return r===93&&g===76&&b===42||r===100&&g===96&&b===67
    case 0:return r===78&&g===99&&b===37||r===140&&g===139&&b===49
    case 18:return r===186&&g===162&&b===71||r===146&&g===81&&b===28
    default:return false
  }
}
// On a long triangle the transformed normal at each end need not face the
// chord between them. Only correct the handful that would shade inside-out.
function alignFaces(p,n,ix,moving){
  const near=[]
  for(let i=0;i<ix.length;i+=3){
    if(moving[ix[i]]||moving[ix[i+1]]||moving[ix[i+2]])near.push(i)
  }
  for(let pass=0;pass<3;pass++){
    let changed=0
    for(const i of near){
      const a=3*ix[i],b=3*ix[i+1],c=3*ix[i+2]
      const u=p[b]-p[a],v=p[b+1]-p[a+1],w=p[b+2]-p[a+2]
      const x=p[c]-p[a],y=p[c+1]-p[a+1],z=p[c+2]-p[a+2]
      const X=v*z-w*y,Y=w*x-u*z,Z=u*y-v*x
      const size=Math.hypot(X,Y,Z)
      if(!size||X*(n[a]+n[b]+n[c])+Y*(n[a+1]+n[b+1]+n[c+1])+Z*(n[a+2]+n[b+2]+n[c+2])>12*size)continue
      for(let k=i;k<i+3;k++){
        const j=3*ix[k]
        if(!moving[ix[k]])continue
        const dot=(X*n[j]+Y*n[j+1]+Z*n[j+2])/size
        if(dot>=31)continue
        const d=(31-dot)/size
        const h=n[j]+X*d,r=n[j+1]+Y*d,s=n[j+2]+Z*d
        const scale=127/Math.hypot(h,r,s)
        n[j]=Math.round(h*scale);n[j+1]=Math.round(r*scale);n[j+2]=Math.round(s*scale)
        changed++
      }
    }
    if(!changed)break
  }
}
export function skirt(tile){
  const {desc,position:p,nrm:n,properties:q}=tile
  if(!streams.has(desc.name))return 0
  const moving=new Uint8Array(p.length/3)
  let count=0,bounds=desc.extent[1]
  for(let i=0,k=0;i<p.length;i+=3,k+=8){
    const y=p[i+1]
    if(y<=1.13||y>9.55||!geology(q,k))continue
    const x=p[i]-39.4,z=p[i+2]-2.5
    if(Math.abs(x)>9.2||z< -9.2||z>13.7)continue
    const h=Math.fround(above(x,y,z))
    if(h===y)continue
    p[i+1]=h
    // Inverse transpose of (x,F(x,y,z),z). Preserve the existing split
    // normals at ledges, moss and seams without allocating more geometry.
    const e=.0003
    const dx=above(x+e,y,z)-above(x-e,y,z)
    const dy=above(x,y+e,z)-above(x,y-e,z)
    const dz=above(x,y,z+e)-above(x,y,z-e)
    const u=n[i]*dy-n[i+1]*dx,v=n[i+1]*(e+e),w=n[i+2]*dy-n[i+1]*dz
    const scale=127/(Math.hypot(u,v,w)||1)
    n[i]=Math.round(u*scale);n[i+1]=Math.round(v*scale);n[i+2]=Math.round(w*scale)
    bounds=Math.max(bounds,Math.abs(h-desc.center[1]))
    moving[i/3]=1
    count++
  }
  if(count)alignFaces(p,n,tile.ix,moving)
  if(bounds>desc.extent[1])tile.desc={...desc,extent:[desc.extent[0],bounds,desc.extent[2]]}
  return count
}
