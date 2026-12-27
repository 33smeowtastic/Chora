// A small eddy beneath the water mirror, outside the cabin and its collar.
// Folded blades, bifid tips and bent petioles share the street's actual
// material, depth, occlusion and light. No part is attached to the eye.
import {cast,group,p} from '../street/metal.mjs'
const {sin,cos,abs,exp}=Math
const fan=(u,t)=>{
  const a=(1.235+.074*cos(u*3))*u*(.59+.41*t)
  const scallop=.021*sin(17*u)+.026*cos(29*u)-.014*sin(41*u)
  const margin=1-.06*u+.058*sin(6*u)-.285*exp(-213*u*u)+scallop
  const r=.089*t*(1+(margin-1)*t)
  const fold=.046*sin(12*u+.72*t)+.024*sin(23*u-1.4*t)
  return p(r*(sin(a)+.036*t),r*(fold+.177*u*u+.162*u*t-.23*t*t),r*cos(a))
}
function blade(world,cluster){
  const b=cast(world,cluster,'银杏 · 水镜下的回流',p(),false,68,46)
  for(let i=0;i<36;i++){
    const u=i/18-1,v=(i+1)/18-1
    for(let k=0;k<4;k++){
      const t=k/4,s=(k+1)/4
      const quad=[fan(u,t),fan(u,s),fan(v,s)]
      if(k)quad.push(fan(v,t))
      const value=1-.09*(1-s)+.054*sin(i*1.8)
      const key=k===3&&i%11===0?'seed':'primrose'
      b.face(quad,key,value)
      b.face(quad.reverse(),key,value*.942)
    }
  }
  b.tube([p(0,0,.004),p(),p(.001,.001,-.023),p(.007,.006,-.043),p(.019,.008,-.057)],.0013,'seed',5)
  return b.emit()
}
// Distance from the shaft, lateral sweep, elevation, drift, phase, size.
// The nearest blade never enters the 2.56 m jacket. Farther eddies are
// slower and wider. Each leaf rolls back as it reaches the end of its arc.
const currents=[
  [3.41, .74,26.83,1.16,.346, .4,1.01],
  [4.65,-1.52,27.30,1.37,.284,2.46,.83],
  [5.03, .15,27.36,2.57,.232,4.07,.91],
  [6.43,2.24,26.63,2.17,.313,2.93,.64],
  [6.77,-.87,26.22,2.72,.174,5.13,.95],
  [7.51,-3.4,27.81,1.98,.241, .69,.79],
  [8.40, .68,28.13,3.81,.161, .21,.84]
]
export function installDrift(world){
  const cluster=group(world.lower,'水镜 · 银杏')
  const leaf=blade(world,cluster)
  const leaves=currents.map((row,i)=>{
    const item=i?leaf.clone():leaf
    if(i)cluster.add(item)
    item.scale.setScalar(row[6])
    return item
  })
  return (shot,now)=>{
    const cam=shot.cam.p
    cluster.visible=cam.y>13&&cam.y<35&&Math.hypot(cam.x+45.2,cam.z+23.63)<32
    if(!cluster.visible)return
    const t=shot.calm?0:now
    for(let i=0;i<currents.length;i++){
      const [radius,centre,y,width,pace,phase]=currents[i]
      const a=t*pace+phase
      const x=centre+width*sin(a)+.091*sin(a*2.22+phase)
      const z=radius+.23*cos(a)+.15*cos(a*1.8+phase)
      const h=y+.295*cos(a*1.79+phase)+.107*sin(3.23*a)
      const item=leaves[i]
      item.position.set(-45.2+.8384436*z-.5449884*x,h,-23.63+.5449884*z+.8384436*x)
      item.rotation.set(.34+.65*sin(2.34*a),-2.147+.84*cos(a*1.43+phase),
        phase+.72*sin(a*2.76)-.274*cos(6.23*a),'YXZ')
    }
  }
}
