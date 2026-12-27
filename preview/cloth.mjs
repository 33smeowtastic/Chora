/** Two sewn shapes from market.rigging.ripple. All vectors already include
 * the Blender object rotation and the conversion to the city's Y-up space. */
const cache=new WeakMap()

function bind(geometry,m){
  const {position,normal}=geometry.attributes
  const p=position.array,n=normal.array
  const wide=p.length/3>65534
  const width=wide?22:20
  const raw=atob(m.keys)
  if(raw.length%width)throw Error('布动形态数据长度不匹配')
  const bytes=new Uint8Array(raw.length)
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
  const data=new DataView(bytes.buffer)
  const count=raw.length/width
  const offsets=new Uint32Array(count)
  // One compact row per changing corner, including a copy of its rest
  // position and normal. Never sample a previous frame as the new basis.
  const row=new Float32Array(count*18)
  let extra=0
  for(let i=0;i<count;i++){
    const r=i*18,h=i*width,k=h+width-18
    const at=3*(wide?data.getUint32(h,true):data.getUint16(h,true))
    if(at>=p.length)throw Error('布动顶点越界')
    offsets[i]=at
    for(let a=0;a<3;a++){
      row[r+a]=p[at+a]
      row[r+3+a]=m.step*data.getInt16(k+2*a,true)
      row[r+6+a]=m.step*data.getInt16(k+6+2*a,true)
      row[r+9+a]=n[at+a]
      row[r+12+a]=data.getInt8(k+12+a)-n[at+a]
      row[r+15+a]=data.getInt8(k+15+a)-n[at+a]
    }
    // Each channel stays below .93. The sphere is based on the still pose.
    extra=Math.max(extra,Math.hypot(row[r+3],row[r+4],row[r+5])+
                         Math.hypot(row[r+6],row[r+7],row[r+8]))
  }
  if(geometry.boundingSphere)geometry.boundingSphere.radius+=extra
  const state={position,normal,offsets,row}
  cache.set(geometry,state)
  return state
}

export function ripple(obj,m,now){
  const g=obj.geometry
  const {position,normal,offsets,row}=cache.get(g)??bind(g,m)
  const p=position.array,n=normal.array
  const theta=2.17*now+m.phase
  const swell=.57+.19*Math.sin(.91*now+m.phase)
  const gust=.17*Math.cos(3.853*now+2*m.phase)
  const a=swell*Math.sin(theta)+gust,b=swell*Math.cos(theta)+gust
  for(let i=0,j=0;i<offsets.length;i++,j+=18){
    const h=offsets[i]
    p[h]  =row[j]  +a*row[j+3]+b*row[j+6]
    p[h+1]=row[j+1]+a*row[j+4]+b*row[j+7]
    p[h+2]=row[j+2]+a*row[j+5]+b*row[j+8]
    // Use Blender's split target normals so neither UV splits nor the
    // narrow piping creates a new shading seam when the canvas turns.
    const x=row[j+9] +a*row[j+12]+b*row[j+15]
    const y=row[j+10]+a*row[j+13]+b*row[j+16]
    const z=row[j+11]+a*row[j+14]+b*row[j+17]
    const scale=127/Math.sqrt(x*x+y*y+z*z||1)
    n[h]=Math.round(x*scale)
    n[h+1]=Math.round(y*scale)
    n[h+2]=Math.round(z*scale)
  }
  position.needsUpdate=true
  normal.needsUpdate=true
}
