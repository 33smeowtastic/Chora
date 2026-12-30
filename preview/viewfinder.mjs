/** On-canvas controls. The page keys still work when the camera selector
 * is closed. A wheel over a sheet scrolls the sheet, never the world. */
import {label,setCaption} from './bilingua.mjs'
import {flightControls} from './shots/ui/flight-controls.mjs'
const id=k=>document.getElementById(k)
const armed=(el,value)=>el.setAttribute('aria-pressed',String(value))
const opened=(el,value)=>el.setAttribute('aria-expanded',String(value))
const field=id('world')
const focus=()=>field.focus({preventScroll:true})
const closeup=[id('mode')]
const panes=[id('takes')]
const fit=element=>element.scrollIntoView({block:'nearest'})
export function shortcuts({rig,rail,aim,selectPath,recommended,pauseMenu,phase,scale,controls}){
  let open=-1
  const rows=which=>[...panes[which].querySelectorAll('button')]
  function close(){
    if(open<0)return
    opened(closeup[open],false)
    panes[open].hidden=true
    open=-1
    id('travel').removeAttribute('data-popup')
    id('transport').inert=id('airborne').inert=false
  }
  function show(i,keyboard=false){
    if(phase()!=='street')return
    if(open===i){close();focus();return}
    resetTouches()
    pauseMenu()
    close();open=i
    const p=panes[i]
    p.hidden=false
    opened(closeup[i],true)
    id('travel').dataset.popup=p.id
    if(matchMedia('(max-height:645px)').matches)id('transport').inert=id('airborne').inert=true
    const first=rows(i).find(x=>x.getAttribute('aria-pressed')==='true')??rows(i)[0]
    if(keyboard){first.focus({preventScroll:true});fit(first)}
    else p.scrollTop=0
  }
  closeup.forEach((b,i)=>{
    b.onclick=e=>show(i,e.detail===0)
    b.onkeydown=e=>{
      if(!e.isComposing&&e.keyCode!==229&&!e.defaultPrevented&&(e.key==='ArrowDown'||e.key==='ArrowUp')){
        e.preventDefault();show(i,true)
      }
    }
  })
  const actions=rows(0).filter(b=>b.dataset.take||b.dataset.shot)
  for(const b of actions){
    b.onclick=()=>{
      close();focus()
      if(b.dataset.take)aim(b.dataset.take)
      else recommended(b.dataset.shot)
    }
  }
  const entries=[],row=id('route-switch')
  const heading=document.createElement('div')
  label(heading,'分岔路','Route')
  heading.id='route-caption'
  row.replaceChildren(heading)
  for(const r of rail.routes){
    const group=document.createElement('div')
    group.className='segment'
    group.setAttribute('role','group')
    group.setAttribute('aria-labelledby',heading.id)
    for(const side of [false,true]){
      const b=document.createElement('button')
      b.type='button'
      b.dataset.routeChoice=r.id+'-'+(side?'inside':'main')
      label(b,side?'外廊':'主路',side?'Outer':'Main')
      setCaption(b,side?r.title:r.main)
      b.onclick=()=>{
        if(phase()!=='street'||rig.flying)return
        selectPath(r,side)
      }
      group.append(b)
      entries.push({b,r,side})
    }
    row.append(group)
  }
  function routes(){
    if(phase()!=='street'||rig.flying)return
    close()
    id('display').click()
    const current=entries.find(e=>e.r.enabled===e.side)
    current?.b.focus({preventScroll:true})
    if(current)fit(current.b)
  }
  function enable(){
    row.hidden=phase()!=='street'||rig.flying||id('city').hasAttribute('data-instrument')
  }
  id('display').addEventListener('click',enable)

  function mark(mode){
    if(mode!=='fly')clearFlight()
    for(const b of actions)if(b.dataset.take)armed(b,b.dataset.take===mode)
  }
  function route(d,change){
    for(const {b,r,side} of entries){
      const selected=(change?.r===r?change.side:r.enabled)===side
      if(b.getAttribute('aria-pressed')!==String(selected))armed(b,selected)
    }
  }
  document.addEventListener('pointerdown',e=>{
    if(open!==-1&&!e.target.closest('.switcher'))close()
  },true)
  document.addEventListener('keydown',e=>{
    if(open<0||e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||e.keyCode===229)return
    if(e.code==='Escape'){
      e.preventDefault();const b=closeup[open];close();b.focus({preventScroll:true});return
    }
    if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
      e.preventDefault()
      const list=rows(open)
      let at=list.indexOf(document.activeElement)
      at=e.key==='Home'?0:e.key==='End'?list.length-1:
        (at+(e.key==='ArrowDown'?1:-1)+list.length)%list.length
      list[at].focus({preventScroll:true});fit(list[at])
    }
  },true)
  document.addEventListener('focusin',e=>{
    if(open!==-1&&!e.target.closest('.switcher'))close()
  })
  const clearFlight=flightControls({rig,phase})
  matchMedia('(orientation:portrait)').addEventListener('change',resetTouches)
  id('rejoin').onclick=()=>{close();aim('return')}
  id('aerial').onclick=()=>{close();recommended('air')}
  id('scale').onclick=()=>{rig.magnify=0;focus()}
  id('city').addEventListener('wheel',e=>{
    if(e.metaKey||e.ctrlKey||!scale()||e.target.closest('.pop,dialog,#options,footer'))return
    e.preventDefault()
    const px=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1)
    rig.dial(Math.max(-.166,Math.min(.166,px*.00137)))
  },{passive:false})
  const touches=new Map()
  let previous=0
  function resetTouches(){
    clearFlight()
    if(touches.size)controls()
    touches.clear();previous=0
  }
  // A workshop or flight gesture that crossed the stick threshold owns
  // this contact. Other fingers still look around or hold an altitude key.
  field.addEventListener('chora:stick-claim',e=>{
    if(touches.delete(e.detail)){previous=0;controls()}
  })
  const separation=()=>{
    const [a,b]=[...touches.values()]
    return Math.hypot(a.x-b.x,a.y-b.y)
  }
  const take=e=>touches.set(e.pointerId,{id:e.pointerId,x:e.clientX,y:e.clientY})
  field.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch'||!scale())return
    take(e)
    if(touches.size<2)return
    field.setPointerCapture(e.pointerId)
    previous=separation();controls()
    e.stopImmediatePropagation()
  },true)
  field.addEventListener('pointermove',e=>{
    if(!touches.has(e.pointerId))return
    take(e)
    if(touches.size<2)return
    e.stopImmediatePropagation()
    if(!scale()){resetTouches();return}
    const dist=separation()
    if(Math.min(dist,previous)>8)rig.dial(Math.log(previous/dist))
    previous=dist
  },true)
  for(const k of ['pointerup','pointercancel','lostpointercapture']){
    field.addEventListener(k,e=>{
      if(!touches.delete(e.pointerId)||!touches.size)return
      e.stopImmediatePropagation()
      if(!scale()){resetTouches();return}
      if(touches.size===1)controls(touches.values().next().value)
      else previous=separation()
    },true)
  }
  return {close,points:routes,mark,route,resetTouches}
}
