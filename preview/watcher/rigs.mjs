// CPU calculations only. The city still owns the sole presentation clock,
// the canvas, the sound bus, all camera choices and every crossing decision.
import {makeApparition} from './hush-a.mjs'
self.onmessage=async({data})=>{
  try{
    const actor=makeApparition({matches:false})
    if(data==='stems'){
      const source=await actor.stems()
      self.postMessage(source,source.lanes.map(lane=>lane.buffer))
      return
    }
    const model=await actor.bind(data)
    self.postMessage(model,[model.stream.buffer,model.motionTable.buffer])
  }catch(error){
    self.postMessage({error:String(error)})
  }
}
