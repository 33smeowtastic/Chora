/** The trip lever works in both directions. The clapper, lanyard, and
 * single audible strike share the boarding position, not a wall timer. */
export const strike=43.8
export const bellSeat=[-4.60,-.556,1.006]
export function landingBell(obj,part,start,time){
  const t=(time??0)-strike
  const w=Math.max(0,1-t*t)
  const angle=.521*Math.cos(9.4*t)*Math.exp(-4.1*t*t)*w*w
  if(part==='tongue'){
    obj.rotation.x=angle
  }else{
    obj.position.y=start.y+.238*(1-Math.cos(angle))
    obj.position.z=start.z-.238*Math.sin(angle)
    obj.rotation.x=-.29*angle
  }
}
