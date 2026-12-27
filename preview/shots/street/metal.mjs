// All drafts use the parent workshop's metre grid, Z up. Only the compiled
// vertex streams and Object3D transforms have the web room's Y-up basis.
import * as T from 'three'
import {FIXED} from '../../occlusion.mjs'

export const p=(...q)=>new T.Vector3(...q),X=p(1),Y=p(0,1),Z=p(0,0,1)
export const at=(o,v,w)=>o.clone().addScaledVector(v,w)
export const tau=2*Math.PI, ring=(n,fn)=>Array.from({length:n},(_,i)=>fn(tau*i/n,i))
export const on=(u,v,a)=>u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v,Math.sin(a))
export function frame(n){
  const u=(Math.abs(n.z)>.89?X:Z).clone().cross(n).normalize()
  const v=n.clone().cross(u)
  return [u,v]
}
export function mount(parent,obj,name,v=p()){
  obj.position.set(v.x,v.z,-v.y)
  obj.name=name
  parent.add(obj)
  return obj
}
export const group=(parent,name,o)=>mount(parent,new T.Group(),name,o)

// Raw sRGB swatches, metal, roughness, city finish, ambient occlusion, lamp.
export const finish={
  iron:    [0x29444b,150,100,6,178],
  rim:     [0x15282c, 28,171,0,158],
  bronze:  [0xb06a38,192,103,10,201],
  brass:   [0xe5aa56,194,88,10,218],
  milk:    [0xffe5bb,  6, 72,11,211],
  glaze:   [0x28939a, 13, 77,11,212],
  ink:     [0x195262, 26, 84,11,188],
  clinker: [0xd34f35, 10, 88,11,208],
  ochre:   [0xdd872d, 12, 87,11,214],
  lamp:    [0xffd689,  8, 68, 0,224,68],
  opal:    [0xa1cbc0,  7,106, 0,211,39],
  marine:  [0x23494c, 98, 94,11,187],
  satin:   [0x8c5735,159,113,10,190],
  oak:     [0x81593c,  3,157, 1,193],
  soil:    [0x442d23,  0,232, 0,138],
  laurel:  [0x397448,  0,164, 0,189],
  fern:    [0x79a143,  0,150, 0,209],
  sage:    [0x82bb86,  0,171, 0,207],
  vein:    [0xb4cf60,  0,158, 0,214],
  coral:   [0xf46155,  0,166, 0,237],
  primrose:[0xffbd42,  0,164, 0,241],
  cream:   [0xffefcd,  0,167, 0,248],
  seed:    [0xe08a27,  0,153, 0,222],
}

