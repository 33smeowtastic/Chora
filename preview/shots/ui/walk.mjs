import {label,setCaption} from '../../bilingua.mjs'
import {thumb} from './thumb.mjs'
// Track directions in the final screen basis, independent of the local
// gravity, world Y and the direction in which the travellers are facing.
const across = code => code==='KeyA'||code==='ArrowLeft'||code==='KeyD'||code==='ArrowRight'
const along = code => code==='KeyW'||code==='ArrowUp'||code==='KeyS'||code==='ArrowDown'
const held = (keys,letter,arrow) => keys.has('Key'+letter)||keys.has('Arrow'+arrow)

export function projection({x,y,z,w},v,eye,point){
  // Screen x is -cameraX / cameraZ. Its derivative at the walker,
  // not the centre of the frame, determines which way the rail goes.
  // Use the two camera axes directly; a held input never needs a raycast.
  const rx=1-2*(y*y+z*z),ry=2*(x*y+w*z),rz=2*(x*z-w*y)
  const right=rx*v.x+ry*v.y+rz*v.z
  if(!eye||!point)return right
  const bx=2*(x*z+w*y),by=2*(y*z-w*x),bz=1-2*(x*x+y*y)
  const dx=point.x-eye.x,dy=point.y-eye.y,dz=point.z-eye.z
  const depth=-(bx*dx+by*dy+bz*dz)
  if(depth<=.01)return right
  const offset=(rx*dx+ry*dy+rz*dz)/depth
  return right+offset*(bx*v.x+by*v.y+bz*v.z)
}

export function directions(){
  let right=1,wide=false
  return {
    get right(){return right},
    get wide(){return wide},
    update(x,locked,threshold=.21){
      const size=Math.abs(x)
      // Don't chatter near the transition between depth and profile. An
      // existing press stays on its original route until completely released.
      wide=size>(wide ? .45 : .62)
      if(!locked&&size>threshold)right=Math.sign(x)
    },
    axis(keys,lateral){
      const forward=held(keys,'W','Up'),back=held(keys,'S','Down')
      const east=lateral&&held(keys,'D','Right'),west=lateral&&held(keys,'A','Left')
      // The street has one degree of freedom: diagonals do not double speed.
      return Math.sign(+forward-back+right*(east-west))
    }
  }
}

const lessons={
  right:['D / → 或 W / ↑ 前进 · A / ← 或 S / ↓ 返回 · 空格巡游 · 拖动环顾','D or W forward · A or S back · Space to tour · Drag to look'],
  left:['A / ← 或 W / ↑ 前进 · D / → 或 S / ↓ 返回 · 空格巡游 · 拖动环顾','A or W forward · D or S back · Space to tour · Drag to look'],
  alongRight:['W / ↑ 或 D / → 前进 · S / ↓ 或 A / ← 返回 · 空格巡游 · 拖动环顾','W or D forward · S or A back · Space to tour · Drag to look'],
  alongLeft:['W / ↑ 或 A / ← 前进 · S / ↓ 或 D / → 返回 · 空格巡游 · 拖动环顾','W or A forward · S or D back · Space to tour · Drag to look'],
  free:['W / S 行走 · A / D 环顾 · 空格巡游','W / S to walk · A / D to look · Space to tour']
}

