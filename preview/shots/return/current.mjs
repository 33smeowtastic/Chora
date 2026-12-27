import {smooth,crossing,hush} from './reprise.mjs'
import {yarn} from './field.mjs'
import {currents} from './optics.mjs'

// Survey of the approved crossing. Distance to the local displaced water
// is the independent variable until the visitor actually breaks through.
import {gaps,heights,after} from './survey.mjs'
const orientation=after[0].slice(3)
const mix=(a,b,t)=>a+(b-a)*t
function ease(a,b,x){
 const t=Math.min(1,Math.max(0,(x-a)/(b-a)))
 return t*t*t*(10+t*(6*t-15))
}
export function progress(gap){
 for(let i=1;i<gaps.length;i++){
  if(gap>=gaps[i])return 6506+i+Math.max(0,(gaps[i-1]-gap)/(gaps[i-1]-gaps[i]))
 }
 return crossing
}
function elevation(n){
 const x=Math.max(0,n-6507),i=Math.floor(x)
 return mix(heights[i],heights[i+1],x-i)
}
export const flow=n=>({flow:(n-hush)/24,alpha:ease(6507,6536,n)*(1-ease(6555,6571,n)),drop:.04*ease(6544,6559,n)})

export class Currents{
 constructor(root){this.root=root}
 prepare(){
  if(this.__strata||this.load!=null)return
  const start=()=>{
   this.load=null
   if(!this.__strata)currents({strata:true,preload:true},this,yarn)
  }
  this.load=window.requestIdleCallback?window.requestIdleCallback(start,{timeout:900}):setTimeout(start,120)
 }
 clear(){
  if(this.load!=null){
   if(window.cancelIdleCallback)window.cancelIdleCallback(this.load)
   else clearTimeout(this.load)
   this.load=null
  }
  for(const level of this.__strata?.levels??[])level.plate.close?.()
  this.__strata?.fast?.dispose()
  this.__strata?.canvas.remove()
  this.__strata=null
  this.reset()
 }
 reset(){
  this.anchor=null;this.pose=null
  if(this.__strata)this.__strata.canvas.hidden=true
 }
 approach(eye,cam,gap,read,push,dt){
  if(!cam?.q||gap>=gaps[0]||read<2){
   this.reset()
   return {ink:0,line:1}
  }
  // On a start already at the crest, give the last notice its full
  // reading time too. Releasing the ascent restores the text. The
  // pilot, heading, water and physical position stay live throughout.
  const n=Math.min(progress(gap),6507+Math.max(0,read-2)*17.2)
  if(!this.anchor){
   this.anchor={x:eye.x,z:eye.z,rotation:cam.q.clone().fromArray(orientation).multiply(cam.q.clone().invert())}
   this.pressing=push?1:0
  }
  const a=this.anchor
  this.pressing=Math.min(1,Math.max(0,this.pressing+(push?1:-1)*dt*5))
  this.pose={x:.12*Math.tanh((eye.x-a.x)/.12),z:.12*Math.tanh((eye.z-a.z)/.12),
   q:a.rotation.clone().multiply(cam.q).normalize()}
  this.paint(n)
  const active=smooth(0,1,this.pressing)
  return {ink:ease(6518,6547,n)*(.72+.28*active),line:1-active*smooth(6527,6544,n)}
 }
 paint(n){
  if(!this.pose||n>=6571){this.reset();return}
  const u=Math.max(0,n-hush),i=Math.floor(u),t=u-i
  const a=after[i],b=after[i+1]
  const {x,z,q}=this.pose
  const p=[mix(a[0],b[0],t)+x,elevation(n),mix(a[1],b[1],t)+z]
  const turn=q.clone().multiply(q.clone().fromArray(orientation).invert())
  const key=q.clone().fromArray(a,3).slerp(q.clone().fromArray(b,3),t)
  currents({n,p,q:turn.multiply(key).toArray(),mm:mix(a[2],b[2],t),strata:flow(n)},this,yarn)
 }
}
