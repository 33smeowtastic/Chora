import {select} from './language.mjs'
import {display as textSize} from './shots/ui/text-size.mjs'

const root=document.documentElement
const byId=id=>document.getElementById(id)
const english=()=>root.lang==='en'
const opposite=()=>english()?'zh-CN':'en'
const language={
  id:'language',type:'action',label:['语言','Language'],value:()=>english()?'中':'EN',
  run:()=>select(opposite(),true)
}

function mount(host,options){
  if(!host)return
  let tools
  try{
    tools=window.BrothforgeVisitor?.mount(host,{
      lang:()=>root.lang,dark:true,accent:()=>root.style.getPropertyValue('--bf-accent')||'#BFF55C',
      ...options
    })
  }catch{return}
  if(!tools)return
  root.classList.add('chora-visitor-ready')
  for(const event of ['chora:language','chora:scale'])window.addEventListener(event,()=>tools.refresh())
  return tools
}

// Keep the native roaming settings dialog, including route selection, palettes,
// separate channel levels and the existing device-orientation consent step.
export function mountCityVisitor({freeze,unfreeze}){
  const sound=byId('sound')
  const active=button=>button.getAttribute('aria-pressed')==='true'
  // Closing the shared drawer restores its trigger after unfreeze().
  // Keep button focus. Only the actual walk handles these key pairs.
  const city=byId('city')
  const movement=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight',
    'KeyE','KeyB','KeyL','KeyR','KeyV','KeyG','KeyF','KeyQ','KeyH','KeyM','Home',
    'Digit0','Numpad0','Digit1','Digit2','Digit3','ShiftLeft','ShiftRight'])
  const tools=mount(byId('city-visitor'),{
    closedBarKey:event=>!city.inert&&!city.classList.contains('cleared')&&
      !document.querySelector('dialog[open],#travel[data-popup]')&&
      (movement.has(event.code)||(city.hasAttribute('data-workshop')&&['Digit4','Digit5'].includes(event.code))),
    sound:{get:()=>active(sound),set:on=>{if(active(sound)!==on)sound.click()}},
    rows:()=>[
      language,
      {id:'custom',type:'action',label:['漫游设置','Roaming settings'],value:['打开','Open'],run:()=>byId('display').click()}
    ],
    share:()=>byId('share').click(),
    onOpen:freeze,onClose:unfreeze
  })
  if(!tools)return
  const observer=new MutationObserver(()=>tools.refresh())
  observer.observe(sound,{attributes:true,attributeFilter:['aria-pressed']})
  return tools
}

async function shareMarket(){
  const url='https://chora.brothforge.com/market?lang='+root.lang
  if(navigator.share){
    try{await navigator.share({title:document.title,url});return}catch(error){if(error.name==='AbortError')return}
  }
  try{
    await navigator.clipboard.writeText(url)
    const status=byId('market-copied')
    status.textContent=english()?'Link copied':'链接已复制'
    window.setTimeout(()=>status.textContent='',2600)
  }catch{window.prompt(english()?'Copy link':'复制链接',url)}
}

export function mountMarketVisitor(){
  const tools=mount(byId('market-visitor'),{
    rows:[
      language,
      {id:'type',type:'range',label:['字号 (%)','Text size (%)'],min:100,max:140,step:5,
        get:()=>Math.round(Number(root.style.getPropertyValue('--ui-scale')||1)*100),set:value=>textSize(value/100,true)}
    ],
    share:shareMarket
  })
  if(!tools){
    const fallback=byId('market-language')
    const reflectLanguage=()=>{
      fallback.textContent=english()?'中':'EN'
      fallback.title=english()?'切换到中文':'Switch to English'
      fallback.setAttribute('aria-label',fallback.title)
    }
    reflectLanguage()
    window.addEventListener('chora:language',reflectLanguage)
    fallback.hidden=false
    fallback.onclick=language.run
  }
}
