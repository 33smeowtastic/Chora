/** The prologue is played on the real first bend, metres 5–6.34.
 * Keep the tracked trucks on the right rail. The turn is an action of
 * the guide's swivel base, not a 180 degree flip of the wheelsets. */
import {MathUtils} from 'three'
import {openingSteps,pairedHands} from './duet.mjs'
export {duetPose,DUET_SECONDS,pairedHands} from './duet.mjs'
export {installOverture} from './prologue-works.mjs'

const {smoothstep,clamp,lerp}=MathUtils

// Written against the original 24fps score for the courier. Time never
// runs through its second back-glance while the pair are still boarding.
function wave(t) {
  if (t<3.35) return .18+2.396*smoothstep(t,0,3.35)
  if (t<5.22) return 2.576-1.828*smoothstep(t,3.35,5.22)
  if (t<7.25) {
    const u=(t-5.22)/2.03
    return .748+2.335*u*u*(3-2*u)+2.176*u*u*(u-1)
  }
  const u=clamp((t-7.25)/1.2,0,1)
  return 3.083+1.284*u+.085*u*u*(3-2*u)
}

export function prologuePose(shot,age,weight=1){
  const a=shot.woman,b=shot.man??shot.party?.[0],g=shot.courier
  if (!(age>=0 && age<8.65 && weight>0) || !a || !b || a.hide || b.hide) return shot
  const w=clamp(weight,0,1)
  const t=age
  if(g){
    // On a live skip join the same underlying clock. The guide starts at
    // 72.4 on its 76.6 s ping-pong and has its first forward key at 4.45 s.
    g.t=lerp(g.t,wave(t),w*(1-smoothstep(t,8.25,8.65)))
  }
  openingSteps(shot,age,w)
  return pairedHands(shot,age,w)
}
