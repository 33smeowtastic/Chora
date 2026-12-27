// The green wayfinding star and its rim share a tile with the arch and
// lantern. Excise the single intact disk, leaving the jamb and lamp in situ.
export function clearWaymark(tile){
  if(tile.desc.name!=='wall 33818')return 0
  const {ix}=tile,first=301230,end=301914
  let digest=2166136261
  for(let i=first;i<end;i++)digest=Math.imul(digest^ix[i],16777619)
  if(ix.length!==497832||(digest>>>0)!==3078983607)
    throw Error('Unexpected gallery pier casting')
  const next=new ix.constructor(ix.length-end+first)
  next.set(ix.subarray(0,first))
  next.set(ix.subarray(end),first)
  tile.ix=next
  return (end-first)/3
}