export function cast(world,parent,name,origin,fixed=false,sky=12,warm=14){
  const pos=[],norm=[],idx=[],texel=[],albedo=[],physical=[],sun=[]
  function vert(a,v,key,gain=1){
    const [color,m,r,id,ao,e=0]=finish[key]
    const ch=b=>Math.min(255,Math.round(((color>>b)&255)*gain))
    const j=pos.length/3
    pos.push(a.x,a.z,-a.y)
    norm.push(Math.round(v.x*127),Math.round(v.z*127),Math.round(-v.y*127))
    const h=Math.abs(v.z)>.67
    texel.push(Math.round(75+1240*(h?a.x:a.x*v.y-a.y*v.x)),Math.round(153+1240*(h?a.y:a.z)))
    albedo.push(ch(16),ch(8),ch(0),255)
    physical.push(m,r,e,id)
    sun.push(ao,174,warm,sky)
    return j
  }
  function face(a,key,gain){
    const n=a[1].clone().sub(a[0]).cross(a[2].clone().sub(a[0])).normalize()
    const row=a.map(v=>vert(v,n,key,gain))
    for(let i=2;i<a.length;i++)idx.push(row[0],row[i-1],row[i])
  }
  function link(a,b){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      idx.push(a[i],a[j],b[j],a[i],b[j],b[i])
    }
  }
  // Hard shoulder between adjacent courses, smooth around the same course.
  // A course can also carry its own enamel or pinstripe, with no overlay.
  function turn(o,axis,profile,key,n=12,closed=false){
    const [u,v]=frame(axis),dirs=ring(n,a=>on(u,v,a))
    const rows=profile.map(([z,r])=>dirs.map(d=>at(at(o,axis,z),d,r)))
    const len=rows.length
    for(let i=0;i<len-(closed?0:1);i++){
      const j=(i+1)%len,a=profile[i],b=profile[j],mat=a[2]??key
      const normals=dirs.map(d=>d.clone().multiplyScalar(b[0]-a[0])
        .addScaledVector(axis,a[1]-b[1]).normalize())
      link(rows[i].map((q,k)=>vert(q,normals[k],mat,a[3])),
           rows[j].map((q,k)=>vert(q,normals[k],mat,b[3])))
    }
    if(!closed){
      face([...rows[0]].reverse(),profile[0][2]??key,profile[0][3])
      face(rows[len-1],profile[len-1][2]??key,profile[len-1][3])
    }
  }
  function tube(path,r,key,n=7,loop=false){
    let u,first,last,prev
    const N=path.length
    for(let i=0;i<N;i++){
      const q=path[i],t=path[loop?(i+1)%N:Math.min(i+1,N-1)].clone()
        .sub(path[loop?(i+N-1)%N:Math.max(i-1,0)]).normalize()
      if(!u)u=frame(t)[0]
      u.addScaledVector(t,-u.dot(t)).normalize()
      const v=t.clone().cross(u)
      const R=Array.isArray(r)?r[i]:r
      const normals=ring(n,a=>on(u,v,a))
      last=normals.map(d=>at(q,d,R))
      const row=last.map((b,k)=>vert(b,normals[k],key))
      if(i===0){
        first=row
        if(!loop)face([...last].reverse(),key)
      }else link(prev,row)
      prev=row
    }
    if(loop)link(prev,first)
    else face(last,key)
  }
  function bow(o,n,r,w,key,count=16){
    const [u,v]=frame(n)
    tube(ring(count,a=>at(o,on(u,v,a),r)),w,key,6,true)
  }
  function block(o,u,v,w,d,h,key,b=.016){
    const t=u.clone().cross(v),caps=[[-h/2,b],[-h/2+b,0],[h/2-b,0],[h/2,b]]
    const rows=caps.map(([z,s])=>{
      const a=w/2-s,k=d/2-s,l=b*1.2-.58*s
      return [[-a+l,-k],[a-l,-k],[a,-k+l],[a,k-l],[a-l,k],[-a+l,k],[-a,k-l],[-a,-k+l]]
        .map(([x,y])=>at(o,t,z).addScaledVector(u,x).addScaledVector(v,y))
    })
    for(let i=1;i<rows.length;i++)for(let j=0;j<8;j++){
      const a=rows[i-1],c=rows[i],k=(j+1)%8
      face([a[j],a[k],c[k],c[j]],key)
    }
    face([...rows[0]].reverse(),key)
    face(rows[3],key)
  }
  function emit(){
    const g=new T.BufferGeometry()
    const put=(key,a,n,normalized=false)=>g.setAttribute(key,new T.BufferAttribute(a,n,normalized))
    put('position',new Float32Array(pos),3)
    put('normal',new Int8Array(norm),3,true)
    put('texel',new Int16Array(texel),2)
    put('albedo',new Uint8Array(albedo),4,true)
    put('physical',new Uint8Array(physical),4,true)
    put('sun',new Uint8Array(sun),4,true)
    g.setIndex(idx)
    g.computeBoundingSphere()
    const o=mount(parent,new T.Mesh(g,world.materials[0]),name,origin)
    if(fixed)o.layers.enable(FIXED)
    return o
  }
  return {face,turn,tube,bow,block,emit}
}
