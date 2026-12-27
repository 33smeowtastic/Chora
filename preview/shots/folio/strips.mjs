// The E4 graticule is real gold strip geometry. Recover each pair of edges
// directly from its two indexed triangles, without changing a single point
// or index. Values are signed half-widths in the native XY plane, encoded
// in units of 0.00475. The third component distinguishes opposite sides.
export function goldBands(doc,part){
  return part.spans.filter(s=>doc.parts[s[0]].name==='Azimuth • ecliptic • almucantars')
}
export function recoverInk(part,bands,xyz,ix){
  if(!bands.length)return false
  const edge=new Int8Array(3*part.n)
  function strip(a,b){
    const ia=3*a,ib=3*b
    for(let c=0;c<2;c++){
      const x=Math.round((xyz[ia+c]-xyz[ib+c])*(.5*127/.00475))
      if(Math.abs(x)>127)throw Error('Unexpected Folio graticule width')
      edge[ia+c]=x;edge[ib+c]=-x
    }
    edge[ia+2]=127;edge[ib+2]=-127
  }
  for(const [id,start,n,first,count] of bands){
    if(count%6)throw Error('Unexpected Folio graticule topology')
    for(let i=first;i<first+count;i+=6){
      if(ix[i]!==ix[i+3]||ix[i+2]!==ix[i+4])throw Error('Unexpected Folio edge pair')
      strip(ix[i],ix[i+5]);strip(ix[i+1],ix[i+2])
    }
  }
  return edge
}

export function splitGold(ix,start,count,leaf,marker,ink){
  const end=start+count
  let a=end,b=end,c=0,d=0
  for(let i=start;i<end;i+=3){
    const j=ix[i]
    if(!leaf[marker[j]])continue
    if(a>i)a=i
    d=i+3
    if(!ink[3*j+2])continue
    if(b>i)b=i
    c=i+3
  }
  // Future indices may interleave other strips, or contain no grid.
  // Let the original program handle the complete draw in that case.
  let ok=a<b&&b<c&&c<d
  for(let i=b;ok&&i<c;i++)if(!ink[3*ix[i]+2])ok=false
  const cuts=ok?[start,a,b,c,d,end]:[start,start,start,end,end,end]
  const groups=[]
  for(let i=0;i<5;i++)if(cuts[i]<cuts[i+1])groups.push([cuts[i],cuts[i+1]-cuts[i],i])
  return groups
}

export function workingPlates(doc){
  const leaf=doc.mats.map(m=>m.mode===17)
  const rows=[]
  for(const [i,part]of doc.pieces.entries()){
    const bands=goldBands(doc,part)
    if(!bands.length)continue
    const {position,material,index,indexBytes,n,k}=part
    rows.push({i,bands,position,material,index,indexBytes,n,k})
  }
  return {rows,leaf}
}
export function preparePlates(data,{rows,leaf},prepared){
  const packets=new Map()
  for(const part of rows){
    const {i,indexBytes,index,n,k,position,material,bands}=part
    const C=indexBytes===2?Uint16Array:Uint32Array
    const source=new C(data,index,k)
    const edge=recoverInk(part,bands,new Float32Array(data,position,3*n),source)
    const finish=new Uint16Array(data,material,n)
    const layout=(ix,a,b)=>[a,b,splitGold(ix,a,b,leaf,finish,edge)]
    const hints={source:layout(source,0,k)}
    const slice=prepared?.batches.find(row=>row[0]===i)
    if(slice){
      const [,near,far,ix]=slice
      if(near)hints.room=layout(ix,0,near)
      if(far)hints.street=layout(ix,near,far)
    }
    packets.set(i,{edge,hints})
  }
  return packets
}
