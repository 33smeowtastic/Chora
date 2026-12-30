/** One survey drives both the pocket chart and its enlarged view. No
 * screen coordinates are saved in a bookmark. Both read the live chainage. */
import {places,station} from './route.mjs'
import {Gate} from './transit.mjs'
import {joyArrival,lowerGate} from './joy-passage.mjs'
import {preferredQuality,rememberQuality,onQuality} from './quality.mjs'
import {arcades} from './market.mjs'
import {label,caption,registerGate} from './bilingua.mjs'
import {innDoor,innReturn} from './inn-gates.mjs'
import {titleMark} from './steady.mjs'
import {Company} from './company.mjs'
import {Vector3} from 'three'

const el=name=>document.getElementById(name)
// Map destinations stay on the pavement, including both closed station doors.
export const innStops=[innReturn('?inn=east'),innReturn('?inn=west')]
for(const gate of innStops)registerGate(gate)

const read=(k,d)=>{try{return localStorage.getItem('chora/'+k)??d}catch{return d}}
const save=(k,value)=>{try{localStorage.setItem('chora/'+k,value)}catch{}}
export const profile={
  grade:preferredQuality(),
  calm:read('calm',matchMedia('(prefers-reduced-motion: reduce)').matches?'1':'0')==='1',
  visible:read('locator','1')==='1'
}
onQuality(grade=>{profile.grade=grade})
function panel(name,freeze,unfreeze){
  const modal=el(name)
  modal.addEventListener('close',()=>{modal.inert=true;unfreeze()})
  modal.addEventListener('click',e=>{
    if(e.target!==modal)return
    const r=modal.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()
  })
  el(name+'-close').onclick=()=>modal.close()
  return ()=>{
    if(modal.open)return
    freeze()
    modal.inert=false
    modal.showModal()
  }
}
export function adjust({freeze,unfreeze,world,detent,amb}){
  // The master speaker button mutes the mix without overwriting these levels.
  const levels=['music','effects'].map(key=>{
    const control=el('level-'+key),readout=el('value-'+key)
    const paint=()=>{
      const n=amb.volume[key]
      control.value=String(n)
      readout.value=n+'%'
      control.style.setProperty('--fill',readout.value)
      control.setAttribute('aria-valuetext',readout.value)
    }
    control.addEventListener('input',()=>{amb.setVolume(key,control.valueAsNumber);paint()})
    return paint
  })
  const modal=panel('exposure',freeze,unfreeze)
  function update(){
    for(const paint of levels)paint()
    const {grade,calm,visible}=profile
    // The next draw applies the requested size once the dialog closes.
    const c=el('city')
    if(!c.dataset.grade)c.dataset.grade=world.quality
    c.dataset.calm=String(calm)
    el('locator').hidden=!visible
    el('map').hidden=false
    for(const row of document.querySelectorAll('#filmback button'))row.setAttribute('aria-pressed',String(row.dataset.grade===grade))
    el('control-map').setAttribute('aria-checked',String(visible))
    el('control-calm').setAttribute('aria-checked',String(calm))
  }
  onQuality(()=>{
    world.detail=1;world.pendingSize=true
    update()
  })
  for(const row of document.querySelectorAll('#filmback button')){
    row.onclick=()=>{
      if(row.dataset.grade===profile.grade)return
      rememberQuality(row.dataset.grade)
      detent(1)
    }
  }
  el('control-map').onclick=()=>{profile.visible=!profile.visible;save('locator',+profile.visible);detent(profile.visible?2:0);update()}
  el('control-calm').onclick=()=>{profile.calm=!profile.calm;save('calm',+profile.calm);detent(profile.calm?2:0);update()}
  const settings=el('exposure')
  let trigger=null
  settings.addEventListener('close',()=>{
    if(!el('city').classList.contains('cleared')&&trigger?.isConnected)trigger.focus({preventScroll:true})
    trigger=null
  })
  el('display').onclick=()=>{
    trigger=document.querySelector('#city-visitor [data-bfv="settings"]')||el('display')
    update()
    settings.scrollTop=0
    modal()
  }
  update()
}
// In this oblique view even a vertical traveller has a heading. Use the
// same linear part for the traveller's forward vector and the plan.
const project=({x,y,z},vector=false)=>[(vector?0:118.37)+4.44*x-.69*z+1.41*y,(vector?0:292)+4.06*z-1.728*y+.284*x]
const note=([x,y])=>x.toFixed(2)+','+y.toFixed(2)
const stamp=p=>'translate('+note(p)+')'
function spline(span,read){
  const n=Math.ceil(span/.23)
  const list=Array.from({length:n+1},(_,i)=>note(project(read(i*span/n))))
  return 'M'+list.join('L')
}
// Trace the lead walker's lane, including the market pavement and the
// station crossover. Keep one private survey for the alternate switches
// so neither a preview nor a pin changes the travellers' live itinerary.
function lanes(rail){
  function traveller(inside){
    const line=Object.create(rail)
    line.routes=rail.routes.map(r=>({...r,enabled:inside}))
    const company=new Company(line)
    return d=>company.pose(d,0,null).p
  }
  const main=traveller(false),inside=traveller(true)
  const arms=rail.routes.map(r=>({
    main:spline(r.span,s=>main(r.start+s)),inside:spline(r.length,s=>inside(r.address(s)))
  }))
  return {main,inside,arms}
}
// Project geographical north (negative Z), not the camera or local up.
function compass(large){
  const [dx,dy]=project({x:0,y:0,z:-1},true)
  const turn=Math.atan2(dx,-dy)*180/Math.PI
  const pos=large?'281 45':'224 72',size=large?1:2.05
  return '<g class="north" transform="translate('+pos+') scale('+size+')"><circle r="20"/>'+
    '<path transform="rotate('+turn+')" d="M0 -17 L7 -3 0 -6 -7 -3Z"/><text y="12">N</text></g>'
}
function chart(sites,large){
  const studs=sites.map(({id,place,p,turn,point,shop})=>{
    if(!large&&(turn&&id!=='vat'||shop))return ''
    const tick=point?'<circle r="4.1"/>':'<rect transform="rotate(45)" x="-3.7" y="-3.7" width="7.4" height="7.4"/>'
    // The first shop is close to the market stop. Do not let the two
    // tappable circles overlap; the list gives each pin a full touch row.
    const radius=id==='vat'?5.8:id==='street'||id==='next'?7.9:8.4
    return '<g class="anchor" data-pin="'+id+'" transform="'+stamp(project(p))+'"><title>'+caption(place).replaceAll('&','&amp;')+'</title>'+tick+
      (large?'<circle class="target" r="'+radius+'"/>':'')+'</g>'
  }).join('')
  const labels=large?[
    [50,230,'树根站','Root Station'],[216,280,'大锅与特调馆','The Cauldron','&amp; Concoctions'],[46,160,'市集','Market'],
    [53,38,'弦廊','Chord Gallery'],[201,29,'造物集','Creative Folio'],
    [202,61,'弦桥','Chord Bridge'],[253,192,'快乐发酵池','The Vat of ','Fermented Joy']
  ].map(([x,y,t,...lines])=>'<text class="map-cn" x="'+x+'" y="'+y+'">'+t+'</text>'+
    '<text class="map-en" x="'+x+'" y="'+y+'">'+lines.map((line,n)=>'<tspan x="'+x+'" dy="'+(n?14:0)+'">'+line+'</tspan>').join('')+'</text>').join(''):''
  // The lift, the two vaulted halls, and the eastern vats are dimensioned
  // by the same landmarks as the traveller. The dry gallery is the spur.
  const blocks=[[0,-1,11,5],[-18,30,6.8,26],[-10,53,16.8,16.7],[4,42.5,8,5.4]]
    .map(([x,y,w,h])=>{
      let corners=[[-1,-1],[-1,1],[1,1],[1,-1]].map(([a,b])=>note(project({x:x+w*a*.5,y:0,z:-y-b*h*.5})))
      return '<path d="M'+corners.join('L')+'Z"/>'
    }).join('')
  const drums=[[24.782,45.68,6.43],[-9.2,.23,2.57],[-10,53,6.87],[3.1,16.2,1.8]].map(([x,y,r])=>{
    return '<ellipse transform="'+stamp(project({x,y:0,z:-y}))+'" rx="'+(r*4.44)+'" ry="'+(r*4.06)+'"/>'
  }).join('')
  const sheet=large?'0 4 316 316':'0 2 316 316'
  return '<svg class="survey" viewBox="'+sheet+'" aria-hidden="true"><g class="footprint">'+blocks+drums+'</g>'+
   '<g class="routes"></g>'+studs+'<g class="letter">'+labels+'</g>'+compass(large)+
   '<g class="airborne" visibility="hidden"><path d="M-14 -15 -4 -3M4 -3 14 -15"/><circle r="5.4"/></g>'+
   '<g class="needle"><g transform="scale('+(large?1:1.87)+')"><circle r="8.2"/>'+
   '<path d="M0 -15.6 7.6 7.6 0 4.4 -7.6 7.6Z"/><circle class="axis" r="1.5"/></g></g></svg>'
}
// The open dialog keeps the walk paused until its native close event.
// Its backdrop is in the top layer, so shade the street and map together.
function shadeMap(atlas,move,release){
  const calm=profile.calm||matchMedia('(prefers-reduced-motion: reduce)').matches||
    el('motion')?.getAttribute('aria-checked')==='false'
  const curtain=document.createElement('div')
  curtain.className='atlas-shade'
  const events=new AbortController(),{signal}=events
  let departing=false,sheet,shade
  function end(){
    if(signal.aborted)return
    events.abort()
    clearTimeout(limit)
    sheet?.cancel()
    shade?.cancel()
    curtain.remove()
    if(atlas.open)atlas.inert=false
    release()
  }
  // A hidden tab can suspend both the animation clock and close event.
  // Before departure, leave the map usable. After it, never repeat a move.
  const limit=setTimeout(end,1500)
  window.addEventListener('blur',end,{signal})
  window.addEventListener('pagehide',end,{signal})
  document.addEventListener('visibilitychange',end,{signal})
  atlas.addEventListener('close',()=>{
    if(!departing)return end()
    try{
      move() // draws the destination while the curtain is still opaque
      if(signal.aborted||document.hidden)return end()
      shade.cancel()
      shade=curtain.animate([{opacity:1},{opacity:0}],{
        // The first new frame may cost a display interval. Start gently
        // so it never has to reveal most of the destination in one step.
        duration:calm?120:270,delay:calm?16:34,easing:'cubic-bezier(.34,.03,.62,1)',fill:'both'
      })
      shade.onfinish=end
    }catch(error){end();throw error}
  },{signal,once:true})
  atlas.inert=true
  document.body.append(curtain)
  const out={duration:calm?90:180,easing:'ease-in-out',fill:'both'}
  sheet=atlas.animate([{opacity:1},{opacity:0}],out)
  shade=curtain.animate([{opacity:0},{opacity:1}],out)
  shade.onfinish=()=>{
    if(signal.aborted||!atlas.open)return end()
    departing=true
    atlas.close()
  }
}

