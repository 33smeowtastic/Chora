/** The last trestle is where the upper crown and the lower doors share a
 * silhouette. Move the eye out over the well before the right-hand bend.
 * All coordinates are in the same metre survey as the lift and walkway. */
import {Vector3,MathUtils,Quaternion} from 'three'
import {camera,mixCam} from './tracks.mjs'
const vertical=new Vector3(0,1,0)
const {smoothstep}=MathUtils
const span=(x,a,b,c,e)=>smoothstep(x,a,b)*(1-smoothstep(x,c,e))
// address, eye, interest, vertical lens
const keys=[
  [149,12.71,2.12,-29.93,8.71,2.05,-11.87,60.1],
  [153,16.63,1.14,-28.51,3.01,4.52,-2.95,67.13],
  [157.5,22.847,1.54,-28.94,-1.16,13.616,-1.353,73.54],
  [161.6,25.233,2.04,-25.2,-2.665,16.191,-.746,79.54],
  [165.3,21.03,2.23,-18.56,-1.15,12.168,-.746,73.17],
  [169.25,15.06,2.453,-12.63,-.84,6.14,.02,64.3],
  [173.2,12.84,3.29,-7.756,1.34,2.11,.14,57.25]
]
function sample(d){
  let i=1
  while(i<keys.length-1&&keys[i][0]<d)i++
  const a=keys[Math.max(0,i-2)],b=keys[i-1],c=keys[i],e=keys[Math.min(i+1,keys.length-1)]
  const h=c[0]-b[0],t=(d-b[0])/h,u=1-t
  const row=j=>b[j]*u*u*(1+2*t)+c[j]*t*t*(1+2*u)
    +h*t*u*(u*(c[j]-a[j])/(c[0]-a[0])-t*(e[j]-b[j])/(e[0]-b[0]))
  return camera(new Vector3(row(1),row(2),row(3)),new Vector3(row(4),row(5),row(6)),vertical,row(7))
}
function overTheWell(shot,d,active){
  const weight=active*span(d,149,157.3,165.26,173.2)
  const {near}=shot.cam
  shot.cam={...mixCam(shot.cam,sample(d),weight),near}
  // The hem crosses the bottom of frame while the eye is passing over
  // the rail. Delay the tilt until the last bridge lantern is behind us.
  const pitch=-.105*active*span(d,149.16,151.89,152.54,155.9)
  const {p,q}=shot.cam
  q.multiply(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),pitch))
  // Cross the line of the walkers in one fluid arc. Transfer attention
  // from the pair to the ginkgo as the near rail passes below the ears.
  const t=(d-153.89)/1.06
  const x=active*.8*t*Math.exp(.5*(1-t*t))*span(d,151.33,152.33,155.78,157.3)
  const y=active*.15*span(d,151.84,154.01,155.67,157.23)
  const clear=active*.755*span(d,155.32,158.62,164.94,168.78)
  p.x+=x;p.y+=y+clear
  const f=new Vector3(0,0,-1).applyQuaternion(q)
  const to=f.clone().sub(new Vector3(x/11,y/11+clear/35,0)).normalize()
  q.premultiply(new Quaternion().setFromUnitVectors(f,to)).normalize()
}
export function returnAcross(shot,d,aspect,view){
  if(d<=149||d>=180.73||aspect<.97||view>=1)return
  const active=smoothstep(aspect,.97,1.534)*(1-smoothstep(view,0,1))
  if(d<173.2)overTheWell(shot,d,active)
  if(d<=168.31)return
  // Pick up the machine on the inside of the bend. Track parallel to
  // the image plane until the two last brass lamps cross its wake.
  const shift=1.52*active*span(d,168.31,172.006,175.204,180.73)
  const {p,q}=shot.cam
  const side=new Vector3(-shift,0,0).applyQuaternion(q)
  p.add(side)
  const f=new Vector3(0,0,-1).applyQuaternion(q)
  const to=f.clone().addScaledVector(side,-1/8.9).normalize()
  q.premultiply(new Quaternion().setFromUnitVectors(f,to)).normalize()
}
