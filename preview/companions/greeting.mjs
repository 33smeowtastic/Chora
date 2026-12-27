/** A small exchange on the first sleeper. All transforms here are in the
 * native asset frame. The paw and the gauntlet solve to one WORLD point. */
import {Vector3 as V,Quaternion as Q,MathUtils} from 'three'
const {smoothstep,lerp,clamp}=MathUtils
const P=o=>new V().setFromMatrixPosition(o.matrixWorld)
const R=o=>new Q().setFromRotationMatrix(o.matrixWorld)
const point=(a,b)=>new Q().setFromUnitVectors(a.normalize(),b.normalize())
const X=new V(1,0,0),Y=new V(0,1,0),Z=new V(0,0,1)
const turn=(axis,a)=>new Q().setFromAxisAngle(axis,a)
const half=new Q(0,1,0,0)
function rotate(o,rotation,mix=1){
  const local=R(o.parent).invert().multiply(rotation)
  o.quaternion.slerp(local,mix)
  o.updateMatrixWorld(true)
}

// Rotate the original links rather than translating the hand off its
// forearm. Approach over a softly bent elbow to avoid a pole reversal.
function offer({shoulder,elbow,palm},aim,pole,fingers,mix){
  if(!mix)return
  const a=P(shoulder),b=P(elbow),c=P(palm)
  const d=aim.clone().sub(a)
  const upper=a.distanceTo(b),lower=b.distanceTo(c)
  const r=clamp(d.length(),Math.abs(upper-lower)+.003,upper+lower-.001)
  const along=(upper*upper-lower*lower+r*r)/(2*r)
  const out=Math.sqrt(Math.max(0,upper*upper-along*along))
  d.normalize()
  const mid=d.clone().multiplyScalar(along).addScaledVector(pole.projectOnPlane(d).normalize(),out)
  const top=point(b.clone().sub(a),mid.clone()).multiply(R(shoulder))
  const fore=point(c.clone().sub(b),d.multiplyScalar(r).sub(mid)).multiply(R(elbow))
  // Blend link rotations locally. Interpolating both in world space
  // independently causes the elbow to lag behind a rotating upper arm.
  const aLocal=R(shoulder.parent).invert().multiply(top)
  const bLocal=top.clone().invert().multiply(fore)
  const cLocal=fore.clone().invert().multiply(fingers)
  shoulder.quaternion.slerp(aLocal,mix)
  elbow.quaternion.slerp(bLocal,mix)
  palm.quaternion.slerp(cLocal,mix)
  shoulder.updateMatrixWorld(true)
}

const gloveJoints=Array.from({length:20},(_,i)=>'digit'+(1+Math.floor(i/4))+'_'+(1+i%4)+'_-1')
const nestled=new Q(.4612,-.1217,.8604,-.1795).normalize()
const cushion=new V(.008,-.004,.004)
const hollow=new V(.082,-.157,-.042)

export function greetingBones(find,cat,zhibai=null) {
  return cat ? {
    chest:find('Chest'),shoulder:find('ArmR'),elbow:find('ElbowR'),palm:find('HandR'),
    other:find('ArmL'),tail:find('Tail00')
  } : {shoulder:find('arm_-1'),palm:find('hand_-1'),
    ...Object.fromEntries(gloveJoints.map(key=>[key,zhibai?zhibai.getObjectByName('M_·_'+key):find(key)])
      .filter(([,joint])=>!!joint))}
}

export function stoop(body,prelude) {
  if(!prelude)return
  const {bend,t,answer,draw,nod}=prelude
  const {chest}=body
  const weight=bend*(.61+.018*Math.cos(2.6*t))
  rotate(chest,turn(Z,.26*bend-.062*answer*draw).multiply(turn(X,-weight))
    .multiply(turn(Y,answer*(.102*draw-.064*nod))).multiply(R(chest)))
}

// Use absolute local curls in the hold, then return each link to the
// current animated rest pose. Adding to the idle hand would move the
// distal links through the paw by several millimetres on each breath.
function settle(body,{t,answer,dip,draw,nod,returnPull}){
  const pressure=.007*dip-.003*draw+.006*nod+.004*returnPull
  for(let i=0;i<gloveJoints.length;i++){
    const digit=Math.floor(i/4),joint=i%4
    const delay=[.075,0,.042,.105,.163][digit]+.013*joint
    const curl=answer*(smoothstep(t,2.171+delay,2.726+delay)-smoothstep(t,4.635-delay,4.953-delay))
    if(curl<=0)continue
    const target=new Q()
    if(digit===4){
      const thumb=.386*(1+pressure)
      target.multiply(turn(Y,-thumb*[1,.4,0,0][joint]))
      target.multiply(turn(Z,thumb*[.1,.12,.3,.3][joint]))
    }else{
      if(!digit)target.multiply(turn(X,-.103*[1,.4,.2,0][joint]))
      const seat=[1.17,.787,1.29,.894][digit]*(1+pressure)
      target.multiply(turn(Z,seat*[.215,.31,.25,.085][joint]))
    }
    body[gloveJoints[i]]?.quaternion.slerp(target,curl)
  }
}

