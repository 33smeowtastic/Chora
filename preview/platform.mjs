/** The landing over the last curve is set just below the wear strip.
 * Only pedestrians take these ramps. The courier never leaves the rail.
 * Dimensions in metres, shared with the scene authoring tools. */
const smooth=(x,lo,hi)=>{
  const t=Math.min(1,Math.max(0,(x-lo)/(hi-lo)))
  return t*t*(3-2*t)
}
const cap=.128
export function footboard(d){
  if(d<=-4.62||d>=2.59)return 0
  return cap*smooth(d,-4.62,-2.42)*(1-smooth(d,.62,2.59))
}
// The side apron fans out from the four-metre curve. Its far edge
// returns to the station boards, 24.5 mm below the track datum.
export function crossfall(x,z){
  const radius=Math.hypot(4-x,Math.max(0,z+4))
  return cap-(cap+.0245)*smooth(radius,5.21,6.63)
}
