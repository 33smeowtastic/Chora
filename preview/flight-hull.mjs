/** Small, camera-only contact solver in the exported world metre frame.
 * Broad phase uses the full static district cells. Fine contacts always use
 * original triangles, not the currently rendered index or a screen sample.
 * Nothing new must be fetched or built while the city is loading.
 */
import {Triangle,Vector3 as V} from 'three'
const radius=.228, step=.086
export class FlightHull{
  constructor(){
    this.blocks=[]
    // The local set is reused for neighbouring frames. Save its triangle
    // bounds; normally only a few candidates are within one substep.
    this.local=new Float32Array(15*2048)
    this.count=0
    this.triangle=new Triangle()
    this.pt=new V();this.normal=new V();this.delta=new V();this.begin=new V()
    this.origin=new V(Infinity,0,0)
    this.reach=0
  }
  add({desc,ix,pack,position}){
    if(desc.motion.kind!=='wall')return
    this.blocks.push({ix,pack,position,centre:new V(...desc.center),radius:Math.hypot(...desc.extent)})
    this.reach=0
  }
  near(p,reach){
    if(this.origin.distanceTo(p)+reach<this.reach)return
    this.origin.copy(p)
    this.reach=reach+.494
    const r=this.reach
    const x=p.x-r,X=p.x+r,y=p.y-r,Y=p.y+r,z=p.z-r,Z=p.z+r
    this.count=0
    const gather=(idx,a,start,end)=>{
      for(let j=start;j<end;j+=3){
        const i=idx[j]*3,k=idx[j+1]*3,l=idx[j+2]*3
        if((a[i]<x&&a[k]<x&&a[l]<x)||(a[i]>X&&a[k]>X&&a[l]>X)||
          (a[i+1]<y&&a[k+1]<y&&a[l+1]<y)||(a[i+1]>Y&&a[k+1]>Y&&a[l+1]>Y)||
          (a[i+2]<z&&a[k+2]<z&&a[l+2]<z)||(a[i+2]>Z&&a[k+2]>Z&&a[l+2]>Z))continue
        // Decoded seams can collapse to points or lines. The usual
        // barycentric closest-point formula divides by zero on those.
        const u=this.delta.fromArray(a,k).sub(this.pt.fromArray(a,i))
        const v=this.normal.fromArray(a,l).sub(this.pt)
        if(u.cross(v).lengthSq()<=1e-22)continue
        if(this.count===this.local.length){
          const more=new Float32Array(this.count*2)
          more.set(this.local);this.local=more
        }
        const w=this.local,q=this.count
        for(let h=0;h<3;h++){
          const A=a[i+h],B=a[k+h],C=a[l+h]
          w[q+h]=Math.min(A,B,C)
          w[q+h+3]=Math.max(A,B,C)
          w[q+h+6]=A;w[q+h+9]=B;w[q+h+12]=C
        }
        this.count=q+15
      }
    }
    for(const tile of this.blocks){
      if(tile.centre.distanceToSquared(p)>(tile.radius+r)**2)continue
      const {ix,position:a,pack:b}=tile
      if(!b){gather(ix,a,0,ix.length);continue}
      for(let j=0;j<b.length;j+=8){
        if(b[j+3]<x||b[j]>X||b[j+4]<y||b[j+1]>Y||b[j+5]<z||b[j+2]>Z)continue
        gather(ix,a,b[j+6],b[j+7])
      }
    }
  }
  free(p,r=radius){
    this.near(p,r)
    const {local:a,pt,triangle:f}=this
    for(let j=0;j<this.count;j+=15){
      if(a[j]>p.x+r||a[j+3]<p.x-r||a[j+1]>p.y+r||a[j+4]<p.y-r||a[j+2]>p.z+r||a[j+5]<p.z-r)continue
      f.a.fromArray(a,j+6);f.b.fromArray(a,j+9);f.c.fromArray(a,j+12)
      f.closestPointToPoint(p,pt)
      if(p.distanceToSquared(pt)<r*r)return false
    }
    return true
  }
  // A long-lens cutaway can be behind a girder. If the exclusion sphere
  // cannot walk from the visible edge back to the lens, keep the pilot
  // inside the open corridor on the subject side of that girder.
  release(start,axis,length){
    const p=start.clone(),candidate=start.clone()
    let clear=0,hit=false
    const step=.144
    for(let d=length+.064;d>=0;d-=step){
      p.copy(start).addScaledVector(axis,d)
      if(this.free(p,radius+.036)){
        clear+=step
        if(!hit)candidate.copy(p)
        if(hit&&clear>.482)return p.clone()
      }else{
        if(clear>.181)return candidate
        hit=true;clear=0
      }
    }
    return hit?candidate:start
  }
  // Project the inward component only. The camera can retreat or graze a
  // wall, and thin glass is still encountered during a boosted 63 ms frame.
  travel(p,v,dt,clearance=radius,upCap=Infinity){
    const length=v.length()*dt
    if(length<1e-8)return 0
    const count=Math.max(1,Math.ceil(length/step))
    const h=dt/count
    this.near(p,length+clearance+.173)
    const {local,pt,normal:n,triangle:f,delta,begin}=this
    if(!this.count){p.addScaledVector(v,dt);return 0}
    begin.copy(p)
    let touched=0
    for(let i=0;i<count;i++){
      delta.copy(v).multiplyScalar(h)
      for(let turn=0;turn<2;turn++){
        let changed=false
        const reach=clearance+delta.length()+.0001
        const x=p.x-reach,X=p.x+reach,y=p.y-reach,Y=p.y+reach,z=p.z-reach,Z=p.z+reach
        for(let j=0;j<this.count;j+=15){
          if(local[j]>X||local[j+3]<x||local[j+1]>Y||local[j+4]<y||local[j+2]>Z||local[j+5]<z)continue
          f.a.fromArray(local,j+6);f.b.fromArray(local,j+9);f.c.fromArray(local,j+12)
          f.closestPointToPoint(p,pt)
          n.subVectors(p,pt)
          const d2=n.lengthSq()
          if(!(d2>1e-14&&d2<(clearance+.169)**2))continue
          const approach=-delta.dot(n)
          if(approach<=0)continue
          const d=Math.sqrt(d2)
          const room=Math.max(0,d-clearance)
          const allowed=Math.min(room,room*(.45+Math.min(.55,h*8.57)))
          if(approach<=allowed*d)continue
          delta.addScaledVector(n,(approach-allowed*d)/d2)
          changed=true
        }
        if(!changed)break
        touched=1
      }
      if(delta.y>h*upCap){delta.multiplyScalar(h*upCap/delta.y);touched=1}
      p.add(delta)
      if(delta.lengthSq()<1.e-12)break
    }
    if(touched)v.subVectors(p,begin).multiplyScalar(1/dt)
    return touched
  }
}
