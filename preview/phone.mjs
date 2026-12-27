import {caption,label} from './bilingua.mjs'

const byId=id=>document.getElementById(id)
const coarse=matchMedia('(pointer:coarse)')
const portrait=matchMedia('(orientation:portrait)')

// Keep the native pages, tab selection and scroll areas. Only the instructions
// for actions which normally refer to a key change on touch screens.
const help={
  '行走':['左下拖动行走，松手停下。点左下图标可用方向键。','Drag at the lower left to walk. Release to stop. Tap the control for arrows.'],
  '方向键':['轻点走一步。连点两下，第二下按住可快走。','Tap to step. Tap twice and hold the second tap to hurry.'],
  '巡游':['展开右下角，点播放键巡游。点暂停停步。','Expand the lower right and tap Play. Tap Pause to stop.'],
  '牵手':['在街上停步后点「牵手」。点「松手」或起步放开。','Stop and tap Hold hands. Tap Let go or start walking to release.'],
  '树根岔路':['向前进站，向右去市集。','Go forward for the station or right for the market.'],
  '地图':['点小地图选目的地，再选「传送」或「沿轨前往」。','Tap a stop on the map, then choose Teleport or Walk there.'],
  '发条市集':['走近亮起的店门，点店名或橱窗查看。大锅与特调馆暂未开放。','Tap a lit shop or its name for details. The Cauldron & Concoctions is closed for now.'],
  '骨汤工坊':['第四家可以进屋。左右转身，上下进退，也可拖动环顾。','Enter the fourth shop. Turn with ← →, walk with ↑ ↓, or drag to look around.'],
  '展品':['点编号或展品查看详情。关上介绍后，点左箭头回到街上。','Tap a number or an exhibit. Close the card, then tap the back arrow to leave.'],
  '造物集':['点「查看造物集」。到桌前点「项目介绍」查看，点「返回街道」退出。','Tap View Creative Folio. At the table, tap About for details or Back to street to leave.'],
  '摆渡车':['登车自动过桥。面向小车时，上推登车，下拉离开。','The shuttle departs on boarding. Facing it, push up to board or down to walk away.'],
  '乘梯':['进厢自动上行。也可在地图选升降梯「沿轨前往」。点「进入培养皿」下行。面向梯门时下拉离开。','Step inside to go up or use Walk there on the map. Tap Enter Chora to descend. Facing the lift, pull down to walk away.'],
  '环顾':['拖动画面环顾。双击空白处回正。','Drag to look around. Double-tap an empty area to reset.'],
  '缩放':['两指开合缩放，点倍率复原。','Pinch to zoom. Tap the zoom level to reset.'],
  '机位':['点摄影机切换机位，点眼睛切换人称。','Tap the camera to choose a view, or the eye to change perspective.'],
  '飞行':['点摄影机选「飞行视角」。左手控制方向，右手按住升降，松手停止。点「返回队伍」结束。','Choose Flight under the camera. Steer on the left. Hold Up or Down on the right. Release to stop. Tap Rejoin to return.'],
  '取景':['点右上角「更多」中的斜线眼睛收起操作栏。点右下角眼睛恢复。','Tap the crossed eye under More to hide controls. Tap the bottom-right eye to restore them.']
}

