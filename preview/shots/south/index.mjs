import {group} from '../street/metal.mjs'
import {turnback} from './return.mjs'
import {cellar} from './vat.mjs'
import {bay} from './store.mjs'

export function south(world,root,move,pulse){
  const bank=group(root,'南岸 · 弧轨、发酵池与后勤窗')
  turnback(world,bank)
  cellar(world,bank,move)
  bay(world,bank,move)
}
