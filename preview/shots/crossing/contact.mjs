import * as T from 'three'
import {reflect} from '../ready.mjs'
import {first,returnIndex,lensTravel} from './speed.mjs'

// A shutter in metres along the active lift path, at 24 Hz. The measured
// samples are derivatives, not an auto-running clock. A stationary car
// leaves the spatial filter intact, with no travel blur.
export function sweep(shot){
  const t=shot?.liftTime,n=shot?.cue?.n
  if(!Number.isFinite(t)||!shot.onLift||shot.flying)return 0
  const last=lensTravel.length-1
  let a=shot.down?returnIndex:0,b=shot.down?last:returnIndex
  const sign=shot.down?-1:1
  if((t-lensTravel[a][0])*sign < -.09||(t-lensTravel[b][0])*sign > .09)return 0
  // The position in the published spline disambiguates repeated stops
  // at the same height. Interactive free views use the physical lift time.
  const sample=n-first
  if(Number.isFinite(sample)&&sample>=0&&sample<=last){
    const j=Math.min(last-1,Math.floor(sample)),u=sample-j
    const [t0,h0]=lensTravel[j],[t1,h1]=lensTravel[j+1]
    if(Math.abs(t-(t0+(t1-t0)*u))<.01)return h0+(h1-h0)*u
  }
  while(b-a>1){
    const j=(a+b)>>1
    if((t-lensTravel[j][0])*sign>0)a=j
    else b=j
  }
  const [t0,h0]=lensTravel[a],[t1,h1]=lensTravel[b]
  if(t0===t1)return 0
  const u=Math.min(1,Math.max(0,(t-t0)/(t1-t0)))
  return h0+(h1-h0)*u
}

// No offscreen city re-render. The lower scene's existing colour target
// is copied once for the actual lens pass only. The cylinder still writes
// its world depth and honours every nearer moving door, rider and fitting.
export function coupledLens(world,lens){
  const city={value:null},step={value:0},pane={value:new T.Vector2(0,3)}
  lens.material.uniforms={...lens.material.uniforms,submergedPlate:city,
    lakeStep:step,paneTravel:pane,contactStyle:{value:5}}
  const previous=lens.onBeforeRender
  let copies=0,prior=NaN
  lens.onBeforeRender=function(r,...args){
    previous.call(this,r,...args)
    const target=world.lens.negative
    if(!target||!world.u.registered.value||r.getRenderTarget()!==target)return
    allocate(target)
    r.copyFramebufferToTexture(city.value)
    copies++
  }
  function allocate({width,height}){
    if(city.value?.image.width===width&&city.value?.image.height===height)return
    city.value?.dispose()
    city.value=new T.FramebufferTexture(width,height)
    city.value.minFilter=city.value.magFilter=T.LinearFilter
  }
  // The fixed layout needs no live tree. Compile on boarding so the
  // first glass frame never has to wait for a late idle callback.
  let ready
  function prepare(){
    if(ready||!world.lens?.negative)return
    const r=world.renderer
    if(!r?.compile&&!r?.compileAsync)return
    const before=r.getRenderTarget(),target=world.lens.negative
    try{
      allocate(target)
      r.initTexture(city.value)
      r.setRenderTarget(target)
      const current=ready=r.compile?reflect(r,r.compile(lens,world.camera,world.scene))
        :r.compileAsync(lens,world.camera,world.scene)
      current.catch(()=>{if(ready===current)ready=null})
    }catch{ready=null}finally{r.setRenderTarget(before)}
  }
  function arm(shot){
    if(!world.u.registered.value){step.value=0;prior=NaN;return}
    const t=shot.liftTime
    const dt=shot.delta
    // Follow the *cabin*, not the eye or the timeline direction. When it
    // stops or reverses, gravity still drains the water already carried up.
    const glass=pane.value,y=shot.height
    if(Number.isFinite(y)){
      const seconds=Number.isFinite(dt)?Math.max(0,dt):0
      const rising=y>glass.x+.00001
      if(!Number.isFinite(prior)||y<28.4)glass.y=shot.down?3:0
      else if(rising)glass.y=Math.max(0,glass.y-seconds*2.6)
      else glass.y=Math.min(3,glass.y+seconds+.85*(glass.x-y))
      glass.x=y
    }
    // Scale for a manual stop or a partially reversed drive. Discard
    // jumps from scrubbing and do not weight by display refresh rate.
    const speed=Number.isFinite(prior)&&dt>0&&Math.abs(t-prior)<.34?
      Math.min(1,Math.abs(t-prior)/dt):1
    step.value=sweep(shot)*speed
    prior=t
  }
  function clear(){
    city.value?.dispose()
    city.value=null;ready=null
    step.value=0
    pane.value.set(0,3)
    prior=NaN
  }
  return {arm,clear,prepare,get copies(){return copies}}
}
