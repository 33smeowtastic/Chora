import {group} from '../street/metal.mjs'
import {bay,bearings} from './portal-bay.mjs'
import {jamb,leaves} from './portal-leaf.mjs'
import {ferrules,kettle} from './portal-return.mjs'

export function portal(world,parent,move,pulse){
  const root=group(parent,'工坊 · 街门实作')
  bay(world,root)
  bearings(world,root)
  jamb(world,root)
  const syncLeaves=leaves(world,root)
  kettle(world,root)
  ferrules(world,root)
  syncLeaves()
  return syncLeaves
}
