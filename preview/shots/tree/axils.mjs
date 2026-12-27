// Short growth in the negative space between the existing trunk, lateral
// and waterline twigs. Survey points are in the same Y-up metres as ramify.
// Start at a live knot, then taper through two deflections before the tip.
// The first fork is carried by the original 19-point base ring of 木 076.
import {Vector3 as V} from 'three'

const water=[
  [[9.78,24.12,-.54,.134],[9.391,24.088,-.153,.098],[8.719,23.801,.14,.069],
   [8.135,23.663,.774,.036],[7.416,23.904,.921,.008]],
  [[7.77,27.52,2.05,.166],[7.507,27.104,1.619,.106],[7.343,26.389,.395,.069],
   [7.77,26.18,-.321,.043],[7.991,25.796,-1.263,.009]],
  [[4.84,28.43,1.96,.125],[4.518,28.203,1.448,.10],[4.228,28.622,.872,.068],
   [3.604,28.319,.481,.027],[3.553,27.995,.112,.009]]
]
const moist=[
  [[-4.88,18.88,-3.41,.139],[-5.332,19.394,-3.228,.083],[-5.888,19.89,-3.137,.062],
    [-6.708,20.263,-2.447,.035],[-7.295,20.461,-2.524,.009]],
  [[-6.19,19.94,-4.31,.112],[-6.321,20.167,-4.931,.092],[-6.111,20.922,-5.341,.05],
    [-6.293,21.334,-5.877,.034],[-6.101,21.816,-6.477,.009]],
  [[-7.01,21.29,-4.19,.078],[-7.578,21.823,-4.071,.052],[-8.181,22.529,-4.361,.036],
    [-8.419,22.94,-4.794,.025],[-8.874,23.14,-5.096,.007]],
  [[-8.27,18.72,-3.19,.086],[-8.693,18.559,-3.322,.072],[-9.054,18.238,-3.833,.044],
    [-9.728,17.964,-3.917,.026],[-10.05,17.573,-4.494,.008]],
  [[-10.1,19.41,-3.65,.054],[-10.628,19.853,-4.021,.052],[-11.248,20.103,-4.041,.037],
    [-11.73,20.692,-4.23,.018],[-12.274,20.714,-4.041,.006]],
  [[-3.17,15.96,-3.28,.046],[-3.466,15.81,-3.661,.037],[-3.708,15.836,-4.143,.028],
    [-3.949,15.699,-4.553,.019],[-4.61,15.842,-4.989,.006]]
]
const point=([x,y,z])=>new V(x,y,z)

// The petiole, central cleft and two pleated lobes share one contiguous
// piece of geometry. The base stays locked while the feathered edge moves.
function blade(p,forward,size,pigment,api){
  const {positions,indices,put,roll}=api
  const along=forward.clone().normalize()
  const side=new V(roll()-.5,roll()-.5,roll()-.5).cross(along).normalize()
  const normal=along.clone().cross(side)
  const base=positions.length/3
  const knee=p.clone().addScaledVector(along,.23*size)
  put(p,0,0,0,pigment)
  put(knee.clone().addScaledVector(side,-.029*size),-.025,.12,.18,pigment)
  put(knee,.0,.13,.37,pigment)
  put(knee.clone().addScaledVector(side,.029*size),.025,.12,.47,pigment)
  indices.push(base,base+2,base+1,base,base+3,base+2)
  for(let i=-5;i<=5;i++){
    const u=i/5,theta=u*1.033
    const r=size*(i===0?.599:.738+.062*roll())
    const edge=knee.clone().addScaledVector(along,r*Math.cos(theta))
      .addScaledVector(side,.903*r*Math.sin(theta))
      .addScaledVector(normal,r*(.176*Math.abs(u)-.053*(i%2)+.031*roll()))
    put(edge,u,1,.23*roll(),pigment)
    const n=base+9+i
    if(i>-5)indices.push(base+2,n,n-1)
  }
  indices.push(base+2,base+4,base+1,base+2,base+3,base+14)
}

export function axils(api){
  const {grow,roll,positions,indices}=api
  const runs=[]
  const at=()=>[positions.length/3,indices.length]
  for(const [i,line] of [...water,...moist].entries()){
    const root=i<water.length
    const start=at()
    grow(line,8,3)
    for(const j of [2,3,4]){
      const knot=point(line[j])
      const direction=knot.clone().sub(point(line[j-1])).normalize()
      const phi=i*2.23+j*3.083
      const side=new V(Math.cos(phi),roll()-.47,Math.sin(phi)).projectOnPlane(direction).normalize()
      const shift=(root?.66:.438)*(.6+.49*roll())
      const mid=knot.clone().addScaledVector(side,.53*shift).addScaledVector(direction,.26*shift)
      const tip=knot.clone().addScaledVector(side,.914*shift).addScaledVector(direction,.633*shift)
      tip.y+=.118*shift
      const r=Math.min(line[j][3]*.913,shift*.059)
      grow([[...knot.toArray(),r],[...mid.toArray(),r*.88],[...tip.toArray(),.004]],5,2)
      const pigment=(root?.43:.46)+.206*roll()
      for(const [idx,obj] of [mid,tip].entries()){
        for(let k=0;k<3+idx;k++){
          const a=phi+2.39996*k,fold=side.clone().cross(direction)
          const arm=direction.clone().multiplyScalar(Math.cos(a))
             .addScaledVector(fold,Math.sin(a)).addScaledVector(side,.49+.53*roll())
          arm.y+=(root?-.213:.063)+.16*(roll()-.5)
          blade(obj,arm,(root?.313:.262)*(.731+.553*roll()),pigment+.173*roll(),api)
        }
      }
    }
    runs.push({start,end:at(),stock:i===0?'木 076':i===1?'髓梢':i===2?'弓肩':i<6?'上须':i<8?'横须':'下须'})
  }
  return runs
}
