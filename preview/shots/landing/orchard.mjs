// The high freight block on the return apron. Its two falls run from
// x=2.40 ± .33 at z=8.08 to x=2.40 ± .19 at z=6.202 (Blender axes).
// The small parcel davit below remains on its own prologue drive.
export const height=1.878,skewSq=.14*.14+.03*.03
export const stroke=[[.218,2*Math.PI/6.65,0],[.017,6*Math.PI/6.65,0]]
const pitch=Math.hypot(.95,1.37)
const main=.92*1.026+.061,idler=.61*1.026+.061
// As cast, the return tyres intersect by 24.63 mm. Re-seat just those
// four 61 mm sections around the same hubs; keep the spokes and axle.
export const seat=(main+idler-pitch+.00084)/2
export const turn={head:1/.33,crown:1/.768,guide:-(main-seat)/(idler-seat)/.768,drum:1/.319}

export function dimensions(drop){
  const length=height+drop
  const paid=2*(Math.sqrt(length*length+skewSq)-Math.sqrt(height*height+skewSq))
  return {drop,paid,stretch:length/height}
}
export function orchard(world,move){
  // mount.mjs exports fresh castings from an empty scene. This machine
  // already lives in the city. Native segmentation is in orchard.py.
  if(!world.moving)return
  const parts={}
  for(const {obj,m} of world.moving){
    if(m.kind!=='orchard')continue
    if(parts[m.part])throw Error('Duplicate freight pivot '+m.part)
    parts[m.part]=obj
  }
  const names=['load','falls',...Object.keys(turn)]
  if(!names.every(id=>parts[id]))throw Error('Incomplete upper freight mechanism')
  const base=parts.load.position.y
  const shafts=Object.entries(turn).map(([key,rad])=>[parts[key],rad])
  const drive={userData:{},travel:{set metres(drop){
    const {paid,stretch}=dimensions(drop)
    parts.load.position.y=base-drop
    parts.falls.scale.y=stretch
    for(const [obj,rad] of shafts)obj.rotation.z=paid*rad
  }}}
  // Share the existing ambient clock and reduced-motion freeze. No actor,
  // camera, cut or presentation time selects the phase of this stroke.
  move(drive,'travel','metres',0,0,...stroke)
}
