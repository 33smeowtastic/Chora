import {setCaption} from '../../bilingua.mjs'
import {directionPad} from '../ui/flight-pad.mjs'

export function roomPad(root,visit){
  const {city}=visit
  const pad=root.querySelector('.case-pad'),pace=root.querySelector('.case-pace')
  setCaption(pace,'行走与转向','Walk and turn')
  return directionPad({
    root,pad,pace,
    allowed:()=>!root.hidden&&city.hasAttribute('data-workshop')&&!city.matches('.cleared,[inert]')&&
      (root.dataset.phase==='look'||root.dataset.phase==='free'||root.dataset.phase==='forward')&&
      !document.querySelector('dialog[open]'),
    press:(key,strength)=>visit.press(key,strength),release:key=>visit.release(key,true),
    tap:key=>visit.tap(key)
  })
}
