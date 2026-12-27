// Ground-floor dimensions are measured in the scene authoring tools (metres).
// The directory and the live room share the same product names and destinations.
// Entries on the wall share door picking with the street, never its directory.
const market={sign:'发条市集',trade:'Stall & Sprocket'}
export const marketStalls=[
  {id:'tiles',...market,name:'24 Tiles',title:'日夜有格',english:'24 Tiles',
    start:18,width:5.50,door:21.947,at:22.326,number:'01',
    link:'https://24tiles.apps.brothforge.com/',
    copy:'一格是一天。排好约会和待办，贴上心情，记下三餐或昨夜的梦。翻回那天就能重读。记录默认存在本机。',
    en:'One tile per day for plans, tasks, mood stickers, meals and dreams. Revisit any date. Entries stay in this browser by default.',
    label:'昼夜分度轮',plate:'Day and night dial'},
  {id:'next',...market,name:'下一场',title:'下一场',english:'NextRound',
    start:23.5,width:4.95,door:27.0244,at:27.403,number:'02',
    link:'https://nextround.apps.brothforge.com/',repo:'https://github.com/33smeowtastic/NextRound',
    copy:'为求职、考公或事业单位面试做准备。把和 AI 练过的题按岗位归档，抽题限时试答，回听录音。面试后再写复盘。',
    en:'Group AI practice questions by job or civil service role. Draw one and record a timed answer. Add notes after your interview.',
    label:'天使与恶魔',plate:'Angel and Demon'},
  {id:'anchor',...market,name:'临在之锚',title:'临在之锚',english:'EntityAnchor',
    start:28.45,width:5.45,door:32.3304,at:32.709,number:'03',
    link:'https://entityanchor.apps.brothforge.com/',
    copy:'让网页里的黑猫陪你。沉浸模式下，一双眼睛会轻轻眨动。开启本机口令，喊声「黑猫黑猫」听它回应。无需配对。',
    en:'Watch a cat blink in full screen. Enable voice and say “hēi māo, hēi māo” for a reply in Chinese. No pairing needed.',
    note:'影片为外设原型的个人概念片，含《恋与深空》二次创作，非官方或委托广告。网页版可体验黑猫互动。',
    noteEn:'The film shows a hardware concept inspired by Love and Deepspace. It is an unofficial, independent work. Visit the site to try the cat demo.',
    label:'黑猫灯板',plate:'Black cat display'},
  {id:'workshop',...market,name:'骨汤工坊',title:'骨汤工坊',english:'Brothforge Workshop',
    start:33.90,width:5.05,door:37.4956,at:37.8644,number:'04',link:'./?shop=workshop',
    copy:'为 DeepSeek Harness 选装开场动画、机械转盘、字符背景、黑猫桌宠或共享设置壳。五款插件均已开源。',en:'Five open-source DSH plugins offer an intro, dial, character field, desktop cat and shared settings.',
    label:'DSH 插件',plate:'DSH plugins'}
]
export const workshop=marketStalls[3]
export const atelier={id:'folio',sign:'竖壁 · 星盘室',trade:'The Wall · Orrery',name:'造物集',title:'造物集',english:'Creative Folio',
    start:62.24,width:2.76,door:9.04,at:64,
    link:'https://folio.brothforge.com/#practice',
    copy:'翻看骨汤造物所的影像、声音与交互设计。走进《照夜客栈》的幕后，从剧本、分镜和角色设定一路看到成片。',
    en:'Explore film, sound and interaction design by Brothforge. Follow Zhaoye Inn from script and storyboards to final cut.',
    label:'三卷星盘桌',plate:'Three-reel orrery'}
export const arcades=[...marketStalls,atelier]
export const dialStop=4.05
// Corresponds to the current horizontal table, in the wall's +Z gravity.
export const dialCentre=Object.freeze([-14.206,9.159,-58.8854+.54])
export const orderedStalls=arcades
export function nearestDoor(d){
  if(!Number.isFinite(d))return
  return orderedStalls.find(a=>d>=a.start+.38&&d<a.start+a.width+.38)
}
