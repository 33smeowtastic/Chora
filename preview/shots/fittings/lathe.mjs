// In the metal shop's Z-up datum. Cast at the original, surveyed pivots.
import {at} from '../street/metal.mjs'

export const sides=[-1,1]
export const sweep=(steps,f)=>Array.from({length:steps+1},(_,i)=>f(i/steps))
export function bend(a,b,c,d,n=8){
  return sweep(n,t=>{
    const s=1-t
    return a.clone().multiplyScalar(s*s*s).addScaledVector(b,3*s*s*t)
      .addScaledVector(c,3*s*t*t).addScaledVector(d,t*t*t)
  })
}

// Shoulder and recessed hex, with the seating face just under the host.
export function bolt(h,o,n,r,metal='brass'){
  h.turn(o,n,[[-.28*r,r],[.18*r,r],[.24*r,.81*r]],'rim',8)
  h.turn(o,n,[[.16*r,.7*r],[.5*r,.7*r],[.61*r,.57*r]],metal,6)
}

export function pin(h,o,n,r,metal='brass',steps=8){
  h.turn(o,n,[[-.35*r,.94*r],[.31*r,r],[.63*r,.56*r]],metal,steps)
}

// Closed curved casting with real side walls and two cut ends.
// u cross v must point along the outward face normal.
export function arc(h,o,u,v,r,a,b,w,d,metal,steps=18){
  const n=u.clone().cross(v)
  const row=sweep(steps,t=>{
    const angle=a+(b-a)*t
    const q=u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v,Math.sin(angle))
    return [[r+w,-d],[r+w,d],[r-w,d],[r-w,-d]].map(([l,k])=>at(o,q,l).addScaledVector(n,k))
  })
  for(let i=1;i<=steps;i++)for(let j=0;j<4;j++){
    const k=(j+1)%4
    h.face([row[i-1][j],row[i][j],row[i][k],row[i-1][k]],metal)
  }
  h.face(row[0],metal)
  h.face(row[steps].slice().reverse(),metal)
}
