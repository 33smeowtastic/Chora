import {gateReady,joyDoor,joyArrival,requestGate,markLanding,leaveByDoor} from './joy-passage.mjs'
import {openGates,hitGate} from './joy-signs.mjs'
import {walkChrome} from './walk-chrome.mjs'
import {walkPad} from './shots/ui/walk.mjs'
import {incline} from './shots/ui/incline.mjs'
import {bindManual} from './shots/ui/manual.mjs'
import {admitGuide} from './section.mjs'
import {portico,rate as shotRate} from './shots/shots.mjs'
import {loadDirector} from './shots/director.mjs'
import {throughGlass} from './shots/portrait/lens.mjs'
import {WorkshopVisit} from './shots/workshop/visit.mjs'
import {workshop,atelier} from './stalls-catalog.mjs'
import {label,caption,setCaption} from './bilingua.mjs'
import {innDoor,innReturn} from './inn-gates.mjs'
import {Meridian} from './meridian-room.mjs'
import {makeTitle} from './frontispiece.mjs'
import {Gate} from './transit.mjs'
import {Station,direction,junction,approachAt,advanceTo,throughMirror,behindReader} from './root-approach.mjs'
import {DuetView} from './duet-view.mjs'
import {prologuePose,duetPose,DUET_SECONDS} from './prologue.mjs'
import {returnAcross} from './homecoming.mjs'
import {brandIconMarkup,brandMarkup} from './brand/brand-lockup.mjs'
import {icon,icons} from './brand/icons.mjs'
import {portrait,StopView,cornerLimit} from './composition.mjs'
import {Threshold,Steady,titleMark} from './steady.mjs'
import {mapRoom,adjust,profile} from './survey.mjs'
import {mountCityVisitor} from './chora-visitor.mjs'
import {installTouch} from './phone.mjs'
import {onQuality} from './quality.mjs'
import {stopStreet} from './district-load.mjs'
import {approachArbor,leaveShuttle,openArbor,closeArbor,previewLift} from './arbor.mjs'
import {prepareDryBark} from './shots/tree/growth.mjs'
import {liftDisplay,percentOf} from './lift-progress.mjs'
import {World} from './world.mjs'
import {bindExhibits,openingReady} from './first-view.mjs'
import {RailCamera,names,takeKeys,takeLimit} from './rail-camera.mjs'
import {shortcuts} from './viewfinder.mjs'
import {places,station,Passage} from './route.mjs'
import {readJSON} from './city.mjs'
import {Railway,Guide} from './tracks.mjs'
import {Company} from './company.mjs'
import {Lenses} from './lenses.mjs'
import {bookmark,checkpoint,nearestDoor,pick,makeCounter} from './market.mjs'
import {Ambience} from './sound.mjs'
import {Boundary} from './boundary.mjs'
import {Vector3,MathUtils} from 'three'
const $=s=>document.querySelector(s)
const id=k=>document.getElementById(k)
const wait=ms=>new Promise(done=>setTimeout(done,ms))
const {clamp}=MathUtils
const city=id('city'),canvas=id('world'),load=id('load'),frame=id('arbor'),guide=id('instructions')
const frontispiece=makeTitle(city)
let firstTitle=true
const more=id('more'),keys=new Set(),amb=new Ambience({sharedClock:true,travelRate:waterRate})
const bound=x=>clamp(x,0,1)
const accessibility=matchMedia('(prefers-reduced-motion: reduce)')
// Optional 48 Hz screening clock. Keep the normal idle / travel limits
// for regular visitors, touch devices and reduced-motion sessions.
const cinemaClock=new URLSearchParams(location.search).get('fps')==='48'&&!matchMedia('(pointer: coarse)').matches
let world,survey,phase='loading',time=null,paused=false,valid=false,run=false,goal=null,entry=false
let d=0,speed=0,stepper=0,nudging=false,clock=0,last=0,lastVisible=0,startTravel=0,reduced=accessibility.matches
let view=0,first=false,ready=false,posed=false,failed=false,upperReady=false,problem=''
let noticeTimer=null,frames=0,checkIn=0,touched=false,slower=0,faster=0
let userInput=null,tabFocus=false,picker=null,tilt=null
const rig=new RailCamera(),meridian=new Meridian()
const boundary=new Boundary(amb,announce,()=>!!world?.companions?.revealReady)
const passage=new Passage(),landmark=new StopView(),threshold=new Threshold(),steady=new Steady()
let director,pad,shopFloor
let rail,pocket,company,unit,lenses,showItem,changing=null,destination=null,shopOnArrival=null
const signs={
  arrowLeft:'<path d="M20 12H5m6 6-6-6 6-6"/>',
  vista:'<path d="M3 8V4h5m8 0h5v4M3 16v4h5m8 0h5v-4M4 16l5-6 3.5 4 3-3 4.5 5"/><circle cx="15.5" cy="7.5" r="1"/>',
  side:'<path d="M2.5 19.5h19M4 13V6h16v7M8 13V9m8 4V9M4 16.5h16"/>',
  fly:'<path d="m3 8 18-5-5 18-4.2-8.8ZM12 12 21 3"/>',
  director:'<rect x="3" y="5" width="14" height="14" rx="2"/><path d="m17 10 5-3v10l-5-3M6 12h5m-2.5-2.5v5"/>',
  free:'<ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-27 12 12)"/><circle cx="12" cy="12" r="7.5"/><path d="m16 3 3.4 1-1.2 3"/>',
  switch:'<path d="M12 21v-7L5 7m7 7 7-7M5 12V7h5m4 0h5v5"/>',
  door:'<path d="M4 21h16M6 21V9a6 6 0 0 1 12 0v12m-4-8h.3M6 9h12"/>',
  more:'<path stroke-width="3" d="M5 12h.05M12 12h.05M19 12h.05"/>',
  eye:'<path d="M2 12C7 3 17 3 22 12C17 21 7 21 2 12Z"/><circle cx="12" cy="12" r="3.2"/>',
  following:'<path d="M3 7V4h5M21 7V4h-5M3 17v3h5M21 17v3h-5M7 18a5 5 0 0 1 10 0"/><circle cx="12" cy="9" r="3"/>',
  less:'<path d="M3 12h9m-7-5h6M2 17h6m8-11v12m5-12v12"/>',
  normal:'<path d="M3 12h8M5 7h5M2 17h6m7-12 7 7-7 7V5Z"/>',
  hideHud:'<path d="M2.5 12c2.8-4.3 6-6.5 9.5-6.5s6.7 2.2 9.5 6.5c-2.8 4.3-6 6.5-9.5 6.5S5.3 16.3 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/><path d="m3 21 18-18"/>',
  shrink:'<path d="M3 9h6V3M21 9h-6V3M3 15h6v6m12-6h-6v6"/>'
}
Object.assign(icons,signs)
function title(el,label){
  setCaption(el,label)
}
function identify(key,symbol,label){
  const el=id(key)
  if(el.dataset.icon!==symbol){el.innerHTML=icon(symbol);el.dataset.icon=symbol}
  if(key==='auto'&&label!=='继续游览'){
    const pause=symbol==='pause',zh=pause?'暂停巡游（空格）':'沿轨巡游（空格）',en=pause?'Pause tour (Space)':'Start tour (Space)'
    if(caption(zh,en)!==el.title)setCaption(el,zh,en)
  }else if(caption(label)!==el.title)title(el,label)
}
function announce(text,duration=2300){
  clearTimeout(noticeTimer)
  label(id('notice'),text)
  if(duration>0)noticeTimer=setTimeout(()=>label(id('notice'),''),duration)
}
function setPhase(next){
  if(phase===next)return
  phase=next;city.dataset.phase=phase
  // The lift opens itself as soon as the docking motion finishes.
  id('release').hidden=true
  id('travel').inert=['arriving','upper','exit'].includes(phase)
  if(!['opening','waiting','arriving','upper','exit'].includes(phase))delete city.dataset.jetty
  updateLabels()
}
let chrome=null,connected=false,lastCheck=0,checkId=0
const joyHere=at=>connected?joyDoor(rail,at):undefined
const nearby=d=>joyHere(d)??innDoor(d)??nearestDoor(d)
const language=()=>document.documentElement.lang
const walking=()=>!!(run||entry||goal!==null||stepper||Math.abs(speed)>.04||pad?.axis(keys))
const stationary=()=>phase==='street'&&!paused&&!city.inert&&!rig.flying&&!invitation&&!threshold.arriving&&
  !shopFloor?.active&&!meridian.active&&!walking()&&!platform.tram&&!boundary.inVoid
function setConnection(open){
  connected=openGates(open)
  city.dataset.joy=connected?'ready':'closed'
  pocket?.refreshGate()
}
async function checkGates(){
  const ticket=++checkId
  lastCheck=performance.now()
  const open=await gateReady()
  if(ticket===checkId&&!departure.busy)setConnection(open)
}
const departure=leaveByDoor({
  language,
  valid:port=>stationary()&&joyHere(d)===port,
  freeze(){
    ++checkId
    speed=0;clearIntent(true);freeze()
    city.inert=true
    city.dataset.crossing='joy'
    id('visit').hidden=true
    announce(caption('正在确认入口…','Checking the entrance…'),0)
  },
  save(port){
    remember()
    markLanding(port,language())
  },
  release(){
    delete city.dataset.crossing
    city.inert=false
    announce('')
    unfreeze()
    chrome?.wake()
  },
  notify(){
    setConnection(false)
    lastCheck=performance.now()
    announce(caption('快乐发酵池暂时无法连接，您仍在原处。','The Vat of Fermented Joy is unavailable. You are still here.'),3600)
  },
  move:url=>location.assign(url)
})
window.addEventListener('pageshow',event=>{
  if(!event.persisted||!valid)return
  departure.cancel()
  setConnection(false)
  checkGates()
})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)departure.suspend()
  else if(valid&&!departure.busy&&performance.now()-lastCheck>5000)checkGates()
})
// The street fork takes priority over the duet. On the pier, movement
// itself boards each vehicle. L and the lift pin opt into a guided walk.
const atSill=()=>phase==='street'&&(entry||Math.abs(rail.to(d,0))<2.34)
const platform=new Station()
const onFoot=()=>phase==='street'||phase==='approach'&&!platform.tram
const homeward=()=>phase==='down'||phase==='exit'||phase==='approach'&&platform.back
const atFork=()=>phase==='street'&&!rig.flying&&!shopFloor?.active&&!meridian.active&&!invitation&&!entry&&junction(rail,d,company.n)
let turnView=null,entryTurn=0
const duetView=new DuetView()
let invitation=null
function offerHand(){
  if(phase!=='street'||rig.flying||meridian.active||!company?.n)return
  if(invitation){
    invitation.leaving=true
  }else{
    leaveControls();clearIntent(true);clearOverlay()
    if(first)first=false
    invitation={t:-1,weight:1,leaving:false}
    if(threshold.active)threshold.interrupted=true
  }
  canvas.focus({preventScroll:true})
  updateLabels()
}
function reach(shot,dt){
  const a=invitation
  if(!a)return
  if(phase!=='street'||rig.flying||meridian.active){invitation=null;return}
  if(first||stepper||run||goal!==null||pad?.axis(keys))a.leaving=true
  if(a.leaving){
    if(a.t<0){invitation=null;return}
    a.weight=Math.max(0,a.weight-dt/.68)
    if(!a.weight){invitation=null;return}
  }
  if(a.t<0){
    // Ease out of a walk or first-person view before bringing the hands together.
    if(threshold.active||Math.abs(speed)>.001||view>.001||Math.abs(company.heading-company.turn)>.005)return
    a.t=0
  }else a.t+=dt
  if(a.t>=DUET_SECONDS){invitation=null;return}
  duetPose(shot,a.t,MathUtils.smoothstep(a.weight,0,1),rail)
}
function interact(){
  if(phase==='approach')return
  if(phase==='street'){
    if(invitation){offerHand();return}
    if(meridian.active){if(meridian.exploring)showItem(atelier);return}
    if(nearby(d)){doors();return}
    if(!atSill()&&!meridian.active){offerHand();return}
    if(atSill()&&!entry){ride();return}
  }
  if(phase!=='up'&&(phase!=='waiting'||failed))lift()
}
const targetAt=(x,y,d,world)=>(stationary()?hitGate(joyHere(d),x,y,world.camera,canvas):undefined)??
  world.inn?.pick(x,y,d)??pick(x,y,d,world)
