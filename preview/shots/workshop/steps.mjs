/** Fourth bay, street to showroom. Metres, Y up. The registered steps
 * and the live traveller use one set of independent sole targets. */
const start = [-12.07, 2, -37.48462436854556]
const base = 32.9224993775213
const back = [-18.57, 2.275, -36.04]
const doorZ = -37.4956
const span = start[0] - back[0]
const bend = start[0] + 16.55
const finishSlope = .84 / 1.63
const clamp = n => Math.min(1, Math.max(0, n))
const C = t => t * t * (3 - 2 * t)
const H = t => t*t*t*(10 + t*(6*t - 15))
const ramp = (s,a,b) => C(clamp((s-a)/(b-a)))
const half = Math.PI / 2

// One dimension traverses the real front steps. The cat's pelvis transfers
// over ~.3 m. Independent sole targets below see the actual discontinuities.
function route(x) {
  const u = clamp(x / .84)
  const t = clamp((x - bend)/(span - bend))
  const z = start[2] + (doorZ - start[2]) * H(u)
    + (back[2] - doorZ) * H(t)
    + finishSlope*(span-bend)*t*t*t*(-4 + t*(7-3*t))
  const slope = (doorZ-start[2]) * 30*u*u*(1-u)*(1-u)/.84
    + (back[2]-doorZ)*30*t*t*(1-t)*(1-t)/(span-bend)
    + finishSlope*t*t*(-12+t*(28-15*t))
  const y = 2 + .1614*ramp(x,2.11,2.465) + .140*ramp(x,2.579,2.934)
    + .011*ramp(x,3.24,3.44) - .0374*ramp(x,3.59,3.83)
  return {p:x<=0 ? [...start] : x>=span ? [...back] : [start[0]-x,y,z],
    yaw:Math.atan2(1,-slope)}
}

// Parameterise by 3-D arc length, independently of the sample rate or seek
// order. A 2 mm table also keeps the inner turn at constant walking speed.
const segments = 3250
const cumulative = new Float64Array(segments+1)
{
  let previous = start
  for (let i=1; i<=segments; i++) {
    const p = route(i*span/segments).p
    cumulative[i] = cumulative[i-1]+Math.hypot(p[0]-previous[0],p[1]-previous[1],p[2]-previous[2])
    previous = p
  }
}
const length = cumulative[segments]
function station(s) {
  let lo=0, hi=segments
  while (hi-lo>1) {
    const mid=(hi+lo)>>1
    if (cumulative[mid]<s) lo=mid
    else hi=mid
  }
  return (lo + (s-cumulative[lo])/(cumulative[hi]-cumulative[lo]))*span/segments
}

// Smooth acceleration, a shorter stride over the sill, then a slow set-down.
// Each pair is a fractional time and relative speed. The integral of C
// makes reporting speed and seeking the camera agree even in reverse.
const keys = [[0,0],[.087,1.26],[.246,1.26],[.31,.843],[.507,.843],
  [.58,1.245],[.884,1.245],[1,0]]
function travel(u) {
  let distance=0, velocity=0
  for (let i=1; i<keys.length; i++) {
    const [a,v]=keys[i-1], [b,w]=keys[i]
    const t = clamp((u-a)/(b-a))
    distance += (b-a)*(v*t+(w-v)*t*t*t*(1-.5*t))
    velocity = v+(w-v)*C(t)
    if (u<=b) break
  }
  return [distance,velocity]
}
const gain = length/travel(1)[0]
export const duration = 174/24
export const leaveDuration = 180/24

function sample(time, away) {
  const stop = away ? leaveDuration : duration
  const t = Math.min(stop,Math.max(0,time))
  const pivot = (away ? 24 : 14)/24
  const walk = (away ? 142 : 156)/24
  const k = clamp((t-pivot)/walk)
  const [s,v] = travel(away ? 1-k : k)
  const distance = gain*s
  const {p,yaw} = route(station(distance))
  const turn = C(clamp(t/pivot))
  const face = !away ? yaw*turn :
    yaw - Math.PI*turn + half*C(clamp((t-pivot-walk)/(stop-pivot-walk)))
  const a = face*.5
  return {p, q:[0,Math.sin(a),0,Math.cos(a)], speed:v*gain/walk, d:base+distance, crossing:0}
}
export function visitor(t) { return sample(t,false) }
export function leave(t) { return sample(t,true) }

