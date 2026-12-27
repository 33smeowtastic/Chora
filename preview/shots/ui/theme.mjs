import {caption} from '../../bilingua.mjs'
import {palette,selected,storageKey} from './theme-palette.mjs'

const root=document.documentElement
const group=document.getElementById('theme-swatches')
const value=document.getElementById('theme-value')
const reset=document.getElementById('theme-reset')
function apply(id,persist=false){
  const color=selected(id)
  const {hex,ink,zh,en,dark,light,hover}=color
  for(const [token,v] of Object.entries({
    '--bf-accent':hex,'--bf-accent-ink':ink,'--bf-accent-text':dark,
    '--bf-accent-on-light':light,'--bf-accent-hover':hover
  }))root.style.setProperty(token,v)
  root.dataset.uiAccent=color.id
  value.textContent=caption(zh,en)
  value.title=hex
  for(const button of choices)button.checked=button.value===color.id
  if(persist)try{
    if(color===palette[0])localStorage.removeItem(storageKey)
    else localStorage.setItem(storageKey,color.id)
  }catch{} // Storage may be blocked. The live selection remains usable.
}

const choices=palette.map(({id,hex,zh,en})=>{
  const label=document.createElement('label')
  const button=document.createElement('input')
  const dot=document.createElement('span')
  label.title=caption(zh,en)+' · '+hex
  label.style.setProperty('--swatch',hex)
  button.type='radio'
  button.name='ui-accent'
  button.value=id
  button.setAttribute('aria-label',label.title)
  dot.setAttribute('aria-hidden','true')
  label.append(button,dot)
  group.append(label)
  return button
})
group.addEventListener('change',e=>{
  if(e.target.checked)apply(e.target.value,true)
})
group.addEventListener('keydown',e=>{
  if(e.isComposing||e.keyCode===229||e.altKey||e.metaKey||e.ctrlKey)return
  const i=choices.indexOf(e.target)
  if(i<0)return
  const next={ArrowLeft:i-1,ArrowRight:i+1,ArrowUp:i-4,ArrowDown:i+4,
    Home:0,End:choices.length-1,Enter:i}[e.key]
  if(next===undefined)return
  e.preventDefault()
  const target=choices[(next+choices.length)%choices.length]
  target.focus()
  target.click()
})
reset.addEventListener('click',()=>apply(palette[0].id,true))
window.addEventListener('storage',event=>{
  if(event.key===storageKey||event.key===null)apply(event.newValue)
})
let stored
try{stored=localStorage.getItem(storageKey)}catch{}
apply(stored)
window.addEventListener('chora:language',()=>{
  choices.forEach((button,i)=>{
    const {zh,en,hex}=palette[i]
    const title=caption(zh,en)+' · '+hex
    button.parentElement.title=title
    button.setAttribute('aria-label',title)
    if(button.checked)value.textContent=caption(zh,en)
  })
})
