// Clarity. The only autonomous clock starts after a voluntary crossing.
// All interpolation is in the approved 24 Hz take's coordinate system.
export const crossing=6550,hush=6553,strike=6756,waking=6772,open=6808,stop=6994
export const lastInk=198
export const impact=(strike-hush)/24,finish=(stop-hush)/24
export function smooth(a,b,x){
 const t=Math.max(0,Math.min(1,(x-a)/(b-a)))
 return t*t*(3-2*t)
}
// Integrated continuous velocities. Camera and hands share the opening
// until the last embrace, which outlasts the forward camera move.
function travel(j,a,b,v0,v1){
 if(j<a)return 0
 const x=Math.min(1,(j-a)/(b-a))
 return (b-a)*(v0*x+(v1-v0)*x*x*x*(1-x/2))
}
function hand(j){
 if(j<=86)return 24+j
 if(j>=167)return 151
 const v=19.28/20.5
 return 110+travel(j,86,102,1,.28)+travel(j,102,136,.28,.28)+
  travel(j,136,150,.28,v)+travel(j,150,160,v,v)+travel(j,160,167,v,0)
}
function lens(j){
 // Carry the last seven marks into the same deceleration as the hands.
 if(j<=123)return 24+j
 return j>=167?157:147+travel(j,123,137,1,3/22)+travel(j,137,167,3/22,0)
}
// The title, visible costume, screen tear and sound all read the same
// half-open exposure. There is no independent dress change on waking.
const flashes=[[64,72],[136,143],[165,lastInk]]
const fader=[.91,.38,.07,.14,.04,.01,.08,.26,.46,.07]
export function reprise(n,calm=false,canShow){
 if(n<strike-1e-8)return null
 const j=Math.max(0,n-waking),frame=Math.floor(j+1e-8)
 const index=calm?-1:flashes.findIndex(([a,b])=>frame>=a&&frame<b)
 const onset=index>=0?flashes[index][0]:null
 const truth=onset!==null&&(!canShow||canShow()),flash=truth?index+1:0
 const fault=truth?(fader[frame-onset]??0):0
 // Only the Watcher's impact closes the eye. At the end the ink
 // drains from the lettering, with the live street still in view.
 const black=1-smooth(waking,open+1,n+1)
 // The final title and the visible scythe share one continuous exposure.
 // Both end at zero velocity. The two earlier pulses remain instantaneous.
 const ink=calm?1-smooth(167,188,j):frame>=lastInk?0:1-smooth(176,lastInk,j)
 const blade=truth?ink:0
 return {n,blade,local:hand(j),lens:lens(j),black,ink,flash,onset,fault,
  sound:flash,truth,costume:Number(truth),
  hold:j>=94-1e-8}
}

// The same native title and animated word nodes are used on the way back.
// Only the interrupted words change. Return the original nodes by identity.
export function inscription(panel){
 const head=panel.querySelector('.title-gate')
 const greek=head.firstElementChild,han=head.lastElementChild
 const cn=panel.querySelector('.motto'),foreign=panel.querySelector('.motto-en')
 const home={cn:[...cn.childNodes],en:[...foreign.childNodes],label:panel.getAttribute('aria-label'),
  greek:greek.textContent,han:han.textContent,locale:foreign.lang}
 const left=document.createElement('b'),right=document.createElement('b')
 left.textContent='凡入此门者，';right.textContent='弃绝一切希望。'
 let deep=false,glitch=false
 return current=>{
  const {truth=false,fault=0,n=0}=current??{}
  if(deep!==truth){
   if(truth){
    cn.replaceChildren(left,right);foreign.lang='it'
    foreign.textContent="Lasciate ogne speranza, voi ch'intrate."
    panel.setAttribute('aria-label','ΚΕΝΩΜΑ 无间。'+cn.textContent+' '+foreign.textContent)
    panel.dataset.deep='yes'
   }else{
    cn.replaceChildren(...home.cn);foreign.replaceChildren(...home.en)
    foreign.lang=home.locale;panel.setAttribute('aria-label',home.label)
    delete panel.dataset.deep
   }
   greek.textContent=truth?'ΚΕΝΩΜΑ':home.greek
   han.textContent=truth?'无间':home.han
   deep=truth
  }
  if(truth&&fault>0){
   const sign=[1,-.5,-1,.6][Math.floor(n-strike+1e-8)%4]
   greek.dataset.echo=home.greek
   han.dataset.echo=home.han
   head.style.setProperty('--fracture',String(fault))
   head.style.setProperty('--fault-a',(.59*sign*fault)+'em')
   head.style.setProperty('--fault-b',(-.36*sign*fault)+'em')
   head.style.textShadow=(-.136*fault)+'em 0 #746446c9,'+(.105*fault)+'em 0 #638d958c'
   glitch=true
  }else if(glitch){
   delete greek.dataset.echo;delete han.dataset.echo
   for(const k of ['--fracture','--fault-a','--fault-b','text-shadow'])head.style.removeProperty(k)
   glitch=false
  }
 }
}
