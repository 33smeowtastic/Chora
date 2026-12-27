// Measure the real sign and doorway at the instant of opening. A visitor
// can stop at either edge of a shop, or have turned the camera by hand.
export function windowPlacement(camera,shop){
  const view=camera?.matrixWorldInverse?.elements,clip=camera?.projectionMatrix?.elements
  if(!view||!clip||![shop.start,shop.door,shop.width].every(Number.isFinite))return {side:'right',space:1}
  const bounds=[]
  function add(x,y,z){
    const a=view[0]*x+view[4]*y+view[8]*z+view[12]
    const b=view[1]*x+view[5]*y+view[9]*z+view[13]
    const c=view[2]*x+view[6]*y+view[10]*z+view[14]
    const w=clip[3]*a+clip[7]*b+clip[11]*c+clip[15]
    if(w>.01)bounds.push(.5+.5*(clip[0]*a+clip[4]*b+clip[8]*c+clip[12])/w)
  }
  const centre=shop.start+shop.width*.35
  for(const s of [-1,1]){
    add(-13.88,4.81,-centre+s*1.53)
    add(-15.28,3.57,-shop.door+s*.83)
  }
  if(bounds.length!==4||!bounds.every(Number.isFinite))return {side:'right',space:1}
  const left=Math.min(...bounds),right=1-Math.max(...bounds)
  // If the margins are equivalent, preserve the travellers at the left.
  const keepLeft=left>right+.012
  return {
    side:keepLeft?'left':'right',
    space:Math.max(0,Math.min(1,keepLeft?left:right))
  }
}