function current(city){
  if(byId('ride').getAttribute('aria-keyshortcuts')==='R L'&&!byId('ride').hidden){
    return city.dataset.phase==='street'
      ?['沿轨乘梯 · 点「停止」取消','To the lift · Tap Stop to cancel']
      :['沿轨乘梯 · 点「停止前往」取消','To the lift · Tap Stop walking to cancel']
  }
  if(city.dataset.phase==='docked')return ['已到站，轿厢将自动开门','The doors will open automatically']
  if(city.hasAttribute('data-retry'))return ['点「重试」或「下行」','Tap Retry or Go down']
  if(city.dataset.phase==='opening')return ['点「下行」返回','Tap Go down to return']
  if(city.dataset.phase==='down')return ['拖动环顾 · 点「重新上行」折返','Drag to look · Tap Go back up to turn around']
  if(city.dataset.phase==='approach'){
    if(city.dataset.approach==='tram')return ['摆渡车自动过桥','The shuttle crosses automatically.']
    const street=city.dataset.toward==='street'
    if(city.dataset.approach==='entry')return street
      ?['上推回街，下拉登车','Up to the street, down to the shuttle']
      :['上推登车，下拉回街','Up to the shuttle, down to the street']
    return street?['上推去小车，下拉进梯','Up to the shuttle, down to the lift']
      :['上推进梯，下拉去小车','Up to the lift, down to the shuttle']
  }
  if(city.dataset.phase!=='street')return ['拖动环顾 · 点「下行」返回','Drag to look · Tap Go down to return']
  if(city.hasAttribute('data-instrument'))return ['点「项目介绍」查看 · 点「返回街道」退出','Tap About for details · Tap Back to street to leave']
  if(city.dataset.approach==='fork')return help['树根岔路']
  if(city.dataset.flight==='true')return ['按住升降 · 拖动环顾 · 松手停止','Hold Up or Down · Drag to look · Release to stop']
  if(byId('auto').dataset.icon==='pause')return ['点暂停停下 · 拖动环顾','Tap Pause to stop · Drag to look around']
  if(!byId('visit').hidden&&!byId('visit').hasAttribute('data-hands')){
    const cn=byId('tenant').querySelector('.duo')
    if(cn)return ['点「'+cn.firstChild.textContent+'」 · 拖动环顾','Tap '+cn.lastChild.textContent+' · Drag to look']
  }
}

function instructions(city){
  const guide=byId('instructions'),hint=byId('hint'),rows=[]
  for(const row of guide.querySelectorAll('.guide-pages dl>div')){
    const key=row.querySelector('dt .duo')?.firstChild?.textContent
    const words=help[key]
    const copy=row.querySelector('dd')
    if(words&&copy)rows.push([copy,words,[...copy.childNodes]])
  }
  let original
  function restore(){
    if(original)hint.replaceChildren(...original)
    original=null
  }
  function display(){
    if(!coarse.matches)return
    const words=current(city)
    if(!words)return
    original=[...hint.childNodes]
    label(hint,...words)
  }
  function adapt(){
    for(const [copy,words,nodes]of rows){
      if(coarse.matches)label(copy,...words)
      else copy.replaceChildren(...nodes)
    }
    if(guide.open){restore();display()}
  }
  adapt()
  coarse.addEventListener('change',adapt)
  byId('help').addEventListener('click',display,true)
  guide.addEventListener('close',()=>{if(!guide.open)restore()})
}

// A pinch ends with two releases too. Those fingers must never count as
// a double tap on the scene, or the zoom would be undone immediately.
function tapToCentre(city,neutral){
  const glass=byId('world')
  let candidate,prior
  const reset=()=>{candidate=prior=null}
  glass.addEventListener('pointerdown',event=>{
    if(event.pointerType!=='touch'||!event.isPrimary||city.hasAttribute('data-workshop'))return reset()
    candidate={x:event.clientX,y:event.clientY,t:event.timeStamp,id:event.pointerId}
  },true)
  glass.addEventListener('pointermove',event=>{
    if(candidate&&candidate.id===event.pointerId&&Math.hypot(event.clientX-candidate.x,event.clientY-candidate.y)>6)reset()
  },true)
  glass.addEventListener('pointerup',event=>{
    if(!candidate||event.pointerId!==candidate.id||event.timeStamp-candidate.t>250)return reset()
    if(prior&&event.timeStamp-prior.t<345&&Math.hypot(event.clientX-prior.x,event.clientY-prior.y)<24){
      if(!document.querySelector('dialog[open]'))neutral()
      reset()
    }else{prior=candidate;candidate=null}
  },true)
  glass.addEventListener('pointercancel',reset)
  portrait.addEventListener('change',reset)
}

export function installTouch({descend,neutral}){
  const city=byId('city')
  instructions(city)
  tapToCentre(city,neutral)
  // Let the browser measure the longest action in the current language
  // and font. Never read layout from the travel loop.
  const turn=byId('touch-return'),labels=[byId('trip'),turn.querySelector('.duo')]
  function sizeLabels(){
    const longest=caption('重新上行')
    for(const el of labels)el.dataset.measure=longest
  }
  sizeLabels()
  window.addEventListener('chora:language',sizeLabels)
  turn.addEventListener('click',()=>{
    if(turn.hidden||city.inert||city.hasAttribute('data-jetty'))return
    const phase=city.dataset.phase
    if(phase==='docked'||phase==='opening'||phase==='waiting'&&city.hasAttribute('data-retry'))descend()
  })
}