// The footprint positions are distances from F561 along -X. Each foot sees
// one full cycle between marks. Keep both feet clear of the polished noses
// x=-14.453 and -14.917, and step *off* the deep jamb at x=-15.776.
// Physical heights were sampled from wall 33754 (district-08). No rug in
// this version of the room. Move the lifted boot before transferring weight.
// [planted boot, stone height, contact starts, contact ends]. The two
// risers are high relative to the cat's shins. The leading foot advances
// a little later, while the trailing foot pushes off and lifts earlier.
const marks = [
  [[1.614,2.003,1.54,1.687],[2.157,2.003,2.093,2.198],[2.621,2.1627,2.556,2.662],
   [3.086,2.3026,3.02,3.15],[3.59,2.3118,3.52,3.66],[4.118,2.2765,4.045,4.191],[4.68,2.2765,4.607,4.753]],
  [[1.471,2.003,1.41,1.544],[2.034,2.003,1.966,2.114],[2.498,2.1627,2.454,2.578],
   [2.962,2.3026,2.918,3.042],[3.387,2.3136,3.321,3.453],[3.939,2.2765,3.866,4.012],[4.49,2.2765,4.417,4.563]]
]
// At a stop the odometer is still. Turn in three short placements on the
// pavement and five in the room. Counter-rotate the planted ankle in model
// space while the other boot takes a small step. Recover time from the same
// cubic used by sample(), so independent seeks need no persistent state.
function pivotFoot(leg,v,scale,inside) {
  const yaw = 2*Math.atan2(v.q.y,v.q.w)
  const from = inside ? Math.atan2(1,-finishSlope) : yaw<0 ? -half : 0
  const change = inside ? -Math.PI : half
  const progress = clamp((yaw-from)/change)
  if (progress<=1e-7 || progress>=1-1e-7) return 0
  const phase = .5 - Math.sin(Math.asin(1-2*progress)/3)
  const count = inside ? 5 : 3
  let planted=0, rise=0
  for (let i=leg.side===(inside?-1:1)?0:1; i<count; i+=2) {
    const u = clamp(phase*count-i)
    const to = clamp((i+1)/(count-1))
    planted += C(u)*(to-planted)
    rise += Math.sin(u*Math.PI)**2
  }
  const a = change*(planted-progress)
  const co = Math.cos(a), si = Math.sin(a)
  const {x,z} = leg.a
  leg.a.x = x*co+z*si
  leg.a.z = -x*si+z*co
  const q = leg.Qa
  const h = Math.sin(a/2), c = Math.cos(a/2)
  const rx = c*q.x+h*q.z, ry = c*q.y+h*q.w, rz = c*q.z-h*q.x, rw = c*q.w-h*q.y
  q.x=rx; q.y=ry; q.z=rz; q.w=rw
  // A minute nonzero support tells the native solver to update both legs
  // even in the exact double-support frame between two placements.
  leg.a.y += .026*rise/scale
  return .00001
}
export function fitVisitor(leg,v,scale) {
  const s = start[0] - v.p.x
  if (Math.abs(s)<1e-6 || Math.abs(s-span)<1e-6) return pivotFoot(leg,v,scale,s>1)
  if (s<=1.65 || s>=4.414) return 0
  const blend = ramp(s,1.65,1.966) * (1-ramp(s,4.025,4.414))
  const path = marks[leg.side===1?0:1]
  let i=1
  while (s>path[i][3]) i++
  const [a,low,,from] = path[i-1], [b,high,to] = path[i]
  const t = clamp((s-from)/(to-from))
  const f = C(t)
  const x = a + (b-a)*f
  const dy = high-low
  const trail = leg.side===1
  const rise = dy>.03 ? ramp(t,0,trail ? .462 : .635) : dy<-.03 ? ramp(t,.57,1) : f
  // Two different dressed stones meet just off the door axis. The cat's
  // left and right boots exchange stones on the way back.
  const raisedSide = v.q.y*leg.side>0
  const seam = raisedSide ? .0036*(ramp(x,2.77,2.906)-ramp(x,3.18,3.31)) : 0
  const ground = low+dy*rise+seam
  const air = (dy>.03 ? (trail ? .038 : .021) : .054)*Math.sin(t*Math.PI)**2
  // The cat asset faces +Z in model space. During this whole straight part
  // the body's positive local Z points exactly along the direction of travel.
  const direction = v.q.y>0 ? 1 : -1
  leg.a.z += ((x-s)*direction/scale - leg.a.z)*blend
  // Level both boots on the steps. Preserve the animation on entry and exit.
  const q = leg.Qa
  const w = q.w<0 ? -1 : 1
  const u = 1-blend
  const n = Math.hypot(q.x*u,q.y*u,q.z*u,q.w*u+w*blend)
  q.x=q.x*u/n
  q.y=q.y*u/n
  q.z=q.z*u/n
  q.w=(q.w*u+w*blend)/n
  // Supply the planted ankle directly. A positive return here would also
  // lift the hips by 74% of the correction, duplicating the root motion.
  leg.a.y += blend*((ground+air-v.p.y)/scale+.062-leg.a.y)
  return 0
}
