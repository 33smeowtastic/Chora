// Two short post lights on the outer tire. Move the real glass, filament,
// housing, stem and their packed normals with the added joinery. Both paths
// use the same seats, measured on the axle row in metres, Z up.
import {lamps,spindles} from './walkway-sockets.mjs'

function remount(index,spindle,centreZ){
  const [x,y,z,nx,,nz]=lamps[index]
  const len=Math.hypot(nx,nz),ux=nx/len,uz=nz/len
  const [X,Z]=spindles[spindle]
  const n=Math.hypot(14.5-X,centreZ-Z),vx=(14.5-X)/n,vz=(centreZ-Z)/n
  return {index,spindle,row:[X,y,Z,vx,0,vz],source:[x,y,z,ux,0,uz],
          centre:.707,scale:.855,cos:ux*vx+uz*vz,sin:ux*vz-uz*vx}
}
const seats=[remount(5,6,11.25),remount(6,10,7.25)]
export function signalAt(index){
  return seats.find(o=>o.index===index)
}

// Index ranges refer to the two intact components in the shipped packet.
// Bind before the visibility cell split and before shadow / picking data.
const opaque=[175027,175367,175693],glass=[2239,2279,2325]
export function seatSignals(tile){
  const {desc,position:p,nrm}=tile
  const boundaries=desc.name==='wall 33758'&&desc.n===258329?opaque:
                   desc.name==='wall 33759'&&desc.n===3199?glass:null
  if(!boundaries)return 0
  // Reject an unknown repack or a second application, never a partial post.
  for(const [j,{source:[x,y,z,nx,,nz]}] of seats.entries()){
    for(let i=3*boundaries[j];i<3*boundaries[j+1];i+=3){
      const dx=p[i]-x,dz=p[i+1]-z,h=dx*nx+dz*nz
      if(h<-.002||(h>.002&&h<1.413)||h>1.82||
         Math.hypot(dx*nz-dz*nx,p[i+2]+y)>.222)return 0
    }
  }
  for(const [j,seat] of seats.entries()){
    const {source:[x,y,z,nx,,nz],row:[X,,Z,vx,,vz],centre,scale,cos,sin}=seat
    for(let i=3*boundaries[j];i<3*boundaries[j+1];i+=3){
      const dx=p[i]-x,dz=p[i+1]-z,h=dx*nx+dz*nz
      // The shaft has vertices only at its foot and mortise. Shorten the
      // shaft between these loops, keeping the upper assembly in proportion.
      const along=h<.002?0:centre-1.587*scale
      p[i]=X+(cos*dx-sin*dz)*scale+vx*along
      p[i+1]=Z+(sin*dx+cos*dz)*scale+vz*along
      p[i+2]=-y+(p[i+2]+y)*scale
      const a=nrm[i],b=nrm[i+1]
      nrm[i]=Math.max(-127,Math.min(127,Math.round(cos*a-sin*b)))
      nrm[i+1]=Math.max(-127,Math.min(127,Math.round(sin*a+cos*b)))
    }
  }
  return boundaries[2]-boundaries[0]
}
