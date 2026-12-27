// Keep the source order of the enamel, gilding and engraving. Only the
// actual graticule needs coverage expansion and may discard a fragment.
// The renderer sorts opaque draws by material id. Allocate five consecutive
// ids here before any other batches, including two ordinary brass runs.
// All five share the source buffers and the existing two shader programs.
import {shellRanges} from './culling.mjs'
import {splitGold} from './strips.mjs'
const inlay=new WeakMap()
export function faceRuns(doc,g,optical,part,hints){
  const first=optical.forPart(part,false,'support',false)
  const before=optical.forPart(part,false,'early-gold',true)
  const grid=optical.forPart(part,true)
  const after=optical.forPart(part,false,'late-gold',true)
  const last=optical.forPart(part,false,'movement',false)
  const materials=[first,before,grid,after,last]
  const leaf=doc.mats.map(m=>m.mode===17)
  const marker=g.attributes.finishIndex.array,ink=g.attributes.inkEdge.array
  function layout(index,start,count,tier){
    const active=hints?.[tier]
    if(active&&active[0]===start&&active[1]===count)return active[2]
    return splitGold(index.array,start,count,leaf,marker,ink)
  }
  inlay.set(g,layout)
  return materials
}
export function stageIndex(g,index,start=0,count=index.count,tier='source'){
  const passes=inlay.get(g)?.(index,start,count,tier)
  return {index,start,count,groups:shellRanges(g,tier,start,count,passes)}
}
export function selectIndex(g,slice){
  const {index,start,count,groups}=slice
  if(g.index!==index)g.setIndex(index)
  g.setDrawRange(start,count)
  if(groups){
    g.clearGroups()
    for(const [a,n,id,outward] of groups){
      g.addGroup(a,n,id)
      if(outward)g.groups.at(-1).exterior=true
    }
  }
}
