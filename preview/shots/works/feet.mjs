// The two plinths bridge a raised rear rail and the lower sill. Each
// button is solid with two caps and rolled edges. All dimensions in metres,
// Z up, registered to the retained plinth axes. Do not shift the displays.
import {p,Z,cast} from '../street/metal.mjs'
import {arcades} from '../../stalls-catalog.mjs'

export function feet(world,shop){
  for(const [id,x,y,r]of [['next',-15.261,.374,.036],['anchor',-15.311,.281,.032]]){
    const {start,width,number}=arcades.find(a=>a.id===id)
    const origin=p(x,start+width*.307,2.702)
    const c=cast(world,shop,number+' 橱窗 · 软木承垫',origin,true,11,8)
    for(const sign of [-1,1]){
      for(const [px,z]of [[-15.49,2.69916],[x+.16,2.69774]]){
        // Both sockets engage the mount by less than half a millimetre.
        const foot=p(px-x,sign*y,0),lo=z-origin.z,hi=.00024
        c.turn(foot,Z,[[lo,r-.0007],[lo+.00052,r],
          [hi-.00052,r],[hi,r-.0007]],'soil',14)
      }
    }
    c.emit()
  }
}
