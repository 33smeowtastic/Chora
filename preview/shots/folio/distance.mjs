// One lens, one physical instrument. Both street and doorway lists occupy
// the same GPU index allocation. Entering the room only changes draw ranges.
// The unmodified E4 index is still selected for macro or high-density views.
import {selectIndex,stageIndex} from './inlay.mjs'
import {distancePacket,decodePacket} from './slices.mjs'
import {installCover} from './cover.mjs'
export async function distanceIndex(T,folder,options={}){
  const bundle=options.prepared||await distancePacket(folder,options)
  const {source,screenLimit,inspect,solids}=bundle
  return (table,city,upload=a=>a)=>{
    if(table.doc.sha256!==source)throw Error('Mismatched distance index')
    const prepared=bundle.batches?bundle:decodePacket(bundle,table.doc.pieces)
    const changes=[]
    for(const [index,n,m,list]of prepared.batches){
      const g=table.meshes[index].geometry,full=g.index
      if(full.array.constructor!==list.constructor||list.length!==n+m)throw Error('Folio range layout')
      const both=upload(new T.BufferAttribute(list,1),true)
      const original=stageIndex(g,full)
      const room=n?stageIndex(g,both,0,n,'room'):original
      const street=m?stageIndex(g,both,n,m,'street'):original
      changes.push({g,original,room,street})
    }
    const cover=installCover(T,table,city,changes,solids)
    let current='original'
    function set(tier){
      if(tier===current)return
      for(const change of changes)selectIndex(change.g,change[tier])
      current=tier
    }
    const local=new T.Vector3(),q=new T.Quaternion()
    const choose=(camera,centre,height)=>{
      // The 0.94 m ball encloses the table throughout a full orbit. Use the
      // closest depth and the outermost off-axis ray, even during a roll.
      local.copy(centre).sub(camera.position).applyQuaternion(q.copy(camera.quaternion).invert())
      if(-local.z+.94<camera.near)return
      const near=-local.z-.94,span=Math.hypot(local.x,local.y)+.94
      const density=near<=0?Infinity:Math.max(1080,height||0)*camera.projectionMatrix.elements[5]*
        .5*Math.hypot(1,span/near)/near
      if(density<screenLimit*(current==='street'?1:.94))set('street')
      else if(inspect&&density<inspect*(current==='original'?.94:1))set('room')
      else set('original')
      // At distance the plate occupies too little of the display to
      // justify a second traversal. Test actual pixels, not the LOD budget.
      if(!cover||current==='street'||-local.z<=.94)return false
      const pixels=(height||720)*.5*camera.projectionMatrix.elements[5]/-local.z
      return pixels>=240&&span<-local.z+1.88
    }
    choose.stage=()=>set(inspect?'room':'street')
    return choose
  }
}
