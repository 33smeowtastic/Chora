/** Aim the twin windows on the original rotary plate. The bogies stay
 * tangent to the rail. No screen-space offsets or wheel changes. */
import {Vector3,Quaternion,MathUtils} from 'three'

const {clamp,smoothstep}=MathUtils
const turn=Math.PI*2
const arc=x=>Math.atan2(Math.sin(x),Math.cos(x))
const band=(x,a,b,c,d)=>smoothstep(x,a,b)-smoothstep(x,c,d)
const facing=shot=>{
  if(Number.isFinite(shot.courier?.look))return clamp(shot.courier.look,0,1)
  if(shot.atelier||shot.prelude||!Number.isFinite(shot.d))return 0
  if(shot.onLift)return band(shot.liftTime??0,39.4,40.6,41.2,42.8)
  return Math.max(band(shot.d,15.52,19.12,41.2,43.41),band(shot.d,154.5,162,186.64,190))
}

export function guideGaze(){
  const local=new Vector3(),inverse=new Quaternion()
  let last,previous,base,unwrapped=0,mix=0,engaged=false
  let still=0,rest,heading,coast=0,track,windowYaw
  return (native,p,q,shot,time)=>{
    const dt=time-last
    const active=!!shot&&!shot.flying&&!shot.free&&!shot.calm
    const pilot=active?shot.courier?.yaw:null
    const aimed=Number.isFinite(pilot)
    const weight=active&&shot.cam?.p?facing(shot):0
    const next=dt>=0&&dt<=.25
    let raw=native
    if(weight>0){
      // Authored +Y passes through the stage's -90 degree X rotation.
      // Compare -Z with the viewer in the moving carriage's own frame.
      local.subVectors(shot.cam.p,p).applyQuaternion(inverse.copy(q).invert())
      let delta=arc(Math.atan2(-local.x,-local.z)-native)
      if(next&&mix>0&&mix<1&&weight<1){
        delta=unwrapped+arc(delta-unwrapped)
      }else if(next&&mix===0&&weight<1&&Math.abs(delta)>2.4){
        // Start an almost half-turn in the direction the plate is
        // already moving. Avoid reversing at the signed pi seam.
        const spin=arc(native-base)
        if(Math.abs(spin)>.3*dt&&spin*delta<0)delta+=Math.sign(spin)*turn
      }
      unwrapped=delta
      raw+=delta*weight
    }
    // A calibrated workshop return has already resolved the seam.
    if(aimed)raw=pilot
    // Preserve authored shop/boarding marks and all moving poses. At a
    // standstill the deck settles to a single visitor, not every half
    // turn of the underlying travelling clip. Hands and eyes stay alive.
    const parked=shot?.courier&&!shot.onLift&&!shot.prelude&&!shot.atelier&&!aimed&&
      !shot.room&&Math.abs(shot.courier.speed??0)<.07
    if(!next){still=coast=0;rest=heading=null}
    if(parked){
      if(rest==null){
        rest=next?previous:raw
        const listener=shot.woman?.p||shot.cam?.p
        if(listener)local.subVectors(listener,p).applyQuaternion(inverse.copy(q).invert())
        heading=listener?rest+arc(Math.atan2(-local.x,-local.z)-rest):rest
        // Look back down the path, then check a shop window. Both aims
        // are in this carriage's local axes, including on the wall.
        const side=local.x>0?-1:1
        const rail=arc(-heading)
        track=clamp(Math.abs(rail)<.72?side*1.17:rail,-1.89,1.89)
        windowYaw=-Math.sign(track)*(weight>.35?1.47:1.08)
      }
      still+=next?dt:0
      // Unequal travel, anticipation and dwell. No full revolutions.
      // Keep listening to the visitor through the long quiet intervals.
      const age=still%42.3
      const glance=shot.calm?0:track*band(age,3.85,5.31,7.02,8.44)
        +windowYaw*band(age,13.56,14.85,17.64,19.06)
        +track*.49*band(age,23.94,24.82,25.49,26.42)
        +windowYaw*.86*band(age,33.81,35.12,37.7,39.14)
      raw=rest+(heading-rest)*smoothstep(still,.31,2.37)+glance
      coast=1
    }else{
      rest=heading=null;still=0
      if(next)coast=Math.max(0,coast-dt*.72)
    }
    const turning=aimed||weight>0||parked
    if(next&&(active&&(turning||engaged)||coast>0||parked)){
      const gap=arc(raw-previous)
      const limit=(3.8-coast*1.48)*dt
      if(Math.abs(gap)>limit)raw=previous+clamp(gap,-limit,limit)
    }
    engaged=turning||Math.abs(arc(raw-native))>1e-6
    mix=weight
    previous=raw
    last=time
    base=native
    return raw
  }
}
