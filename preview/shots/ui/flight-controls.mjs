import {setCaption} from '../../bilingua.mjs'
import {directionPad} from './flight-pad.mjs'

const sheet=document.createElement('link')
sheet.rel='stylesheet'
sheet.href=new URL('./flight-controls.css',import.meta.url).href
document.head.append(sheet)

const id=key=>document.getElementById(key)
const arrows={ArrowUp:'KeyW',ArrowLeft:'KeyA',ArrowDown:'KeyS',ArrowRight:'KeyD',Space:'KeyE'}

export function flightControls({rig,phase}){
  const city=id('city'),field=id('world'),root=id('airborne'),pad=id('compass-pad')
  const altitude=id('altitude'),extras=root.querySelector('.homeward')
  const buttons=[...root.querySelectorAll('[data-key]')]
  const fly=new Set([...pad.querySelectorAll('button')].map(b=>b.dataset.key))
  function toggle(name,controls){
    const b=document.createElement('button')
    b.type='button'
    b.className='flight-'+name
    b.setAttribute('aria-controls',controls)
    b.setAttribute('aria-expanded','false')
    return b
  }
  const pace=toggle('pace','compass-pad'),tray=toggle('tray','aerial rejoin')
  setCaption(pace,'飞行方向','Flight direction')
  tray.append(document.querySelector('#tray svg').cloneNode(true))
  root.prepend(pace)
  root.append(tray)
  const allowed=()=>rig.flying&&phase()==='street'&&!root.hidden&&!root.inert&&
    !city.matches('.cleared,[inert],[data-workshop]')&&!id('travel').hasAttribute('data-popup')&&!document.querySelector('dialog[open]')
  function expand(yes){
    root.toggleAttribute('data-tools',yes)
    tray.setAttribute('aria-expanded',String(yes))
    setCaption(tray,yes?'收起操作':'俯瞰与归队',yes?'Collapse controls':'City view and rejoin')
    extras.inert=!yes
  }
  expand(false)
  tray.onclick=()=>{if(allowed())expand(extras.inert)}
  document.addEventListener('pointerdown',e=>{
    if(!extras.inert&&!tray.contains(e.target)&&!extras.contains(e.target))expand(false)
  },true)

  // Physical keys remain journey's responsibility. These sets track manual
  // contacts only. In particular, a stick can never generate ascend/descend.
  const contacts=new Map(),directions=new Set(),focused=new Set(),physical=new Map()
  const controls=directionPad({
    root,pad,pace,allowed,
    canJoin:()=>contacts.size>0,
    press:key=>{if(!directions.has(key)){directions.add(key);signal(key)}},
    release:key=>{directions.delete(key);signal(key)}
  })
  function feedback(){
    const lit=new Set([...physical.values(),...focused])
    controls.update(new Set([...lit].filter(key=>fly.has(key))))
    for(const b of altitude.children){
      const key=b.dataset.key
      b.toggleAttribute('data-held',lit.has(key)||rig.down.has(key))
    }
  }
  function signal(key){
    const down=directions.has(key)||focused.has(key)||[...contacts.values()].some(b=>b.dataset.key===key)
    if(down)rig.down.add(key)
    else rig.down.delete(key)
    if(allowed())feedback()
  }
  function lift(pointer){
    const b=contacts.get(pointer)
    if(!b)return
    contacts.delete(pointer)
    if(b.hasPointerCapture(pointer))b.releasePointerCapture(pointer)
    signal(b.dataset.key)
  }
  for(const b of altitude.children){
    b.addEventListener('pointerdown',e=>{
      if(e.button!==0||!allowed())return
      b.setPointerCapture(e.pointerId)
      contacts.set(e.pointerId,b)
      signal(b.dataset.key)
    })
    for(const event of ['pointerup','pointercancel','lostpointercapture']){
      b.addEventListener(event,e=>lift(e.pointerId))
    }
  }
  for(const b of buttons){
    const key=b.dataset.key
    const unpress=()=>{if(focused.delete(key))signal(key)}
    b.addEventListener('keydown',e=>{
      if(e.isComposing||e.keyCode===229||![' ','Enter'].includes(e.key)||!allowed())return
      e.preventDefault()
      if(!e.repeat){focused.add(key);signal(key)}
    })
    b.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter')unpress()})
    b.addEventListener('blur',unpress)
  }
  // Native activation on a focused button must not double as Space to climb.
  root.addEventListener('keydown',e=>{if(e.code==='Space')e.stopPropagation()})
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||e.keyCode===229||e.repeat||!allowed())return
    if(e.code==='Escape'&&!extras.inert){
      e.preventDefault()
      expand(false)
      field.focus({preventScroll:true})
      return
    }
    if(e.code==='Space'&&e.target.closest?.('button,a'))return
    const key=arrows[e.code]||e.code
    if(!fly.has(key)&&key!=='KeyE'&&key!=='KeyQ')return
    physical.set(e.code,key)
    feedback()
  })
  document.addEventListener('keyup',e=>{if(physical.delete(e.code))feedback()})
  function reset(){
    if(!contacts.size&&!physical.size&&!focused.size&&!directions.size&&extras.inert&&!rig.flying&&!root.hasAttribute('data-directions'))return
    physical.clear()
    for(const key of focused){focused.delete(key);signal(key)}
    for(const pointer of contacts.keys())lift(pointer)
    controls.reset()
    for(const b of altitude.children)b.removeAttribute('data-held')
    if(!extras.inert)expand(false)
  }
  window.addEventListener('blur',reset)
  window.addEventListener('resize',reset)
  document.addEventListener('visibilitychange',reset)
  return reset
}
