// Model construction only. The city still owns the sole presentation clock,
// the canvas, the sound bus, all camera choices and every crossing decision.
import {makeApparition} from './hush-a.mjs'
self.onmessage=async({data})=>{
  try{
    const model=await makeApparition({matches:false}).bind(data)
    self.postMessage(model,[model.stream.buffer,model.motionTable.buffer])
  }catch(error){
    self.postMessage({error:String(error)})
  }
}
