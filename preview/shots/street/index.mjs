import {works} from '../works/index.mjs'
import {DynamicDrawUsage} from 'three'
import {group} from './metal.mjs'
import {carrier} from './carrier.mjs'
import {deck} from './edge.mjs'
import {eaves} from './eaves.mjs'
import {regulator} from './clock.mjs'
import {bays} from './bays.mjs'
import {landing} from '../landing/index.mjs'
import {south} from '../south/index.mjs'
import {apron} from './apron.mjs'
import {gallery} from '../ritual/gallery.mjs'

// Mount before wetPlate collects the city, so glazing, fog, the travelling
// optical section and the fixed shadow map see the same opaque streams.
// No camera, actor or activation state is mutated here.
export function addStreet(world){
  const root=group(world.lower,'发条市集 · 花木与风')
  const tracks=[]
  function move(obj,channel,key,base,speed,...waves){
    const curve={channel,key,base,speed,waves}
    // Export the same analytic tracks to the editable native scene.
    const channels=obj.userData.streetMotion??=[]
    channels.push(curve)
    tracks.push({dst:obj[channel],curve})
  }
  function pulse(obj,base,...waves){
    const attr=obj.geometry.attributes.physical
    attr.setUsage(DynamicDrawUsage)
    const curve={base,speed:0,waves}
    obj.userData.streetLight=curve
    tracks.push({attr,curve})
  }
  carrier(world,root,move)
  deck(world,root,move)
  eaves(world,root,move)
  regulator(world,root,move,pulse)
  bays(world,root)
  apron(world,root)
  south(world,root,move,pulse)
  const shuttle=landing(world,root,move,pulse)
  const syncLeaves=works(world,root,move,pulse)
  gallery(world,root,move)
  let paused=false,shown=0,offset=0
  function update(shot,now,dt,reduced){
    if(!Number.isFinite(now))return
    if(shot)shuttle(shot,dt,now,reduced)
    syncLeaves?.()
    if(reduced){paused=true;return}
    if(paused){offset=now-shown;paused=false}
    shown=now-offset
    for(const {dst,curve,attr} of tracks){
      const {key,base,speed,waves}=curve
      let x=base+speed*shown
      for(const [a,w,t] of waves)x+=a*Math.sin(w*shown+t)
      if(attr){
        const value=Math.round(x)
        if(attr.array[2]!==value){
          for(let i=2;i<attr.array.length;i+=4)attr.array[i]=value
          attr.needsUpdate=true
        }
      }else dst[key]=x
    }
  }
  update(null,0,0,false)
  return {root,update}
}
