// Ranges are measured in whole triangles of district-13, before the
// visibility split. Preserve the atlas, index bases and every outer face.
// Do not apply a stale range if a future asset re-indexes this wall.
export const seats=[
  ['tools',123379,123691,2327953103],
  ['boards',126709,126853,704320613],
  ['left',131557,131605,2380083990],
  ['right',131881,131929,645615570],
  ['bezel',136633,137025,375972520],
  ['counter',138133,140145,1157240337]
]
export function retireSeats(tile){
  const {desc,ix}=tile
  if(desc.name!=='wall 33818'||!ix)return 0
  const count=seats.reduce((s,[,a,b])=>s+b-a,0)
  // The shipping worker has already removed the 228-triangle waymark
  // (street/pier.mjs). All six housings lie after that retired disk.
  // Offline source inspections can also supply the intact packet.
  const trim=497832-ix.length
  if(trim===3*count||trim===3*count+684)return 0
  if(desc.n!==269855||(trim!==0&&trim!==684))throw Error('Unexpected orrery wall packet')
  for(const [name,a,b,signature] of seats) {
    let h=2166136261
    for(let j=a*3-trim;j<b*3-trim;j++)h=Math.imul(h^ix[j],16777619)
    if(h>>>0!==signature)throw Error('Unexpected wall fitting: '+name)
  }
  const dst=new ix.constructor(ix.length-count*3)
  let start=0,n=0
  for(const [,a,b] of seats){
    dst.set(ix.subarray(start,a*3-trim),n)
    n+=a*3-trim-start
    start=b*3-trim
  }
  dst.set(ix.subarray(start),n)
  tile.ix=dst
  return count
}
