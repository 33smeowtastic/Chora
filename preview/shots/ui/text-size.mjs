// Share one percentage across the city and its lightweight directory.
const key='chora.uiScale',root=document.documentElement
const input=document.getElementById('text-size')
const value=document.getElementById('size-value')
export function display(raw,save=false){
  const ratio=Number(raw)
  const percent=Number.isFinite(ratio)?Math.max(100,Math.min(140,5*Math.round(ratio*20))):100
  const scale=percent/100
  const changed=root.style.getPropertyValue('--ui-scale')!==String(scale)
  root.style.setProperty('--ui-scale',String(scale))
  root.toggleAttribute('data-large-text',percent>100)
  if(input){
    input.value=String(percent)
    input.setAttribute('aria-valuetext',percent+'%')
    input.style.setProperty('--fill',((percent-100)*2.5)+'%')
    value.value=percent+'%'
  }
  if(save)try{localStorage.setItem(key,String(scale))}catch{}
  if(changed)window.dispatchEvent(new CustomEvent('chora:scale',{detail:{scale}}))
}
let saved
try{saved=localStorage.getItem(key)}catch{}
display(saved)
input?.addEventListener('input',()=>display(input.valueAsNumber/100,true))
window.addEventListener('storage',event=>{
  if(event.key===key||event.key===null)display(event.newValue)
})
