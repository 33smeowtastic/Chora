// Keep full-resolution CPU views for inspection, tier generation and the
// depth prepass. Transfer unusually large immutable fields in small writes.
// Only the current WebGL context is used. Nothing is drawn in this pass.
import {GLBufferAttribute} from 'three'

const MiB=1024*1024
const yieldSlot=()=>new Promise(done=>globalThis.requestIdleCallback?
  requestIdleCallback(done,{timeout:29}):setTimeout(done,7))

export function residents(renderer){
  const gl=renderer?.getContext?.(),waiting=[],owned=[]
  const types=gl&&new Map([[Float32Array,gl.FLOAT],[Uint8Array,gl.UNSIGNED_BYTE],
    [Int16Array,gl.SHORT],[Uint16Array,gl.UNSIGNED_SHORT],[Uint32Array,gl.UNSIGNED_INT]])
  function stage(attribute,index=false){
    const data=attribute?.array
    if(!gl||attribute.isGLBufferAttribute||!data||data.byteLength<MiB||!types.has(data.constructor))return attribute
    const buffer=gl.createBuffer()
    if(!buffer)return attribute
    const resident=new GLBufferAttribute(buffer,types.get(data.constructor),attribute.itemSize,
      data.BYTES_PER_ELEMENT,attribute.count,attribute.normalized)
    resident.array=data
    waiting.push({index,buffer,data})
    owned.push(buffer)
    return resident
  }
  function pieces(fields){
    for(const g of fields){
      if(!g.boundingSphere)continue
      for(const [key,value] of Object.entries(g.attributes))g.setAttribute(key,stage(value))
      g.setIndex(stage(g.index,true))
    }
  }
  async function send(){
    while(waiting.length){
      const {index,buffer,data}=waiting.shift()
      const target=index?gl.ELEMENT_ARRAY_BUFFER:gl.ARRAY_BUFFER
      const binding=index?gl.ELEMENT_ARRAY_BUFFER_BINDING:gl.ARRAY_BUFFER_BINDING
      const count=MiB/data.BYTES_PER_ELEMENT
      for(let start=0;start<data.length;start+=count){
        await yieldSlot()
        if(gl.isContextLost())return
        // The index binding belongs to the renderer's current VAO. Restore
        // it within this synchronous section, before yielding to the game.
        const previous=gl.getParameter(binding)
        try{
          gl.bindBuffer(target,buffer)
          if(!start)gl.bufferData(target,data.byteLength,gl.STATIC_DRAW)
          gl.bufferSubData(target,start*data.BYTES_PER_ELEMENT,data,start,Math.min(count,data.length-start))
        }finally{gl.bindBuffer(target,previous)}
      }
    }
  }
  function dispose(){
    waiting.length=0
    for(const buffer of owned)gl.deleteBuffer(buffer)
    owned.length=0
  }
  return {stage,pieces,send,dispose}
}