function updateRide(retry){
  const button=id('ride'),turn=id('touch-return')
  // The landing still accepts R, but E never opens the doors. Only a
  // failed transfer needs both the retry and the safe return at once.
  const hideReturn=phase!=='docked'&&phase!=='opening'&&!retry
  const hide=!entry&&phase!=='up'&&phase!=='down'&&phase!=='waiting'
  if(button.hidden!==hide)button.hidden=hide
  if(turn.hidden!==hideReturn)turn.hidden=hideReturn
  city.toggleAttribute('data-retry',retry)
  const key=hide||rig.flying?null:entry?'R L':phase==='down'||retry?'E':'R'
  if(button.getAttribute('aria-keyshortcuts')!==key){
    if(key)button.setAttribute('aria-keyshortcuts',key)
    else button.removeAttribute('aria-keyshortcuts')
  }
  if(!hide)label(id('trip'),entry?'停止前往':retry?'重试':phase==='down'?'重新上行':'下行')
}
// Reflect each new sample immediately, without queuing mutations for
// unchanged language, input hints, poses or diagnostic state.
function publishField(key,value){
  if(city.dataset[key]!==value)city.dataset[key]=value
}
function updateHidden(el,value){
  if(el.hidden!==!!value)el.hidden=!!value
}
function updateAttribute(el,key,value){
  if(value===null){
    if(el.hasAttribute(key))el.removeAttribute(key)
  }else if(el.getAttribute(key)!==value)el.setAttribute(key,value)
}
function updateLabels(){
  if(!survey||!rail||shopFloor?.active)return
  const on=phase==='street'
  const flying=rig.flying
  const down=phase==='down'
  const jump=phase==='waiting'&&failed
  const junctionHere=atFork()
  const stage=phase==='approach'?approachAt(time,platform.tram):junctionHere==='fork'?'fork':''
  if(phase==='approach'){
    const toward=(platform.tram?platform.returning:platform.streetAhead)?'street':'lift'
    if(city.dataset.toward!==toward)city.dataset.toward=toward
  }else if(city.hasAttribute('data-toward'))delete city.dataset.toward
  if(stage){
    if(city.dataset.approach!==stage)city.dataset.approach=stage
  }else if(city.hasAttribute('data-approach'))delete city.dataset.approach
  updateRide(jump)
  const room=on?rail.branch(d):null
  // Hold the approaching title under the fade. The location is only
  // allowed to change after the moving seat has actually cleared the latch.
  const atMirror=time>Gate.below+.005||(time>=Gate.below&&phase!=='up')
  const place=on?(meridian.active?'造物集':stage==='fork'?'树根站':landmark.goal?.name||room?.title||station(d)):time<Gate.step?'树根站台':time<=Gate.sill?'临渊引渡台':time<Gate.rise?'观光轿厢':!atMirror?(down?'降向培养皿':'升向水镜'):time<Gate.dock?'水镜':'玄枝图谱'
  // Keep the retiring location unchanged while its inscription fades.
  if(phase!=='docked')label(id('place'),flying?'空中漫游':place)
  const moving=!!(run||goal!==null)
  const inside=!!meridian.active&&on&&!flying
  identify('auto',moving?'pause':'play',inside?'继续游览':moving?'暂停巡游':'沿轨巡游')
  identify('view',inside?'arrow':first?'following':'eye',inside?'返回街道':first?'切到第三人称':'切到第一人称')
  const eye=id('view')
  const takes=id('takes'),firstRow=takes.querySelector('.divider')
  if(inside){
    if(eye.parentNode!==id('transport'))id('transport').append(eye)
  }else if(!flying){
    if(eye.parentNode!==takes)takes.insertBefore(eye,firstRow)
    if(!eye.querySelector('.duo')){
      const text=document.createElement('span'),key=document.createElement('kbd')
      label(text,first?'切到第三人称':'切到第一人称',first?'Third person':'First person')
      key.textContent='V';eye.append(text,key)
    }
  }else if(eye.parentNode===takes)id('transport').append(eye)
  updateHidden(eye,flying)
  if(inside&&!eye.querySelector('.duo')){
    const text=document.createElement('span')
    label(text,'返回街道','Back to street')
    eye.append(text)
  }
  if(inside!==city.hasAttribute('data-instrument'))city.toggleAttribute('data-instrument',inside)
  const counter=on?nearby(d):null
  city.toggleAttribute('data-at-folio',counter?.id==='folio'&&!inside&&!flying)
  const hands=on&&!inside&&!flying&&(!!invitation||!counter&&!atSill())
  const act=id('visit')
  // E and touch can shorten the return only until the .68 s unwind
  // in reach(). Do not advertise a second invitation before it is idle.
  const finishing=invitation&&(invitation.leaving||DUET_SECONDS-invitation.t<=.68)
  const starting=hands&&!invitation&&speed===0&&(!!stepper||!!pad?.axis(keys))
  act.toggleAttribute('data-hands',!!hands&&!invitation)
  const hideAction=hands
    ?(invitation?finishing:threshold.arriving||moving||Math.abs(speed)>.04||first||starting||city.dataset.hud==='quiet')
    :!counter||counter.closed===true||!stationary()
  updateHidden(act,hideAction)
  if(counter?.joy&&!act.hidden){
    if(act.dataset.joyGate!==counter.id)act.dataset.joyGate=counter.id
  }else if(act.dataset.joyGate)delete act.dataset.joyGate
  const atTable=inside&&meridian.exploring
  city.toggleAttribute('data-at-table',atTable)
  updateHidden(id('folio-notes'),!atTable)
  updateAttribute(eye,'aria-keyshortcuts',inside?'V Escape':'V')
  updateAttribute(act,'aria-keyshortcuts',hands||atTable?'E':'E B')
  if(on)picker?.route(d,changing??preferred)
  if(hands){
    updateAttribute(act,'aria-haspopup',null);updateAttribute(act,'aria-label',null)
    // Use the actual sustained clasp. The first brief touch is an offer.
    if(!invitation)label(id('tenant'),'牵手','Hold hands')
    else if(!finishing){
      if(city.dataset.duet==='hold')label(id('tenant'),'松手','Let go')
      else if(invitation.t<DUET_SECONDS/2)label(id('tenant'),'取消','Cancel')
      else label(id('tenant'),'结束互动','Finish')
    }
  }else if(counter){
    const panel=!counter.joy&&!counter.closed&&!counter.inn&&counter.id!=='folio'&&counter!==workshop
    if(panel!==id('visit').hasAttribute('aria-haspopup')){if(panel)id('visit').setAttribute('aria-haspopup','dialog');else id('visit').removeAttribute('aria-haspopup')}
    const name=id('tenant')
    if(counter.joy)label(name,'进入快乐发酵池 · '+counter.side,'Enter the Vat · '+(counter.bay===14?'West':'South'))
    else if(counter===workshop)label(name,'进入骨汤工坊','Enter Brothforge Workshop')
    else if(!counter.closed)label(name,'查看'+counter.title,'View '+counter.english)
    updateAttribute(act,'aria-label',counter.joy?caption('进入快乐发酵池 · '+counter.side,'Enter The Vat of Fermented Joy · '+counter.walk):null)
  }
    const hint=on?(changing?'沿原路折返到岔口':goal!==null?'前往 '+(entry?'树根站台':destination||places.find(k=>k.at===goal)?.name||station(goal)):
    run?'空格暂停 · F 环视 · G 飞行':'W / S 行走 · 空格巡游 · Q 选路'):
    (jump?'按 R 返回下界':phase==='waiting'?'银杏正在展开':'')
  if(phase==='approach'){
    if(entry)label(id('hint'),'沿轨乘梯 · R 停止','To the lift · R to stop')
    else if(stage==='tram')label(id('hint'),'自动摆渡','Crossing')
    else if(stage==='gate'||stage==='platform')label(id('hint'),platform.streetAhead?'↑ 回街 · ↓ 进梯':'↑ 进梯 · ↓ 回街',platform.streetAhead?'↑ Street · ↓ Lift':'↑ Lift · ↓ Street')
    else if(platform.streetAhead)label(id('hint'),'↑ 回街 · ↓ 登车','↑ Street · ↓ Shuttle')
    else label(id('hint'),'↑ 登车 · ↓ 回街','↑ Shuttle · ↓ Street')
  }
  else if(down)label(id('hint'),'拖动环顾','Drag to look around')
  else if(!on&&!hint)label(id('hint'),'拖动环顾 · R 下行','Drag to look · R to descend')
  else if(stage==='fork'&&!entry&&!run&&goal===null)label(id('hint'),'↑ 进站 · → 去市集','↑ Station · → Market')
  else if(on&&!meridian.active&&!flying&&!run&&goal===null)label(id('hint'),...pad.hint(!hands&&!act.hidden?counter:null))
  else if(meridian.active)label(id('hint'),atTable?'E 项目介绍 · V 返回街道':'',atTable?'E About · V Back to street':'')
  else label(id('hint'),flying?'WASD 飞行 · E 升 Q 降 · 拖动环顾 · G 返回':hint)
}
function currentKind(){return rig.flying?'fly':lenses.free?'free':rig.kind}
function captionEnglish(mode){
  return ({follow:'Follow',vista:'Wide shot',side:'Side view',fly:'Flight',free:'Free look'})[mode]||'Choose a view'
}
function optics(){
  const mode=currentKind(),key=names[mode]
  label(id('take'),key)
  setCaption(id('mode'),key+'，选择拍摄视角','Camera · '+captionEnglish(mode))
  id('mode').firstElementChild.innerHTML=icon(mode==='follow'?'director':mode)
  city.dataset.flight=String(rig.flying)
  id('airborne').hidden=!rig.flying
  if(picker){
    const tray=document.querySelector('#airborne .homeward')
    for(const action of [id('rejoin'),id('aerial')]){
      if(rig.flying)id('takes').insertBefore(action,id('takes').querySelector('.divider'))
      else tray.append(action)
    }
  }
  picker?.mark(mode)
  updateLabels()
}
function chooseLens(mode){
  if(meridian.active&&mode!=='follow'){meridian.out(()=>chooseLens(mode));return}
  if(phase!=='street')return
  clearOverlay()
  const calm=profile.calm||reduced
  if(mode==='fly'){
    if(!rig.flying){
      announce('');clearIntent(true);leaveControls();speed=0
      rig.depart()
      // Prepare only the costume while taking the controls. The actor at
      // the water can wait until a visitor has reached the first sign.
      world.companions.prepareReveal?.()
    }
  }else{
    if(rig.flying){
      leaveControls()
      boundary.leave()
      rig.land(calm)
    }
    // A flight only borrows the lens. Rejoining keeps first person, the
    // user's gaze and the composition of any selected landmark.
    if(mode==='free'){
      if(!lenses.free)lenses.toggle()
    }else if(mode!=='return'){
      if(lenses.free)lenses.toggle()
      if(first)first=false
      landmark.reset()
      lenses.neutral()
      rig.select(mode,calm)
      if(mode==='vista'&&!city.classList.contains('cleared')&&(d<46.5||d>136.1||d>81.4&&d<91.3))announce('接近翻转段时自动拉远，可从推荐机位直达',2550)
    }
  }
  userInput=null
  optics()
  canvas.focus({preventScroll:true})
}
function switchLens(){
  if(phase==='street')chooseLens(rig.flying?'return':lenses.free?rig.kind:'free')
}
function recommended(kind){
  if(phase!=='street')return
  if(kind==='air'){
    // A room exit owns the camera until the party reaches the street.
    // Defer the complete request, so panorama runs with a live flight.
    if(meridian.active){meridian.out(()=>recommended(kind));return}
    // Home can also be pressed during a flight. The new overlook borrows
    // neither the held ascent nor a notice issued at the old location.
    if(rig.flying){
      leaveControls()
      boundary.leave()
      delete rig.flight.noticeSpeed
    }
    chooseLens('fly')
    rig.overlook([[31.36,20.4,-14.83],[-9.1,8.2,-34.15],74],profile.calm||reduced)
    if(matchMedia('(pointer:coarse)').matches)announce('拖动环顾，双指开合缩放',1780)
  }else if(kind==='vista'){
    // End on the red vault and the inverted skyline while the composition
    // still has lateral space. The walk can continue through the arch.
    const narrow=bound((1.51-world.camera.aspect)/.945)
    const end=103.487+.863*narrow+.381*bound((company.n-1)/4)
    transport({at:129.481,style:'vista',place:'弦桥 · 翻转远景',sign:-1,through:end})
  }else{
    transport({at:29.82,style:'side',place:'市集 · 横版平拍'})
  }
}
function detent(idx){amb.detent?.(idx)}
function freeze(){
  leaveControls()
  clearOverlay()
  paused=true
  amb.browse(true)
}
function unfreeze(){
  last=0;paused=false;amb.browse(false);shopFloor?.closeCard()
  canvas.focus({preventScroll:true})
}
function remember(shop){
  if(!rail||phase!=='street')return
  const snapshot={d,clock,view,first,reduced,quiet:amb.quiet,shop:shop?.id,
    paths:rail.snapshot(),entered:rail.origin(d),lens:lenses.state(),company:company.snapshot(),
    roomAt:meridian.at,stall:world.stalls?.state(),guide:unit.snapshot(),steady:steady.state(),rig:rig.state(),stop:landmark.goal?.name,progress:landmark.progress}
  checkpoint(snapshot)
}
function visit(item){
  if(!item||phase!=='street'||shopFloor?.active)return
  if(item.joy){departure.go(item);return}
  if(item.closed){
    detent(0);announce(item.inn?caption('施工中','Under construction'):'建设中，敬请期待',1850);return
  }
  if(meridian.active&&item.id!=='folio'){meridian.out(()=>visit(item));return}
  if(item===workshop){
    leaveControls();clearOverlay()
    if(first||rig.kind!=='follow'||lenses.free||rig.flying)chooseLens('follow')
    const miss=Math.abs(d-item.at)
    const beside=miss<.19||miss<=Math.min(.64,.084+speed*speed/10.674)
    if(!beside){drive(item.at,false,item.name,null,item);return}
    clearIntent();invitation=null
    detent(1);neutral()
    shopFloor.enter(company.turn,d,speed)
    speed=0
    return
  }
  if(item.id==='folio'){
    if(meridian.exploring){showItem(atelier);return}
    if(meridian.active)return
    if(Math.abs(d-meridian.point)>.0002){drive(meridian.point,false,item.name,null,item);return}
    leaveControls();clearIntent();clearOverlay()
    if(first||rig.kind!=='follow'||lenses.free)chooseLens('follow')
    speed=0;detent(1);meridian.enter()
    return
  }
  if(nearestDoor(d)===item){
    clearIntent()
    speed=0
    showItem(item)
  }else drive(item.at,false,item.name,null,item)
}
function doors(){
  const entry=nearby(d)
  if(entry)visit(entry)
}
function change(branch,side,stop=false,at){
  if(phase!=='street'||!branch)return
  if(changing&&!stop){clearIntent();return}
  const entered=!stop&&d>=branch.start&&d<=branch.end?rail.origin(d):0
  const action=rail.plan(d,branch,side,company.n,entered,stop,at)
  drive(action.goal,false,side?branch.title:branch.main,action.next,null,!stop)
}
// A route preference must not start a tour or throw the points
// underneath a traveller. On an occupied section, wait for clearance.
let preferred=null
function clearOf(branch){
  return d<=rail.clearance(branch,company.n,1)||d>=rail.clearance(branch,company.n,-1)
}
function selectPath(branch,side){
  if(!branch||phase!=='street'||rig.flying||meridian.active)return
  if(changing?.r===branch){clearIntent();speed=0}
  const waiting=branch.enabled!==side&&!clearOf(branch)
  preferred=waiting?{r:branch,side}:null
  if(!waiting)branch.enabled=side
  if(branch.id!=='veranda')announce(waiting?caption('下次到岔口生效','Applies at the next fork'):'已选择 '+(side?branch.title:branch.main),1560)
  updateLabels()
}
function fork(){
  if(meridian.active)return
  if(changing){clearIntent();return}
  const branch=rail.offer(d)
  if(branch)selectPath(branch,!(preferred?.side??branch.enabled))
  else picker?.points()
}

