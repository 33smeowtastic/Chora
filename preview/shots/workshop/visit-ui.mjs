import {roomPad} from './room-pad.mjs'
import {plugins} from './catalog.mjs'
import {setCaption,localizeAttr,label as describe} from '../../bilingua.mjs'
import {icon} from '../../brand/icons.mjs'
const bind=(el,name,cn,en,markup='')=>{
  el.innerHTML=markup
  setCaption(el,cn,en)
  if(name)el.setAttribute('aria-keyshortcuts',name)
  return el
}
export function visitorControls(visit){
  const {city}=visit
  const root=document.createElement('section')
  root.id='workshop-visitor'
  localizeAttr(root,'aria-label','骨汤工坊','Brothforge Workshop')
  root.hidden=true
  root.innerHTML=`
    <div class="room-heading">
      <h2></h2>
      <button class="room-return" type="button" aria-keyshortcuts="Escape">${icon('arrowLeft')}<span></span><kbd>Esc</kbd></button>
    </div>
    <div class="showroom">
      <button type="button" class="case-pace" aria-controls="case-directions" aria-expanded="false"></button>
      <div class="case-pad" id="case-directions" role="group">
        <span class="case-purpose" aria-hidden="true"></span>
      </div>
      <div class="case-toolbar">
        <div class="case-tools">
          <button class="case-eye" type="button"></button>
          <button class="case-peek" type="button" aria-haspopup="dialog" aria-keyshortcuts="E">
            <kbd>E</kbd><span></span>
          </button>
        </div>
        <div class="case-list" role="group"></div>
      </div>
    </div>`
  const el=s=>root.querySelector(s)
  describe(el('h2'),'骨汤工坊','Brothforge Workshop')
  describe(el('.room-return span'),'回到街上','Back to street')
  describe(el('.case-peek span'),'查看展品','Inspect')
  localizeAttr(el('.case-pad'),'aria-label','行走与转向','Walk and turn')
  localizeAttr(el('.case-list'),'aria-label','查看五件展品','Inspect a plugin')
  function button(container){
    const b=document.createElement('button');b.type='button'
    el(container).append(b);return b
  }
  for(const [key,shape,cn,en]of [['W','arrowUp','向前走','Walk forward'],['A','arrowLeft','向左转','Turn left'],['D','arrow','向右转','Turn right'],['S','arrowDown','往后走','Step back']]){
    const b=bind(button('.case-pad'),key,cn,en,icon(shape)+'<kbd>'+key+'</kbd>')
    b.dataset.key=key
  }
  const movement=roomPad(root,visit)
  const purpose=el('.case-purpose')
  const buttons=plugins.map(plugin=>{
    const b=bind(button('.case-list'),String(plugin.order),plugin.title,plugin.name,String(plugin.order).padStart(2,'0'))
    b.setAttribute('aria-haspopup','dialog')
    b.onclick=()=>visit.inspect(plugin)
    return b
  })
  const peek=el('.case-peek'),leave=el('.room-return'),view=el('.case-eye'),group=el('.showroom')
  peek.onclick=()=>visit.inspect(visit.aim())
  leave.onclick=()=>visit.leave()
  view.onclick=()=>visit.eye()
  city.append(root)
  let old=null
  return {
    reset:movement.reset,
    toggle(on){
      if(!on)movement.reset()
      root.hidden=!on
      city.toggleAttribute('data-workshop',on)
      city.querySelector('.chrome').inert=on||city.classList.contains('cleared')
    },
    update(mode,focus,pressed){
      if(root.dataset.phase!==mode){
        root.dataset.phase=mode
        // Keep a held movement pointer through the step into first person.
        group.hidden=!['look','free','forward'].includes(mode)
        el('.case-toolbar').inert=mode==='forward'
        leave.disabled=mode==='exit'
      }
      movement.update(pressed)
      const item=focus?.order
      if(old===mode+'-'+item)return
      peek.disabled=!focus
      old=mode+'-'+item
      const free=mode==='free'
      const face=free?'following':'eye'
      const label=free?['跟随','Follow']:['自由参观','Explore']
      describe(purpose,free?'行走':'转向',free?'Walk':'Turn')
      bind(view,'V',free?'回到玄灵身后':'自由参观',free?'Follow the traveller':'Explore on foot',
        icon(face)+'<kbd>V</kbd><span></span>')
      describe(view.lastElementChild,...label)
      buttons.forEach((b,i)=>b.toggleAttribute('data-facing',i+1===item))
      localizeAttr(peek,'aria-label',focus?'查看'+focus.title:'查看展品',focus?'Inspect '+focus.name:'Inspect')
      describe(peek.lastElementChild,focus?.title||'查看展品',focus?.name||'Inspect')
    }
  }
}
