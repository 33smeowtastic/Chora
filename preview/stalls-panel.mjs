// Both the room and the lightweight directory use real anchors. Modified
// clicks, browser history and the native mobile video controls stay intact.
import {marketStalls,atelier} from './stalls-catalog.mjs'
import {caption,setCaption} from './bilingua.mjs'
import {windowPlacement} from './shots/ui/side.mjs'
import {guide} from './shots/workshop/catalog.mjs'
import {screening} from './shots/catalog/screening.mjs'

const $=id=>document.getElementById(id)
function tag(name,cls,parent){
  const node=document.createElement(name)
  if(cls)node.className=cls
  if(parent)parent.append(node)
  return node
}
function heading(title,item){
  title.replaceChildren()
  const en=item.english||item.name
  title.setAttribute('aria-label',caption(item.title,en))
  if(document.documentElement.lang!=='en'){title.textContent=item.title;return}
  const word=tag('span','shop-word',title)
  word.lang='en'
  const parts=en.replace(/([a-z])([A-Z])/g,'$1 $2').toUpperCase().split(' ')
  parts.forEach((part,i)=>{
    if(i)word.append(en.includes(' ')?' ':tag('wbr'))
    word.append(document.createTextNode(part))
  })
}
function framework(camera,film){
  const panel=$('shop'),title=$('shop-name'),body=$('intro'),note=$('shop-note')
  const actions=panel.querySelector('.shop-actions'),go=$('enter'),front=$('open-shop')
  const address=tag('span','street',$('address'))
  const number=tag('span','leaf-no',$('address'))
  const pin=tag('section','proof',panel)
  pin.setAttribute('aria-labelledby','shop-name')
  const row=tag('div','project-name',pin)
  row.append(title)
  title.tabIndex=-1
  const figure=tag('figure','inventory',pin)
  const movie=screening(panel,figure,film)
  const text=tag('div','impression',pin)
  text.append(body,note)
  const repo=tag('a')
  repo.id='repository'
  repo.target='_blank'
  repo.rel='noopener noreferrer'
  actions.prepend(repo)
  panel.append(actions)
  const city=$('city')
  panel.dataset.layout=city?(city.dataset.layout==='folio'?'folio':'rail'):'directory'
  let current,door,select,room
  function place(){
    if(!door)return
    // The star table faces its own gravity. Street sign bounds would put
    // the card on the wrong side of its inspection shot.
    const {side,space}=door===atelier?{side:'right',space:1}:windowPlacement(camera?.(),door)
    panel.dataset.side=side
    panel.style.setProperty('--frontage',(space*100).toFixed(3)+'vw')
  }
  if(city)window.addEventListener('resize',()=>{
    if(door&&panel.open)requestAnimationFrame(place)
  })
  function ends(){
    const scroll=pin.scrollHeight>pin.clientHeight+1
    pin.tabIndex=scroll?0:-1
    pin.toggleAttribute('data-more',scroll&&pin.scrollTop+pin.clientHeight<pin.scrollHeight-1)
  }
  pin.addEventListener('scroll',ends,{passive:true})
  const watcher=new ResizeObserver(ends)
  for(const part of [pin,row,figure,text])watcher.observe(part)
  $('dismiss').setAttribute('aria-keyshortcuts','Escape')
  setCaption($('dismiss'),'关闭 (Esc)','Close (Esc)')

  // Even without WebGL all five exhibits can be inspected in this one
  // window. The native selector doubles as the heading on mobile.
  function directory(entry){
    if(!select){
      room=tag('a','room-link',$('address'))
      room.rel='noreferrer'
      room.href=entry.link
      room.addEventListener('click',movie.pause)
      select=tag('select','plugin-picker',row)
      for(const item of entry.plugins)select.add(new Option(item.title,item.id))
      select.onchange=()=>{
        show(current)
        pin.scrollTop=0
      }
    }
    if(current!==entry)select.selectedIndex=0
    room.textContent=caption('进入骨汤工坊','Enter the workshop')
    select.setAttribute('aria-label',caption('选择 DSH 插件','Choose a DSH plugin'))
    entry.plugins.forEach((item,i)=>{
      select.options[i].text=caption(item.title,item.name)
    })
    return entry.plugins[select.selectedIndex]
  }
  function show(entry){
    const list=!!entry.plugins
    const plugin=list?directory(entry):entry.plugin
    const item=plugin||entry
    current=entry
    title.hidden=list
    if(select){select.hidden=!list;room.hidden=!list}
    address.hidden=list
    panel.dataset.shop=plugin?'workshop':entry.id
    if(plugin)panel.dataset.plugin=item.id
    else delete panel.dataset.plugin
    if(city){
      door=plugin?null:entry
      if(door)place()
      else{
        panel.style.removeProperty('--frontage')
        panel.dataset.side=entry.side==='left'?'left':'right'
      }
    }
    address.textContent=plugin?caption('DSH 插件','DSH plugin'):caption(entry.sign,entry.trade)
    const order=plugin?item.order:item.number
    number.hidden=!order||list
    number.textContent=order?'Nº '+String(order).padStart(2,'0'):''
    heading(title,item)
    body.textContent=caption(item.description||item.copy,item.en)
    note.textContent=item.license?caption(item.license,'Open-source code. No commercial use of the black cat model.'):
      item.note?caption(item.note,item.noteEn):''
    note.hidden=!note.textContent
    panel.setAttribute('aria-describedby',note.hidden?'intro':'intro shop-note')
    movie.show(item)

    const name=caption(item.title,item.english||item.name)
    repo.hidden=!item.repo
    if(item.repo){
      repo.textContent=caption('开源仓库','GitHub')
      repo.href=item.repo
      repo.setAttribute('aria-label',caption(name+'开源仓库（新标签页）',name+' on GitHub (new tab)'))
    }else{
      repo.removeAttribute('href')
      repo.removeAttribute('aria-label')
      repo.textContent=''
    }
    if(plugin){
      front.textContent=caption('使用说明','Guide')
      go.href=guide(item,document.documentElement.lang)
      go.target='_blank'
      go.rel='noopener noreferrer'
      go.setAttribute('aria-label',caption(name+'使用说明（新标签页）',name+' guide (new tab)'))
    }else{
      front.textContent=caption('访问网页','Visit site')
      go.href=item.link
      go.removeAttribute('target')
      go.rel='noreferrer'
      go.setAttribute('aria-label',caption('访问'+name+'网页','Visit '+name))
    }
  }
  repo.addEventListener('click',movie.pause)
  window.addEventListener('chora:language',()=>{if(current&&panel.open)show(current)})
  function focus(){
    const target=title.hidden?select:title
    target.focus({preventScroll:true})
    panel.scrollTop=0
    pin.scrollTop=0
    ends()
  }
  return {show,focus,movie}
}
export function makeCounter({freeze,unfreeze,remember,detent,camera,film}){
  const panel=$('shop'),enter=$('enter'),close=$('dismiss')
  const {show,focus,movie}=framework(camera,film)
  let owner=null
  function release(){
    if(!owner)return
    const last=owner;owner=null
    unfreeze(last)
  }
  function shut(){
    if(!panel.open)return
    movie.stop()
    panel.inert=true
    panel.close()
    release()
  }
  panel.addEventListener('cancel',e=>{e.preventDefault();shut()})
  // A tap on a projecting sign may end outside the new dialog. Only
  // dismiss when this press itself began on the open backdrop.
  let backdrop=false
  panel.addEventListener('pointerdown',e=>{
    const r=panel.getBoundingClientRect()
    backdrop=e.target===panel&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)
  })
  panel.addEventListener('pointercancel',()=>{backdrop=false})
  panel.addEventListener('click',e=>{
    if(e.target!==panel||!backdrop)return
    backdrop=false
    const r=panel.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)shut()
  })
  close.onclick=shut
  enter.addEventListener('click',e=>{
    if(e.defaultPrevented||e.isComposing||!owner)return
    movie.pause()
    detent?.(2)
    if(owner.plugin||owner.plugins||e.ctrlKey||e.shiftKey||e.metaKey||e.altKey)return
    remember(owner)
    // Store a closed frame so BFCache and a normal reload restore the same door.
    panel.inert=true
    panel.close()
  })
  window.addEventListener('pageshow',e=>{if(e.persisted&&!panel.open)release()})
  return entry=>{
    if(!entry||panel.open)return
    backdrop=false;owner=entry
    freeze()
    show(entry)
    panel.inert=false
    panel.showModal()
    focus()
  }
}
export function attachDirectory(plugins){
  if(typeof $('shop')?.showModal!=='function')return
  const restore=entry=>$(entry.id)?.focus({preventScroll:true})
  const show=makeCounter({
    freeze(){},unfreeze:restore,
    remember(entry){try{history.replaceState({shop:entry.id},'','#'+entry.id)}catch{}}
  })
  for(const entry of marketStalls){
    const door=$(entry.id)
    if(!door)continue
    let page=entry
    if(entry.id==='workshop'){
      door.setAttribute('href',entry.link)
      if(!plugins?.length)continue
      page={...entry,plugins}
    }
    door.setAttribute('aria-haspopup','dialog')
    door.addEventListener('click',e=>{
      if(e.defaultPrevented||e.ctrlKey||e.shiftKey||e.metaKey||e.altKey||e.button>0)return
      e.preventDefault()
      show(page)
    })
  }
  const last=marketStalls.find(x=>x.id===history.state?.shop)
  if(last)restore(last)
}
