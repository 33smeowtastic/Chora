// Exact runs of the seven replaced structures, recovered by district/match.py.
// Keep the cliff, both connecting galleries and all original vertex channels.
// Columns: source vertex count, post-passage index count, half-open span,
// FNV-1a of the complete post-passage index stream. The two 36-index passage
// cuts (at 21399 and 76602) follow these spans, so their starts do not shift.
const stock=new Map([
  ['wall 33566',[113463,322782,306573,306681,3178473413]],
  ['wall 33630',[77031,196170,181980,185916,4284966159]],
  ['wall 33568',[17542,27132,7866,9261,2547867236]],
  ['wall 33633',[399,702,231,681,2817573178]],
  ['wall 35680',[1846,3858,0,3816,2059859853]],
  ['wall 33632',[48772,79440,16665,75342,1251033432]],
  ['wall 33569',[133,225,63,66,1363520717]]
])

// Partial district reads must never expose a hole or a double facade.
export function completeWard(parts){
  const seen=new Set()
  for(const part of parts)for(const d of part.chunks)if(stock.has(d.name))seen.add(d.name)
  return seen.size===stock.size
}
export function retireWard(tile){
  const {desc,ix}=tile,spec=stock.get(desc.name)
  if(!spec)return
  const [n,length,start,end,stamp]=spec
  let signature=2166136261
  for(let j=0;j<ix.length;j++)signature=Math.imul(signature^ix[j],16777619)
  if(desc.n!==n||ix.length!==length||tile.pack||(signature>>>0)!==stamp)
    throw Error('20 号栈城旧模型索引不匹配 '+desc.name)
  const retained=new ix.constructor(length-(end-start))
  retained.set(ix.subarray(0,start))
  retained.set(ix.subarray(end),start)
  tile.ix=retained
}