// A4 gauntlet in the actual right-paw frame. The full palm datum on the
// earlier wardrobe misses the skin here and folds three digits into the cuff.
// Lead with a bent wrist, cradle on the middle joints, oppose with the thumb.
const cupAxis=turn(Z,-.32).multiply(turn(Y,.06)).multiply(turn(X,-.22))
const seat=new V(.061,-.174,-.035)
const restClasp=[
  [[-.2043,0,.30],.495,.32,.05],
  [[.08,0,.679],1.05,.34,.085],
  [[.02,0,.605],1.045,.46,.11],
  [[-.143,0,.275],.201,.171,.083],
  [[-.074,-.92,.042],[0,-.28,0],.14,.04]
].flat().map(row=>{
  const [x,y,z]=typeof row==='number'?[0,0,row]:row
  return turn(Z,z).multiply(turn(Y,y)).multiply(turn(X,x))
})
function cradle(body,cue,fingers,shut){
  const {w,t}=cue
  // On cancellation the fingertip release leads the retreating elbow.
  const answer=w?cue.answer/w:0
  const part=1-shut**12
  const frame=smoothstep(w,.2,.68)*answer*(smoothstep(t,1.11,2.26)-smoothstep(t,4.906,5.407))
  fingers.multiply(new Q().slerp(cupAxis,frame))
  for(let i=0;i<gloveJoints.length;i++){
    const lead=[.065,0,.014,.049,-.11][i>>2]+.012*(i%4)
    const curl=answer*smoothstep(w,.16+lead,.55+lead)*(smoothstep(t,1.75+lead,2.371+lead)-smoothstep(t,4.831-lead,5.26-lead))
    if(curl>0){
      const q=body[gloveJoints[i]].quaternion.slerp(restClasp[i],curl)
      if(i===16)q.premultiply(turn(Z,.27*part*curl))
      if(i===12)q.premultiply(turn(X,-.255*part*curl))
    }
  }
  return hollow.clone().lerp(seat,frame)
}

export function greet(body,v,prelude,cat,scale,interactive=false) {
  if(!prelude)return
  const {t,clasp,answer,reach,invite,bend,look,catEyes,boneEyes,close,glove,
    dip,draw,nod,glance,reply,returnPull}=prelude
  const q=v.q.clone()
  if(cat)q.multiply(half)
  const inv=q.clone().invert()
  const local=p=>p.clone().sub(v.p).applyQuaternion(inv).multiplyScalar(1/scale)
  if(cat){
    const chest=body.chest
    chest.rotateX(answer*(.036-.035*draw-.056*dip+.057*nod))
    chest.rotateZ(answer*(.024*nod-.203*draw-.049*returnPull))
    chest.rotateY(answer*(.22+.108*draw+.081*nod))
    chest.updateMatrixWorld(true)
  }
  const partner=local(cat?boneEyes:catEyes)
  const {head}=body
  const sight=partner.sub(P(head)).normalize()
  const pitch=Math.asin(clamp(sight.y,-1,1))
  const forward=cat?1:-1
  const yaw=Math.atan2(forward*sight.x,forward*sight.z)
  const tilt=cat?-.093+.044*Math.sin(1.92*t)+.143*glance-.138*draw+.136*nod:
    .061*Math.sin(1.76*t)-.077*glance+.124*draw-.103*nod
  const nodding=cat?.23*glance+.072*dip-.115*draw+.119*reply-.064*returnPull:
    -.096*glance-.039*dip-.078*nod+.057*returnPull
  const aim=turn(Y,clamp(yaw,cat?-.53:-.22,cat?.38:.979)+(cat?-.074:.062))
    .multiply(turn(X,-forward*clamp(pitch,cat?-.09:-.959,cat?.992:-.071)+nodding))
    .multiply(turn(Z,tilt))
  rotate(head,aim,look)
  const fingers=inv.clone().multiply(glove)
  if(cat){
    body.other.rotateX(answer*(.18+.215*draw-.077*dip+.095*nod+.065*Math.cos(2.28*t)))
    body.other.rotateZ(answer*(.135*draw-.095*nod))
    body.earL.rotateZ(-.116*look+.107*answer*Math.sin(3.42*t)-.201*answer*dip)
    body.earR.rotateZ(.082*look-.146*answer*Math.cos(3.42*t+.26)+.185*answer*reply)
    body.tail.rotateY(answer*(.42*Math.sin(2.81*t+.64)+.236*draw-.19*nod))
    fingers.multiply(nestled)
    const offset=cushion.clone().applyQuaternion(fingers)
    const paw=local(clasp).sub(offset)
    const root=P(body.shoulder)
    const delta=paw.clone().sub(root)
    // Leave a little elbow flex even at the top of the pull. The taller
    // partner follows the point that the short arm can physically reach.
    const length=root.distanceTo(P(body.elbow))+P(body.elbow).distanceTo(P(body.palm))
    if(delta.length()>length-.008)paw.copy(root).add(delta.setLength(length-.008))
    clasp.copy(paw).add(offset).multiplyScalar(scale).applyQuaternion(q).add(v.p)
    offer(body,paw,new V(-.52,-1,.139),fingers,reach)
  }else{
    const holds=body.zhibai&&interactive
    const shut=holds?Math.min(close,smoothstep(prelude.w,.865,1)):close
    const anchor=holds?cradle(body,prelude,fingers,shut):hollow.clone()
    const gauntlet=local(clasp).sub(anchor.applyQuaternion(fingers))
    gauntlet.y-=.055*(1-shut)
    gauntlet.z+=.191*(1-shut)
    // Lower the palm in front of the hip before standing upright.
    // Blending directly to idle sweeps the gauntlet over the cat's eyes.
    const free=smoothstep(t,4.72,5.337)
    gauntlet.lerp(new V(-.325,.671,-.355),free)
    fingers.slerp(R(body.palm),free)
    if(!holds)settle(body,prelude)
    offer({shoulder:body.shoulder,elbow:body.sleeve,palm:body.palm},gauntlet,
      new V(-.593,-.761,.652),fingers,invite)
    if(body.zhibai)return
    body.mantle.scale.y*=1-.235*bend-.79*prelude.kneel
    body.hockL.scale.y*=1-.048*bend-.27*prelude.kneel
    body.hockR.scale.y*=1-.048*bend-.27*prelude.kneel
  }
}
