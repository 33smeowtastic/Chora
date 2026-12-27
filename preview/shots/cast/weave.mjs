/**
 * Keep a single overcoat around both legs of the lantern costume. Shape the
 * authored walk keys in bind space, once per geometry. Gesture keys, joint
 * animation, ankle placement, idle keys and the source GLB stay intact.
 * Hero forward is -Z, up is +Y. Lengths here precede the 0.87 stage scale.
 */
import {MathUtils} from 'three'
const {smoothstep:s,lerp}=MathUtils
const tau=Math.PI*2
const prepared=new WeakSet()
export function walkingCoat(model){
  const panels=[]
  model.traverse(o=>{
    const keys=o.morphTargetInfluences
    if(keys?.length===27)panels.push([keys,new Float64Array(12)])
  })
  model.traverse(o=>{
    if(!o.isSkinnedMesh||!/_L(?:3|4D|4S|4G|2P)$/.test(o.name))return
    const g=o.geometry
    if(prepared.has(g))return
    const index=o.morphTargetDictionary
    const body=g.attributes.position, blend=g.morphAttributes.position
    const keys=Array.from({length:12},(_,n)=>index?.['步态_'+String(n).padStart(2,'0')])
    if(!g.morphTargetsRelative||!blend||keys.some(i=>!blend[i]))throw Error('Missing lantern gait '+o.name)
    const pants=o.name.endsWith('_L2P')
    const src=keys.map(id=>blend[id])
    // Some exported linings share the source accessor with a face fabric.
    // Never modify a shared accessor, even if two layers are coincident.
    const dst=src.map(attr=>attr.clone())
    const lateral=new Float32Array(12), depth=new Float32Array(12)
    for(let i=0;i<body.count;i++){
      const x=body.getX(i),y=body.getY(i),z=body.getZ(i)
      if(y>=1.055)continue
      const leg=x<0?-1:1
      const ankle=1-s(y,.11,.56)
      const width=1-s(y,.265,1.065)
      const gather=1-s(y,.51,1.04)
      for(let j=0;j<12;j++){
        lateral[j]=src[j].getX(i)
        depth[j]=src[j].getZ(i)
      }
      for(let j=0;j<12;j++){
        const dx=lateral[j],dy=src[j].getY(i),dz=depth[j]
        if(pants){
          // Take in the loose trouser at the hock and retain the original
          // boot joint. The toe opens the bottom edge, not the whole side.
          const slim=1-s(y,.44,1.025)
          const hem=1-s(y,.008,.398)
          const shank=1-s(y,.255,.665)
          // The boot is full at the toe and narrow at the cuff. Finish
          // the charcoal underlayer over the ankle instead of the sole.
          const tapered=(x-.132*leg)*.947+.128*leg+.029*s(x,.148,.233)
          // Keep the white-side outer cuff inside the coat when the
          // planted boot bends under the lintel. Leave toe and hock free.
          const ankleInset=.021*s(-x,.18,.25)*s(y,.065,.12)*
            (1-s(y,.26,.405))*(1-s(z,-.18,-.135))
          dst[j].setXYZ(i,dx*(1-.04*slim)+(tapered-x)*shank+ankleInset,
            dy+.156*hem, dz*(1-.215*slim)-.314*slim*(z+.037))
          continue
        }
        const back=s(z,-.029,.179)
        const front=1-s(z,-.171,.012)
        const knee=s(y,.14,.475)*(1-s(y,.57,.932))
        // A moving shin tensions only the incident side of the cloth.
        // At the free edge two neighbouring folds transmit a softer wave.
        const advance=depth[(j+11)%12]*.41+dz*.47+depth[(j+10)%12]*.12
        const delayed=depth[(j+11)%12]*.55+depth[(j+10)%12]*.32+dz*.13
        const loose=lerp(advance,delayed,back*ankle)
        const tip=Math.sin(tau*(j/12-.145+.12*y))
        const line=.019*(1-s(y,.26,.97))*(1-front)
        const crease=width*.68
        const ridge=(.318-z)*back*crease-(.271+z)*front*crease
        const drag=(.144*back-.151*front)*width+.029*back*gather+ridge
        const pressure=-.245*knee*front*Math.max(-dz,0)
        const bow=.016*tip*leg*width*(back+.36)
        const edge=.093*ankle*front+.03*ankle*front*s(-dz,.11,.31)+.031*ankle*(1-back)+.018*ankle
        const sideEase=s(Math.abs(x),.132,.204)*(1-s(Math.abs(x),.232,.441))*gather
        const tuck=.012*width*x+sideEase*leg*(leg===1?.086:.033)
        dst[j].setXYZ(i,
          lerp(dx,.37*dx+tuck+.010*tip*width,gather),
          dy*(1-.24*gather)+edge+.008*tip*leg*ankle,
          lerp(dz,.164*loose,gather)+line+drag+pressure+bow)
      }
    }
    const next=blend.slice()
    for(const [i,key]of keys.entries())next[key]=dst[i]
    g.morphAttributes.position=next
    prepared.add(g)
  })

  // The difference in volume between an idle pose and one step must not
  // snap with foot speed. Keep some room around a planted heel by using
  // the mean of the twelve corrected poses. No extra movement is applied
  // to the leg rig or gesture keys. Leave the original kneel unobstructed.
  let applied=false
  return {
    restore(){
      // Mixer skips constant properties. Always put the unmodified values
      // back first, including while reading a shop or resuming after pause.
      if(!applied)return
      for(const [keys,raw] of panels)for(let j=0;j<12;j++)keys[j+15]=raw[j]
      applied=false
    },
    settle(bend){
      if(!panels.length)return
      const gait=panels[0][0]
      let stride=0
      for(let j=15;j<27;j++)stride+=gait[j]
      const room=.56*(1-stride)*(1-s(bend,.004,.21))/12
      if(room<1e-7)return
      for(const [keys,raw] of panels)for(let j=0;j<12;j++){
        raw[j]=keys[j+15]
        keys[j+15]=raw[j]+room
      }
      applied=true
    }
  }
}
