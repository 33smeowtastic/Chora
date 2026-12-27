// Horizontal centreline and signed vertical change of the approved
// south gangway. x,y are workshop metres (web x,-z), height is web +y.
// Sample this from veranda.walk as well as from the decode worker.
import {path} from './levels.mjs'
const spans=path.slice(1).map(([s,x,y,z],i)=>{
  const [,u,v,h]=path[i]
  const a=x-u,b=y-v
  return {u,v,h,a,b,c:z-h,m:a*a+b*b}
})
// Short-run segment lists. A chord contributing the nearest point to a
// cell is never farther from its centre than the closest chord plus two
// cell half diagonals, by the triangle inequality. Keeps tie order exact.
const cells=new Map()
function candidates(x,y){
  const i=Math.floor(x),j=Math.floor(y),key=i*128+j
  let active=cells.get(key)
  if(active)return active
  const dist=spans.map(({u,v,a,b,m})=>{
    const dx=i+.5-u,dy=j+.5-v,k=Math.max(0,Math.min(1,(dx*a+dy*b)/m))
    return Math.hypot(dx-k*a,dy-k*b)
  })
  const limit=Math.min(...dist)+Math.SQRT2+1e-9
  active=spans.filter((row,k)=>dist[k]<=limit)
  cells.set(key,active)
  return active
}
export function profileHeight(x,y){
  let r=1e5,dz=0
  for(const {u,v,h,a,b,c,m} of candidates(x,y)){
    const dx=x-u,dy=y-v
    const s=Math.max(0,Math.min(1,(dx*a+dy*b)/m))
    const q=(dx-s*a)**2+(dy-s*b)**2
    if(q<r){r=q;dz=h+s*c}
  }
  const k=Math.max(0,Math.min(1,(x-12.02)/.593))
  return dz*k*k*k*(10+k*(-15+6*k))
}
export function quayHeight(x,y){
  if(x<=12.02||x>=26.1||y<=29||y>=37.4)return 0
  const bed=profileHeight(x,y)
  if(y>30.77||y<29.636||x>13.17)return bed
  // The outer boot crosses the uncut, superelevated shoulder of main
  // track sleepers 856–1018 before the centreline does. At the joint the
  // sleeper is 73 mm above the sloping gangway. Sample the same overlap
  // in either walking direction, independent of time or actor identity.
  const side=Math.abs(x-12.62-.372*(y-30.161))
  const along=.34*(x-12.617)+.94*(y-30.154)
  return bed+.071*ease((.546-along)/.537)*ease((along+.392)/.419)*ease((.229-side)/.168)
}
function ease(t){
  const x=Math.max(0,Math.min(1,t))
  return x*x*x*(10+x*(-15+6*x))
}
