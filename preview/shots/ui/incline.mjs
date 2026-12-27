import {Euler,Quaternion} from 'three'
import {label} from '../../bilingua.mjs'
const rad=Math.PI/180
const soft=n=>Math.tanh(Math.sign(n)*Math.max(0,Math.abs(n)-.013)*3.15)
// Unit vertical expressed in the device frame. Project it onto a pair
// of screen-aligned tangents at the user's resting attitude. Heading is
// deliberately ignored. Compass movement and angle wrapping cannot spin a view.
export function gravity(beta,gamma,angle=0){
  const b=beta*rad,g=gamma*rad,r=angle*rad
  const x=-Math.cos(b)*Math.sin(g),y=Math.sin(b)
  return [x*Math.cos(r)-y*Math.sin(r),y*Math.cos(r)+x*Math.sin(r),Math.cos(b)*Math.cos(g)]
}
export function rest([x,y,z]){
  const span=Math.hypot(y,z)
  if(span<.01)return ()=>[0,0]
  return ([a,b,c])=>[soft((a*span*span-x*(y*b+z*c))/span),soft((b*z-c*y)/span)]
}
export function incline({detent,calm}){
  const button=document.getElementById('motion-tilt')
  const sensor=globalThis.DeviceOrientationEvent,screen=window.screen.orientation
  if(!button||!sensor||!isSecureContext||!navigator.maxTouchPoints||
     !(matchMedia('(any-pointer:coarse)').matches||navigator.userAgentData?.mobile))return null
  button.hidden=false
  let enabled=false,offset=null,x=0,y=0,wantX=0,wantY=0,gate=-1,silence
  const turn=new Quaternion(),angle=new Euler(0,0,0,'YXZ')
  const clear=()=>{offset=null;wantX=wantY=0}
  const read=e=>{
    if(!enabled||!Number.isFinite(e.beta)||!Number.isFinite(e.gamma))return
    clearTimeout(silence)
    if(document.hidden||calm()){clear();return}
    const g=gravity(e.beta,e.gamma,screen?.angle??window.orientation??0)
    offset??=rest(g)
    ;[wantX,wantY]=offset(g)
  }
  function set(value){
    enabled=value
    button.setAttribute('aria-checked',String(enabled))
    clearTimeout(silence)
    clear()
    if(value)addEventListener('deviceorientation',read,{passive:true})
    else removeEventListener('deviceorientation',read)
    detent(value?1:0)
  }
  const title=button.querySelector('.duo')
  title.className='tilt-state'
  function message(cn,en){label(title,cn,en)}
  button.onclick=async()=>{
    if(button.disabled)return
    if(enabled){set(false);return}
    button.disabled=true
    try{
      if(typeof sensor.requestPermission==='function'&&await sensor.requestPermission()!=='granted'){
        message('未获授权 · 重试','Permission denied · Retry');return
      }
      message('倾斜环顾','Tilt view')
      set(true)
      silence=setTimeout(()=>{
        set(false)
        message('无感应信号 · 重试','No signal · Retry')
      },4000)
    }catch{set(false);message('未获授权 · 重试','Permission denied · Retry')}
    finally{button.disabled=false}
  }
  // Reduced motion always wins; no permission requests on page load.
  function reconcile(){
    const skip=calm()
    button.disabled=skip
    if(skip&&enabled)set(false)
    if(skip)message('倾斜环顾已暂停','Tilt view paused')
    else message('倾斜环顾','Tilt view')
  }
  reconcile()
  document.getElementById('control-calm').addEventListener('click',reconcile)
  document.getElementById('motion').addEventListener('click',reconcile)
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',reconcile)
  screen?.addEventListener('change',clear)
  window.addEventListener('orientationchange',clear)
  document.addEventListener('visibilitychange',clear)
  return (shot,dt,visible)=>{
    if(!enabled&&x===0&&y===0)return
    if(visible!==gate){gate=visible;clear()}
    if(calm()||!visible)wantX=wantY=0
    const decay=1-Math.exp(-Math.min(.09,dt)*6.8)
    x+=(wantX-x)*decay;y+=(wantY-y)*decay
    if(!wantX&&Math.abs(x)<.0001)x=0
    if(!wantY&&Math.abs(y)<.0001)y=0
    if(!x&&!y)return
    // New quaternion per shot. Never write a running offset back into
    // a route key, a free-look bookmark or the traveller's world transform.
    turn.setFromEuler(angle.set(-.92*y*rad,-1.34*x*rad,0,'YXZ'))
    shot.cam={...shot.cam,q:shot.cam.q.clone().multiply(turn)}
  }
}
