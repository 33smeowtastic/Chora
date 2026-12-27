/** Mid two-shot. The actors plant their feet first. The camera then
 * opens the sight line between them without tracking either wrist.
 * All vectors live in road coordinates, including the inverted crossing. */
import {Vector3 as V,MathUtils as M} from 'three'
import {camera,mixCam} from './tracks.mjs'
const {smoothstep:S,clamp}=M
function design(shot,aspect,solids){
  const {woman:a,man:b,cam}=shot
  const up=a.u.clone().add(b.u).normalize()
  const centre=a.p.clone().lerp(b.p,.52).addScaledVector(up,1.124)
  const span=b.p.clone().sub(a.p).projectOnPlane(up).normalize()
  const dolly=cam.p.clone().sub(centre)
  const planar=dolly.clone().projectOnPlane(up)
  const len=planar.length()
  if(len<1.86)return null
  const lensNormal=span.clone().cross(up).normalize()
  if(lensNormal.dot(planar)<0)lensNormal.negate()
  // Keep the skinned paw just in front of the chin, even on the arc.
  const section=shot.hallRail?S(shot.section||0,.32,.83):0
  const wall=Math.max(1-S(Math.abs(up.y),.43,.86),section*(
    S(a.p.y,3.41,4.82)*(1-S(a.p.z,-54.23,-49.24))))
  const profile=lensNormal.clone().addScaledVector(span,wall*.24+.047).normalize()
  const limit=.713+.382*wall
  const angle=clamp(Math.atan2(new V().crossVectors(planar,profile).dot(up),planar.dot(profile))*.981,-limit,limit)
  const tall=1-S(aspect,.55,.987)
  const lateral=clamp((5.71+wall*23.)/len,0,1)*(1-.23*tall)
  const station=centre.clone().add(planar.applyAxisAngle(up,angle*lateral))
  station.addScaledVector(up,M.lerp(dolly.dot(up),.406,(.71+.208*wall)*lateral))
  // A free span allows a lateral truck. In a narrow alley keep the
  // present eye and let the optics make the same change in framing.
  // On a sectioned wall the near wall is absent in this optical pass.
  // Keep the radius; the authored near plane already trims that facade.
  if(solids&&!(wall>.44&&section>.4)){
    for(const t of [1,.67,.33]){
      const point=cam.p.clone().lerp(station,t)
      if(solids.test(centre,point)<point.distanceTo(centre)-.21||
          solids.test(cam.p,point)<point.distanceTo(cam.p)-.08){station.copy(cam.p);break}
    }
  }
  const h=Math.max(3.515+.104*wall,2.186/aspect)
  const fov=clamp(2*M.radToDeg(Math.atan(.5*h/station.distanceTo(centre))),cam.fov*(.615-.151*wall-.163*wall*S(len,13,22)),cam.fov+3.6*tall)
  // Let an edge traveller fall cleanly outside a tight portrait. If already
  // mostly in the shot give the little machine a full silhouette instead.
  const guide=shot.courier
  if(guide){
    const offset=guide.p.clone().addScaledVector(up,.46).sub(station)
    const front=centre.clone().sub(station).normalize()
    const right=front.clone().cross(up).normalize()
    const z=offset.dot(front)
    if(z>1.5){
      const edge=z*Math.tan(fov*Math.PI/360)*aspect
      const x=offset.dot(right),y=Math.abs(x)-edge
      const inside=y<-.035&&tall<.6
      const room=inside ? Math.max(0,.63+y) : -Math.max(0,.57-y)
      const pan=clamp(room*Math.sign(x)*station.distanceTo(centre)/z,-.59,.59)
      if(inside||y>=-.035||tall>.6&&y>-.22)centre.addScaledVector(right,pan)
    }
  }
  return {...camera(station,centre,up,fov),pivot:centre,arc:section}
}
export class DuetView{
  reset(){this.track=null;this.amount=0;this.tail=null;this.resume=0}
  draw(shot,elapsed,leaving,aspect,dt,allow,solids){
    if(!allow||shot.onLift){this.reset();return}
    if(elapsed!=null&&elapsed>=0&&!leaving){
      if(this.track&&this.tail){
        // Hands can be offered again before the longer lens return ends.
        // Resume from the last visible framing on this same arc.
        this.resume=this.amount
        this.tail=null
      }else if(!this.track||elapsed<this.prior){
        this.reset();this.track=design(shot,aspect,solids)
      }
      this.prior=elapsed
      this.amount=M.lerp(this.resume,1,S(elapsed,.055,2.53))*(1-S(elapsed,4.26,6.764))
    }else if(this.track){
      this.tail??={start:this.amount,progress:0}
      this.tail.progress+=dt
      this.amount=this.tail.start*(1-S(this.tail.progress,0,1.03))
      if(this.amount<=0){this.reset();return}
    }
    if(this.track&&this.amount>0){
      const final=mixCam(shot.cam,this.track,this.amount)
      if(this.track.arc>0){
        // The reveal arm can be more than twenty metres long. On a large
        // swing preserve the distance to the pivot so the doors, hands
        // and deck never slide through the lens's existing near plane.
        const u=this.track.pivot,a=shot.cam.p.distanceTo(u),b=this.track.p.distanceTo(u)
        const radius=M.lerp(a,b,this.amount)
        const spoke=final.p.clone().sub(u)
        const bend=Math.max(0,radius-spoke.length())
        final.p.addScaledVector(spoke.normalize(),this.track.arc*bend)
      }
      Object.assign(shot.cam,final)
    }
  }
}
