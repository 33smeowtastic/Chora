import './shots/ui/text-size.mjs'
import {localizeAttr,refreshAttributes,setCaption} from './bilingua.mjs'

const root=document.documentElement
const storageKey='chora.language'
const choices=[...document.querySelectorAll('#ui-language [data-language]')]
function select(next,persist=false){
  const lang=next==='en'?'en':'zh-CN'
  const changed=lang!==root.lang
  root.lang=lang
  for(const button of choices)button.setAttribute('aria-pressed',String(lang===button.dataset.language))
  if(persist)try{localStorage.setItem(storageKey,lang)}catch{} // Storage can be blocked.
  if(!changed)return
  refreshAttributes()
  window.dispatchEvent(new CustomEvent('chora:language',{detail:{lang}}))
}
let stored
try{stored=localStorage.getItem(storageKey)}catch{}
const arrival=document.getElementById('arrival-language')
select(arrival?.onclick?root.lang:stored)
if(arrival)arrival.onclick=()=>select(root.lang==='en'?'zh-CN':'en',true)
for(const button of choices)button.addEventListener('click',()=>select(button.dataset.language,true))
window.addEventListener('storage',e=>{
  if(e.key===storageKey||e.key===null)select(e.newValue)
})

// Static pairs share the same layout, event targets and keyboard shortcuts as
// the runtime labels. Only the selected text appears in the accessibility tree.
for(const node of document.querySelectorAll('.duo,.walk-center')){
  const en=node.querySelector(':scope > [lang=en]')
  if(!en||node.firstChild?.nodeType!==Node.TEXT_NODE)continue
  const zh=document.createElement('span')
  zh.lang='zh-CN'
  node.insertBefore(zh,en)
  zh.append(node.firstChild)
}
for(const node of document.querySelectorAll('[aria-label],[title],[data-tip]')){
  for(const name of ['aria-label','title','data-tip']){
    const text=node.getAttribute(name)
    if(!text)continue
    const split=text.search(/ · (?=[a-zA-Z0-9])/)
    if(split<0)continue
    const zh=text.slice(0,split),en=text.slice(split+3)
    const prefix=zh.startsWith('© ')?zh.split(' · ')[0]+' · ':''
    localizeAttr(node,name,zh,prefix+en)
  }
}
const directoryPreview=document.querySelector('#leaf .scene img')
if(directoryPreview)localizeAttr(directoryPreview,'alt',directoryPreview.alt,'At Stall & Sprocket, the cat and skeleton pass NextRound as the guide robot leads the way.')
const skip=document.getElementById('exit-watch')
if(skip)setCaption(skip,'跳过守望者 (Esc)','Skip The Watcher (Esc)')

// Let the same button handler release movement, focus and audio for both
// pointer and keyboard. Native dialog cancellation is still available on touch.
for(const button of document.querySelectorAll('dialog [data-icon="close"],#dismiss')){
  button.removeAttribute('data-tip')
  button.setAttribute('aria-keyshortcuts','Escape')
  setCaption(button,'关闭 (Esc)','Close (Esc)')
  const dialog=button.closest('dialog')
  if(!dialog)continue
  dialog.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||event.isComposing||event.defaultPrevented)return
    event.preventDefault()
    event.stopPropagation()
    if(!event.repeat&&dialog.open)button.click()
  })
}
