/** The lower pair in porch.habitations, in the Y-up survey of the city. */
import * as T from 'three'
import {spline} from './transit.mjs'
import {hangStation as hangSigns} from './shots/landing/station.mjs'

const v=(x,y,z)=>new T.Vector3(x,y,z)
const {smoothstep,lerp}=T.MathUtils
const gates=[
  {inn:'west',at:181.51,x:2.87,r:1.24,h:3.43,sill:.017,plaque:3.65,lamp:10},
  {inn:'east',at:177.12,x:7.18,r:.91,h:2.86,sill:.045,plaque:3.16,lamp:11}
].map(site=>{
  const west=site.inn==='west',side=west?'西门':'东门',direction=west?'West':'East'
  return Object.freeze({...site,closed:true,sign:1,style:'follow',id:'inn-'+site.inn,
    name:'大锅与特调馆 · '+side,english:'The Cauldron & Concoctions · '+direction,
    title:'大锅与特调馆',signEn:direction+' gate',side})
})

export function innDoor(d){
  if(Number.isFinite(d))return gates.find(g=>Math.abs(d-g.at)<=g.r+.12)
}
export function innReturn(search=location.search){
  const key=new URLSearchParams(search).get('inn')
  return gates.find(g=>g.inn===key)
}
// Trace one continuous arc from the return viaduct to the departure
// platform. Keep the pan unwrapped through 180 degrees and preserve the
// reach of the lens while the road curves around the two doors.
const porchArc=[
  // route, x, elevation, z, pan, tilt, vertical field
  [169.96,13.69,2.88,-11.22,154.06,-2.56,57.3],
  [171.33,13.54,3.13,-9.37,154.25,-8.09,55.8],
  [172.82,12.31,3.07,-7.64,158.34,-11.34,56.7],
  [174.16,10.21,2.92,-6.16,171.12,-13.47,61.2],
  [175.56,7.635,2.425,-4.756,193.68,-10.35,64.71],
  [176.91,5.389,1.982,-3.223,209.38,-4.96,66.84],
  [177.49,5.21,1.92,-3.16,209.61,-4.47,66.8],
  [178.43,5.39,1.927,-3.167,204.77,-4.44,66.48],
  [179.84,5.036,1.969,-3.178,183.071,-3.72,64.01],
  [180.81,4.095,1.98,-3.461,177.46,-3.29,61.47],
  [181.51,3.31,1.98,-4.152,177.53,-2.83,56.23],
  [182.33,3.123,2.044,-4.264,168.42,-3.47,56.8],
  [183.32,3.924,2.187,-3.527,136.88,-7.855,58.72],
  [184.31,4.47,2.266,-1.337,92.184,-11.167,59.28],
  [185.31,3.454,2.053,.521,48.34,-10.852,60.34],
  [186.08,2.19,1.624,.694,20.87,-3.98,59.99],
  [186.61,1.86,1.48,.42,11.4,3.17,59.03]
]
function approach(shot,d,aspect,view=0){
  if(d<=169.96||d>=186.61||view>=1)return
  const weight=smoothstep(d,169.96,171.76)*(1-smoothstep(d,185.41,186.61))*(1-view)
  const [x,y,z,pan,tilt,fov]=spline(porchArc,d)
  const tall=1-smoothstep(aspect,.58,1.43)
  const east=smoothstep(d,173.81,176.94)*(1-smoothstep(d,177.85,180.31))
  const west=smoothstep(d,178.38,181.14)*(1-smoothstep(d,181.95,184.01))
  const wide=1-smoothstep(d,175.72,177.04)+smoothstep(d,182,183.89)
  // Leave space for the courier as the rail bows towards the lens.
  // Keeping the previous optical stop in place preserves the clear gap
  // between the near timber rail and the travellers.
  const berth=smoothstep(d,173.53,177.01)*(1-smoothstep(d,182.66,185.34))*(1-tall)
  const rad=Math.PI/180
  const aim=new T.Quaternion().setFromEuler(new T.Euler(
    (tilt-1.46*tall*(east+west)-2.16*berth)*rad,(pan+3.39*tall*east)*rad,0,'YXZ'))
  const eye=v(x,y,z-.28*west*tall)
  if(berth>0)eye.addScaledVector(v(0,0,1).applyQuaternion(aim),1.234*berth)
  if(tall*wide>0)eye.addScaledVector(v(0,0,1).applyQuaternion(aim),.85*tall*wide)
  shot.cam.p.lerp(eye,weight)
  // Cross past the lip of the oak window. The view's moving near
  // surface travels parallel to the path of the three passengers.
  const jamb=smoothstep(d,171.29,172.61)*(1-smoothstep(d,176.46,177.397))
  const lamp=smoothstep(d,178.51,179.83)*(1-smoothstep(d,181.64,182.58))
  shot.porch=jamb*weight
  shot.section=Math.max(shot.section||0,shot.porch)
  shot.cam.near=Math.max(shot.cam.near||.039,lamp*(1.712-.189*smoothstep(d,179.17,179.89)*(1-smoothstep(d,180.862,181.38)))*weight)+1.234*berth*weight
  shot.cam.q.slerp(aim,weight)
  shot.cam.fov=lerp(shot.cam.fov,fov+tall*(12.14*east+5.4*west+10.2*wide),weight)
}
export function installInn(world){
  const states=new Map()
  for(const gate of gates){
    const lamp=world.u.hearth.value[gate.lamp]
    states.set(gate,{lamp,base:lamp.w,glow:0})
  }
  const ready=hangSigns(world,gates,states).catch(err=>{
    console.warn('酒馆门牌暂未挂好，树根路仍可通行。',err.message)
    return false
  })
  // The landing is open to foot traffic, the public room is not.
  // Historic links reach the same pavement with no simulated door exit.
  let arrival=innReturn()
  function update(shot){
    if(arrival&&innDoor(shot.d)===arrival){
      arrival=null
      const address=new URL(location.href)
      address.searchParams.delete('inn')
      address.searchParams.delete('resume')
      history.replaceState(history.state,'',address)
    }
  }
  return {ready,frame:approach,update,pick:()=>undefined,busy:false}
}
