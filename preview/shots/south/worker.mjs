// One bed on the upper floor of ward 17. Coordinates in this worker are
// WebGL Y-up. Keep every timber, the two brackets, sill and trough intact.
// The nine original folded blades straddle two packets. Select all three
// corners in the trough's own axes before any visibility/LOD partition.
function blade(v,a,i){
  const j=i*3,z=v[j+1]
  if(z<.469||z>.873)return false
  const x=v[j]-24.5483,y=-v[j+2]-31.6907
  const u=-.19246*x-.98131*y,d=-.98131*x+.19246*y
  if(Math.abs(u)>1.329||d<.581||d>.862)return false
  const k=8*i,color=(a[k]<<16)|(a[k+1]<<8)|a[k+2]
  return color===0x4e6325||color===0x8c8b31||color===0xbaa247
}
// The pipe is already present in every optical section of the approved
// walk. Use its existing topology and normals instead of adding a strip
// that would be cut off while the camera is returning behind the party.
function jacket(v,k){
  const x=v[k]+8.592,y=-v[k+2]-54,z=v[k+1]-11.25
  if(Math.abs(x)>.09||z< -1.15||y< -6.87)return false
  const d=Math.hypot(Math.max(0,y),Math.max(0,z))-5.24
  return Math.abs(Math.hypot(x,d)-.086)<.003
}
function pipe(tile){
  const {ix,position:v,properties:a}=tile
  const chosen=new Map()
  for(let j=0;j<ix.length;j+=3){
    const i=ix[j],k=i*8
    if(a[k]!==74||a[k+1]!==62||a[k+2]!==57||a[k+7]!==6)continue
    if(!jacket(v,i*3)||!jacket(v,ix[j+1]*3)||!jacket(v,ix[j+2]*3))continue
    const cap=v[3*i+2]+v[3*ix[j+1]+2]+v[3*ix[j+2]+2]>-48.813*3
    chosen.set(i,cap).set(ix[j+1],cap).set(ix[j+2],cap)
  }
  // Brass collar starts at the last independent union. Preserve the
  // occlusion, light, UV, positions, index order and all emissive bytes.
  for(const [i,cap] of chosen){
    const k=8*i
    a[k]=cap?229:255
    a[k+1]=cap?170:229
    a[k+2]=cap?86:187
    a[k+4]=cap?194:6
    a[k+5]=cap?88:72
    a[k+7]=cap?10:11
  }
}
export function plantBeds(tile,desc=tile.desc){
  if(desc.motion.kind!=='wall'||desc.glass)return 0
  const c=desc.center,h=desc.extent
  if(Math.abs(c[0]+8.592)<h[0]+.092&&Math.abs(c[1]-13.36)<h[1]+3.3&&
      Math.abs(c[2]+53.25)<h[2]+6.15)pipe(tile)
  if(Math.abs(c[0]-23.84)>h[0]+.416||Math.abs(c[1]-.67)>h[1]+.21||
      Math.abs(c[2]+31.832)>h[2]+1.356)return 0
  const {ix,position:v,properties:a}=tile
  let cut=null
  for(let j=0;j<ix.length;j+=3){
    if(!blade(v,a,ix[j])||!blade(v,a,ix[j+1])||!blade(v,a,ix[j+2]))continue
    if(!cut)cut=[]
    cut.push(j)
  }
  if(!cut)return 0
  const next=new ix.constructor(ix.length-3*cut.length)
  let from=0,to=0
  for(const j of cut){
    next.set(ix.subarray(from,j),to)
    to+=j-from
    from=j+3
  }
  next.set(ix.subarray(from),to)
  tile.ix=next
  return cut.length
}
