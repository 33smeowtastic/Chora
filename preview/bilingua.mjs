/** UI labels only. In-world signs, film titles and story subtitles are independent. */
import {arcades} from './stalls-catalog.mjs'

const words={
  '树根门廊':'Root Portico','树根站':'Root Station','树根站台':'Root Station',
  '发条市集':'Stall & Sprocket','骨汤工坊':'Brothforge Workshop','弦廊':'Chord Gallery',
  '竖壁':'The Wall','造物集 · 竖壁':'Creative Folio · The Wall',
  '倒悬弦桥':'Inverted Bridge','弦桥':'Chord Bridge',
  '快乐发酵池':'The Vat of Fermented Joy','快乐发酵池外廊':'The Vat of Fermented Joy · Outer Walk',
  '南岸栈桥':'South Boardwalk','南岸归道':'South Bank','回望根系':'Root Vista',
  '水下银杏':'Submerged Ginkgo','东岸全景':'East Bank','树根站 · 升降梯':'Root Station · Lift',
  '临渊引渡台':'Cliffside Platform','观光轿厢':'Observation Lift','降向培养皿':'Descending to Chora',
  '升向水镜':'Rising to the Mirror','水镜':'Water Mirror','玄枝图谱':'Arcana Arbor','空中漫游':'In Flight',
  '导演跟随':'Follow','翻转远景':'Wide shot','横版平拍':'Side view','自由视角':'Free look','飞行视角':'Flight',
  '市集 · 横版平拍':'Market · Side view','弦桥 · 翻转远景':'Chord Bridge · Wide shot',
  '第一人称':'First person','第三人称':'Third person',
  '建设中，敬请期待':'Under construction · Coming soon','建设中':'Coming soon',
  '乘梯去玄枝图谱':'Lift to Arcana Arbor','停止前往':'Stop walking','开门走出轿厢':'Open doors & exit',
  '重新上行':'Go back up','重试接驳':'Try again','下行':'Go down','取消折返':'Stop here',
  '进站':'Enter station','乘梯':'Take lift','牵手':'Hold hands','松手':'Let go','取消':'Cancel','结束互动':'Finish',
  '主路':'Main','分岔路':'Route','沿轨前往':'Walk along the track','大锅与特调馆':'The Cauldron & Concoctions',
  '浏览器暂时释放了图形设备。请重新加载。':'The graphics context was lost. Reload to try again.',
  '查看造物集':'View Creative Folio','查看':'View','查看展品':'Inspect','查看项目':'View project',
  '从这里离开':'Leave here','返回街道':'Back to street','继续游览':'Continue the tour','沿来路退出':'Walk back out',
  '沿原路折返到岔口':'Returning to the junction','按 R 返回下界':'R to return to Chora',
  '银杏正在展开':'The ginkgo is unfolding','拖动环顾 · E 重新上行':'Drag to look around · E to go back up','拖动环顾 · R 下行':'Drag to look · R to descend',
  '空格暂停 · F 环视 · G 飞行':'Space to pause · F to look around · G to fly',
  'W / S 行走 · 空格巡游 · Q 选路':'W / S to walk · Space to cruise · Q to choose a route',
  'W / S 行走 · 滚轮缩放 · Q 选路 · F 环视 · G 飞行':'W / S to walk · Scroll to zoom · Q for routes · F to look around · G to fly',
  'WASD 飞行 · E 升 Q 降 · 拖动环顾 · G 返回':'WASD to fly · E up · Q down · Drag to look around · G to return',
  '拖动环顾，双指开合缩放':'Drag to look around. Pinch to zoom.',
  '接近翻转段时自动拉远，可从推荐机位直达':'The camera pulls back at the turn. Jump there from Featured views.',
  '正在折返。点取消折返可原地停留。':'Walking back. Choose Stop here to pause.',
  '改选后，队伍会沿原路退回岔口。':'Changing routes takes you back to the junction.',
  '提前选好路线，到岔口自动转入。':'Choose now and the party will turn at the junction.',
  '外廊':'Outer Walk','折返中':'Turning','已选':'Selected',
  '推荐观景点':'Scenic stops','交互位置':'Places to visit','我在这里':'You','队伍':'Party',
  '暂停巡游':'Pause the tour','沿轨巡游':'Start the tour','切到第三人称':'Switch to third person',
  '切到第一人称':'Switch to first person','减少动态效果':'Reduce motion','恢复动态效果':'Restore motion',
  '已减少环境动态':'Motion reduced','已恢复环境动态':'Motion restored',
  '关闭声音':'Mute','打开声音':'Unmute','全屏':'Full screen','退出全屏':'Exit full screen',
  '当前窗口无法进入全屏':'Full screen is unavailable in this window.',
  '培养皿链接已复制':'Chora link copied',
  '环境音暂未载入，行走不受影响':'Ambient sound is unavailable. You can keep walking.',
  '水镜接驳未完成。可重试或返回。':'Connection interrupted. Try again or go back.',
  '水镜接驳未完成。可重试或按 R 返回。':'Connection interrupted. Try again or press R to go back.',
  '重新连接玄枝图谱':'Reconnecting to Arcana Arbor',
  '载入时间较长。可继续等待或重新加载。':'Loading is taking longer than usual. Wait or reload.',
  '浏览器暂时无法显示三维场景。可重试，或打开图文。':'3D is unavailable. Retry or open the guide.',
  '这次没能载入完整的街景。可重试，或打开图文。':'The street could not load. Retry or open the guide.'
}

