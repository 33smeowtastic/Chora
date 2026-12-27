// Only the two proxy plank slabs, not the original landings, trusses,
// footings or rims. Run after the packed geometry patches and before cells.
const cuts={
  'wall 33632':[48772,79476,25534,4246248613],
  'wall 33568':[17542,27168,7133,173902701]
}

export function openPassages(tile){
  const cut=cuts[tile.desc.name]
  if(!cut)return 0
  const [count,length,face,expected]=cut,{ix,desc}=tile
  const start=face*3,end=start+36
  if(ix.length===length-36)return 0
  let signature=2166136261
  for(let i=start;i<end;i++)signature=Math.imul(signature^ix[i],16777619)
  if(desc.n!==count||ix.length!==length||(signature>>>0)!==expected)
    throw Error('Different packed bridge geometry '+desc.name)
  const keep=new ix.constructor(length-36)
  keep.set(ix.subarray(0,start))
  keep.set(ix.subarray(end),start)
  tile.ix=keep
  return 12
}
