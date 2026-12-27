// The city and the observer have separate loading screens. Only the verified,
// same-origin observer in the current lift can supply this second reading.
import {caption} from './bilingua.mjs'

export function percentOf(frame){
  try{
    const doc=frame.contentDocument
    if(!frame.hasAttribute('src')||!doc||doc.location.origin!==location.origin||
      doc.location.pathname!==new URL(frame.src).pathname||!doc.getElementById('app'))return null
    const raw=doc.querySelector('.scene-progress')?.getAttribute('aria-valuenow')
    return /^(?:100|[1-9]?\d)$/.test(raw)?Number(raw):null
  }catch{return null}
}

// The lift carries the Seal. The traveller does not enter a passphrase.
export function stageOf(percent,joining,entering=false){
  if(entering)return ['水镜已放行','Passage granted']
  if(joining||percent===100)return ['水镜开启中','Opening the Mirror']
  if(percent>=90)return ['水镜渐明','The Mirror clears']
  if(percent>0)return ['两界穿行准备中','Preparing to cross']
  return ['正在核验通行口令','Checking the Seal']
}

export function liftDisplay(read,leave){
  const root=document.getElementById('lift-progress')
  const text=root.querySelector('.lift-task'),detail=root.querySelector('small')
  const value=root.querySelector('.lift-value'),bar=root.querySelector('[role=progressbar]')
  const back=root.querySelector('button')
  back.onclick=leave
  let timer,shown=false,pausedAt,last,at
  const end=()=>{
    clearTimeout(timer)
    if(shown)root.hidden=true
    shown=false
    pausedAt=null
    last=null
  }
  const update=()=>{
    if(document.hidden){end();return}
    const s=read(),now=performance.now()
    if(!s){end();return}
    if(s.percent!=null&&(last==null||s.percent>last)){
      last=s.percent
      at=now
    }
    if(now-at>=45000){end();s.timeout();return}
    if(!s.hold)pausedAt=null
    else if(pausedAt==null)pausedAt=now
    // The ordinary mooring and the last camera handover need no overlay.
    const visible=pausedAt!=null&&now-pausedAt>=(s.entering?1800:215)
    if(visible){
      const n=s.percent
      const determinate=n>0&&n<100&&!s.entering
      const title=caption(...stageOf(n,s.posed,s.entering))
      // Only stage changes are announced. The meter can be read on demand.
      if(text.textContent!==title)text.textContent=title
      const note=s.entering?caption('即将抵达玄枝图谱','Arcana Arbor ahead'):
        caption('放行后，轿厢自动上行','Lift rises once cleared')
      if(detail.textContent!==note)detail.textContent=note
      if(bar.getAttribute('aria-label')!==title)bar.setAttribute('aria-label',title)
      if(determinate&&!s.posed){
        if(bar.getAttribute('aria-valuenow')!==String(n))bar.setAttribute('aria-valuenow',String(n))
        if(value.textContent!==n+'%')value.textContent=n+'%'
        bar.firstElementChild.style.transform='scaleX('+n/100+')'
      }else{
        bar.removeAttribute('aria-valuenow')
        if(value.textContent)value.textContent=''
        bar.firstElementChild.style.removeProperty('transform')
      }
      const down=caption('下行','Go down')
      if(back.textContent!==down)back.textContent=down
      // The ordinary cabin button remains the only action unless that layer
      // has already withdrawn, or was explicitly hidden by the player.
      back.hidden=!s.covered
      if(!shown){root.hidden=false;shown=true}
    }else if(shown){root.hidden=true;shown=false}
    timer=setTimeout(update,145)
  }
  return {end,start(){end();at=performance.now();update()}}
}
