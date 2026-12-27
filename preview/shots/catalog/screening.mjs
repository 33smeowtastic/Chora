import {caption} from '../../bilingua.mjs'
import {icon} from '../../brand/icons.mjs'

// The original product films have audio. The other six are silent
// walkthroughs, so neither playback nor seeking should duck the street.
const hasSound=new Set(['tiles','anchor','meow'])

// One local player for the open project. No movie requests while exploring,
// and no simultaneous playback when changing exhibits in the directory.
export function screening(panel,container,film){
  const start=document.createElement('button')
  start.type='button'
  start.className='play-preview'
  const image=new Image()
  image.alt=''
  image.width=640
  image.height=360
  image.decoding='async'
  image.addEventListener('error',()=>{image.hidden=true})
  image.addEventListener('load',()=>{image.hidden=false})
  const mark=document.createElement('span')
  mark.innerHTML=icon('play')
  start.append(image,mark)
  const player=document.createElement('video')
  player.preload='none'
  player.playsInline=true
  player.controls=true
  player.hidden=true
  const status=document.createElement('span')
  status.className='film-status'
  status.setAttribute('role','status')
  status.hidden=true
  container.append(start,player,status)

  let project=null,playing=false,audible=false
  function sync(){
    const active=playing&&panel.open&&!document.hidden&&!player.paused
    panel.toggleAttribute('data-playing',active)
    const now=hasSound.has(project)&&active&&!player.muted&&player.volume>0
    if(audible===now)return
    audible=now
    film?.(now)
  }
  function quiet(){
    playing=false
    sync()
  }
  function pause(){
    player.pause()
    quiet()
  }
  function stop(){
    pause()
    if(player.hasAttribute('src')){
      player.removeAttribute('src')
      player.load()
    }
    player.hidden=true
    start.hidden=false
    status.hidden=true
  }
  function failure(){
    if(!player.hasAttribute('src'))return
    stop()
    status.textContent=caption('影片未能载入，请重试。','Could not load the film. Please try again.')
    status.hidden=false
    start.focus({preventScroll:true})
  }
  function show(item){
    if(project!==item.id){
      stop()
      project=item.id
      const poster=new URL('./'+project+(project==='meow'?'.png':'.webp'),import.meta.url)
      image.src=poster
    }
    const title=caption(item.title,item.english||item.name)
    const name=caption(title+'宣传片',title+' film')
    start.setAttribute('aria-label',caption('播放'+name,'Play '+name))
    player.setAttribute('aria-label',name)
  }
  start.onclick=()=>{
    if(!panel.open||!project)return
    start.hidden=true
    player.hidden=false
    status.hidden=true
    player.muted=!hasSound.has(project)||document.getElementById('sound')?.getAttribute('aria-pressed')==='false'
    player.poster=image.src
    player.src=new URL('./'+project+'.mp4',import.meta.url)
    player.focus({preventScroll:true})
    player.scrollIntoView({block:'nearest',behavior:'instant'})
    player.play().catch(error=>{if(error.name!=='AbortError')failure()})
  }
  panel.addEventListener('keydown',event=>{
    // Let the browser handle the first Escape while the film is full screen.
    if(event.key==='Escape'&&document.fullscreenElement===player)event.stopPropagation()
  },true)
  player.addEventListener('playing',()=>{playing=true;sync()})
  player.addEventListener('volumechange',sync)
  for(const event of ['pause','waiting','ended','abort','emptied'])player.addEventListener(event,quiet)
  player.addEventListener('error',failure)
  panel.addEventListener('close',()=>{if(!panel.open)stop()})
  window.addEventListener('pagehide',pause)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
  return {show,stop,pause}
}
