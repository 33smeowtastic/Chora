// One native dialog pauses the route. Changing pages never closes it or
// yields focus to the world. Closing always releases input immediately.
export function bindManual(guide,{openButton,closeButton,freeze,unfreeze,detent}){
  const strip=guide.querySelector('[role=tablist]')
  const tabs=[...strip.querySelectorAll('[role=tab]')]
  const pages=tabs.map(tab=>guide.querySelector('#'+tab.getAttribute('aria-controls')))
  // Opening the manual from Settings creates a native child dialog. The
  // parent already owns the pause, and must keep it until its own dismissal.
  const parent=openButton.closest('dialog')
  let current=0,outside=false,active=false
  function select(next){
    if(next===current)return
    const before=current
    current=next
    strip.style.setProperty('--slot',next)
    tabs[before].setAttribute('aria-selected','false')
    tabs[before].tabIndex=-1
    tabs[next].setAttribute('aria-selected','true')
    tabs[next].tabIndex=0
    tabs[next].focus({preventScroll:true})
    pages[before].inert=true
    pages[next].inert=false
    detent(1)
  }
  tabs.forEach((tab,i)=>tab.addEventListener('click',()=>select(i)))
  strip.addEventListener('keydown',event=>{
    if(event.isComposing||event.keyCode===229||event.altKey||event.ctrlKey||event.metaKey)return
    let next
    switch(event.key){
      case 'ArrowLeft': next=(current+tabs.length-1)%tabs.length;break
      case 'ArrowRight': next=(current+1)%tabs.length;break
      case 'Home': next=0;break
      case 'End': next=tabs.length-1;break
      default: return
    }
    event.preventDefault()
    select(next)
  })
  openButton.onclick=()=>{
    if(guide.open)return
    if(!parent?.open)freeze()
    active=true
    outside=false
    guide.inert=false
    guide.showModal()
    tabs[current].focus({preventScroll:true})
  }
  function release(){
    // A previous close event can arrive after a quick re-open.
    if(!active||guide.open)return
    active=false
    guide.inert=true
    if(parent?.open)openButton.focus({preventScroll:true})
    else unfreeze()
  }
  function close(){
    if(!guide.open)return
    guide.inert=true
    guide.close()
    release()
  }
  function backdrop(event){
    if(event.target!==guide)return false
    const r=guide.getBoundingClientRect()
    return event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom
  }
  guide.addEventListener('pointerdown',event=>{outside=backdrop(event)})
  guide.addEventListener('pointercancel',()=>{outside=false})
  guide.addEventListener('click',event=>{
    if(outside&&backdrop(event))close()
    outside=false
  })
  guide.addEventListener('close',release)
  guide.addEventListener('cancel',event=>{event.preventDefault();close()})
  closeButton.onclick=close
}
