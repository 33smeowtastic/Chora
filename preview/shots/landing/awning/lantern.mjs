// B1 only, after packet/dressScarps and before quarter, refine and silhouette.
// Web metres use [Blender X, Blender Z, -Blender Y]. All ranges are half-open.
// the scene authoring tools: the low marker at the opposite end of this same rail.
export const fixture = {
  name:'wall 33628',
  lamp:{faces:[75613,76617], vertices:[87829,88976], from:[-1.52,1.30,-4], radius:.178},
  rail:{faces:[73421,73433], vertices:[85025,85049]},
  to:[-1.52,.31231,-4.365], radius:.0515,
  bracket:{root:[-1.52,.21,-4], length:.46, width:.054, height:.054*.77}
}

function check(ok,detail){
  if(!ok) throw Error('B1 landing marker: '+detail)
}
function signature(view){
  let n=2166136261
  for(const x of new Uint8Array(view.buffer,view.byteOffset,view.byteLength)) n=Math.imul(n^x,16777619)
  return n>>>0
}
const widths={position:3,nrm:3,uv:2,lighting:4,properties:8}
function checkTile(tile){
  const {desc,ix,position}=tile
  check(desc.n===256302 && desc.indices===619425 && desc.size===8885250 &&
    desc.motion.kind==='wall' && !desc.glass && !desc.motion.pivot.some(Boolean) &&
    !tile.pack && !tile.sieve && !tile.silhouette && ix.length===desc.indices,
    'expected original unpartitioned '+fixture.name)
  for(const [name,k] of Object.entries(widths)) check(tile[name].length===desc.n*k,name+' length')
  for(const [piece,indexHash,shapeHash] of [
    [fixture.lamp,0xb7622fd6,0x42ba0017], [fixture.rail,0xe9d9db2d,0xf245d3e5]
  ]){
    const {faces:[a,b],vertices:[l,h]}=piece
    check(signature(ix.subarray(a*3,b*3))===indexHash && signature(position.subarray(l*3,h*3))===shapeHash,
      'changed source mesh at face '+a)
  }
  const {faces:[a,b],vertices:[l,h]}=fixture.lamp
  for(let j=0;j<ix.length;j++) if(ix[j]>=l && ix[j]<h)
    check(j>=a*3 && j<b*3,'fixture now shares vertices with a neighbour')
}

// Keep every existing index. Copy the 24 loop vertices of the oak crossbar,
// rotate +90 degrees about Web Y, trim along its grain, and retain the two
// original end caps. No actor, time, screen direction or visibility input.
export function seatLantern(tile){
  if(tile.desc.name!==fixture.name)return false
  checkTile(tile)
  const {lamp,rail,to,radius,bracket:b}=fixture
  const {n}=tile.desc, [lo,hi]=lamp.vertices
  const [u,v]=rail.vertices, [a,z]=rail.faces
  const out={}
  for(const [key,k] of Object.entries(widths)){
    const source=tile[key]
    out[key]=new source.constructor((n+v-u)*k)
    out[key].set(source)
    out[key].set(source.subarray(k*u,k*v),n*k)
  }
  const {position:p,nrm,uv,lighting}=out
  for(let i=lo;i<hi;i++) for(let k=0;k<3;k++)
    p[i*3+k]=to[k]+(tile.position[i*3+k]-lamp.from[k])*(radius/lamp.radius)

  const [x,y,w]=b.root
  const lengthRatio=b.length/3.86
  for(let i=n;i<n+v-u;i++){
    const j=3*i, end=p[j]>-3
    p[j]=x+(p[j+2]>w?1:-1)*b.width*.5
    p[j+1]=y+(p[j+1]>y?1:-1)*b.height*.5
    p[j+2]=w-(end?b.length:0)
    const nx=nrm[j]
    nrm[j]=nrm[j+2]
    nrm[j+2]=-nx
    // Shorten only the longitudinal UV. Match the lighting at this end
    // of the board, rather than importing a 3.86 m gradient onto 46 cm.
    if(nx===0){
      if(!end) uv[i*2+1]=1970-Math.round((1970-280)*lengthRatio)
      if(!end){
        const start=i-(i-n)%4
        const partner=start+3-(i-start)
        for(let k=0;k<4;k++){
          const target=lighting[partner*4+k]
          lighting[i*4+k]=Math.round(target+(lighting[i*4+k]-target)*lengthRatio)
        }
      }
    }
  }
  const {ix}=tile
  out.ix=new ix.constructor(ix.length+(z-a)*3)
  out.ix.set(ix)
  for(let k=3*a;k<3*z;k++)out.ix[ix.length+k-3*a]=n+ix[k]-u
  // Keep desc.n, desc.indices and desc.size at the source values. The city
  // decoder and counters use the source packet size and the geometry delta.
  Object.assign(tile,out)
  return true
}
