// Fourth storefront opening. Invoke after dressScarps and before quarter.
// All ranges are half-open offsets in the unpartitioned district streams.
const shell = [
  // first face, last face (exclusive), first vertex, last vertex (exclusive)
  [67863,71327,101857,107458],       // both moving leaves, excluding the fanlight
  [87191,132595,130866,215482],     // old rugs, counters, furniture and stock
  [132595,133079,215482,216102],    // two old interior lamps
  [355226,356406,540024,541437]     // copper tub and six rolls
]
const panes = [[630,654,757,805]]
const textile = [[0,13566,0,16109]]
const grilles = [
  [73901,74057,111049,111301,-.20], // shaft, cap, collar and arched top
  [79059,79159,118565,118717,-.20], // both fastenings
  [74057,74213,111301,111553, .20],
  [79159,79259,118717,118861, .20]
]

function requireSource(tile,n,indices,size,ranges){
  const {desc,ix} = tile
  if(desc.n!==n || desc.indices!==indices || desc.size!==size || ix.length!==indices ||
     tile.position.length!==n*3 || tile.nrm.length!==n*3 || tile.pack){
    throw Error('Atelier 04: expected unpartitioned '+desc.name)
  }
  for(const [start,end,lo,hi] of ranges){
    for(let j=start*3; j<end*3; ++j){
      if(ix[j]<lo || ix[j]>=hi) throw Error('Atelier 04: changed mesh span in '+desc.name)
    }
  }
}

function swing({position:p,nrm:n},[,,lo,hi,angle]){
  const c = Math.cos(angle), s = Math.sin(angle)
  const snorm = q => Math.min(127,Math.max(-127,Math.round(q)))
  for(let i=3*lo; i<3*hi; i+=3){
    const x = p[i]+15.46, z = p[i+2]+35.45035
    p[i]   = -15.46+c*x+s*z
    p[i+2] = -35.45035+c*z-s*x
    const nx = n[i], nz = n[i+2]
    n[i] = snorm(c*nx+s*nz)
    n[i+2] = snorm(c*nz-s*nx)
  }
}

export function carve(tile){
  let cuts
  switch(tile.desc.name){
    case 'wall 33754':
      requireSource(tile,621226,1211745,20377630,[...shell,...grilles])
      for(const group of grilles) swing(tile,group)
      cuts = shell
      break
    case 'wall 33755':
      requireSource(tile,3593,7719,105263,panes)
      cuts = panes
      break
    case 'wall 100008':
      requireSource(tile,16109,40698,484121,textile)
      cuts = textile
      break
    default: return
  }
  // Keep the original planar vertex streams and their lighting lookups. The
  // decoder still advances by desc.size. quarter/refine/silhouette all receive
  // the same trimmed indices, including an empty typed array for the old loom.
  const ix = tile.ix
  const count = ix.length - 3*cuts.reduce((n,[a,b])=>n+b-a,0)
  const kept = new ix.constructor(count)
  let start=0, written=0
  for(const [a,b] of cuts){
    kept.set(ix.subarray(start,3*a),written)
    written += 3*a-start
    start = 3*b
  }
  kept.set(ix.subarray(start),written)
  tile.ix = kept
}
