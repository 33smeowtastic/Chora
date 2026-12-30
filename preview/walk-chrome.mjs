// One clock, fed by the existing journey loop. No independent rendering.
export function visibilityClock(){
  let until=0,shown=true,moving=false,exploring=false
  return {
    reveal(now,ms=3450){shown=true;until=now+ms},
    step(now,travel,pinned){
      if(pinned){shown=true;until=now+3450}
      else if(moving&&!travel){shown=true;until=now+1830}
      else if(!moving&&travel)shown=false
      else if((exploring||travel)&&now>=until)shown=false
      moving=travel
      exploring=true
      return shown
    }
  }
}

export function walkChrome(city,tip){
  const clock=visibilityClock()
  const find=s=>city.querySelector(s)
  const group='.top,.lower-links,#display,#locator,#roam-tools,#scale,.inscription'
  const anchors=[...city.querySelectorAll(group)]
  const essential='#pace,#stick,#walk-pad,#airborne,#ride,#touch-return,#street-actions,#fork,#release,#restore,#view'
  const shownQuery='[aria-expanded="true"],[data-bfv-expanded]'
  const footer=find('[data-bfv-footer]')
  const picker=find('#takes')
  const operation=target=>!!target?.closest?.(group)
  const blocked=()=>city.inert||city.matches('.cleared,[data-workshop]')||!!document.querySelector('dialog[open]')
  let visible=true,pointer=false,consumed=null,coarseTip=false
  function show(value){
    if(visible===value&&city.dataset.hud)return
    visible=value
    for(const node of anchors)node.inert=!value
    city.dataset.hud=value?'shown':'quiet'
  }
  function wake(ms=3450){
    clock.reveal(performance.now(),ms)
    show(true)
  }
  const edge=(y,upper,lower)=>y<=upper||y>=innerHeight-lower
  window.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch'||blocked()||e.buttons)return
    const near=edge(e.clientY,99,112)||operation(e.target)
    if(near||pointer)wake()
    pointer=near
  },{passive:true})
  const leave=()=>{if(pointer)wake();pointer=false}
  window.addEventListener('blur',leave)
  document.addEventListener('pointerout',e=>{if(!e.relatedTarget)leave()})
  document.addEventListener('keydown',e=>{
    if(e.key==='Tab'&&!blocked())wake()
  },true)
  document.addEventListener('focusin',e=>{
    if(operation(e.target)&&!blocked())wake()
  })
  document.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch'||blocked()||!e.isPrimary)return
    pointer=false
    consumed=null
    if(e.target?.closest?.(essential))return
    const atEdge=edge(e.clientY,82,108)
    if(!coarseTip&&(atEdge||e.target===find('#world'))){
      coarseTip=true
      tip()
    }
    if(!atEdge)return
    if(!visible){
      consumed={id:e.pointerId,x:e.clientX,y:e.clientY,until:performance.now()+950}
      e.preventDefault();e.stopImmediatePropagation()
    }
    wake()
  },{capture:true,passive:false})
  for(const key of ['pointerup','pointercancel','click'])document.addEventListener(key,e=>{
    if(!consumed)return
    if(key==='click'){
      if(e.detail===0||performance.now()>consumed.until||
        Math.hypot(e.clientX-consumed.x,e.clientY-consumed.y)>34)return
      consumed=null
    }else if(e.pointerId!==consumed.id)return
    if(key==='pointercancel')consumed=null
    e.preventDefault();e.stopImmediatePropagation()
  },true)
  wake()
  return {
    wake,
    update(moving){
      if(city.classList.contains('cleared'))return
      const focus=operation(document.activeElement)
      const keep=pointer||focus||!picker.hidden||footer?.hasAttribute('data-bfv-expanded')||
        !!find('.top')?.querySelector(shownQuery)
      show(clock.step(performance.now(),!!moving,keep))
    }
  }
}
