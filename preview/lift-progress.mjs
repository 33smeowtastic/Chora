// Only the verified same-origin observer riding this lift can supply
// a reading. Timers guard against losing the connection, not lift motion.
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
export function stageOf(entering=false,passed=false){
  if(entering)return ['即将抵达玄枝图谱','Arcana Arbor ahead']
  if(passed)return ['等候玄枝回应','Awaiting Arcana Arbor']
  return ['口令识别中','Reading the Seal']
}

export function liftDisplay(read,leave){
  const root=document.getElementById('lift-progress')
  const text=root.querySelector('.lift-task'),bar=root.querySelector('[role=progressbar]')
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
      const title=caption(...stageOf(s.entering,s.passed))
      // Follow the real upper progress, including stalls. Do not stage an
      // extra success title. The lift moving again is the acknowledgement.
      const stage=s.entering?'landing':s.passed?'beyond':'mirror'
      if(root.dataset.stage!==stage)root.dataset.stage=stage
      // Only stage changes are announced. The meter can be read on demand.
      if(text.textContent!==title)text.textContent=title
      if(bar.getAttribute('aria-label')!==title)bar.setAttribute('aria-label',title)
      if(determinate&&!s.posed){
        if(bar.getAttribute('aria-valuenow')!==String(n))bar.setAttribute('aria-valuenow',String(n))
      }else if(bar.getAttribute('aria-valuenow')!=null)bar.removeAttribute('aria-valuenow')
      const down=caption('下行','Go down')
      if(back.textContent!==down)back.textContent=down
      // The ordinary cabin button remains the only action unless that layer
      // has already withdrawn, or was explicitly hidden by the player.
      if(back.hidden!==!s.covered)back.hidden=!s.covered
      if(!shown){root.hidden=false;shown=true}
    }else if(shown){root.hidden=true;shown=false}
    timer=setTimeout(update,145)
  }
  return {
    end,
    get reading(){return last??0},
    start(){end();at=performance.now();update()}
  }
}
