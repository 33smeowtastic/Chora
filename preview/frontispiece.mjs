// A single focus pull on the live take, driven by the same clock as
// the opening gesture. Never let a paused inspector run ahead of the cast.
const full=(v,a,b)=>Math.min(1,Math.max(0,(v-a)/(b-a)))
const ease=x=>x*x*(3-2*x)
function settle(x){
  if(x<=0||x>=1)return x
  let a=0,b=1
  for(let j=0;j<11;j++){
    const t=.5*(a+b)
    if((.66+(-.24+.58*t)*t)*t<x)a=t
    else b=t
  }
  return 1-Math.pow(1-(a+b)*.5,3)
}
export function makeTitle(root){
  const panel=root.querySelector('#first-light'),lockup=panel.querySelector('.initials')
  const line=panel.querySelector('.needle'),title=panel.querySelector('.title-gate')
  const cn=panel.querySelector('.motto'),en=panel.querySelector('.motto-en')
  const units=[]
  function insert(parent,content,delay,blur,travel){
    const n=document.createElement('em')
    n.textContent=content
    if(/[，。]/.test(content))n.className='punct'
    parent.append(n);units.push({n,delay,blur,travel})
  }
  ;[...cn.children].forEach((half,j)=>{
    const text=half.textContent
    half.replaceChildren()
    ;[...text].forEach((c,i)=>insert(half,c,.25+i*.048+j*(.26+.288),9,13))
  })
  const words=en.textContent.split(' ')
  en.replaceChildren()
  words.forEach((word,j)=>{
    if(j)en.append(' ')
    insert(en,word,.63+.085*j,6,6)
  })
  units.push({n:title,delay:.094,blur:7,travel:5})
  return (age,weight,shot)=>{
    const stage=Number.isFinite(shot.headline)
    if(stage){
      weight=age<0?0:shot.headline
      age=weight>.0001?2.5:-1
    }
    panel.classList.toggle('opening',stage)
    const leave=1-ease(full(age,3.08,3.72))
    const breathe=ease(full(age,.25,3.08))
    const show=weight*leave
    const pull=weight*(1-ease(full(age,2.92,3.81)))
    const visible=age>=0&&weight>.001&&age<3.87
    shot.pullFocus=visible&&!stage?pull:0
    shot.starting=stage?0:weight*(1-ease(full(age,4.,7.23)))
    root.dataset.overture=String(stage?shot.prologue>=0&&shot.prologue<6.37&&shot.gesture>.5:visible&&weight>.62)
    panel.hidden=!visible
    if(!visible)return
    panel.style.setProperty('--optic',pull)
    panel.style.setProperty('--fall',(1-ease(full(age,.0,1.28)))*weight*.968)
    lockup.style.transform='translate3d(-50%,-50%,0) scale('+(.912+.073*breathe)+')'
    lockup.style.filter=leave===1?'none':'blur('+(1-leave)*7+'px)'
    lockup.style.opacity=show
    cn.style.letterSpacing=.08+.07*breathe+'em'
    en.style.letterSpacing=.055+.036*breathe+'em'
    line.style.transform='scaleX('+settle(full(age,0,.45))+')'
    for(const {n,delay,blur,travel} of units){
      const f=settle(full(age,delay,delay+(n===title?.925:.53)))
      n.style.opacity=f
      n.style.filter=f===1?'none':'blur('+blur*(1-f)+'px)'
      n.style.transform=f===1?'none':'translate3d(0,'+travel*(1-f)+'px,0) scale('+(1+.06*(1-f))+')'
    }
  }
}
