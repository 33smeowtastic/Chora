// One visit, one street worker. Changing quality never restarts the walk.
import {reserveStreet,stopStreet} from './district-load.mjs'
import {brandIconMarkup} from './brand/brand-lockup.mjs'
import {preferredQuality,rememberQuality,onQuality} from './quality.mjs'
const el=id=>document.getElementById(id)
const panel=el('arrival-quality'),language=el('arrival-language')
const english=()=>document.documentElement.lang==='en'
el('mark').innerHTML=brandIconMarkup
const choices=Array.from(panel.querySelectorAll('[data-launch]'))
function reflect(grade){
  for(const b of choices){
    const active=b.dataset.launch===grade
    b.classList.toggle('primary-choice',active)
    b.setAttribute('aria-pressed',String(active))
  }
}
language.onclick=()=>document.querySelector(english()?'[data-language="zh-CN"]':'[data-language="en"]').click()
function begin(){
  const grade=preferredQuality()
  reflect(grade)
  onQuality(reflect)
  for(const button of choices)button.hidden=false
  language.hidden=el('arrival-progress').hidden=el('city').hidden=false
  performance.mark('chora:loading')
  // Loading the module graph is observable separately from geometry.
  let delayText
  const slow=setTimeout(()=>{
    delayText=english()?'Still connecting. You can retry or open the guide.':'连接时间较长，可以重试或打开图文。'
    el('issue').textContent=delayText
    el('reload').hidden=false
  },20000)
  try{reserveStreet(grade)}catch{ /* boot() reports any unsupported browser */ }
  import('./journey.mjs').then(()=>{
    clearTimeout(slow)
    if(delayText&&el('issue').textContent===delayText){el('issue').textContent='';el('reload').hidden=true}
  },error=>{
    clearTimeout(slow)
    stopStreet()
    console.error(error)
    el('issue').textContent=english()?'Could not open the walk. Please retry or open the guide.':'三维漫游未能打开，可重试或打开图文。'
    el('reload').hidden=false
  })
}
for(const b of choices)b.onclick=()=>rememberQuality(b.dataset.launch)
const load=el('load')
load.addEventListener('keydown',event=>{
  if(event.defaultPrevented||event.isComposing||event.keyCode===229||event.altKey||event.ctrlKey||event.metaKey)return
  if(!choices.includes(event.target))return
  if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
    event.preventDefault()
    const dest=choices[+(event.key==='ArrowRight')]
    dest.focus()
    dest.click()
  }
})
begin()
