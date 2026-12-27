// Surveyed against the actual worker after cliff tessellation, beds, passages
// and ward 20. Each run contains only the marked house, guild or service lane.
// Values: source vertex count, installed index count, full index signature,
// then the half-open spans in that order. In particular, the two islands in
// wall -40 preserve the intervening cliff and every added planting triangle.
const addresses=new Map([
  ['wall 33566',[113463,322674,2123685818,[[308610,320112]]]],
  ['wall 33567',[159,306,1355552682,[[141,288]]]],
  ['wall -40',[71444,214650,3717177623,[[169233,169611],[174897,190104]]]],
  ['wall 33502',[17471,47028,3892026628,[[40134,46035]]]],
  ['wall 33568',[17542,25737,2870165158,[[3153,7809],[9549,20004]]]],
  ['wall 33503',[52,96,1892022895,[[0,96]]]],
  ['wall 33633',[399,252,1475884890,[[0,231]]]],
  ['wall 33505',[13,21,1204783923,[[0,21]]]],
  ['wall 33632',[48772,20763,1018946608,[[2880,14490],[15105,16113]]]],
  ['wall 33569',[133,222,2288713635,[[0,180]]]],
  ['wall 33697',[511,882,1712071000,[[528,735]]]],
  ['wall 33696',[45173,71175,3990220514,[[38979,52254]]]],
  ['wall 33504',[3698,5592,628105573,[[879,4032]]]]
])

export function completeBanks(parts){
  const present=new Set()
  for(const part of parts)for(const tile of part.chunks){
    if(addresses.has(tile.name))present.add(tile.name)
  }
  return present.size===addresses.size
}

export function retireBanks(tile){
  const {desc,ix}=tile,spec=addresses.get(desc.name)
  if(!spec)return
  const [n,length,stamp,cuts]=spec
  let signature=2166136261
  for(let j=0;j<ix.length;j++)signature=Math.imul(signature^ix[j],16777619)
  if(tile.pack||desc.n!==n||ix.length!==length||(signature>>>0)!==stamp)
    throw Error('18、19、21 号栈城旧模型索引不匹配 '+desc.name)
  // Two small glass tiles retire in full. Keep even their empty index buffers
  // so the original vertex attributes, byte progress and delta accounting hold.
  const keep=new ix.constructor(length-cuts.reduce((sum,[a,b])=>sum+b-a,0))
  let src=0,dst=0
  for(const [a,b]of cuts){
    keep.set(ix.subarray(src,a),dst)
    dst+=a-src
    src=b
  }
  keep.set(ix.subarray(src),dst)
  tile.ix=keep
}
