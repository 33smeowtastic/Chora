import {registerWard} from './ward/meter.mjs'
import {houses} from './ward/houses.mjs'
import {engine} from './ward/engine.mjs'
import {group} from '../street/metal.mjs'
import {passages} from '../fittings/passage.mjs'
import {cellars} from '../fittings/cellar.mjs'
import {walkway} from '../fittings/walkway.mjs'
import {support} from './support.mjs'
import {post} from './post.mjs'
import {portal} from './portal.mjs'
import {roof} from './roof.mjs'
import {feet} from './feet.mjs'
import {reading} from './reading.mjs'
import {frontages} from './frontages.mjs'

export function works(world,parent,move,pulse){
 const shop=group(parent,'培养皿 · 门廊与桥')
 const sync=portal(world,shop,move,pulse)
 reading(world,shop)
 frontages(world,shop)
 feet(world,shop)
 post(world,shop)
 roof(world,shop)
 support(world,shop,{native:world.native===true})
 walkway(world,shop,move,pulse)
 const stairs=passages(world,shop,move,pulse)
 const landings=cellars(world,shop,move,pulse)
 engine(world,shop,move,pulse)
 const lane=houses(world,shop,move,pulse)
 registerWard(world,[stairs,landings,lane])
 return sync
}
