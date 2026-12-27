// The renderer submits work asynchronously. A query on the very next
// task can still drain outstanding uploads on ANGLE. Wait only for work
// submitted before this point, never for a later frame. No blocking waits.
export async function submitted(renderer){
  const gl=renderer.getContext?.()
  if(!gl?.fenceSync||gl.isContextLost())return
  const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  if(!fence)return
  try{
    gl.flush()
    const until=performance.now()+800
    do{
      await new Promise(next=>requestAnimationFrame(next))
      if(gl.isContextLost())return
      const result=gl.clientWaitSync(fence,0,0)
      if(result!==gl.TIMEOUT_EXPIRED)break
    }while(performance.now()<until)
  }finally{gl.deleteSync(fence)}
}
export async function reflect(renderer,materials){
  const programs=new Set()
  for(const m of materials){
    const props=renderer.properties?.get(m)
    if(props?.currentProgram)programs.add(props.currentProgram)
    for(const p of props?.programs?.values?.()??[])programs.add(p)
  }
  if(!programs.size)return false
  await submitted(renderer)
  const gl=renderer.getContext?.()
  // A material can be shared by normal and instanced meshes or switch
  // winding for an opaque run. Check every linked variant, in short slots.
  while(programs.size){
    if(gl?.isContextLost())return false
    let start=performance.now(),count=0
    for(const p of programs){
      if(!p.isReady||p.isReady()){
        p.getUniforms?.()
        p.getAttributes?.()
        programs.delete(p)
      }
      if(++count===1)start=performance.now()
      if(performance.now()-start>2.1||count>=14)break
    }
    if(programs.size)await new Promise(next=>requestAnimationFrame(next))
  }
  return true
}
