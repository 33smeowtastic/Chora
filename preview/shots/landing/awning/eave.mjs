// Optional B1 worker study, after seatLantern(tile), before quarter(tile).
// No camera or clock input. World coordinates are [Blender X, Blender Z, -Blender Y].
function fore(t){
  const s=Math.sin(Math.PI*t)
  return [-3.946+2.98*t,3.434-.193*s,-4.083-.204*s]
}
const old=fore(.578),at=fore(.91)
// Only the steel collar follows the camber. The ring, drop and glass stay plumb.
function turn(t){
  const slope=-Math.PI*Math.cos(t*Math.PI)
  const d=Math.hypot(2.98,.193*slope,.204*slope)
  const x=2.98/d,y=.193*slope/d,z=.204*slope/d,q=1/(1+x)
  return [[x,-y,-z],[y,1-y*y*q,-y*z*q],[z,-y*z*q,1-z*z*q]]
}
const arch=[[.080,3.501],[.064,3.526],[.045,3.554],[.024,3.569],[0,3.573],
            [-.024,3.569],[-.045,3.554],[-.064,3.526],[-.080,3.501]]
const strap=(z,crown)=>[[ -.182,3.379],[.182,3.379],[.182,3.501],...crown,[-.182,3.501]]
  .map(([x,y])=>[-3.946+x,y,z])
export const eave={
  name:'wall 33628',
  bell:{faces:[142783,144085],vertices:[167768,169272],
        anchor:old,to:at,move:at.map((p,j)=>p-old[j]),station:.91,
        centre:[at[0],at[1]-.508,at[2]],light:[at[0],at[1]-.513,at[2]+.127]},
  collar:{faces:[142783,142863],vertices:[167768,167910],rotation:turn(.91)},
  vine:{faces:[144085,144499],vertices:[169272,169672],
        anchor:[-3.925,3.572,-3.975],to:[-3.946,3.483,-3.2],yaw:-90},
  stock:{centre:[-3.946,3.44,-3.18],size:[.36,.12,.76]},
  straps:[strap(-2.91,arch),strap(-3.4,[])],radius:.004,sides:8
}
const signature=a=>{
  let h=2166136261
  for(const x of new Uint8Array(a.buffer,a.byteOffset,a.byteLength))h=Math.imul(h^x,16777619)
  return h>>>0
}
const test=(v,k)=>{if(!v)throw Error('B1 eave: '+k)}
const widths={position:3,nrm:3,uv:2,lighting:4,properties:8}
function check(t){
  const {desc,ix,position}=t
  test(desc.n===256302&&desc.indices===619425&&desc.size===8885250&&
    !desc.glass&&desc.motion.kind==='wall'&&!desc.motion.pivot.some(Boolean)&&
    !t.pack&&!t.sieve&&!t.silhouette,'expected unpartitioned '+desc.name)
  const n=position.length/3
  test((n===desc.n&&ix.length===desc.indices)||(n===desc.n+24&&ix.length===desc.indices+36),'source count')
  for(const [name,k]of Object.entries(widths))test(t[name].length===n*k,name)
  for(const [part,iHash,pHash]of [[eave.bell,0x9231e9c1,0x90521a0b],[eave.vine,0xf23a9c8f,0x2b5684ec]]){
    const {faces:[a,b],vertices:[l,h]}=part
    test(signature(ix.subarray(a*3,b*3))===iHash&&signature(position.subarray(l*3,h*3))===pHash,
         'unexpected mesh at '+a)
    for(let j=0;j<ix.length;j++)if(ix[j]>=l&&ix[j]<h)test(j>=a*3&&j<b*3,'shared mesh at '+a)
  }
  return n
}
function buildStock(tile){
  // Cut from the existing oak stock. Normals, UV scale and winding follow
  // the adjoining rail. Brass uses the same material as the pendant trim.
  const p=[],n=[],uv=[],lit=[],mat=[],ix=[]
  function vertex(P,N,U,V,m,sample){
    const k=p.length/3
    p.push(...P);n.push(...N.map(v=>Math.round(127*v)));uv.push(Math.round(U),Math.round(V))
    mat.push(...tile.properties.subarray(m*8,m*8+8))
    lit.push(...tile.lighting.subarray(sample*4,sample*4+4))
    return k
  }
  const {centre:c,size:d}=eave.stock
  for(let k=85025;k<85049;k++){
    const j=k*3,a=tile.position,b=tile.nrm
    const side=[a[j+2]>-4?1:-1,a[j+1]>.21?1:-1,a[j]>-3?-1:1]
    const P=c.map((x,q)=>x+.5*d[q]*side[q])
    const N=[b[j+2]/127,b[j+1]/127,-b[j]/127]
    const U=48+(tile.uv[k*2]-48)*(N[1]?d[0]/.054:d[1]/.04158)
    const V=280+(tile.uv[k*2+1]-280)*(N[2]?d[0]/.054:d[2]/3.86)
    vertex(P,N,U,V,k,N[1]===1?165820:N[1]===-1?85033:167950)
  }
  for(let i=73421*3;i<73433*3;i++)ix.push(tile.ix[i]-85025)
  // Closed, mitered brass wire. A raised saddle follows the iron rib at
  // the inner end and the other strap follows the end buried in the oak.
  const {radius:r,sides:s}=eave
  for(const path of eave.straps){
    const count=path.length,base=p.length/3
    const dirs=path.map(([x,y],i)=>{
      const [u,v]=path[(i+1)%count],length=Math.hypot(u-x,v-y)
      return [(u-x)/length,(v-y)/length,length]
    })
    let along=0
    for(let i=0;i<count;i++){
      const [x,y,z]=path[i],[a,b]=dirs[(i+count-1)%count],[u,v,length]=dirs[i]
      const d=Math.hypot(a+u,b+v),nx=(b+v)/d,ny=-(a+u)/d,miter=nx*v-ny*u
      for(let h=0;h<s;h++){
        const angle=2*Math.PI*h/s,co=Math.cos(angle),si=Math.sin(angle)
        vertex([x+nx*co*r/miter,y+ny*co*r/miter,z+si*r],[nx*co,ny*co,si],
          48+along*438,280+angle*r*438,168490,167950)
        const A=base+i*s+h,B=base+i*s+(h+1)%s,C=base+((i+1)%count)*s+h,D=base+((i+1)%count)*s+(h+1)%s
        ix.push(A,C,B,B,C,D)
      }
      along+=length
    }
  }
  return {position:p,nrm:n,uv,lighting:lit,properties:mat,ix}
}

