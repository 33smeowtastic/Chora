// The hidden direction grid still has a layout box. The disc belongs to
// that box, while the actual throw always starts at the finger or mouse.
export function park(stick,pad){
  const box=pad.getBoundingClientRect()
  const diameter=Math.min(108,box.width,box.height)
  stick.style.left=(box.left+box.width*.5)+'px'
  stick.style.top=(box.top+box.height*.5)+'px'
  stick.style.setProperty('--diameter',diameter+'px')
  const radius=(diameter-stick.firstElementChild.offsetWidth)*.5-2
  return (x,y,distance)=>{
    const scale=Math.min(1,radius/Math.max(.01,distance))
    stick.style.setProperty('--x',x*scale+'px')
    stick.style.setProperty('--y',y*scale+'px')
  }
}
