import {fitFolio} from '../shots/wall/stride.mjs'
import {fitVisitor} from '../shots/workshop/feet.mjs'
import {Vector3 as V,Quaternion as Q,MathUtils} from 'three'
import {footboard,crossfall} from '../platform.mjs'
const {smoothstep} = MathUtils
const halfTurn = new Q(0,1,0,0)
const flat = ()=>0
const worldY = new V(0,1,0)

// The switch is cut down at each pedestrian crossing (the scene authoring tools).
// Elevation above the deck is otherwise 127.5 mm plus the grease strip.
const switches = [[10.3,12.21,15.72,17.64],[43.12,45.56,50.2,52.03],
                  [126.71,127.993,130.19,131.456],[142.47,143.508,145.688,146.891]]
function recess(d) {
  for(const [a,b,c,e] of switches) if (d>a && d<e)
    return .133*(smoothstep(d,a,b)-smoothstep(d,c,e))
  return 0
}

// Contact hulls of the lowest six millimetres in ankle space. The rear
// spurs are asymmetric. A bounding rectangle makes both feet lift early.
const sole=(y,outline)=>outline.map(([x,z])=>new V(x,y,z))
const paw=sole(-.062,[[-.048,.063],[-.04,-.034],[-.037,-.046],[-.021,-.053],[0,-.054],
  [.021,-.053],[.037,-.046],[.04,-.034],[.047,.044],[.048,.063],[.038,.079],
  [.025,.09],[0,.092],[-.025,.09],[-.038,.079]])
const bootL=sole(-.166,[[-.325,.319],[-.29,.069],[-.103,-.214],[-.001,-.245],
  [.101,-.216],[.103,-.211],[.075,-.11],[-.001,.13]])
const bootR=sole(-.166,[[-.103,-.214],[-.001,-.245],[.101,-.216],[.254,.067],
  [.256,.308],[.01,.143],[.001,.129],[-.074,-.104],[-.103,-.211]])
function incline(v,cat,walk,at) {
  // The two cellar ramps keep the torso upright. Derive the slope from
  // the actual walkway, and plant each sole against that sloped plane.
  const q=v.q.clone()
  if (cat) q.multiply(halfTurn)
  const along=walk(at+.15,v.x).p.sub(walk(at-.15,v.x).p).applyQuaternion(q.invert())
  const up=along.y
  along.y=0
  if (Math.abs(up)<.001 || along.lengthSq()<.0001) return flat
  const slope=along.multiplyScalar(up/along.lengthSq())
  return plant(slope,cat)
}
function plant(slope,cat) {
  const normal=worldY.clone().sub(slope).normalize()
  const rotate=new Q().setFromUnitVectors(worldY,normal)
  const tip=(cat?.062:.166)*(1/normal.y-1)
  return ({a,Qa})=>{
    Qa.premultiply(rotate)
    return slope.dot(a)+tip
  }
}

export function supportAt(v,shot,cat,scale,{survey,rail}) {
  if(cat&&v.atelier)return leg=>fitVisitor(leg,v,scale)
  if(cat&&v.folioStep)return leg=>fitFolio(leg,v,scale)
  let distance, surface
  if (v.crossing!=null) {
    if(v.p.x< -2.83)return flat
    const {x,z}=v.p
    // The passenger path crosses the fan diagonally. Fit the whole
    // boot to the transverse slope even as the passenger turns.
    const h=.052
    const slope=new V(crossfall(x+h,z)-crossfall(x-h,z),0,
                      crossfall(x,z+h)-crossfall(x,z-h)).multiplyScalar(.5/h)
    const q=v.q.clone()
    if(cat)q.multiply(halfTurn)
    const fit=plant(slope.applyQuaternion(q.clone().invert()),cat)
    // The back spur reaches far beyond the tangent point. At the bottom
    // of the ramp a single plane would let it sink through the landing.
    const point=new V()
    return leg=>{
      let dy=fit(leg)
      const outline=cat?paw:leg.side<0?bootL:bootR
      const ankle=leg.a.clone().multiplyScalar(scale).applyQuaternion(q).add(v.p)
      const rot=q.clone().multiply(leg.Qa)
      for(const u of outline){
        point.copy(u).multiplyScalar(scale).applyQuaternion(rot).add(ankle)
        const floor=crossfall(point.x,point.z)
        dy=Math.max(dy,(floor+(cat?.004:.0075)-point.y)/scale)
      }
      return dy
    }
  } else if (survey && v.at!=null) {
    const home=survey.nearest(0,v.at)
    if(home> -4.62&&home<2.59){
      return incline(v,cat,(s,x)=>survey.walk(s,x,footboard(s)),home)
    }
    const branch=rail?.branch(v.at)
    if(branch?.id==='veranda') return incline(v,cat,branch.walk,branch.at)
    if(branch) return flat
    const {p,u,r}=survey.rail(v.at)
    const normal=v.p.clone().sub(p), lateral=normal.dot(r)
    if (Math.abs(lateral)>(cat?1.08:1.52)||Math.abs(lateral)<(cat?.53:.13))return flat
    const side=lateral<0?-1:1
    surface=.1305-normal.dot(u)-(side<0?recess(v.at):0)
    if (surface<=.001) return flat
    const tmp=new V()
    distance=point=>tmp.copy(point).sub(p).dot(r)-side*.79
  } else return flat
  const q=v.q.clone()
  if (cat) q.multiply(halfTurn)
  const dir=worldY.clone().applyQuaternion(q)
  const point=new V()
  return ({a,Qa,side})=>{
    const sole=cat?paw:side<0?bootL:bootR
    const ankle=a.clone().multiplyScalar(scale).applyQuaternion(q)
    const rot=q.clone().multiply(Qa)
    let min=Infinity,max=-Infinity,bottom=Infinity
    for(const c of sole){
      point.copy(c).multiplyScalar(scale).applyQuaternion(rot).add(ankle)
      bottom=Math.min(bottom,point.dot(dir))
      const d=distance(point.add(v.p))
      min=Math.min(min,d)
      max=Math.max(max,d)
    }
    const inMotion=smoothstep(Math.abs(v.speed??0),.01,.75)
    const margin=.065+inMotion*(cat?.081:.099)
    const approach=1-smoothstep(Math.max(min,-max),.054,margin)
    return Math.max(0,surface+(cat?.01:.004)-.76*Math.max(0,bottom))*approach/scale
  }
}