// A single public map pin goes to the South Walk. Both physical doors
// and same-door returns continue to use the two actual thresholds.
export function vatStop(rail){
  const gate=lowerGate(16,0)
  const arrival=joyArrival(rail,null,gate)
  if(!arrival)return {}
  return {...arrival.landing,gate}
}
export function mapRoom({rail,freeze,unfreeze,detent,go,walk,previewLift}){
  const modal=panel('atlas',freeze,unfreeze)
  const gallery=rail.routes.find(r=>r.id==='veranda')
  const sites=[
    {id:'opening',place:'树根门廊',at:titleMark,point:true,open:true,
      detail:'从根窗旁出发，沿左岸走进市集。',en:'Start by the root window and follow the left bank to the market.'},
    {id:'root-foot',place:'树根站',at:0,point:true,
      detail:'树根下的岔路。向前去坐摆渡车，向右去市集。',en:'At the roots, walk ahead for the shuttle or turn right for the market.'},
    {id:'street',place:'发条市集',at:18.42,point:true,
      detail:'靠近亮起的橱窗，点击或按 E 逛店。',en:'Click a lit window or press E to visit the shop.'},
    {id:'gallery',place:'弦廊',at:50.6,point:true,
      detail:'沿弦廊走向造物集。',en:'Follow the gallery to Creative Folio.'},
    {id:'over',place:'倒悬弦桥',at:90.6,point:true,
      detail:'站在倒悬的桥上，抬头看整条街。',en:'Cross the bridge and look up at the streets overhead.'},
    {id:'root',place:'水下银杏',at:154.4,point:true,stop:places.find(p=>p.at===154.4),
      detail:'隔水望向银杏和远处的升降塔。',en:'Look across the water at the ginkgo and the distant lift.'},
    {id:'bottle',place:'东岸全景',at:163.1,point:true,
      detail:'从东岸眺望树根门廊。',en:'Look across to the Root Portico from the East Bank.'},
    ...innStops.map(gate=>({id:gate.id,place:gate.name,at:gate.at,shop:gate,style:gate.style,sign:gate.sign,
      point:true,closed:true,detail:'仅到门外。',en:'Stops at the door.'})),
    {id:'lift',place:'树根站 · 升降梯',at:0,
      detail:'传送到梯门前，走进轿厢自动上行。按 L 或选「沿轨前往」会先乘摆渡车。',en:'Teleport to the lift door. Step inside to go up. Press L or choose Walk there to take the shuttle first.'},
    ...arcades.map(shop=>({id:shop.id,place:shop.title,at:shop.at,shop,
      detail:shop.id==='folio'?'在竖壁按 E 查看造物集。':shop.sign+' · 点击橱窗或按 E 逛店。',
      en:shop.id==='folio'?'Press E at the wall to view Creative Folio.':shop.trade+' · Click the window or press E to visit.'})),
    {id:'vat',place:'快乐发酵池',turn:gallery,at:gallery.focus,...vatStop(rail)}
  ]
  const full=el('atlas-board'),thumb=el('thumbnail')
  const {main,inside,arms}=lanes(rail)
  // The far shore is beyond the circular chart. Keep the street and pier
  // at scale, and trace just the long shuttle spur at 1:3 to the same
  // surveyed doorstep used by the teleport.
  const pierEnd=rail.s.ride[0].woman.p
  const spur=t=>pierEnd.clone().lerp(rail.s.elevate(t).woman.p,1/3)
  const pier=spline(rail.s.approachTime,t=>rail.s.bridge(rail.s.base+t).woman.p)
    +spline(Gate.sill-Gate.step,dt=>spur(Gate.step+dt))
  for(const site of sites)site.p=site.id==='lift'?spur(Gate.sill):(site.turn?inside:main)(site.at)
  full.innerHTML=chart(sites,true)
  thumb.innerHTML=chart(sites,false)
  const group=selector=>[full,thumb].map(board=>board.querySelector(selector))
  const markers=group('.needle'),air=group('.airborne'),ink=group('.routes')
  let selected,here=0,lastName='',last='',lastAir='',switches=-1,wasFlying=false
  const walker=new Company(rail)
  function trace(){
    const code=Number(gallery.enabled)
    if(switches===code)return
    switches=code
    const fullPath=spline(rail.circumference,m=>walker.pose(rail.address(m),0,null).p)+'Z'+pier
    let open='',other=''
    for(const [i,r] of rail.routes.entries()){
      const key=r.enabled?'inside':'main'
      const cls=r.enabled?'spur':'street'
      const alt=r.enabled?'main':'inside'
      open+='<path class="'+cls+' selected" data-arm="'+r.id+'-'+key+'" d="'+arms[i][key]+'"><title>'+caption(r.enabled?r.title:r.main)+'</title></path>'
      other+='<path class="alternative" d="'+arms[i][alt]+'"/>'
    }
    const both=other+'<path class="bed" d="'+fullPath+'"/><path class="street" d="'+fullPath+'"/>'+open
    for(const routes of ink)routes.innerHTML=both
  }
  trace()
  const list=el('destinations')
  function guidance(site){
    if(site.id==='vat'){
      if(!site.gate||el('city').dataset.joy!=='ready')
        return ['两站暂未接通，仍可前往南廊门前。','The connection is unavailable. You can still visit the South Walk door.']
      return matchMedia('(pointer:coarse)').matches
        ?['南廊门前，轻触门牌进入快乐发酵池。','Tap the sign at the South Walk door to enter the Vat.']
        :['南廊门前，按 E 或点门牌进入快乐发酵池。','Press E or click the sign at the South Walk door to enter the Vat.']
    }
    if(matchMedia('(pointer:coarse)').matches){
      if(site.id==='lift')return ['传送到梯门前，走进轿厢自动上行。选「沿轨前往」会先乘摆渡车。','Teleport to the lift door. Step inside to go up. Choose Walk there to take the shuttle first.']
      if(site.id==='street')return ['点亮起的橱窗或店名逛店。','Tap a lit window or shop name.']
      if(site.id==='folio')return ['在竖壁点「查看造物集」。','Tap View Creative Folio at the wall.']
      if(site.id==='workshop')return ['点「进入骨汤工坊」参观五件展品。','Enter the workshop to see five exhibits.']
      if(site.shop?.side)return [site.detail,site.en]
      if(site.shop)return [site.shop.sign+' · 点橱窗或店名查看。',site.shop.trade+' · Tap the window or the name.']
    }
    return [site.detail,site.en]
  }
  function select(site,silent=false){
    selected=site
    if(!silent&&site.id==='lift')previewLift?.()
    for(const item of sites){
      const hit=item===site
      item.row.setAttribute('aria-pressed',String(hit))
      item.pin.classList.toggle('want',hit)
    }
    if(site.closed)label(el('pin-name'),site.place+' · 施工中',site.shop.english+' · Under construction')
    else label(el('pin-name'),site.place)
    label(el('pin-note'),...guidance(site))
    el('transport-now').dataset.key=el('along-rail').dataset.key=site.id
    if(!silent)detent(1)
  }
  for(let i=0;i<sites.length;i++){
    const site=sites[i]
    if(i===0||site.point!==sites[i-1].point||site.closed!==sites[i-1].closed){
      const title=document.createElement('h3')
      if(site.closed)label(title,'大锅与特调馆 · 施工中','The Cauldron & Concoctions · Under construction')
      else label(title,site.point?'沿途风景':'交互位置',site.point?'Along the route':'Places to visit')
      list.append(title)
    }
    const row=site.row=document.createElement('button')
    row.type='button';row.dataset.target=site.id
    if(site.closed)label(row,site.shop.side,site.shop.signEn)
    else label(row,site.place)
    row.onclick=()=>select(site)
    const pin=site.pin=full.querySelector('[data-pin="'+site.id+'"]')
    pin.onclick=()=>{select(site);row.scrollIntoView({block:"nearest"})}
    list.append(row)
  }
  function edges(){
    list.toggleAttribute('data-more-above',list.scrollTop>2)
    list.toggleAttribute('data-more-below',list.scrollHeight-list.scrollTop-list.clientHeight>2)
  }
  list.addEventListener('scroll',edges,{passive:true})
  const bounds=new ResizeObserver(edges)
  bounds.observe(list)
  const atlas=el('atlas')
  let transferring=false
  const open=()=>{
    if(transferring||el('city').dataset.phase!=='street')return
    if(atlas.open){atlas.close();return}
    const current=rail.branch(here)
    const closest=(current&&sites.filter(p=>p.turn?.id===current.id)
      .sort((a,b)=>Math.abs(rail.to(here,a.at))-Math.abs(rail.to(here,b.at)))[0])||
      sites.filter(p=>p.turn?p.turn.enabled:!rail.branch(p.at)).sort((a,b)=>Math.abs(rail.to(here,a.at))-Math.abs(rail.to(here,b.at)))[0]
    select(closest,true)
    modal()
    list.scrollTop=0;closest.row.scrollIntoView({block:"center"});edges()
  }
  el('locator').onclick=el('map').onclick=open
  el('transport-now').onclick=()=>depart(go,true)
  el('along-rail').onclick=()=>depart(walk,false)
  function depart(action,teleport){
    const stop=selected
    if(!stop||!atlas.open||transferring)return
    detent(2)
    if(teleport&&atlas.animate&&!document.hidden){
      transferring=true
      shadeMap(atlas,()=>action(stop),()=>{transferring=false})
      return
    }
    atlas.addEventListener('close',()=>action(stop),{once:true})
    atlas.close()
  }
  addEventListener('chora:language',()=>{
    switches=-1;lastName=''
    for(const site of sites){
      for(const board of [full,thumb]){
        const hint=board.querySelector('[data-pin="'+site.id+'"] title')
        if(hint)hint.textContent=caption(site.place)
      }
    }
    trace()
  })
  const forward=new Vector3()
  function marker(spot,frame,sign){
    const q=frame.q||frame.quaternion
    if(q)forward.set(0,0,-1).applyQuaternion(q)
    else forward.copy(frame.v).multiplyScalar(sign)
    const [dx,dy]=project(forward,true)
    return stamp(spot)+' rotate('+(Math.atan2(dx,-dy)*180/Math.PI).toFixed(2)+')'
  }
  function locate(d,sign=1,woman=null,camera=null){
    here=rail.s.wrap(d)
    trace()
    const loc=woman||walker.pose(here,0,null)
    const spot=project(loc.p)
    const transform=marker(spot,woman||{v:loc.v},sign)
    if(transform!==last){
      last=transform
      for(const pin of markers)pin.setAttribute('transform',transform)
    }
    // The free-flight lens is separate. Never move the traveller to a
    // camera position or substitute it for her when she is out of frame.
    let lens=''
    if(camera){
      const p=project(camera.p||camera.position)
      const fromMiddle=Math.hypot(p[0]-158,p[1]-160)
      if(fromMiddle>154){
        // A bearing on the rim when the eye leaves the chart.
        const dx=p[0]-158,dy=p[1]-160,ratio=146/fromMiddle
        lens=stamp([158+ratio*dx,160+ratio*dy])+' rotate('+(Math.atan2(dx,-dy)*180/Math.PI).toFixed(2)+')'
      }else if(Math.hypot(p[0]-spot[0],p[1]-spot[1])>12)lens=marker(p,camera,1)
    }
    if(!!camera!==wasFlying){
      wasFlying=!!camera
      if(el('lens-key'))el('lens-key').hidden=!camera
      label(el('here-label'),camera?'队伍':'我在这里')
    }
    if(lens!==lastAir){
      lastAir=lens
      for(const pin of air){
        pin.setAttribute('visibility',lens?'visible':'hidden')
        if(lens)pin.setAttribute('transform',lens)
      }
    }
    const fork=rail.routes.find(r=>here>=r.start&&here<=r.end)
    const gate=innDoor(here)
    const name=gate?.name??(Math.abs(rail.s.nearest(0,here))<1.5?'树根站':fork?(fork.enabled?fork.title:fork.main):station(here))
    // In the room the location is the project itself. Do not wrap a
    // second street name over the glass reel on a narrow English screen.
    const location=camera?'队伍 · '+name:
      name==='造物集 · 竖壁'&&el('city').hasAttribute('data-instrument')?'造物集':name
    if(location!==lastName){
      lastName=location
      el('locator').classList.toggle('at-inn',!!gate&&!camera)
      label(el('locate-name'),gate&&!camera?gate.side:location,gate&&!camera?gate.signEn:undefined)
      const action=caption('打开地图','Open map')
      const key=camera?caption('白色为镜头，绿色为队伍','White marks the camera, green marks the party')+' · ':''
      el('locator').setAttribute('aria-label',key+caption(location)+' · '+action)
    }
  }
  function refreshGate(){
    if(atlas.open&&selected?.gate)label(el('pin-note'),...guidance(selected))
  }
  return {open,locate,refreshGate,get revealing(){return transferring&&!atlas.open}}
}
