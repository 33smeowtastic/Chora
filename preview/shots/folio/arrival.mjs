// A route station is not a camera distance. At the inverted bridge the
// table is six metres away but wholly behind the lens. Only prefetch
// when approaching its branch, looking into the room or expressly visiting.
export function visitPlan(T,centre,station){
  const local=new T.Vector3(),turn=new T.Quaternion()
  let previous,range
  return function approach(camera,shot,room,distance){
    const {d,flying,onLift}=shot
    const street=!flying&&!onLift&&(!shot.room||shot.room==='street'||shot.room==='main')
    const change=d-previous
    const toward=street&&Math.abs(change)<3&&Math.abs(d-station)<Math.abs(previous-station)
    const flyingIn=flying&&range>distance&&range-distance<144
    previous=street?d:undefined
    range=flying?distance:undefined
    if(room||street&&Math.abs(d-station)<=5)return 'visit'
    if(!street&&!flying)return
    // Start beyond the workshop, leaving enough time for a brisk walk.
    if(toward&&d>=station-24&&d<=station+15)return 'road'
    if(distance>=64*64)return
    if(flying&&(distance<4*4||flyingIn&&distance<21*21))return 'flight'
    if(!flying&&distance>=12*12&&(d<station-24||d>station+15||!Number.isFinite(d)))return
    local.copy(centre).sub(camera.position).applyQuaternion(turn.copy(camera.quaternion).invert())
    const z=-local.z,r=.94
    if(z+r<camera.near||z-r>camera.far)return
    const p=camera.projectionMatrix.elements
    // Include the full swept sphere and an extra margin for a pan.
    for(const [offset,scale]of [[local.x,p[0]],[local.y,p[5]]]){
      const slope=1/scale+.22
      if(Math.abs(offset)>z*slope+r*Math.hypot(1,slope))return
    }
    return 'view'
  }
}
