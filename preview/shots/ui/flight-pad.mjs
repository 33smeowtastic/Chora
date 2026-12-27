import {park} from './stick.mjs'
// Shared directional pad for the workshop and flight. Capture just the moving
// pointer, leaving camera drag, altitude and physical keys independent.
export function directionPad({root,pad,pace,allowed,press,release,tap,canJoin}){
  const city=document.getElementById('city')
  const field=document.getElementById('world')
  const stick=document.getElementById('stick')
  const mode=document.getElementById('stick-mode')
  const keys=[...pad.querySelectorAll('button[data-key]')]
  const key=b=>b.dataset.key.length===1?'Key'+b.dataset.key:b.dataset.key
  pace.append(document.querySelector('#pace svg').cloneNode(true))
  let active,shown=false,fade,keyboard=false,dragged=false
  const arrows=new Map()
  function pressedByTouch(code){
    for(const contact of arrows.values())if(contact.code===code)return true
    return false
  }
  function steer(contact,code,power=1){
    const previous=contact.code
    contact.code=code
    if(previous&&previous!==code&&!pressedByTouch(previous))release(previous)
    if(code&&(previous!==code||contact.power!==power))press(code,power)
    contact.power=power
  }
  function liftArrow(contact){
    arrows.delete(contact.id)
    steer(contact,'')
    if(contact.owner.hasPointerCapture(contact.id))contact.owner.releasePointerCapture(contact.id)
    if(!arrows.size)reveal(true,820)
  }
  function reveal(yes,delay=0){
    clearTimeout(fade)
    if(yes!==shown){
      shown=yes
      root.toggleAttribute('data-directions',yes)
      pace.setAttribute('aria-expanded',String(yes))
      pad.inert=!yes
    }
    if(yes&&delay)fade=setTimeout(()=>{
      if(!active&&!arrows.size&&!keyboard&&!pad.querySelector(':focus-visible'))reveal(false)
    },delay)
  }
  pad.inert=true
  pace.addEventListener('click',e=>{
    if(!allowed()||e.detail&&dragged)return
    reveal(true,e.detail?3700:0)
    if(!e.detail)keys[0].focus({preventScroll:true})
  })
  pad.addEventListener('focusin',()=>reveal(true))
  pad.addEventListener('focusout',e=>{
    if(shown&&!active&&!arrows.size&&!pad.contains(e.relatedTarget))reveal(true,760)
  })
  pad.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return
    e.preventDefault();e.stopPropagation()
    reset()
    pace.focus({preventScroll:true})
  })
  for(const b of keys){
    b.addEventListener('pointerdown',e=>{
      if(e.button!==0||active||!allowed())return
      b.setPointerCapture(e.pointerId)
      const contact={id:e.pointerId,owner:b}
      arrows.set(contact.id,contact)
      reveal(true)
      steer(contact,key(b))
    })
    if(tap)b.addEventListener('click',e=>{if(!e.detail&&allowed())tap(key(b))})
  }
  function start(e){
    if(!active&&e.currentTarget===pace)dragged=false
    // Until an actual throw, both contacts remain a pinch on the scene.
    if(active?.onField&&!active.live&&e.target===field&&e.pointerType==='touch'&&active.id!==e.pointerId){
      active=null
      return
    }
    if(active||arrows.size||e.button!==0||!allowed()||mode.getAttribute('aria-checked')!=='true')return
    const onField=e.target===field
    if(onField&&(e.pointerType!=='touch'||(!e.isPrimary&&!canJoin?.())||e.clientX>innerWidth*.44||e.clientY<innerHeight*.49))return
    const owner=onField?field:e.currentTarget
    owner.setPointerCapture(e.pointerId)
    active={owner,id:e.pointerId,x:e.clientX,y:e.clientY,onField,live:false,side:false}
    reveal(false)
    if(!onField)e.stopImmediatePropagation()
  }
  function move(e){
    const arrow=arrows.get(e.pointerId)
    if(!arrow&&active?.id!==e.pointerId)return
    e.stopImmediatePropagation()
    if(!allowed()){reset();return}
    if(arrow){
      const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('button[data-key]')
      steer(arrow,pad.contains(hit)?key(hit):'')
      return
    }
    const x=e.clientX-active.x,y=e.clientY-active.y,length=Math.hypot(x,y)
    if(!active.live){
      if(length<8)return
      active.live=true
      if(active.onField)field.dispatchEvent(new CustomEvent('chora:stick-claim',{detail:active.id}))
      active.draw=park(stick,pad)
      city.setAttribute('data-thumbing','')
      root.setAttribute('data-dragging','')
    }
    // Same throw, dead zone and diagonal hysteresis as the street joystick.
    active.draw(x,y,length)
    active.side=Math.abs(x)>Math.abs(y)*(active.side?.79:1.1)
    const code=length<7?'':active.side?(x<0?'KeyA':'KeyD'):(y<0?'KeyW':'KeyS')
    steer(active,code,Math.max(0,Math.min(1,(length-5)/36)))
  }
  function finish(e){
    const arrow=e&&arrows.get(e.pointerId)
    if(arrow){liftArrow(arrow);return}
    const a=active
    if(!a||e&&e.pointerId!==a.id)return
    if(e&&a.onField&&a.live)e.stopImmediatePropagation()
    steer(a,'')
    active=null
    if(a.owner.hasPointerCapture(a.id))a.owner.releasePointerCapture(a.id)
    if(a.live){
      city.removeAttribute('data-thumbing')
      root.removeAttribute('data-dragging')
      dragged=!a.onField
    }
  }
  function reset(){
    for(const contact of arrows.values())liftArrow(contact)
    finish()
    keyboard=false
    for(const b of keys)b.removeAttribute('data-pressed')
    reveal(false)
  }
  // Claim only the movement contact before #world's pinch recognizer can
  // register it as a zoom finger. Other contacts retain normal camera drag.
  const onField=handle=>event=>{if(event.target===field)handle(event)}
  city.addEventListener('pointerdown',onField(start),true)
  city.addEventListener('pointermove',onField(move),true)
  pace.addEventListener('pointerdown',start,true)
  for(const node of [pace,pad])node.addEventListener('pointermove',move,true)
  for(const event of ['pointerup','pointercancel','lostpointercapture']){
    city.addEventListener(event,onField(finish),true)
    for(const node of [pace,pad])node.addEventListener(event,finish,true)
  }
  document.addEventListener('pointerdown',e=>{
    if(shown&&!active&&!arrows.size&&!keyboard&&!pad.contains(e.target)&&!pace.contains(e.target))reveal(false)
  },true)
  window.addEventListener('blur',reset)
  window.addEventListener('resize',reset)
  document.addEventListener('visibilitychange',reset)
  return {
    reset,
    update(pressed){
      if(!shown&&!active&&!arrows.size&&!keyboard&&!pressed.size)return
      if(!allowed()){if(active||shown||keyboard||arrows.size)reset();return}
      const usingKeys=pressed.size>0
      if(keyboard!==usingKeys){
        keyboard=usingKeys
        if(!active&&!arrows.size)reveal(true,usingKeys?0:620)
      }
      if(!shown)return
      for(const b of keys){
        const code=key(b)
        b.toggleAttribute('data-pressed',pressed.has(code)||pressedByTouch(code))
      }
    }
  }
}