export function walkPad({canWalk,sideways,start,set,at,distance,stride}){
  const pad=document.getElementById('walk-pad')
  const trip=document.getElementById('trip'),short=document.createElement('span')
  short.className='trip-short'
  short.setAttribute('aria-hidden','true')
  trip.after(short)
  function compactLift(){
    const text=trip.textContent
    if(text.startsWith('停止'))label(short,'停止','Stop')
    else if(text.startsWith('进站'))label(short,'进站','Station')
    else if(text.startsWith('重新'))label(short,'上行','Go up')
    else if(text.startsWith('下行'))label(short,'下行','Go down')
    else if(text.startsWith('返回'))label(short,'返程','Go back')
    else if(text.startsWith('重试'))label(short,'重试','Retry')
    else label(short,'乘梯','Lift')
  }
  compactLift()
  new MutationObserver(compactLift).observe(trip,{childList:true})

  const buttons=[...pad.querySelectorAll('[data-walk]')]
  const [forward,left,back,right]=buttons
  const basis=directions()
  const lateral=()=>!!sideways()
  const axis=keys=>basis.axis(keys,lateral())
  const isWalk=code=>along(code)||(across(code)&&lateral())
  const city=pad.closest('#city'),assist=document.getElementById('hint'),auto=document.getElementById('auto')
  const touch=matchMedia('(pointer:coarse)')
  // The first-steps prompt now lives inside Controls. Its direction still
  // drives the highlighted key while the opening view settles.
  let learned=false,looked=false,cue='',until=0
  function guide(keys,canStrafe){
    if(learned&&looked&&!cue)return
    const quiet=city.classList.contains('cleared')
    const {arrival,overture,mode,speed,travel}=city.dataset
    const ready=!quiet&&canWalk()&&arrival==='false'&&overture!=='true'&&!city.hasAttribute('data-instrument')
    const walking=finger||axis(keys)||Math.abs(+speed)>.025||auto.dataset.icon==='pause'||travel&&travel!=='manual'
    const free=mode==='free'
    if(quiet)learned=looked=true
    if(walking)learned=true
    if(cue&&(!ready||walking||performance.now()>=until||free!==(cue==='free')||(!free&&!canStrafe))){
      delete assist.dataset.cue
      cue=''
    }
    if(!ready||walking||cue)return
    if(free&&!looked){
      learned=looked=true
      cue='free'
    }else if(!learned&&mode==='director'){
      learned=true
      // A deep link or a restored visit starts elsewhere along the rail.
      if(!canStrafe||!(at()>4&&at()<9))return
      cue='start'
    }else return
    assist.dataset.cue=cue
    until=performance.now()+(free?4600:6000)
  }
  // While the opening fades, the projected tangent still crosses the
  // view. Give the first visitor one unambiguous way to start walking.
  const firstStep=()=>cue==='start'||(city.dataset.arrival==='true'&&
    city.dataset.mode==='director'&&at()>4&&at()<9&&lateral())
  const hint=shop=>{
    if(city.dataset.approach==='fork')return ['↑ 进站 · → 去市集','↑ Station · → Market']
    if(firstStep())return ['按住 ↑ 进市集 · ↓ 返回','Hold ↑ for the market · ↓ to go back']
    if(cue==='free')return touch.matches
      ?['↑ ↓ 行走 · 拖动环顾 · 选导演跟随返回','↑ ↓ walk · Drag to look · Follow to return']
      :['W / S 行走 · A / D 环顾 · F 返回','W / S walk · A / D look · F to return']
    if(shop?.joy)return touch.matches
      ?['轻触门牌或进入提示','Tap the door or the entrance prompt']
      :['按 E 进入快乐发酵池','Press E to enter The Vat of Fermented Joy']
    if(shop?.id==='workshop')return touch.matches
      ?['点「进入骨汤工坊」参观 · 拖动环顾','Tap Enter Brothforge Workshop · Drag to look']
      :['按 E 进入骨汤工坊 · 按 Esc 回到街上','E to enter Brothforge Workshop · Esc to leave']
    if(shop?.id==='folio')return touch.matches
      ?['点「查看造物集」 · 到桌前看项目介绍','Tap View Creative Folio · Read about the project at the table']
      :['按 E 查看造物集 · 按 V 返回街道','E to view Creative Folio · V to return to the street']
    if(shop?.title&&shop.english&&!shop.inn)return touch.matches
      ?['点「'+shop.title+'」查看 · 拖动环顾','Tap '+shop.english+' for details · Drag to look']
      :['按 E 查看「'+shop.title+'」 · 按 Esc 关闭','E for '+shop.english+' details · Esc to close']
    if(touch.matches){
      if(!lateral())return ['↑ ↓ 行走 · 拖动环顾','↑ ↓ to walk · Drag to look']
      if(finger)return ['滑到另一方向键换向 · 松手停步','Slide to another arrow to turn · Release to stop']
      if(basis.wide)return basis.right===1
        ?['按住 → 前进 · ← 返回 · 拖动环顾','Hold → to go forward · ← to go back · Drag to look']
        :['按住 ← 前进 · → 返回 · 拖动环顾','Hold ← to go forward · → to go back · Drag to look']
      return ['按住 ↑ 前进 · ↓ 返回 · 拖动环顾','Hold ↑ to go forward · ↓ to go back · Drag to look']
    }
    if(!lateral())return lessons.free
    if(basis.wide)return basis.right===1?lessons.right:lessons.left
    return basis.right===1?lessons.alongRight:lessons.alongLeft
  }
  const sign=b=>b===forward?1:b===back?-1:b===left?-basis.right:basis.right
  let finger=null,mask=-1,previousTap=null
  const names=['up','left','down','right']
  const name=key=>names[buttons.indexOf(key)]||''
  const sprint=()=>finger?.stick?finger.fast:!!finger?.again&&performance.now()-finger.since>=160
  let heldKeys=false
  const input=thumb({canWalk:()=>!finger||finger.stick?canWalk():false,lateral,
    begin(){
      start()
      finger={stick:true,fast:false,key:null}
    },
    change(raw,amount,fast){
      const key=buttons[names.indexOf(raw)]
      if(!finger?.stick)return
      finger.key=key;finger.fast=fast
      set(key?amount*sign(key):0)
    },
    end(){if(finger?.stick){finger=null;set(0);paint(0)}}
  })
  matchMedia('(orientation:portrait)').addEventListener('change',reset)
  function reset(all=true){
    if(all)input.reset()
    const f=finger
    finger=previousTap=null
    if(f){
      set(0)
      if(f.owner?.hasPointerCapture(f.id))f.owner.releasePointerCapture(f.id)
    }
    paint(0)
  }
  function paint(active){
    if(mask===active)return
    mask=active
    buttons.forEach((b,i)=>b.toggleAttribute('data-pressed',!!(mask&(1<<i))))
  }
  function view(q,tangent,keys,eye,point){
    const canStrafe=lateral()
    if(finger&&(!canWalk()||(!canStrafe&&finger.key?.hasAttribute('data-side'))))reset()
    guide(keys,canStrafe)
    const a=canStrafe&&held(keys,'A','Left'),d=canStrafe&&held(keys,'D','Right')
    // Holding an up/down arrow doesn't depend on the camera's right vector.
    // Keep that vector current for a thumb sliding sideways after the bend.
    const sideHeld=finger?.key===left||finger?.key===right
    // A cut can land on a nearly head-on street. Never inherit the
    // previous camera's left/right for a fresh press there. The lift
    // keeps its own orientation threshold and boarding controls.
    basis.update(projection(q,tangent,eye,point),sideHeld||a||d,eye&&point ? .001 : .21)
    // At the root fork the station straight ahead and the market to the
    // right have explicit routes, regardless of the camera's tangent.
    const rootFork=city.dataset.approach==='fork'
    const wide=city.dataset.phase!=='approach'&&(rootFork||basis.wide&&!firstStep())
    const orientation=canStrafe?(wide?'across':'along'):'look'
    if(pad.dataset.axis!==orientation){
      pad.dataset.axis=orientation
      left.hidden=right.hidden=!canStrafe
    }
    const onRight=rootFork||basis.right===1
    const side=onRight?'right':'left'
    if(side!==pad.dataset.forward){
      pad.dataset.forward=side
      for(const b of [left,right]){
        const go=(b===right)===onRight
        const hint=(b===left?' (A)':' (D)')
        setCaption(b,(b===left?'向左':'向右')+(go?'前进':'返回')+hint,(go?'Walk on':'Go back')+hint)
      }
    }
    let state=held(keys,'W','Up')|a<<1|held(keys,'S','Down')<<2|d<<3
    if(!!state!==heldKeys){
      heldKeys=!!state
      if(canWalk())input.open(true,state?0:760)
    }
    if(finger?.key)state|=1<<buttons.indexOf(finger.key)
    paint(canWalk()?state:0)
  }

  for(const b of buttons){
    b.addEventListener('pointerdown',e=>{
      if(finger||e.button!==0||!canWalk()||b.hidden)return
      input.open(true)
      start()
      b.setPointerCapture(e.pointerId)
      // Tap and hold the same arrow a second time for the keyboard's fast walk.
      // Neither sliding in from another key nor a simple double tap triggers it.
      const again=e.pointerType==='touch'&&previousTap?.button===b&&e.timeStamp-previousTap.time<330
      previousTap=null
      finger={owner:b,key:b,id:e.pointerId,start:at(),at:e.timeStamp,turned:false,again,since:performance.now()}
      set(sign(b))
      paint(1<<buttons.indexOf(b))
    })
    b.addEventListener('pointermove',e=>{
      if(finger?.id!==e.pointerId||e.pointerType!=='touch')return
      const other=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-walk]')
      if(!other||other===finger.key||!buttons.includes(other)||other.hidden)return
      finger.key=other;finger.turned=true;finger.again=false
      set(sign(other));paint(1<<buttons.indexOf(other))
    })
    for(const kind of ['pointercancel','lostpointercapture'])b.addEventListener(kind,e=>{
      if(finger?.id===e.pointerId)reset()
    })
    b.addEventListener('pointerup',e=>{
      if(finger?.id!==e.pointerId)return
      const tap=finger
      reset(false);input.open(true,1750)
      if(!tap.turned&&canWalk()&&e.timeStamp-tap.at<201&&Math.abs(distance(tap.start,at()))<.275){
        if(e.pointerType==='touch')previousTap={button:b,time:e.timeStamp}
        stride(tap.start,sign(b)*.456,name(b))
      }
    })
    b.addEventListener('click',e=>{
      if(!e.detail&&canWalk()&&!b.hidden)stride(at(),sign(b)*.75,name(b))
    })
    b.addEventListener('contextmenu',e=>e.preventDefault())
  }
  // A is the public layout. Only archived B comparisons opt in to folio.
  city.dataset.layout=new URLSearchParams(location.search).get('layout')==='folio'?'folio':'rail'
  return {axis,isWalk,hint,view,lateral,reset,get right(){return basis.right},get direction(){return name(finger?.key)},get sprint(){return sprint()}}
}
