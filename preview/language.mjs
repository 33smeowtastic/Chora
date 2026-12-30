import './shots/ui/text-size.mjs'
import {localizeAttr,refreshAttributes,setCaption} from './bilingua.mjs'

const root=document.documentElement
const descriptions=new Map()
const localizedMeta=(name,value)=>{
  const tag=document.querySelector('meta[name="'+name+'"],meta[property="'+name+'"]')
  if(!tag)return
  if(!descriptions.has(tag))descriptions.set(tag,tag.content)
  tag.content=root.lang==='en'?value:descriptions.get(tag)
}
const languageLinks='#light, #simple, #passage, #leaf .return, #leaf ol a, #shop a, #notice a'
function localizeLink(link){
  if(!link.hasAttribute('href')||link.getAttribute('href').startsWith('#'))return
  const url=new URL(link.href)
  if(url.origin===location.origin){
    if(!['/','/market','/market.html'].includes(url.pathname))return
    if(url.pathname==='/market.html')url.pathname='/market'
  }else if(!['https://folio.brothforge.com','https://arcanaarbor.brothforge.com',
             'https://24tiles.apps.brothforge.com','https://entityanchor.apps.brothforge.com',
             'https://nextround.apps.brothforge.com'].includes(url.origin))return
  url.searchParams.set('lang',root.lang)
  if(link.href!==url.href)link.href=url.href
}
const storageKey='chora.language'
const choices=[...document.querySelectorAll('#ui-language [data-language]')]
export function select(next,persist=false){
  const lang=next==='en'?'en':'zh-CN'
  const changed=lang!==root.lang
  root.lang=lang
  const market=document.querySelector('link[rel="canonical"]')?.href==='https://chora.brothforge.com/market'
  document.title=market
    ?(lang==='en'?'Stall & Sprocket · Chora | Brothforge':'发条市集 · Stall & Sprocket｜培养皿')
    :(lang==='en'?'Chora (χώρα) | Brothforge':'χώρα（Chora） · 培养皿｜骨汤造物所')
  const description=market
    ?'Explore 24 Tiles, NextRound and EntityAnchor at Stall & Sprocket, and discover five DSH plugins in Brothforge Workshop.'
    :'Explore Chora, the underwater mechanical city by Brothforge. Visit Stall & Sprocket with Xuanling and Zhibai and ride the lift to Arcana Arbor.'
  for(const key of ['description','og:description'])localizedMeta(key,description)
  localizedMeta('og:title',document.title)
  localizedMeta('og:site_name','Chora')
  localizedMeta('og:locale','en_US')
  localizedMeta('og:image:alt','Xuanling, Zhibai and their guide at Stall & Sprocket')
  localizedMeta('apple-mobile-web-app-title','Chora')
  for(const link of document.querySelectorAll(languageLinks))localizeLink(link)
  for(const link of document.querySelectorAll('a[href^="https://www.brothforge.com/faq/"]')){
    const target=link.href.replace(/\/faq\/(?:en\/)?/,lang==='en'?'/faq/en/':'/faq/')
    if(link.href!==target)link.href=target
  }
  for(const link of document.querySelectorAll('footer a[href^="https://www.brothforge.com/"],#brand')){
    if(!/^https:\/\/www\.brothforge\.com\/(?:en\/)?(?:copyright|terms|privacy|refund|contact)?$/.test(link.href))continue
    const target=link.href.replace(/^https:\/\/www\.brothforge\.com\/(?:en\/)?/,lang==='en'?'https://www.brothforge.com/en/':'https://www.brothforge.com/')
    if(link.href!==target)link.href=target
  }
  for(const button of choices)button.setAttribute('aria-pressed',String(lang===button.dataset.language))
  if(persist)window.choraLocale.remember(lang)
  if(!changed)return
  refreshAttributes()
  window.dispatchEvent(new CustomEvent('chora:language',{detail:{lang}}))
}
const arrival=document.getElementById('arrival-language')
select(root.lang)
if(arrival){
  setCaption(arrival,'Switch to English','切换到中文')
  arrival.onclick=()=>select(root.lang==='en'?'zh-CN':'en',true)
}
for(const button of choices)button.addEventListener('click',()=>select(button.dataset.language,true))
window.addEventListener('storage',e=>{
  if(e.key===storageKey||e.key===null)select(window.choraLocale.preferredLanguage())
})
window.addEventListener('languagechange',()=>select(window.choraLocale.preferredLanguage()))
// Directory actions replace their destination after a selection. Track only
// those anchors, never geometry, animation frames or the traveller’s position.
for(const region of document.querySelectorAll('#shop,#notice,#leaf ol')){
  new MutationObserver(changes=>{
    for(const change of changes){
      if(change.type==='attributes')localizeLink(change.target)
      else for(const link of region.querySelectorAll('a[href]'))localizeLink(link)
    }
  }).observe(region,{subtree:true,childList:true,attributes:true,attributeFilter:['href']})
}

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
if(directoryPreview)localizeAttr(directoryPreview,'alt',directoryPreview.alt,'At Stall & Sprocket, Xuanling and Zhibai pass NextRound as their guide robot leads the way.')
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
