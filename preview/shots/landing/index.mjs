import {group} from '../street/metal.mjs'
import {linkage,travel} from './rail.mjs'
import {heel} from './heel.mjs'
import {outcrop} from './shelf.mjs'
import {quay} from '../fittings/quay.mjs'
import {register} from './register.mjs'
import {release,ropeway,tender} from './tender.mjs'
import {answer} from './station.mjs'
import {orchard} from './orchard.mjs'

// The same physical route in both directions. No frame number, timer,
// renderer or lens position participates in the hoist or its indicators.
export function landing(world,root,move,pulse){
  const base=group(root,'临渊 · 牵引与落站')
  const {drive,visit}=linkage()
  orchard(world,move)
  heel(world,base)
  register(world,base,drive)
  outcrop(world,base,move)
  quay(world,base,move)
  ropeway(world,base,drive)
  tender(world,base,drive)
  const sight=release(world,base,drive)
  let prior
  return function shuttle(shot,dt,elapsed,reduced){
    const s=travel(shot)
    if(s!==prior){visit(s);prior=s}
    sight(s,reduced?0:elapsed)
    answer(world,shot,s,reduced?0:elapsed)
  }
}
