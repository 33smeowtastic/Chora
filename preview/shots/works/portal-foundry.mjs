// All shop dimensions below are in the Window master (metres, Z up).
// Metal.cast performs the single basis change at emission. The old city
// surfaces and their shared shader never receive per-prop overrides.
import {cast,finish,X,Y,Z,p,at,on,frame} from '../street/metal.mjs'
export {X,Y,Z,p,at,on,frame}
export const neg=v=>v.clone().negate()
export const sides=[-1,1]

export function bench(world,parent,name,origin,fixed=true,warm=13){
  const c=cast(world,parent,name,origin,fixed,12,warm)
  const submit=c.emit
  c.emit=()=>{
    const mesh=submit(),a=mesh.geometry.attributes
    // The recessed gunmetal is a neutral blackened steel, the slate a
    // matte charcoal. Keep the street's satin, brass and wood in the light.
    for(let j=0;j<a.position.count;j++){
      const i=j*4
      const al=a.albedo.array,ph=a.physical.array
      const colour=(al[i]<<16)|(al[i+1]<<8)|al[i+2]
      if(colour===finish.rim[0]){
        al.set([49,42,39],i)
        ph.set([102,156,0,6],i)
      }else if(colour===finish.ink[0]){
        al.set([61,58,54],i)
        ph.set([7,201,0,0],i)
      }
    }
    return mesh
  }
  return c
}

// A spindle insert with an actual split, shaded slot floor and rolled edge.
// The plane of a slot is deliberately different for each assembly.
export function screw(c,o,n,r,angle,deep=0,detail=10){
  const [u,v]=frame(n),long=on(u,v,angle),short=n.clone().cross(long)
  c.turn(o,n,[[-deep-.13*r,1.02*r,'rim'],[0,1.02*r,'satin'],
    [.12*r,.96*r,'bronze'],[.17*r,.74*r,'rim'],[.18*r,.68*r]],'rim',detail*2)
  const loc=(x,y,z)=>o.clone().addScaledVector(long,r*x)
    .addScaledVector(short,r*y).addScaledVector(n,r*z)
  for(const sign of sides){
    const strip=[]
    for(let i=0;i<=detail;i++){
      const a=.124+(Math.PI-.248)*i/detail
      strip.push([Math.cos(a)*sign,Math.sin(a)*sign])
    }
    const low=strip.map(([x,y])=>loc(.81*x,.81*y,.166))
    const high=strip.map(([x,y])=>loc(.703*x,.703*y,.284))
    for(let i=0;i<=detail;i++){
      const j=(i+1)%(detail+1)
      c.face([low[i],low[j],high[j],high[i]],i===detail?'satin':'brass')
    }
    c.face(high,'bronze',1.06)
  }
}

// Quarter-bead. Round over the two outside edges while the two feet bed
// into an existing stile. No hidden end caps across adjoining profiles.
export function bead(c,a,b,n,width,depth,finish='satin'){
  const across=b.clone().sub(a).normalize().cross(n)
  const strip=[[-1,-.15],[-.97,.38],[-.68,.83],[0,1],[.68,.83],[.97,.38],[1,-.15]]
  const row=o=>strip.map(([x,y])=>o.clone().addScaledVector(across,x*width).addScaledVector(n,y*depth))
  const l=row(a),r=row(b)
  for(let i=1;i<l.length;i++)
    c.face([l[i-1],l[i],r[i],r[i-1]],i===2||i===5?'bronze':finish)
}