const titles=new Map()
export function registerGate(gate){
  words[gate.name]=gate.english
  words[gate.side]=gate.signEn
}
for(const shop of arcades){
  titles.set(shop.name,shop.title)
  words[shop.title]=shop.english
  words[shop.sign]=shop.trade
}
const beginnings=[
  ['前往 ','Walking to '],['已选择 ','Selected · '],['到岔口走','At the junction, take '],
  ['原路折返，改走','Turning back for '],['查看','View '],['进入','Enter '],['进','Enter '],['走','Take '],['队伍 · ','Party · ']
]
function pair(text,english){
  const zh=titles.get(text)??String(text??'')
  if(english!=null)return [zh,english]
  if(Object.hasOwn(words,zh))return [zh,words[zh]]
  if(zh.endsWith('，选择拍摄视角'))return [zh,(words[zh.split('，')[0]]||'Camera')+' · Choose a view']
  if(zh.startsWith('培养皿链接  '))return [zh,'Chora link  '+zh.slice('培养皿链接  '.length)]
  const ordinal=zh.match(/^(.+) 号守望者已抵达$/)
  if(ordinal)return [zh,'The Watcher '+ordinal[1]+' has arrived']
  for(const [prefix,lead] of beginnings){
    if(!zh.startsWith(prefix))continue
    const rest=zh.slice(prefix.length)
    const place=titles.get(rest)??rest
    if(Object.hasOwn(words,place))return [prefix+place,lead+words[place]]
  }
  // Numbers, keycaps and pre-translated captions pass through untouched.
  return [zh,'']
}

function current([zh,en]){
  return en&&typeof document!=='undefined'&&document.documentElement.lang==='en'?en:zh
}
export function caption(text,english){
  return current(pair(text,english))
}

// Called from the travel loop. Keep live regions, button focus and appended
// keyboard shortcuts intact while the traveller stays at the same stop.
const previous=new WeakMap()
export function label(el,text,english){
  const old=previous.get(el)
  if(old&&old.text===text&&old.english===english&&old.node?.parentNode===el)return false
  const [zh,en]=pair(text,english)
  if(!zh){el.replaceChildren();previous.delete(el);return true}
  const node=document.createElement('span')
  node.className='duo'
  if(en){
    for(const [lang,copy] of [['zh-CN',zh],['en',en]]){
      const span=document.createElement('span')
      span.lang=lang
      span.textContent=copy
      node.append(span)
    }
  }else node.textContent=zh
  el.replaceChildren(node)
  previous.set(el,{text,english,node})
  return true
}

// Attributes cannot switch through CSS. Keep both strings on the binding,
// never on a tooltip. A removed button does not stay alive to refresh later.
const attributes=new WeakMap()
function bindAttr(el,name,value){
  const values=attributes.get(el)||{}
  values[name]=value
  attributes.set(el,values)
  const now=current(value)
  if(el.getAttribute(name)!==now)el.setAttribute(name,now)
}
export function localizeAttr(el,name,text,english){
  bindAttr(el,name,pair(text,english))
}
export function setCaption(el,text,english){
  // hud() also assigns titles from the current aria-label as icons load.
  const known=attributes.get(el)?.['aria-label']
  const value=english==null&&known?.includes(text)?known:pair(text,english)
  bindAttr(el,'aria-label',value)
  bindAttr(el,'title',value)
}
export function refreshAttributes(){
  for(const el of document.querySelectorAll('[aria-label],[title],[data-tip],[alt]')){
    const values=attributes.get(el)
    if(!values)continue
    for(const [name,value] of Object.entries(values)){
      // Other controls can own this attribute while their state changes.
      if(value.includes(el.getAttribute(name)))el.setAttribute(name,current(value))
    }
  }
}