function transport(site){
  if(phase!=='street')return
  clearIntent();leaveControls();clearOverlay()
  preferred=null
  meridian.reset();director?.reset(site);shopFloor?.reset();invitation=null;duetView.reset()
  d=site.at;speed=view=0;first=false;turnView=null
  rail.observe(d,d,site.sign??1)
  if(rig.flying)boundary.leave()
  rig.teleport(site.style)
  for(const r of rail.routes)if(r===site.turn||d>r.start&&d<r.end)r.enabled=r===site.turn
  // Remember a first reveal. A map jump does not replay it.
  company.reset();company.turn=company.heading=site.sign<0?1:0
  unit=new Guide(survey,{clock:unit.clock,facing:site.sign??1})
  lenses=new Lenses(rail,{seen:lenses.seen,reveals:lenses.reveals})
  landmark.anchor=null
  landmark.progress=site.stop?1:0
  if(site.stop)landmark.show(site.stop)
  steady.reset()
  firstTitle=false
  threshold.open(!!site.open&&!reduced)
  if(site.open)unit.clock=73.433
  optics();last=0
  if(site.id==='lift'){
    // Land on the outside sill, facing the open doors. A teleport skips
    // the outbound shuttle, so start its cancellable prefetch here.
    turnView=null
    board(Gate.sill)
    approachArbor(frame,profile.grade)
  }
  // Cold links (including ?shop=workshop) receive their first exposure
  // from boot after material preparation, just like the main entrance.
  if(valid)draw(0)
  if(site.through!=null)drive(site.through,false,'倒悬弦桥')
  if(!site.open)announce(site.place||'',1280)
}
// Walking to the root fork ends on the street. Only a deliberate choice
// of the lift destination guides the travellers through both crossings.
function walkTo(site){
  if(phase!=='street')return
  if(meridian.active){meridian.out(()=>walkTo(site));return}
  if(rig.flying)chooseLens('return')
  clearIntent();leaveControls();clearOverlay()
  preferred=null
  if(site.id==='lift'){drive(0,true);return}
  if(site.turn){change(site.turn,true,true,site.at);return}
  const route=rail.routes.find(r=>site.at>r.start&&site.at<r.end)
  if(!route?.enabled){drive(site.at,false,site.place);return}
  const action=rail.plan(d,route,false,company.n)
  if(action.next)action.next.goal=site.at
  drive(action.next?action.goal:site.at,false,site.place,action.next)
}
let loaded=0
function progress(v){
  const step=id('arrival-step')
  if(step){
    if(v>=.965)label(step,'准备首帧','Opening view')
    else if(v>=.54)label(step,'处理光影','Preparing lighting')
    else if(v>=.46)label(step,'装配场景','Assembling scene')
    else label(step,'载入街区','Loading city')
  }
  const percent=Math.max(loaded,Math.round(clamp(v,0,1)*100))
  if(percent===loaded)return
  loaded=percent
  const bar=id('bar')
  bar.style.width=percent+'%'
  bar.parentElement.setAttribute('aria-valuenow',String(percent))
  id('percent').value=percent+'%'
}
function showError(error){
  stopStreet();crossing.end()
  connection++;arborDoc=null
  closeArbor(frame)
  amb.releaseLanding()
  boundary.root.hidden=true
  city.classList.remove('seized')
  console.error(error)
  if(valid)remember()
  amb.suspend(true)
  valid=false;city.inert=true;load.inert=false;load.hidden=false;load.classList.remove('gone')
  id('reload').hidden=false
  const graphics=/webgl|图形设备|图形上下文/i.test(String(error?.message||error))
  label(id('issue'),(graphics?'浏览器暂时无法显示三维场景。':'这次没能载入完整的街景。')+'可重试，或打开图文。')
}
function menu(state){
  if(state)picker?.resetTouches()
  id('tools').classList.toggle('open',state)
  more.setAttribute('aria-expanded',String(state))
}
// A clean view may cross the mirror. This is confined to the embedded
// observer. The first touch, Tab or H restores the controls immediately.
function observerView(){
  const doc=frame.contentDocument
  if(!doc?.querySelector('.experience'))return
  if(!doc.getElementById('chora-view')){
    const style=doc.createElement('style')
    style.id='chora-view'
    style.textContent=`
      html[data-chora-clear] .experience:is([data-presentation="overview"],[data-presentation="opening"]) >
      :is(.opening-caption,.masthead,.view-controls,.atlas-footer,.question-invitation,.compass-note,.scene-vignette){
        visibility:hidden!important;pointer-events:none!important;opacity:0!important
      }`
    doc.head.append(style)
    const reveal=()=>doc.documentElement.removeAttribute('data-chora-clear')
    doc.addEventListener('pointerdown',reveal,true)
    doc.addEventListener('keydown',event=>{
      if(event.isComposing||event.ctrlKey||event.metaKey||event.altKey||event.repeat||
         event.target.closest?.('input,textarea,[contenteditable],dialog'))return
      if(event.code==='KeyH'){
        event.preventDefault();doc.documentElement.toggleAttribute('data-chora-clear')
      }
      if(event.code==='Tab'||event.code==='Escape')reveal()
    },true)
  }
  doc.documentElement.removeAttribute('data-chora-clear')
}
function quiet(state){
  city.classList.toggle('cleared',state)
  id('restore').hidden=!state
  $('.chrome').inert=state||!!shopFloor?.active
  if(state)canvas.focus({preventScroll:true})
  else {
    chrome?.wake()
    if(document.activeElement===id('restore')||document.activeElement===document.body)canvas.focus({preventScroll:true})
  }
}
function neutral(){
  rig.magnify=0
  landmark.reset()
  lenses?.neutral()
}
function clearIntent(keepLandmark=false){
  platform.cancel()
  if(!keepLandmark)landmark.reset()
  goal=null;entry=run=nudging=false;stepper=0
  changing=destination=shopOnArrival=null
  updateLabels()
}
function leaveControls(){
  platform.cancel();platform.last=''
  pad?.reset();shopFloor?.cancelInput()
  picker?.resetTouches()
  keys.clear();stepper=0;userInput=null;rig.down.clear()
  if(rig.flight){
    const o=rig.flight
    o.v.set(0,0,0);o.push=false
    o.targetX=o.yaw;o.targetY=o.pitch
  }
}
function pressed(){
  amb.start().catch(()=>announce('环境音暂未载入，行走不受影响'))
  if(!touched){performance.mark('chora:input');touched=true}
}
function play(){
  if(phase==='approach'&&entry){clearIntent();return}
  if(meridian.active){meridian.out(()=>play());return}
  if(phase!=='street'||rig.flying)return
  if(goal!==null||run)clearIntent()
  else{run=true;landmark.reset();if(!lenses.free)lenses.neutral()}
  updateLabels()
}
// A short press completes just the stride. Reaching a named landmark by
// chance must not start the landmark shot or change first-person to third.
function stride(start,delta,raw=''){
  if(meridian.active){delta>0?meridian.enter():meridian.out();return}
  if(phase==='approach'){if(entry)clearIntent();platform.nudge(raw,delta);return}
  if(phase!=='street'||rig.flying)return
  clearIntent()
  if(raw==='up'&&atFork()==='fork'){
    const gap=rail.to(d,0)
    if(Math.abs(gap)<=Math.abs(delta)){enterStation();return}
    delta=Math.sign(gap)*Math.abs(delta)
  }else if(raw==='left'||raw==='right'){
    platform.last=''
    switchTrack(raw)
    if(platform.steer)delta=platform.steer*Math.abs(delta)
  }
  nudging=true;goal=rail.ahead(start,delta)
  updateLabels()
}
function drive(target,lift=false,title=null,turn=null,store=null,keepLook=false){
  if(phase!=='street')return
  if(meridian.active){meridian.out(()=>drive(target,lift,title,turn,store,keepLook));return}
  if(rig.flying)chooseLens('return')
  if(lift){
    leaveControls()
    if(rig.kind!=='follow')chooseLens('follow')
  }
  goal=target;entry=lift;run=nudging=false;landmark.reset()
  if(!keepLook)first=false
  changing=turn;destination=title;shopOnArrival=store
  if((!lenses.free&&!keepLook)||entry)lenses.neutral()
  updateLabels()
  canvas.focus({preventScroll:true})
  if(lift&&lenses.free){lenses.toggle();optics()}
}
function clearOverlay(){menu(false);picker?.close()}
function gaze(){
  if(meridian.active){meridian.out();return}
  if(phase!=='street')return
  first=!first;landmark.reset();if(!lenses.free)lenses.neutral();updateLabels()
  announce(first?'第一人称':'第三人称',1050)
}
function tune(){
  city.toggleAttribute('data-reduced',reduced)
  id('motion').setAttribute('aria-checked',String(!reduced))
}
function sound(enabled){
  if(enabled===amb.quiet)amb.toggle()
  identify('sound',amb.quiet?'mute':'sound',amb.quiet?'打开声音':'关闭声音')
  id('sound').setAttribute('aria-pressed',String(!amb.quiet))
}
function stepInput(value){
  stepper=value
  if(value&&phase==='approach')platform.aim(direction(pad,keys,true),value)
}
function hud(){
  id('brand').innerHTML=brandMarkup('a')
  if(!id('mark').firstElementChild)id('mark').innerHTML=brandIconMarkup
  for(const el of document.querySelectorAll('[data-icon]')){
    el.innerHTML=icon(el.dataset.icon)
    if(el.hasAttribute('aria-label'))title(el,el.getAttribute('aria-label'))
  }
  for(const el of document.querySelectorAll('[data-file]')){
    title(el,el.getAttribute('aria-label'))
    fetch('./brand/'+el.dataset.file+'.svg').then(r=>r.text()).then(t=>el.innerHTML=t)
  }
  id('share').onclick=async()=>{
    menu(false)
    try{await navigator.clipboard.writeText('https://chora.brothforge.com/?lang='+document.documentElement.lang);announce('培养皿链接已复制')}
    catch{announce('培养皿链接  https://chora.brothforge.com/?lang='+document.documentElement.lang,5000)}
  }
  id('motion').onclick=()=>{reduced=!reduced;menu(false);tune();announce(reduced?'已减少环境动态':'已恢复环境动态')}
  accessibility.addEventListener('change',()=>{reduced=accessibility.matches;tune()})
  tune()
  id('sound').onclick=()=>sound(amb.quiet)
  const reflectFullscreen=()=>{
    const active=!!document.fullscreenElement
    id('full').hidden=!document.fullscreenEnabled&&!active
    id('full').setAttribute('aria-checked',String(active))
  }
  reflectFullscreen()
  id('full').onclick=async()=>{
    menu(false)
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
    catch{announce('当前窗口无法进入全屏')}
  }
  document.addEventListener('fullscreenchange',reflectFullscreen)
  more.onclick=()=>{menu(!id('tools').classList.contains('open'))}
  id('restore').onclick=()=>quiet(false)
  id('conceal').onclick=()=>{
    id('exposure').close()
    clearOverlay()
    quiet(true)
  }
  bindManual(guide,{openButton:id('help'),closeButton:id('close'),freeze,unfreeze,detent})
  id('folio-notes').onclick=()=>{if(meridian.exploring)showItem(atelier)}
  id('auto').onclick=play
  id('view').onclick=()=>{picker?.close();gaze()}
  setCaption(id('map'),'地图 (M)','Map (M)')
  id('ride').onclick=()=>{detent(2);ride()}
  pad=walkPad({
    canWalk:()=>onFoot()&&!rig.flying&&!paused&&!city.inert&&!shopFloor?.active,
    sideways:()=>!rig.flying&&!lenses?.free&&(!first||!!atFork())&&!meridian.active&&onFoot()&&!shopFloor?.active,
    start:()=>{
      picker?.resetTouches();userInput=null
      if(phase==='street'){clearIntent();platform.last=''}
      else {entry=false;platform.tap=0}
      clearOverlay()
    },set:stepInput,
    at:()=>d,distance:(a,b)=>rail.to(a,b),stride
  })
  id('reload').onclick=()=>location.reload()
  document.addEventListener('pointerdown',e=>{
    tabFocus=false
    if(!valid||city.inert)return
    if(!e.target.closest('#sound,[data-bfv="sound"],.bfv-drawer'))pressed()
    if(!e.target.closest('#tools'))menu(false)
  },true)
  id('visit').onclick=interact
  id('passage').onclick=id('light').onclick=()=>remember()
  canvas.addEventListener('pointerdown',e=>{
    if(userInput)return
    userInput={id:e.pointerId,x:e.clientX,y:e.clientY,pixels:0}
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove',e=>{
    if(!userInput){
      if(e.pointerType==='mouse'&&world)canvas.classList.toggle('door',phase==='street'&&!rig.flying&&
        !!(shopFloor?.active?shopFloor.pick(e.clientX,e.clientY):targetAt(e.clientX,e.clientY,d,world)))
      return
    }
    if(e.pointerId!==userInput.id)return
    const dx=e.clientX-userInput.x,dy=e.clientY-userInput.y
    const f=(lenses.free||rig.flying?(e.pointerType==='touch'?1.619:1.36):.735)*(reduced||profile.calm?.593:1)/Math.max(359,Math.min(innerHeight,innerWidth))
    userInput.pixels+=Math.hypot(dx,dy)
    if(userInput.pixels>5&&!meridian.active){
      if(shopFloor?.active)shopFloor.drag(dx,dy)
      else if(rig.flying)rig.steer(dx*f,dy*f)
      else if(lenses.free||rig.kind!=='side'||first)lenses.look(dx*f,dy*f,world.camera.aspect)
    }
    userInput.x=e.clientX;userInput.y=e.clientY
  })
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(userInput?.id===e.pointerId)userInput=null}
  canvas.onpointerup=e=>{
    if(!userInput||userInput.id!==e.pointerId)return
    const click=userInput.pixels<6
    userInput=null
    if(!click||phase!=='street'||rig.flying)return
    if(shopFloor?.active){shopFloor.inspect(shopFloor.pick(e.clientX,e.clientY));return}
    if(meridian.active){
      if(meridian.exploring&&world.stalls?.pick(e.clientX,e.clientY)===atelier)showItem(atelier)
      return
    }
    const item=targetAt(e.clientX,e.clientY,d,world)
    if(item)visit(item)
  }
  canvas.ondblclick=neutral
  window.addEventListener('keydown',e=>{
    if(e.target?.closest?.('.bfv-drawer')||document.querySelector('.bfv-drawer[open]'))return
    if(boundary.inVoid&&e.code==='Escape'&&!e.repeat){e.preventDefault();boundary.skip();return}
    if(e.code==='KeyM'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.isComposing&&!e.repeat&&id('atlas').open){e.preventDefault();id('atlas').close();return}
    if(!valid||paused||city.inert||guide.open||e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return
    if(e.keyCode===229||e.target?.isContentEditable||e.target?.closest?.('input,textarea,select'))return
    const k=e.code
    if(k==='Tab')tabFocus=true
    // The first Escape after H restores the interface without leaving a room or changing lens.
    if(k==='Escape'&&city.classList.contains('cleared')){
      e.preventDefault()
      if(!e.repeat)quiet(false)
      return
    }
    if(shopFloor?.active&&k!=='KeyH'){
      if(shopFloor.key(e))e.preventDefault()
      return
    }
    // Preserve native keyboard activation when tabbing. After a mouse or touch
    // press the focused button must not steal the track's Space shortcut.
    if(k==='Space'&&tabFocus&&e.target.closest('button,a'))return
    if(k==='Digit0'||k==='Numpad0'){e.preventDefault();rig.magnify=0;return}
    if(k in takeKeys){
      e.preventDefault()
      if(!e.repeat){pressed();chooseLens(k==='KeyG'&&rig.flying?'return':takeKeys[k])}
      return
    }
    if(['KeyS','KeyW','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyE','KeyL','KeyR','KeyV','KeyF','KeyM','KeyQ','KeyB','KeyH','Escape','ShiftLeft','ShiftRight','Home'].includes(k)){
      e.preventDefault()
      if(e.repeat)return
      if(phase==='approach'&&platform.tram&&pad.isWalk(k)){
        if(entry)clearIntent()
        return
      }
      pressed();keys.add(k)
      if(rig.flying){
        if(k==='KeyM')pocket?.open()
        if(k==='KeyF'||k==='Escape'){chooseLens('return');quiet(false)}
        if(k==='KeyH')quiet(!city.classList.contains('cleared'))
        if(k==='Home')recommended('air')
        return
      }
      if(onFoot()&&pad.isWalk(k)){
        if(phase==='street'){clearIntent();platform.last=''}
        else {entry=false;platform.aim(direction(pad,keys,true))}
        clearOverlay()
      }
      if(k==='Space')play()
      if(k==='KeyE')interact()
      if(k==='KeyL'&&(phase==='street'||entry))lift()
      if(k==='KeyR'){if(entry)clearIntent();else if(['up','waiting','docked','opening'].includes(phase))descend()}
      if(k==='KeyV')gaze()
      if(k==='KeyF')switchLens()
      if(k==='KeyQ')fork()
      if(k==='KeyM')pocket?.open()
      if(k==='KeyB'){
        if(meridian.exploring)id('folio-notes').click()
        else if(!meridian.active)doors()
      }
      if(k==='KeyH')quiet(!city.classList.contains('cleared'))
      if(k==='Home')neutral()
      if(k==='Escape'){clearOverlay();quiet(false);neutral();if(meridian.active)meridian.out();if(phase==='street'||entry)clearIntent()}
    }
  })
  window.addEventListener('keyup',e=>{keys.delete(e.code);shopFloor?.release(e.code)})
  window.addEventListener('blur',leaveControls)
  document.addEventListener('visibilitychange',()=>{leaveControls();last=0;watchPassage()})
  window.addEventListener('resize',()=>{if(world)world.pendingSize=true;menu(false)})
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();showError('浏览器暂时释放了图形设备。请重新加载。')})
  installTouch({descend,neutral})
}
// A second audio device opened during the first stride can block both renderers.
// Only the embedded, same-origin scene can borrow this graph. It never owns it.
frame.addEventListener('arbor:clock',event=>{
  if(!event.detail?.document||event.detail.document!==frame.contentDocument||!observeDocument()||!amb.context)return
  event.detail.clock=amb.context
  event.detail.bank=amb.landing()
})
frame.addEventListener('arbor:waterlight',event=>{
  const {canvas:source,pose,moving}=event.detail||{}
  if(!world||!source||source.ownerDocument!==frame.contentDocument||!observeDocument())return
  // The same parked view can arrive during frame setup, initial readiness
  // and pose confirmation. Keep its first valid exposure. No duplicates
  // while the opaque drum covers the frame. The handshake stays mandatory.
  const {waterline}=world
  if(!moving&&!waterline.live&&waterline.image.width===source.width&&
    waterline.image.height===source.height&&coveredHatch())return
  try{
    if(world.waterline.receive(source,pose,moving)){
      frame.classList.add('registered')
      city.dataset.waterlight=String(1+Number(city.dataset.waterlight||0))
      acceptMirror()
    }
  }catch(error){
    world.waterline.clear()
    frame.classList.remove('registered')
    missed(error.message)
  }
})
function post(type,detail={}){
  frame.contentWindow.postMessage({type,...detail},location.origin)
}
function joined(){
  return !!(!failed&&ready&&posed&&upperReady&&world?.waterline.ready)
}
function acceptMirror(){
  if(!joined()||phase==='arriving')return
  crossing.end()
}
// A live document owns a camera, a reflection and an audio graph together.
// Release all three before switching documents, even after a silent failure.
function detachUpper(){
  crossing.end()
  ready=posed=false
  amb.releaseLanding()
  world.waterline.clear();frame.classList.remove('registered')
  if(phase==='upper'||phase==='arriving'){
    frame.classList.remove('active','crossing')
    frame.inert=true;city.inert=false;last=0
    canvas.focus({preventScroll:true})
    setPhase('waiting')
  }
}
function missed(message){
  delete city.dataset.jetty
  if(!failed){
    failed=true;problem=String(message||'上界暂时无法读取')
    connection++;arborDoc=null
    detachUpper()
    closeArbor(frame)
  }
  if(phase==='waiting'){
    if(city.classList.contains('cleared'))quiet(false)
    announce(matchMedia('(pointer:coarse)').matches?'水镜暂未开启。可重试或下行。':'水镜暂未开启。可重试或按 R 下行。',0)
    const notice=id('notice')
    if(!notice.querySelector('a')){
      const online=document.createElement('a')
      online.href='https://arcanaarbor.brothforge.com/?lang='+document.documentElement.lang
      online.target='_blank'
      online.rel='noopener noreferrer'
      label(online,'打开线上玄枝图谱','Open Arcana Arbor online')
      notice.append(online)
    }
    updateLabels()
  }
}
// An iframe reload keeps its WindowProxy but discards the clock, the
// reflection and the camera pose. Never give control to the new document
// on the strength of a ready message from the old one.
let arborDoc=null,connection=0
function passageState(){
  if(failed)return null
  const entering=phase==='arriving'
  if(!entering&&(joined()||!['up','docked','opening','waiting'].includes(phase)))return null
  return {
    entering,posed,percent:percentOf(frame),passed:time>Gate.below+.005,
    hold:entering||phase==='waiting'||phase==='up'&&time>=Gate.below,
    covered:entering||city.hasAttribute('data-jetty')||city.classList.contains('cleared'),
    timeout:()=>missed(entering?'进入上界超时':'等待玄枝图谱超时')
  }
}
const crossing=liftDisplay(passageState,()=>{
  if(phase==='arriving'){crossing.end();getOff()}
  else if(phase==='up'||phase==='waiting')descend()
})
function watchPassage(){
  crossing.start()
}
function observeDocument(){
  const doc=frame.contentDocument
  if(failed||!doc||doc.URL==='about:blank'||!frame.hasAttribute('src')||
     doc.location.pathname!==new URL(frame.src).pathname||!doc.getElementById('app'))return false
  if(doc===arborDoc)return true
  const reloaded=!!arborDoc
  arborDoc=doc
  if(reloaded){
    detachUpper()
    watchPassage()
  }
  return true
}
frame.addEventListener('load',()=>{
  if(!frame.hasAttribute('src')||frame.contentDocument?.URL==='about:blank'||observeDocument())return
  missed('上界页面未能打开')
})
function prepareUpper(retry=false){
  withdrawing=false
  world.prepareJourney?.()
  prepareDryBark().catch(()=>{}) // joinCrown retries missing files at handoff.
  world.waterline.contact?.prepare()
  const ticket=++connection
  if(retry){failed=false;problem=''}
  const reject=e=>{if(ticket===connection)missed(e.message)}
  world.port().then(()=>{if(ticket===connection){upperReady=true;acceptMirror()}}).catch(reject)
  if(!frame.hasAttribute('src')||retry)openArbor(frame,profile.grade,retry).catch(reject)
  else if(!posed)post('chora:ping')
  watchPassage()
}
window.addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==frame.contentWindow||!e.data||typeof e.data.type!=='string')return
  if(!e.data.type.startsWith('arbor:')||!observeDocument())return
  switch(e.data.type){
    case 'arbor:ready':
      observerView()
      amb.watch?.(frame)
      ready=true
      survey.landing=e.data.observer
      post('chora:pose',{landing:'overview'});break
    case 'arbor:posed':
      if(!ready)break
      posed=true;acceptMirror();break
    case 'arbor:entered':
      if(phase!=='arriving')break
      crossing.end();setPhase('upper');performance.mark('chora:observer')
      break
    case 'arbor:sound':
      if(phase==='upper'&&typeof e.data.enabled==='boolean')sound(e.data.enabled)
      break
    case 'arbor:return':
      if(phase==='upper'||phase==='arriving')getOff()
      break
    case 'arbor:error':missed(e.data.message);break
  }
})
async function arrive(){
  if(phase!=='waiting'||!joined())return
  const entering=arborDoc
  setPhase('arriving')
  watchPassage()
  performance.mark('chora:port')
  leaveControls();clearOverlay()
  city.inert=true;frame.inert=false
  observerView()
  frame.classList.add('active','crossing')
  if(!world.u.registered.value)await wait(reduced?32:246)
  if(phase!=='arriving'||arborDoc!==entering)return
  frame.classList.remove('crossing')
  frame.contentWindow.focus()
  post('chora:enter',{landing:'overview',lang:document.documentElement.lang,sound:!amb.quiet,
    soundActive:!!(amb.engaged&&!amb.paused&&!amb.handed&&amb.context?.state==='running')})
}
async function getOff(){
  setPhase('exit')
  frame.inert=true;city.inert=false
  time=survey.top;neutral();lenses.x=lenses.y=0;last=0
  passage.reset(true)
  amb.suspend(false)
  draw(0)
  await new Promise(requestAnimationFrame)
  frame.classList.remove('active')
  canvas.focus({preventScroll:true})
  if(!world.u.registered.value)await wait(reduced?32:246)
  post('chora:pause')
  descend()
}
// A quick change of direction inside the seal can reuse the same download.
let withdrawing=false
function dropUnfinished(){
  withdrawing=false
  if(joined()||failed)return
  connection++;arborDoc=null
  detachUpper()
  closeArbor(frame)
}
function descend(){
  crossing.end()
  withdrawing=!joined()&&!failed
  if(withdrawing&&!frame.hasAttribute('src'))dropUnfinished()
  announce('')
  neutral()
  setPhase('down')
}
// A shortcut at the fork takes one step. Walking across each vehicle's
// threshold, by hand or on a guided route, is the boarding action.
function ride(){
  if(phase==='street'&&!entry){
    if(atFork()==='fork')enterStation()
    return
  }
  lift()
}
function enterStation(){
  clearIntent();leaveControls();clearOverlay()
  platform.align=true
  faceStation()
  canvas.focus({preventScroll:true})
}
function faceStation(){
  if(rig.kind!=='follow'||first||lenses.free)chooseLens('follow')
  neutral()
}
function carryView(){
  turnView={p:world.camera.position.clone(),q:world.camera.quaternion.clone(),t:0}
}
function switchTrack(raw){
  if(raw===platform.last)return
  const side=platform.choose(raw,atFork(),pad.right)
  if(platform.align&&platform.held)faceStation()
  if(side===undefined)return
  preferred=null
  const branch=rail.offer(d)
  if(branch.enabled!==side){
    // A user can select a turnout after the director has begun framing
    // it. Carry the current camera across the switch, not the actors.
    if(rig.kind==='follow'&&!first&&!lenses.free)carryView()
    branch.enabled=side
  }
  if(branch.id!=='veranda')announce(side?branch.title:branch.main,1350)
}
function walkStation(dt){
  const tram=platform.tram
  const raw=direction(pad,keys,true)
  const axis=stepper||pad.axis(keys)
  if(entry&&!tram&&(raw||axis))entry=false
  time=platform.move(passage,time,survey.base,dt,raw,entry?1:axis,entry)
  // Consume both the boarding press and any new press during the trip.
  if(tram!==platform.tram){
    leaveControls()
    if(platform.tram>0)approachArbor(frame,profile.grade)
    if(platform.tram<0&&!frame.hasAttribute('src'))leaveShuttle()
  }
  if(platform.inCabin(time)){
    entry=false
    lift()
    return
  }
  if(time===survey.base&&platform.back&&passage.facing===1){
    // Complete the turn on the exact entrance footprints. Require a new
    // street press so holding Back never sends the party down the ring.
    company.reset();company.turn=company.heading=entryTurn=0
    leaveControls()
    d=speed=view=0;time=null
    setPhase('street')
  }
}
function lift(){
  clearOverlay()
  if(entry){clearIntent();return}
  if(phase==='approach'){
    if(!platform.inCabin(time))return
    clearIntent();leaveControls();setPhase('up')
    prepareUpper(failed);performance.mark('chora:ride')
    return
  }
  if(phase==='street'){
    drive(0,true)
  }else if(phase==='waiting'&&failed){
    if(time<survey.top)setPhase(time>=Gate.dock?'opening':'up')
    announce('');prepareUpper(true);updateLabels()
  }
  else if(phase==='up'||phase==='waiting')descend()
  else if(phase==='down'){setPhase(time>Gate.dock?'opening':'up');prepareUpper(failed)}
}
function board(at=survey.base){
  // From the market, turn directly into the station without a second
  // pivot. L / map and a manual step use the exact same approach.
  entryTurn=company.turn
  if(at===survey.base&&director.canal?.homeward)carryView()
  const step=at===survey.base&&!entry&&!platform.held
  if(entry){goal=destination=null;leaveControls()}
  platform.start()
  if(step)platform.tap=.66
  passage.reset(false);passage.rate=0
  d=0;speed=0;time=at;neutral()
  setPhase('approach')
}
function advance(dt){
  if(shopFloor?.active){
    speed=0
    shopFloor.advance(dt)
    d=shopFloor.streetAt
    company.brake(.1,0,dt)
    return
  }
  const fast=keys.has('ShiftLeft')||keys.has('ShiftRight')||pad?.sprint
  const raw=direction(pad,keys)
  if(preferred&&clearOf(preferred.r)){
    preferred.r.enabled=preferred.side
    preferred=null
  }
  // A deliberate tour or a new route replaces an unfinished alignment
  // at the fork. Never keep a latent target that fires on the walk back.
  if(goal!==null||run){
    if(platform.align)platform.cancel()
  }else if(!meridian.active)switchTrack(raw)
  const axis=stepper||pad.axis(keys)
  // A lateral choice can overlap W during a turn. The linear ring axis
  // may cancel those two keys, but a deliberate selection still moves.
  const key=platform.steer?platform.steer*(Math.abs(axis)||1):axis
  if(meridian.active){speed=0;meridian.step(dt,key<0,key>0);return}
  let target=key*(fast?3.78:1.583)
  let left=null,unspent=0
  if(run)target=fast?3.78:2.18
  if(goal!==null){
    left=rail.to(d,goal)
    target=Math.sign(left)*Math.min(fast?4.5:3.03,Math.sqrt(Math.abs(left)*7.45))
  }else if(platform.align){
    left=rail.to(d,0)
    target=Math.sign(left)*Math.min(1.583*(platform.held?Math.abs(axis)||1:1),Math.sqrt(Math.abs(left)*7.45))
  }
  if(shopOnArrival===workshop&&left!==null){
    // The final half metre is the measured deceleration into the doorway.
    const route=director.locate(d)
    if(left>=0&&route>=portico.brake&&speed>1.92&&!shopFloor.braking)shopFloor.braking=route
    if(shopFloor.braking&&left>=0){
      const candidate=shopFloor.braking+dt*shotRate
      const next=Math.min(portico.threshold,candidate)
      const delta=director.sample(next).d-d
      if(next<portico.threshold){d+=delta;speed=Math.max(0,delta/dt);shopFloor.braking=next;return}
      // The subframe after contact belongs to the walk through the door.
      // Dropping it here introduces a one-frame hitch at N567.
      unspent=(candidate-next)/shotRate
      d=goal;left=0;shopFloor.braking=null
    }
    target=clamp(target,-2.18,2.18)
  }else shopFloor.braking=null
  const limit=cornerLimit(survey.nearest(0,d),world.camera.aspect,view)
  const side=rail.branch(d,1.92,3)
  let cap=side?Math.min(limit,fast?2.313:1.726):limit
  if(side?.id==='veranda'&&!fast&&!lenses.free){
    // Give the outward-facing sign one readable beat without arresting the walk.
    const t=clamp((Math.abs(side.at-side.tags.notice)-.91)/1.69,0,1)
    cap=Math.min(cap,1.072+.678*t*t*(3-2*t))
    if(rig.kind==='follow'&&(run||profile.calm)){
      const bend=clamp((Math.abs(side.at-5.04)-3.49)/1.84,0,1)
      cap=Math.min(cap,(profile.calm?1.172:1.418)+.56*bend*bend*(3-2*bend))
    }
  }
  if(side&&view>.15)cap=Math.min(cap,fast?1.726:1.358)
  if(!lenses.free){
    if(d>46.4&&d<80.71)
      cap=Math.min(cap,(d<54.7||d>71.1)?(profile.calm?1.648:2.026):2.622)
    if(profile.calm&&d>46.4&&d<114.3)cap=Math.min(cap,1.669)
    // Selecting the outer walk is a change of line. Keep walking pace
    // through the turn even when Q has set a destination beyond it.
    if(!fast&&rig.kind==='follow'&&d>118.8&&d<125.65&&goal!==null)
      cap=Math.min(cap,2.18)
    if(!side&&view<.7&&rig.kind==='follow'&&d>169.77&&d<186.61){
      // Spend two steps on the turn by the west gate so the bridge
      // enters from one edge without a whip pan through the cast.
      const bend=MathUtils.smoothstep(d,169.79,173.22)*(1-MathUtils.smoothstep(d,177.87,179.89))
      const exit=MathUtils.smoothstep(d,179.82,182.8)*(1-MathUtils.smoothstep(d,185.93,186.61))
      cap=Math.min(cap,(fast?3.67:2.47)*(1-bend-exit)+1.653*bend+(profile.calm?.789:1.063)*exit)
    }
    cap=Math.min(cap,takeLimit(d,rig.kind,rail,world.camera.aspect,company.n,reduced||profile.calm,view))
  }
  // Let the couple finish their backstep on the same two marks. Changing
  // heading while the hands are joined would turn the shortest arc inside out.
  if(invitation?.t>=0)target=0
  target=company.brake(clamp(target,-cap,cap),speed,dt)
  const before=speed
  const restart=run&&!fast&&goal===null&&target>0&&speed>=0&&!side&&!lenses.free&&
    rig.kind==='follow'&&director.covers(d,world.camera.aspect,view)
    ?director.departure(d,dt)??director.canal?.stepSpeed(rail,d,dt)??null:null
  if(restart!==null)target=Math.min(target,restart)
  speed+=clamp(target-speed,-dt*5.337,dt*5.337)
  if(Math.abs(speed)<.0001)speed=0
  // The score gives mean velocity over this interval, not the end speed.
  const offset=restart!==null&&Math.abs(speed-target)<1e-7?speed*dt:(speed+before)*dt*.5
  if(left!==null&&(Math.abs(left)<.0035||offset*left>0&&Math.abs(offset)>=Math.abs(left))){
    if(platform.align||entry){
      d=speed=0
      if(!landmark.moving&&!lenses.moving&&steady.initial&&!rig.transition&&!threshold.active&&company.turn===company.heading&&view<=.0001){
        board()
      }
      return
    }
    speed=0;d=goal
    if(nudging){clearIntent();return}
    if(changing){
      const {r,side,goal:to}=changing
      r.enabled=side
      changing=null
      goal=to
      updateLabels()
    }else{
      const stop=places.find(item=>item.at===d)
      if(stop?.atPoint){first=false;if(view>.0001)return}
      const store=shopOnArrival
      clearIntent()
      landmark.show(stop)
      if(store)visit(store)
      if(unspent>0&&shopFloor.active){
        shopFloor.advance(unspent)
        d=shopFloor.streetAt
      }
    }
  }else d=rail.ahead(d,offset)
}
function walk(dt){
  view=lenses.changeView(view,first,company.turn,dt,world.camera.aspect,d)
  // The workshop has one return door. If we approached against the
  // traffic, let the guide roll along its own track to meet us on the far
  // side while we are inside. Never shove it across a live street view.
  if(shopFloor?.mode==='entry'&&shopFloor.n>=portico.releaseGuide)unit.facing=1
  const guide=unit.tick(d,speed,company.n,dt,null,reduced)
  const shot=company.walk(d,speed,dt,guide,view)
  const directing=rig.kind==='follow'&&steady.initial&&(!rig.transition||rig.returning)
  shot.turnout=director.connection(rail,d,company.n)
  shot.eyeTransit=view>0&&view<1&&(world.camera.aspect>=1.145||directing)&&!shopFloor?.active
  shot.scored=directing&&!lenses.free&&!meridian.active&&shot.turnout===1&&director.covers(d,world.camera.aspect,shot.eyeTransit?0:view)
  lenses.walk(shot,d,view,dt,speed,company,reduced||profile.calm,directing)
  if(!shot.eyeTransit)for(const member of shot.party){
    const eye=member.p.clone().addScaledVector(member.u,1.711)
    if(eye.distanceToSquared(shot.cam.p)<.21)member.hide=true
  }
  return shot
}
// Take time for the meniscus to move across the lens. Both lifts use the
// same time law and the same physical position on the way back.
let lastPane=-Infinity
// Use the most recently displayed eye for unsolicited parked exposures.
// The incoming lift frame always tests its own eye before requesting a view.
function coveredHatch(shot){
  if(phase!=='up'||time<Gate.below||passage.rate>=1||world.pendingSize||
    !world.waterline.ready||shot?.handoff)return false
  const c=world.camera
  if(c.view?.enabled||c.zoom!==1||c.filmOffset)return false
  return behindReader(shot??{cam:{p:c.position,q:c.quaternion,fov:c.fov},near:c.near},c.aspect)
}
function trackWindow(shot,anim){
  if(phase==='exit'||!posed||!upperReady||!shot.onLift||shot.flying||shot.cam.p.y<29.16)return
  // The first exposure and handshake always run. While the hatch hides
  // every ray, let the latch open without a second synchronous upper draw.
  if(coveredHatch(shot))return
  if(phase==='docked'&&anim-lastPane<.0833)return
  lastPane=anim
  const tracked=world.camera.aspect>=1.38||!!shot.cue
  const windowEye=tracked&&shot.cue&&director.canal&&rig.kind==='follow'
    ?director.canal.upperObserver(shot.cam,shot.liftTime,survey,Gate.door,Gate.exit):shot.cam
  const pose=survey.cameraDock(windowEye)
  if(tracked&&shot.liftTime>=Gate.first){
    // The submerged and dry renderers share one optical centre on both
    // passes. A second, raised eye breaks continuity at the waterline.
    pose.linkB1=true
    // A narrow landscape window still uses the upper map's mobile optical
    // offset. Width controls that offset independently of the aspect ratio.
    pose.shiftY=innerWidth<700?.04*MathUtils.smoothstep(shot.liftTime,Gate.door,Gate.exit):0
    throughGlass(pose,shot.cam,shot.liftTime,world.camera.aspect,innerWidth)
  }else{
    const level=Math.max(.072,pose.position[1])
    pose.target[1]+=level-pose.position[1]
    pose.position[1]=level
    const end=bound((time-Gate.door)/(Gate.exit-Gate.door))
    pose.shiftY=(survey.landing?.shiftY||0)*end*end*(3-2*end)
  }
  frame.dispatchEvent(new CustomEvent('chora:cabin',{detail:{pose}}))
}
function waterRate(t){
  // Departure from the tree follows the approved return arc. Give the long
  // straight run a gather and release; at both seams the rate is exactly 1
  // with zero slope. The ambience uses this same clock.
  if(t<=Gate.dock||t>=Gate.exit)return 1
  const u=Math.sin(Math.PI*(t-Gate.dock)/(Gate.exit-Gate.dock))**2
  return 1+u*(.8*u-.6)
}
let berthed=0
function stationStep(dt){
  if(phase==='approach')walkStation(dt)
  else if(phase==='up'){
    time=clamp(throughMirror(passage,time,dt,failed||!joined()),Gate.sill,Gate.dock)
    if(failed&&time>=Gate.below){
      setPhase('waiting');missed(problem)
    }else if(time>=Gate.dock){
      berthed=0
      setPhase('docked');performance.mark('chora:berthed')
    }
  }else if(phase==='docked'){
    // Preserve the 46-frame mooring movement in Canal.lift. No extra
    // prompt, page turn or second interaction before the doors open.
    berthed+=dt
    if(berthed>=46/24){
      leaveControls();canvas.focus({preventScroll:true})
      setPhase('opening');performance.mark('chora:released')
    }
  }else if(phase==='opening'){
    time=clamp(passage.step(time,dt,false),survey.base,survey.top)
    if(time<Gate.dock)setPhase('up')
    else if(time>=survey.top&&passage.rate>=0){
      setPhase('waiting')
      if(failed)missed(problem)
    }
  }else if(phase==='down'){
    time=clamp(advanceTo(passage,time,dt*waterRate(time),true,Gate.sill),Gate.sill,survey.top)
    if(withdrawing&&time<Gate.first)dropUnfinished()
    if(time===Gate.sill){
      passage.rate=0
      leaveControls()
      platform.start(true)
      setPhase('approach')
      performance.mark('chora:returned')
    }
  }
}
let sealedFrames=0
function draw(dt,prepare=null){
  // Resizing clears the drawing buffer. Do it only on a turn that will
  // also paint the new image, even if a modal has held the clock still.
  if(world.pendingSize||world.quality!==profile.grade){
    world.quality=profile.grade
    world.resize()
    city.dataset.grade=world.quality
  }
  if(phase==='street'&&dt>0&&!rig.flying){
    const at=d
    advance(dt)
    if(d!==at)rail.observe(at,d)
  }
  let shot
  if(phase==='street')shot=walk(rig.flying?0:dt)
  else{
    stationStep(dt)
    if(time===null)shot=walk(dt)
    else{
      shot=survey.elevate(time,passage.facing,entryTurn)
      shot.woman.speed*=Math.abs(passage.rate)
      shot.man.speed*=Math.abs(passage.rate)
      // The two sight lines meet only after the lens is beyond the door.
      shot.woman.hide=time>Gate.first
      shot.man.hide=time>Gate.first
      company.board(shot,time,unit.tick(d,0,company.n,dt,time,reduced))
      lenses.platform(shot.cam,0,time,lenses.expansion??0,world.camera.aspect)
    }
  }
  const aspect=world.camera.aspect
  let turn=0
  if(keys.has('KeyA')||keys.has('ArrowLeft'))turn+=dt*1.288
  if(keys.has('KeyD')||keys.has('ArrowRight'))turn-=dt*1.288
  if(pad.lateral()||shopFloor?.active)turn=0
  if(turn&&!rig.flying&&(lenses.free||rig.kind!=='side'||first))lenses.look(turn*(profile.calm?.51:1),0,aspect)
  // Reserve the legacy fallback for the free tracks, side views and
  // the unscripted branch. Never double-frame the scored traveller.
  if(!shot.scored&&time===null&&!shot.eyeTransit)
    portrait(shot,aspect,time,view,aspect<1.145&&view>0&&view<1?shot.standing:null)
  shot.person=view
  shot.onLift=time!==null
  shot.liftTime=time
  shot.reveal=lenses.reveal
  const framing=shot.eyeTransit?0:view
  if(time===null&&!shot.scored)rig.arrange(shot,d,rail,aspect,framing)
  if(time===null&&rig.kind!=='side')returnAcross(shot,d,aspect,framing)
  if(time===null&&rig.kind==='follow'&&!rig.flying)world.inn?.frame?.(shot,d,aspect,framing)
  const groundDt=rig.flying?0:dt
  const orbit=time===null&&(lenses.free||!steady.initial)
  const traced=time===null&&(aspect>=1.38||rig.kind==='follow')
  if(traced&&threshold.active&&!boundary.replay(threshold)){
    const moving=Math.abs(speed)>.025||!!stepper||!!platform.align||!!run||!!entry||!!userInput||orbit||first||goal!==null||rig.flying||rig.kind!=='follow'||Math.abs(turn)>.0001
    threshold.follow(groundDt,moving,reduced)
  }
  if(rig.kind==='follow'&&!rig.flying&&
    (time!==null||shot.turnout>0||shopFloor.active)){
    director.frame(shot,{d,dt,aspect,view,intro:traced?threshold:null,
      entering:shopOnArrival===workshop,visit:shopFloor,time,
      down:homeward(),phase,invite:invitation})
  }
  if(shot.eyeTransit)lenses.enterEye(shot,d,view,company)
  if(turnView){
    const from=turnView
    from.t+=dt
    const weight=1-MathUtils.smoothstep(from.t,0,reduced||profile.calm?.43:.91)
    shot.cam.p.lerp(from.p,weight)
    shot.cam.q.slerp(from.q,weight)
    if(!weight)turnView=null
  }
  landmark.frame(shot.cam,aspect,groundDt)
  if(orbit){
    lenses.offset(shot.cam,groundDt,time,survey.top,true)
    steady.walk(shot,lenses,world,groundDt,aspect,view,reduced||profile.calm)
    if(shot.section)shot.section*=1.-bound(steady.join*4)
    if(shot.cue)shot.cue.mix*=1.-MathUtils.smoothstep(steady.join,0,.89)
  }
  if(!traced&&time===null&&threshold.active){
    const moving=Math.abs(speed)>.025||!!stepper||!!platform.align||!!run||!!entry||!!userInput||orbit||first||goal!==null||rig.flying||rig.kind!=='follow'||Math.abs(turn)>.0001
    threshold.draw(shot.cam,aspect,groundDt,moving,reduced)
  }
  if(shot.cue&&!orbit&&!first&&!userInput&&!shopFloor.active&&!turn){
    const settle=Math.exp(-dt*4.1)
    lenses.pan*=settle;lenses.tilt*=settle
    if(Math.abs(lenses.pan)+Math.abs(lenses.tilt)<.00005)lenses.neutral()
  }
  if(!orbit&&!shopFloor?.active)lenses.offset(shot.cam,groundDt,time,survey.top,false)
  publishField('arrival',String(threshold.arriving&&!rig.flying))
  if(threshold.reunion)delete shot.headline
  const age=boundary.actorAge??threshold.returnAge??(time===null&&threshold.active&&!rig.flying?threshold.elapsed+(traced?1.033:0):-1)
  const weight=age<0?0:1-threshold.skip*threshold.skip*(3.-2.*threshold.skip)
  shot.prologue=age;shot.gesture=weight
  if(weight>0)prologuePose(shot,age,weight)
  reach(shot,dt)
  const closeUp=rig.kind==='follow'&&!rig.flying&&!lenses.free&&steady.initial&&!meridian.active&&!reduced&&!profile.calm
  const inverted=!!shot.cue&&Math.abs(d-director.canal.platform)<.72
  // A traveller can step onto this platform while the adjacent street's
  // return is still in flight. Let that one movement decay before clearing.
  const departingFromOutside=duetView.track&&(invitation?.leaving||!invitation)
  duetView.draw(shot,invitation?.t,invitation?.leaving,aspect,dt,closeUp&&(!inverted||departingFromOutside),world.sectors)
  const clasp=shot.prelude?.clasp
  publishField('duet',!invitation?'idle':invitation.leaving?'release':invitation.t<0?'wait':
    (shot.prelude?.reach??0)>.76?'hold':'reach')
  publishField('clasp',clasp?JSON.stringify([clasp.x,clasp.y,clasp.z,shot.prelude.reach]):'')
  boundary.inscribe(frontispiece,firstTitle,age,weight,shot)
  publishField('prologue',age.toFixed(4))
  const anim=reduced?0:clock
  if(time===null)meridian.shoot(shot,aspect)
  const factor=rig.compose(shot,dt,keys,profile.calm||reduced,aspect,time,world.sectors,anim)
  updateHidden(id('scale'),Math.abs(factor-1)<.009)
  if(!id('scale').hidden)label(id('power'),factor.toFixed(2)+'×')
  publishField('zoom',factor.toFixed(4))
  publishField('take',currentKind())
  publishField('easing',String(!!rig.transition))
  publishField('handoff',shot.handoff?shot.handoff.mix.toFixed(5):'')
  publishField('contact',rig.flying?String(rig.flight.contact||0):'')
  publishField('boom',steady.join.toFixed(4))
  if(rig.flying||rig.returning&&!shot.handoff){
    // The original first-person pose no longer describes where the lens is.
    // Protect the moving eye from entering a body or clipping the crown.
    for(const person of [shot.woman,...shot.party]){
      const delta=shot.cam.p.clone().sub(person.p)
      const h=clamp(delta.dot(person.u),.11,person===shot.woman?.997:2.257)
      person.hide=delta.addScaledVector(person.u,-h).lengthSq()<(h>1 ? .289 : .19)
    }
  }else if(shot.eyeTransit||view===1&&(aspect>=1.145||rig.kind==='follow')&&time===null&&!shopFloor?.active)lenses.settleEye(shot)
  else if(view>.85)for(const person of shot.party??[]){
    const face=person.p.clone().addScaledVector(person.u,1.714)
    const v=face.sub(shot.cam.p).applyQuaternion(shot.cam.q.clone().invert())
    if(v.lengthSq()<1.763&&v.z<.25&&Math.abs(v.x)<.69)person.hide=true
  }
  if(rig.flying&&time===null){
    const calm=reduced||profile.calm
    const before=boundary.level
    const breach=boundary.approach(shot.cam.p,anim,dt,calm,rig.flight.push,rig.flight,shot.cam)
    if(!before&&boundary.level===1)world.companions.prepareFlight?.()
    if(breach){
      clearIntent();leaveControls();clearOverlay()
      announce('');city.inert=true;city.classList.add('seized')
      city.dataset.mode='intercept'
      performance.mark('chora:intercept')
      boundary.seize(calm)
      return
    }
  }else boundary.clear()
  if(time===null)pocket?.locate(d,company.turn>.5?-1:1,shot.woman,rig.flying?shot.cam:null)
  const branch=time===null?rail.branch(d):null
  shot.room??=branch?.id??null
  shot.roomAt??=branch?.at
  shot.d=d;shot.flying=rig.flying;shot.shop=d>16&&d<45
  shot.down=homeward()
  // The escapement runs from the scene clock. Only the gauge follows
  // the measured load, and only the verified receiver can open the seal.
  if(!failed&&time!==null&&time>Gate.below-1.8&&time<Gate.below+1.85){
    shot.seal=shot.down||joined()?1:Math.min(.985,crossing.reading/100)
  }
  shot.delta=dt;shot.calm=reduced||profile.calm
  tilt?.(shot,dt,phase==='street'&&!rig.flying&&!userInput&&!meridian.active&&!shopFloor?.active&&
    !threshold.active&&!invitation&&!rig.transition&&!city.inert&&!shot.calm)
  if(shot.cue&&shot.cue.mix<.001){delete shot.cue;delete shot.focalPlane}
  publishField('pathMark',shot.cue?shot.cue.n.toFixed(3):'')
  trackWindow(shot,anim)
  admitGuide(shot)
  // On the voluntary return a fully opaque eclipse covers the stage.
  // Bind both skinned coats before the iris opens, then let the display
  // queue drain. Audio, the user's controls and the clock keep running.
  // Every exposure with *any* visible city still goes through world.draw.
  sealedFrames=shot.interrupt?.black===1?sealedFrames+1:0
  if(prepare)return world.expose(shot,anim,prepare)
  if(sealedFrames<=2)world.draw(shot,anim)
  if(time===null)pad?.view(shot.cam.q,rail.at(d).v,keys,shot.cam.p,shot.woman.p)
  else if(phase==='approach'){
    const held=!!(stepper||direction(pad,keys,true))
    const track=platform.look(time,shot.cam.q,held)
    pad?.view(shot.cam.q,track,keys)
  }
  amb.next(shot,d,time,shot.down)
  updateLabels()
  const up=new Vector3(0,1,0).applyQuaternion(shot.woman.q)
  const angle=Math.acos(clamp(up.y,-1,1))*180/Math.PI
  publishField('distance',d.toFixed(4))
  publishField('slope',angle.toFixed(2))
  publishField('car',shot.height.toFixed(4))
  publishField('sequence',time===null?'':time.toFixed(4))
  publishField('view',first?'first':'third')
  publishField('mode',rig.flying?'flight':lenses.free?'free':'director')
  publishField('reveals',String(lenses.reveals))
  publishField('crane',lenses.reveal.toFixed(5))
  publishField('route',shot.room||'main')
  publishField('roomAt',(shot.roomAt??0).toFixed(4))
  publishField('orrery',world.stalls?.display||'quiet')
  publishField('branch',rail.routes.filter(r=>r.enabled).map(r=>r.id).join(','))
  publishField('count',String(company.n))
  publishField('speed',speed.toFixed(4))
  publishField('travel',changing?'return':entry||goal!==null?'drive':run?'tour':'manual')
  publishField('gravity',shot.gravity.toFixed(5))
  publishField('cutoff',String(Math.round(amb.cutoff??0)))
  publishField('cast',JSON.stringify([shot.woman,...shot.party].map(a=>[a.p.toArray(),a.q.toArray(),a.hide?1:0])))
  publishField('guide',JSON.stringify([shot.courier.p.toArray(),shot.courier.q.toArray(),shot.courier.d]))
  // Preserve the actual stride on both sides of the rail switch. The
  // travelled distance and the guide's wheel odometer have distinct zeros.
  publishField('stride',JSON.stringify({feet:[shot.woman,...shot.party].map(v=>[v.d,v.speed,v.at,v.x]),
    hand:shot.courier.t,rail:shot.courier.s,height:shot.height,duet:[shot.duet??-1,shot.prelude?.w??0,company.turn]}))
  publishField('depthOfField',JSON.stringify(world.lens.reading))
  publishField('lensField',JSON.stringify(world.lens.field))
  publishField('camNear',String(world.camera.near))
  publishField('waveTime',String(anim))
  publishField('optics',JSON.stringify([world.camera.position.toArray(),world.camera.quaternion.toArray(),world.camera.fov]))
  // Withdraw only the lower shell in the final part of the approach.
  // The matched upper canvas stays live, with no dissolve of the tree.
  if(phase==='opening'||phase==='waiting'){
    const passing=!failed&&joined()&&time>=survey.top-.64
    if(passing!==('jetty' in city.dataset))city.toggleAttribute('data-jetty',passing)
  }
  if(phase==='waiting'&&!failed&&time>=survey.top)arrive()
}
function tick(now){
  requestAnimationFrame(tick)
  if(!valid||document.hidden||phase==='arriving'||phase==='upper'||phase==='exit'){last=0;return}
  if(!paused){
    const air=rig.flying&&!!(rig.flight?.v?.lengthSq()>.001||rig.flight?.push||rig.down.size)
    chrome?.update(walking()||air||platform.tram||invitation||threshold.active||
      phase!=='street'||boundary.inVoid||meridian.active&&!meridian.exploring)
  }
  if(paused){
    // The workbench is still in use behind the catalogue. No route input
    // leaks through the modal dialog and time does not catch up on exit.
    // Do not spend the video decoder's frame budget on a hidden workbench.
    // Pausing the film or closing the page resumes at the same local pose.
    const shop=id('shop')
    if(shop?.open&&!shop.hasAttribute('data-playing')){
      const elapsed=last?(now-last)*.001:.065
      if(elapsed>=(reduced?.12:profile.grade==='fine'?.040:.062)){
        const dt=Math.min(.1,elapsed)
        last=now;clock+=dt
        draw(dt)
      }
    }else last=0
    return
  }
  if(boundary.inVoid){
    // Present at most 60 changes per second during the apparition.
    // The existing audio clock still determines the exact sample.
    if(last&&now-last<1000/60-1.2)return
    const delta=last?(now-last)*.001:0
    last=now
    try{
      const active=boundary.tick(delta,()=>{
        transport({at:titleMark,open:true,style:'follow'})
        last=now
      })
      if(boundary.returned){
        clock+=Math.min(.1,delta)
        draw(Math.min(.1,delta))
      }
      if(!active){
        leaveControls();userInput=null
        city.classList.remove('seized')
        city.inert=false;last=0
        // Restore only the controls. The city and both actors stay lit.
        if(!reduced&&!profile.calm){
          const controls=city.querySelector(city.classList.contains('cleared')?'#restore':'.chrome')
          controls?.animate([{opacity:0},{opacity:1}],{duration:610,easing:'ease-out'})
        }
        canvas.focus({preventScroll:true})
        performance.mark('chora:reprieve')
      }
    }catch(e){showError(e)}
    return
  }
  const idleStreet=phase==='street'&&!meridian.way&&!platform.align&&!turnView&&!invitation&&!shopFloor?.active&&(!threshold.active||threshold.reunion&&!threshold.interrupted)&&!rig.busy&&(!lenses.free?steady.initial:steady.join===1)&&company.turn===company.heading&&!landmark.moving&&!run&&goal===null&&!speed&&!keys.size&&!userInput&&!stepper&&
    Math.abs((first?1:0)-view)<.01&&!lenses.moving
  const waitingBelow=phase==='up'&&time===Gate.below&&!joined()&&!userInput&&!lenses.moving
  const idle=waitingBelow||idleStreet||phase==='approach'&&!platform.tram&&!turnView&&!platform.tap&&!stepper&&!keys.size&&!userInput&&!lenses.moving&&passage.rate===0&&passage.facing===Number(platform.back)
  // transport() has already drawn the destination under the map. Let the
  // compositor reveal that first exposure without queuing redundant WebGL
  // work at the same position. Real input or a resize wins immediately.
  if(!last&&idle&&pocket?.revealing&&!pad?.direction&&!world.pendingSize)return
  // The player can be still on the rail while the camera is moving
  // through the orrery. Never run that trip on the phone's 67 ms idle
  // clock (longer than the 63 ms simulation cap). Use the same cadence
  // as the desktop take, retaining the ordinary response to active input.
  const cadence=profile.grade==='fine'||meridian.active?41.667:67
  const until=waitingBelow?(reduced?100:profile.grade==='fine'?41.667:50):cinemaClock&&!reduced&&profile.grade==='fine'?1000/48:idle?(reduced?120:cadence):32
  if(last&&now-last<until-1.8)return
  const elapsed=last?Math.max(0,(now-last)*.001):.033
  // The vertical drive already integrates in substeps of 1/120 s.
  // A 65–85 ms display interval must not make it slow down, then speed
  // up again. Keep the former cap for free movement and the warning test.
  const lifting=phase==='up'&&time>=Gate.rise&&time<Gate.dock
  const dt=Math.min(lifting?.088:.063,elapsed)
  if(!idle&&last&&checkIn&&world.quality==='light'){
    const ms=now-last
    if(ms>67)slower++;else if(ms<43)faster++
    if(++frames>=18){
      const f=world.detail
      world.detail=slower>9?Math.max(.74,f*.855):faster>15?Math.min(1,f+.05):f
      if(f!==world.detail)world.pendingSize=true
      frames=slower=faster=0
    }
  }
  if(!idle)checkIn=now
  last=now;clock+=Math.min(.146,elapsed)
  try{draw(dt)}catch(e){showError(e)}
}
async function boot(){
  hud()
  let stopWatching,releaseDetail
  // One scene and one loader throughout. Surface detail belongs to the last
  // choice only. A visitor moving to Smooth needn't wait for that last map.
  function duringLoad(grade){
    world.quality=grade
    world.pendingSize=true
    if(grade==='fine')world.enamelReady?.()
    else releaseDetail?.()
  }
  const limit=setTimeout(()=>{label(id('issue'),'载入时间较长。可继续等待或重新加载。');id('reload').hidden=false},30000)
  try{
    // Load the real title glyphs under the loading screen, including
    // the third character and the normal subtitle used again on return.
    const legend=id('first-light')
    const face=legend.querySelector('.title-gate span').textContent+legend.querySelector('.motto').textContent
    const lettering=document.fonts?.load('400 48px "Noto Serif SC"',face).catch(()=>{})
    // Warm the existing ten-second cue during street loading. No output
    // device is opened and no transport starts before the visitor acts.
    boundary.vigil.track()
    world=new World(canvas,profile.grade)
    stopWatching=onQuality(duringLoad)
    boundary.vigil.reserve()
    const gate=innReturn(),incoming=requestGate(location.search)
    const card=new URLSearchParams(location.search).has('gate')&&!incoming?undefined:bookmark()
    const acceptance=gateReady()
    const [s,chartData,curves]=await Promise.all([
      world.load(x=>progress(.46*x),()=>{
        try{amb.prime()}catch{ /* A browser may require a gesture. start() retries. */ }
      }),readJSON('./veranda.json'),loadDirector()])
    director=curves
    director.canal.connect(meridian)
    // The top of the tree is visible from the first street pose. Finish its
    // silhouette and the city surface maps behind the loading screen, before
    // the very first shutter history is acquired. The start clock stays put.
    const crown=world.port().then(()=>upperReady=true).catch(err=>console.warn('近岸资源待重试',err.message))
    survey=s
    rail=new Railway(survey,chartData,card?.paths)
    world.rail=rail
    const arrival=joyArrival(rail,card,incoming)
    amb.survey=survey
    unit=new Guide(survey,card?.guide)
    company=new Company(rail,card?.company)
    lenses=new Lenses(rail,card?.lens)
    showItem=makeCounter({freeze,unfreeze,remember,detent,camera:()=>world.camera,film:playing=>amb.film(playing)})
    shopFloor=new WorkshopVisit({world,city,canvas,director,detent,showItem,exit:()=>{
      leaveControls();updateLabels();neutral()
    }})
    city.dataset.version='1.0.3'
    city.dataset.travellers=JSON.stringify(world.companions.getState())
    progress(.48)
    if(!card&&!gate&&!arrival){
      d=titleMark
      if(!reduced){unit.clock=73.433;clock=1.033}
      threshold.open(!reduced)
    }
    if(card){
      firstTitle=false;world.stalls?.restore(card.stall)
      if(Math.abs(card.d-meridian.point)<.003)meridian.restore(card.roomAt)
      steady.snap(card.steady);rig.snap(card.rig)
      d=card.d;clock=card.clock;view=card.view;first=card.first;reduced=card.reduced
      rail.observe(d,d,card.entered||(company.heading?-1:1))
      sound(!card.quiet);tune()
      if(card.stop)landmark.show(places.find(k=>k.name===card.stop))
      if(card.stop)landmark.progress=card.progress
    }
    picker=shortcuts({rig,rail,aim:chooseLens,selectPath,recommended,pauseMenu:()=>menu(false),
      phase:()=>phase,scale:()=>valid&&!paused&&!city.inert&&(phase==='street'||phase==='up'&&time<46),
      // Resume the remaining finger as a drag, never a shop tap.
      controls:point=>{userInput=point?{...point,pixels:6}:null}})
    adjust({freeze,unfreeze,world,detent,amb})
    mountCityVisitor({freeze,unfreeze})
    chrome=walkChrome(city,()=>{
      if(!id('notice').textContent)announce(caption('轻触上沿或下沿显示工具 · 右下角切换视角','Tap the top or bottom edge for controls. Camera is at bottom right.'),3450)
    })
    tilt=incline({detent,calm:()=>profile.calm||reduced})
    pocket=mapRoom({rail,freeze,unfreeze,detent,go:transport,walk:walkTo,previewLift})
    id('simple').onclick=()=>remember()
    optics()
    setPhase('street')
    const assets=[lettering,crown,world.currentReady,world.inn?.ready,world.stalls?.ready]
    let complete=0
    await Promise.all(assets.map(async task=>{
      await task
      progress(.48+.06*(++complete/assets.length))
    }))
    setConnection(await acceptance)
    lastCheck=performance.now()
    if(gate){firstTitle=false;threshold.open(false);transport(gate)}
    else if(arrival?.landing){firstTitle=false;threshold.open(false);transport(arrival.landing)}
    const atWorkshop=!gate&&!card&&!arrival&&new URLSearchParams(location.search).get('shop')==='workshop'
    if(atWorkshop){threshold.open(false);transport({at:workshop.at,style:'follow'})}
    // Present the same named door on the first restored frame. A lost
    // sign file must not block navigation, including the directory exit.
    if(!arrival&&(gate||card||atWorkshop)){
      const task=innDoor(d)?world.inn?.ready:nearby(d)?world.stalls?.resume(meridian.active):null
      if(task)await Promise.race([task,wait(2600)])
    }
    performance.mark('chora:materials')
    await draw(0,(done,total)=>progress(.54+.425*done/Math.max(1,total)))
    performance.mark('chora:linked')
    await new Promise(requestAnimationFrame)
    bindExhibits(world,()=>draw(0))
    performance.mark('chora:submitted')
    progress(.985)
    await openingReady(world.renderer.getContext())
    if(world.broken)throw Error(world.broken)
    performance.mark('chora:developed')
    while(profile.grade==='fine'&&world.enamelReady){
      let finished=false
      await Promise.race([world.enamelReady().then(()=>{finished=true}),
        new Promise(resolve=>{releaseDetail=resolve})])
      releaseDetail=null
      if(finished)break
    }
    draw(0)
    performance.mark('chora:frame')
    if(arrival){
      remember()
      markLanding(arrival.gate,language())
    }
    chrome.wake()
    progress(1)
    stopWatching()
    load.inert=true
    city.inert=!!world.inn?.busy;valid=true
    load.classList.add('gone')
    if(atWorkshop)visit(workshop)
    requestAnimationFrame(tick)
    await wait(314)
    if(!valid)return
    load.hidden=true
    performance.mark('chora:walk')
  }finally{stopWatching?.();clearTimeout(limit)}
}
boot().catch(showError)
