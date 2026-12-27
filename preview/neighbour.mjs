/** Partition static triangles by their real bounds on the decode worker.
 * No camera data is used while grouping, and the complete city casts onto
 * the shadow atlas before its first visibility selection. */
export function quarter(tile) {
  const {desc,ix,position:a}=tile
  if(desc.motion.kind!=='wall'||desc.glass||ix.length<3600)return
  const cell=desc.name.startsWith('wall -')?4.2:1.63
  const step=1/(3*cell),count=ix.length/3
  const group=new Map(),sum=[],list=new Uint32Array(count)
  // Keep long continuous beams in a separate bank. They must not expand
  // an entire shelf's bounds to the length of a bridge.
  for(let i=0,k=0;i<ix.length;i+=3,k++){
    const p=ix[i]*3,q=ix[i+1]*3,r=ix[i+2]*3
    const x=Math.floor((a[p]+a[q]+a[r])*step)
    const y=Math.floor((a[p+1]+a[q+1]+a[r+1])*step)
    const z=Math.floor((a[p+2]+a[q+2]+a[r+2])*step)
    const long=Math.max(Math.abs(a[p]-a[q]),Math.abs(a[p+1]-a[q+1]),Math.abs(a[p+2]-a[q+2]),
      Math.abs(a[p]-a[r]),Math.abs(a[p+1]-a[r+1]),Math.abs(a[p+2]-a[r+2]))>cell
    const key=((x*512+y)*512+z)*2+Number(long)
    let g=group.get(key)
    if(g===undefined){g=group.size;group.set(key,g);sum.push(0)}
    list[k]=g
    sum[g]+=3
  }
  const slots=new Uint32Array(sum.length),pack=new Float32Array(sum.length*8)
  let j=0
  for(let i=0;i<sum.length;i++){
    const z=i*8
    pack[z]=pack[z+1]=pack[z+2]=Infinity
    pack[z+3]=pack[z+4]=pack[z+5]=-Infinity
    pack[z+6]=slots[i]=j
    pack[z+7]=j+=sum[i]
  }
  const order=new ix.constructor(ix.length)
  for(let i=0;i<count;i++) {
    const g=list[i],s=g*8
    let at=slots[g]
    for(let k=3*i;k<3*i+3;k++){
      const idx=ix[k],z=idx*3
      order[at++]=idx
      for(let d=0;d<3;d++){
        const v=a[z+d]
        if(v<pack[s+d])pack[s+d]=v
        if(v>pack[s+d+3])pack[s+d+3]=v
      }
    }
    slots[g]=at
  }
  tile.ix=order
  tile.pack=pack
}
