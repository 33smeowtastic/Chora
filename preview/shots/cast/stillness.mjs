/** A small exchange at a halt, composed on the authored idle clips.
 * The root, planted feet, waist, grip and the two-hand constraint all remain
 * the responsibility of the gait solver. Local axes are those of the GLBs.
 */
import {MathUtils,Vector3} from 'three'

const {clamp}=MathUtils
const ease=t=>t<=0?0:t>=1?1:t*t*t*(10+t*(-15+6*t))
const beat=(t,a,b,c,d)=>ease((t-a)/(b-a))-ease((t-c)/(d-c))
const pi=Math.PI
const swing=(t,period,offset=0)=>Math.sin(t*2*pi/period+offset)

// Every extra control is included in the gait's existing pre-mixer
// save/restore pass. A duplicate exposure must never add another offset.
export function restJoints(find,cat){
  return cat ? {
    pupilL:find('IrisL'),pupilR:find('IrisR'),
    tailMiddle:find('Tail07'),tailEnd:find('Tail11')
  } : {}
}

export function stillness(cat){
  let origin,release,previous,amount=0,lastAmount=0
  let toward=0,windowSide=0,phase=0
  const offset=new Vector3()
  // The cat model faces +Z, the traveller faces -Z. Both sit under the
  // same path quaternion. Compare positions in that local deck frame.
  function bearing(p,v){
    offset.subVectors(p,v.p).applyQuaternion(v.q.clone().invert())
    return Math.atan2(-offset.x,Math.max(.35,-offset.z))
  }
  return (body,v,shot,now,mix,place)=>{
    if(!cat&&!body.zhibai)return
    const elapsed=previous==null?0:now-previous
    previous=now
    if(shot.calm||now===0||elapsed<0||elapsed>.4||v.hide){
      origin=release=undefined
      amount=lastAmount=0
      return
    }
    const still=Math.abs(v.speed??0)<.018&&mix<.09&&!v.steps&&
      !shot.onLift&&!shot.prelude&&!shot.scythe&&!shot.flying&&!place.dock
    if(still&&origin==null){
      origin=now
      release=undefined
      lastAmount=0
      // Select the physical sides once at the stop, never from the camera.
      const other=cat?shot.man??shot.party?.[0]:shot.woman
      toward=!v.atelier&&other&&!other.hide?clamp(bearing(other.p,v)*1.85,-1,1):0
      windowSide=!v.atelier&&shot.courier?clamp(bearing(shot.courier.p,v)*2.6,-1,1):0
      if(Math.abs(windowSide)<.32)windowSide=toward>0?-.68:.68
      phase=(v.at??v.d??0)*.119+now*.17
    }
    if(origin==null)return
    if(!still&&release==null){
      release=now
      lastAmount=amount
    }
    if(release!=null){
      // Ease out before the greeting IK fully engages. If the input is
      // briefly tapped, finish the release before beginning a new wait.
      amount=lastAmount*(1-ease((now-release)/.32))
      if(amount<=0){
        origin=release=undefined
        return
      }
    }else amount=ease((now-origin-.14)/.62)
    if(!amount)return

    const age=now-origin
    const t=age%19.7
    // First she looks up, then he inclines his head towards her. In a long
    // wait his attention shifts back to the guide before she follows it.
    const answer=beat(t,.78,1.54,2.55,3.75)
      +beat(t,11.83,12.68,13.19,14.24)
    const once=beat(t,4.94,6.05,7.95,9.23)
      +beat(t,15.55,16.72,17.52,18.43)
    if(cat){
      const glance=beat(t,.35,1.02,2.12,3.13)+beat(t,12.51,13.18,14.46,15.13)
      const listen=beat(t,.26,.46,1.26,2.12)+beat(t,11.91,12.17,12.67,13.44)
      const attention=beat(t,5.88,6.51,7.29,8.91)+beat(t,16.18,16.68,17.15,18.68)
      const light=beat(t,.26,.44,1.01,1.57)+beat(t,12.28,12.48,12.97,13.59)
      const focus=amount*glance*Math.abs(toward)
      const breath=amount*swing(age,3.16,phase+.10*swing(age,5.62))
      body.chest.position.y+=.0031*breath
      body.chest.rotateZ(-.026*focus*toward)
      body.head.rotateX(-.137*focus-.055*amount*attention+.007*breath)
      body.head.rotateY(amount*(.156*toward*glance+.079*windowSide*attention))
      body.head.rotateZ(-.051*toward*focus+.017*amount*windowSide*attention)
      // Move the iris inside the existing eyelids, not the eye socket.
      for(const eye of [body.pupilL,body.pupilR]){
        eye.rotateY(.029*light*amount*toward)
        eye.rotateX(-.023*light*amount*Math.abs(toward))
      }
      const first=toward<0?body.earR:body.earL
      const second=toward<0?body.earL:body.earR
      first.rotateX(-.134*listen*amount)
      second.rotateX(-.081*glance*amount)
      first.rotateZ(.061*listen*toward*amount)
      second.rotateZ(.042*attention*windowSide*amount)
      // Preserve the authored 15-link tail, including its first two links
      // and lift over the threshold. A twitch travels towards the tip.
      const twitch=u=>beat(u,1.75,2.08,2.34,2.97)-.66*beat(u,2.36,2.80,3.01,3.71)
        +.77*beat(u,13.24,13.72,14.08,14.72)
      body.tailMiddle.rotateY(.074*twitch(t)*amount)
      body.tailEnd.rotateY(.128*twitch(t-.128)*amount)
    }else{
      const inhale=swing(age,4.83,phase+.21*swing(age,8.42))
      const shift=swing(age,8.75,.18+phase)
      const listen=answer*Math.abs(toward)
      const nod=beat(t,1.48,1.94,2.12,2.63)+beat(t,13.07,13.46,13.56,13.91)
      // Upper body only, so the boots stay planted. The lantern, fingers
      // and bells inherit the chest change as a single connected chain.
      body.chest.position.x+=amount*(.0081*shift-.005*answer*toward)
      body.chest.position.y+=amount*(.0039*inhale-.0046*listen)
      body.chest.rotateZ(amount*(.0098*shift+.0084*answer*toward))
      body.chest.rotateX(amount*(.0083*inhale-.022*listen))
      body.chest.rotateY(amount*(.021*toward*answer+.017*windowSide*once))
      body.head.rotateY(amount*(.193*toward*answer+.132*windowSide*once+.017*shift))
      body.head.rotateX(amount*(-.171*listen-.064*Math.abs(toward)*nod-.036*once+.013*inhale))
      body.head.rotateZ(amount*(.033*toward*answer-.022*windowSide*once))
    }
    body.chest.updateMatrixWorld(true)
  }
}
