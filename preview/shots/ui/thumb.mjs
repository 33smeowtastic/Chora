import {park} from './stick.mjs'
// Small input state machine shared by the walking keys and a fixed stick.
// Capture only the movement finger. The other thumb can still steer the camera.
import {setCaption} from '../../bilingua.mjs'
const id=s=>document.getElementById(s)
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export function thumb({canWalk,lateral,begin,change,end}){
  const city=id('city'),field=id('world'),pad=id('walk-pad'),pace=id('pace')
  const stick=id('stick'),mode=id('stick-mode'),tray=id('tray')
  const zone=matchMedia('(pointer:coarse)')
  let active,fade,arrows=false,enabled=true,keyFocus=false
  try{enabled=localStorage.getItem('chora/stick')!=='0'}catch{}
  city.append(stick)
  function open(yes,delay=0){
    clearTimeout(fade)
    if(arrows!==yes){
      arrows=yes
      if(yes)pace.removeAttribute('data-stick-return')
      if(yes&&innerWidth<540&&city.hasAttribute('data-tray'))tools(false)
      city.toggleAttribute('data-arrows',yes)
      pace.setAttribute('aria-expanded',String(yes))
      pad.inert=!yes
    }
    if(delay&&yes)fade=setTimeout(()=>{
      if(keyFocus&&pad.matches(':focus-within')&&pad.querySelector(':focus-visible'))return
      open(false)
    },delay)
  }
  pad.inert=true
  const settings=()=>{
    mode.setAttribute('aria-checked',String(enabled))
    city.toggleAttribute('data-stick',enabled)
  }
  settings()
  mode.addEventListener('click',()=>{
    enabled=!enabled
    try{localStorage.setItem('chora/stick',+enabled)}catch{}
    reset();settings()
  })
  function tools(yes){
    city.toggleAttribute('data-tray',yes)
    tray.setAttribute('aria-expanded',String(yes))
    setCaption(tray,yes?'收起操作':'镜头与巡游',yes?'Collapse controls':'Camera and tour')
  }
  tools(false)
  tray.addEventListener('click',()=>{
    if(active&&innerWidth<540)return
    tools(!city.hasAttribute('data-tray'))
  })
  document.addEventListener('pointerdown',e=>{
    keyFocus=false
    if(!e.target.closest('#tray,#transport,#crossing')||e.target.closest('#walk-pad'))tools(false)
    if(!active&&!e.target.closest('#pace,#walk-pad'))open(false)
  },true)
  document.addEventListener('keydown',e=>{
    if(e.code!=='Escape'||e.defaultPrevented||document.querySelector('dialog[open]')||id('travel').dataset.popup)return
    if(!city.hasAttribute('data-tray')&&!arrows)return
    e.preventDefault();reset();field.focus({preventScroll:true})
  })
  document.addEventListener('keydown',e=>{if(e.key==='Tab')keyFocus=true},true)
  // Mobile Chrome may deliver focusin after the final touch release. Do
  // not clear the idle timer for that synthetic focus or reopen an inert pad.
  pad.addEventListener('focusin',()=>{if(keyFocus)open(true)})
  pad.addEventListener('focusout',e=>{if(arrows&&!pad.contains(e.relatedTarget)&&!active)open(true,790)})
  // Only suppress the click synthesized at the end of this control's drag.
  // A new contact must be able to open the arrows immediately.
  let dragged=false
  pace.addEventListener('transitionend',e=>{
    if(e.target===pace&&e.propertyName==='opacity')pace.removeAttribute('data-stick-return')
  })
  pace.addEventListener('click',e=>{
    if(e.detail&&dragged)return
    if(!canWalk())return
    open(!arrows,e.detail?3700:0)
    if(!e.detail&&arrows)id('forward').focus({preventScroll:true})
  })
  function start(e){
    const onKey=e.currentTarget===pace
    if(onKey&&!active)dragged=false
    // Until a drag has actually begun, a tap or the second finger of a
    // pinch belongs to the scene. Keep both canvas contacts registered.
    if(active?.owner===field&&!active.live&&!onKey&&e.pointerType==='touch'&&active.id!==e.pointerId){
      active=null
      return
    }
    if(e.button!==0||active||!enabled||!canWalk()||arrows||
       city.matches('[data-instrument],[data-workshop],.cleared')||
       (!onKey&&(e.pointerType!=='touch'||!e.isPrimary||e.clientX>innerWidth*.44||e.clientY<innerHeight*.49)))return
    const owner=e.currentTarget
    owner.setPointerCapture(e.pointerId)
    active={id:e.pointerId,owner,x:e.clientX,y:e.clientY,live:false,side:false}
    // Defer cancelling a tour until the finger crosses the dead zone.
    if(onKey)e.stopImmediatePropagation()
  }
  function move(e){
    if(active?.id!==e.pointerId)return
    e.stopImmediatePropagation()
    if(!canWalk()){finish();return}
    const a=active,x=e.clientX-a.x,y=e.clientY-a.y,len=Math.hypot(x,y)
    if(!a.live&&len<8)return
    if(!a.live){
      a.live=true;begin()
      pace.removeAttribute('data-stick-return')
      a.draw=park(stick,pad)
      city.setAttribute('data-thumbing','')
    }
    a.draw(x,y,len)
    // Hysteresis keeps a diagonal push from chattering at a turnout.
    a.side=lateral()&&Math.abs(x)>Math.abs(y)*(a.side?.79:1.1)
    const amount=lateral()?len:Math.abs(y)
    const axis=amount<7?'':a.side?(x<0?'left':'right'):(y<0?'up':'down')
    change(axis,clamp((amount-5)/36,0,1),amount>61)
  }
  function finish(e){
    const a=active
    if(!a||e&&e.pointerId!==a.id)return
    active=null
    if(a.live)pace.setAttribute('data-stick-return','')
    city.removeAttribute('data-thumbing')
    if(a.live){dragged=a.owner===pace;end()}
    if(e&&a.live&&a.owner===field)e.stopImmediatePropagation()
    if(a.owner.hasPointerCapture(a.id))a.owner.releasePointerCapture(a.id)
  }
  function reset(){finish();open(false);tools(false)}
  for(const el of [field,pace]){
    el.addEventListener('pointerdown',start,true)
    el.addEventListener('pointermove',move,true)
    for(const kind of ['pointercancel','pointerup','lostpointercapture'])el.addEventListener(kind,finish,true)
  }
  addEventListener('blur',reset)
  addEventListener('resize',reset)
  document.addEventListener('visibilitychange',reset)
  return {open,reset,showing:()=>arrows,using:()=>!!active,coarse:zone}
}