export function seatEave(tile){
  if(tile.desc.name!==eave.name)return false
  const count=check(tile),bracket=buildStock(tile),out={}
  for(const key of Object.keys(widths)){
    const src=tile[key]
    out[key]=new src.constructor(src.length+bracket[key].length)
    out[key].set(src);out[key].set(bracket[key],src.length)
  }
  const {ix}=tile
  out.ix=new ix.constructor(ix.length+bracket.ix.length)
  out.ix.set(ix)
  out.ix.set(bracket.ix.map(i=>count+i),ix.length)
  const {position:p,nrm:n}=out
  const {bell:b,vine:v}=eave
  for(let i=b.vertices[0];i<b.vertices[1];i++)for(let j=0;j<3;j++)p[i*3+j]+=b.move[j]
  for(let i=eave.collar.vertices[0]*3;i<eave.collar.vertices[1]*3;i+=3){
    for(const [j,r] of eave.collar.rotation.entries()){
      p[i+j]=b.to[j]+r.reduce((s,x,k)=>s+x*(tile.position[i+k]-b.anchor[k]),0)
      n[i+j]=Math.round(r.reduce((s,x,k)=>s+x*tile.nrm[i+k],0))
    }
  }
  for(let k=v.vertices[0]*3;k<v.vertices[1]*3;k+=3){
    const x=p[k]-v.anchor[0],y=p[k+1]-v.anchor[1],z=p[k+2]-v.anchor[2]
    p[k]=v.to[0]-z;p[k+1]=v.to[1]+y;p[k+2]=v.to[2]+x
    const nx=n[k]
    n[k]=-n[k+2];n[k+2]=nx
  }
  Object.assign(tile,out)
  return true
}
