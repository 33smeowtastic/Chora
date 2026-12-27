/** The visitor's departure mark, in the same 24 Hz units as her turn.
 * It can be fractional or repeated. Scrubbing or looking at a different
 * exhibit must never arm a second reaction. The walking rig stays intact. */
import {Quaternion,Euler} from 'three'
import {portico} from '../shots.mjs'

const first=portico.turn
export const last=866

// Read the approved 84-channel face together. The blink now happens
// behind the hair, the widening finishes in profile, and the lips close as
// she walks on. Monotone Hermite timing joins the original release exactly.
const timing=[
  [798,798,1],[801,832,2.5],[804,837,1],[808,841,1.15],
  [814,847.7,.47],[819,849.4,.30],[826,852,.49],
  [836,858.8,.57],[846,862.6,.23],[857,864.6,.125],[866,866,.22]
]
export function faceTime(n){
  if(!(n>first&&n<last))return n
  let i=1
  while(timing[i][0]<n)i++
  const [a,p,m]=timing[i-1],[b,q,l]=timing[i]
  const u=(n-a)/(b-a),v=1-u
  return p+(q-p)*u*u*(3-2*u)+(b-a)*u*v*(m*v-l*u)
}

// First ten departure ticks accelerate smoothly out of rest. Unfold this
// short part of the traveller's own curve for the quick ear response.
function age(delta){
  if(delta>=5)return delta+5
  let lo=0,hi=1
  for(let j=0;j<16;j++){
    const u=(lo+hi)/2
    if(10*u*u*u*(1-.5*u)<delta)lo=u
    else hi=u
  }
  return 5*(lo+hi)
}
function rise(t,a,b){
  if(t<=a)return 0
  if(t>=b)return 1
  const u=(t-a)/(b-a)
  return u*u*(3-2*u)
}
const flick=(t,a,b,c,d)=>rise(t,a,b)*(1-rise(t,c,d))
export const joints=['EarR','EarL','Head','Tail07','Tail08','Tail09','Tail10','Tail11']
const bend=[.075,.098,.112,.121,.104]

// Local corrections only. The ears lead the chin. The quick lift travels
// out along the curled tail, leaving the pelvis and first seven links free.
export function accent(n,apply){
  if(!(n>first&&n<first+26))return
  accentTicks(age(n-first),apply)
}
export function accentTicks(t,apply){
  const right=flick(t,0,5,6,19),left=flick(t,.85,6.1,7,20)
  const chin=flick(t,1.2,8,10,30)
  apply(0,.202*right,-.052*right,-.237*right)
  apply(1,.163*left,.045*left,.214*left)
  apply(2,-.108*chin,0,-.040*chin)
  for(let j=0;j<bend.length;j++){
    const u=t-j*.71
    const k=flick(u,2,9,10,21)-.137*flick(u,15,21,22,28)
    apply(j+3,0,-.031*k,bend[j]*k)
  }
}

export function departure(root){
  const axes=new Euler(),q=new Quaternion()
  const rotations=joints.map(name=>{
    const bone=root.getObjectByName(name)
    if(!bone?.isBone)throw Error('Missing departure control '+name)
    return bone.quaternion
  })
  const saved=rotations.map(()=>new Quaternion())
  let active=false
  function apply(i,x,y,z){
    saved[i].copy(rotations[i])
    rotations[i].multiply(q.setFromEuler(axes.set(x,y,z)))
    active=true
  }
  return {
    restore(){
      if(active)for(let i=0;i<rotations.length;i++)rotations[i].copy(saved[i])
      active=false
    },
    play(n){accent(n,apply)}
  }
}
