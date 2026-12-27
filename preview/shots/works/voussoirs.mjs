// Spring, height and radius were measured independently on each of
// the four door openings, in the parent city's Z-up metre grid.
import {p,cast,finish} from '../street/metal.mjs'
import {slip} from './wash.mjs'
export const springs=[
 [21.9470,4.353,.6520,'lime'],
 [27.0247,4.319,.6757,'lime'],
 [32.3307,4.385,.7687,'shell'],
 [37.4956,4.354,.7150,'cream']
]

export function shoulders(world,root){
  springs.forEach(([y,z,r,ink],index)=>{
    const key='bisque'+ink
    finish[key]=[slip[ink][1],5,153,41,101]
    const c=cast(world,root,'弦桥 · '+(index+1)+' 号烧陶拱肩',p(-15.553,y,z),true,0,0)
    const spring=.488,angle=(Math.PI-2*spring)/13
    for(let i=0;i<13;i++){
      const crown=i===6
      const height=crown?.038:.024
      // The old bronze arch projects 223 mm beyond the opening.
      // Start above its shoulders, leaving the two straight jambs clear.
      const pad=.224
      // Taper to avoid the original pilaster moulding returning around
      // the spring. No geometry occupies the walking or swinging opening.
      const level=(depth,cut)=>{
        const inner=[],outer=[]
        for(let k=0;k<=3;k++){
          const phase=k/3
          const theta=spring+(i+phase)*angle+(1.-2.*phase)*(.0053+cut/(r+pad))
          const cs=Math.cos(theta),sn=Math.sin(theta)
          const base=r+pad+cut
          const radius=Math.min(r+(crown?.394:.355),(r+.149)/Math.max(.05,Math.abs(cs)),(5.448-z)/sn)-cut
          inner.push(p(depth,base*cs,base*sn))
          outer.push(p(depth,radius*cs,radius*sn))
        }
        const ring=[...outer,...inner.slice().reverse()]
        return {outer,inner,ring}
      }
      const base=level(-.010,0),edge=level(height-.006,0),face=level(height,.005)
      const tone=(crown?.962:.881)+.022*((i*7)%4)
      for(let k=0;k<3;k++){
        const {inner:a,outer:b}=face
        const {inner:d,outer:e}=base
        c.face([a[k],b[k],b[k+1],a[k+1]],key,tone)
        c.face([d[k+1],e[k+1],e[k],d[k]],key,.803)
      }
      for(const [lo,hi,tint]of [[base.ring,edge.ring,.797],[edge.ring,face.ring,tone+.025]]){
        for(let k=0;k<lo.length;k++){
          const j=(k+1)%lo.length
          c.face([lo[k],lo[j],hi[j],hi[k]],key,tint)
        }
      }
    }
    const item=c.emit()
    // Match the median baked sky and indirect light sampled on the original
    // limestone directly underneath each arch, including its unlit side.
    const sun=item.geometry.attributes.sun.array
    for(let i=1;i<sun.length;i+=4)sun[i]=5
    item.userData.waveShop='arch'+(index+1)
    item.userData.nativeSource=true
  })
}
