// Dress the existing packed cliff faces in the decode worker. The camera is
// not involved. Distances use the city's Y-up frame (Blender X, Z, -Y).
import {bankPitch,bankWeight,bridgeBanks,outcrop,outcropPlant} from './bridge-basalt.mjs'
const {abs,min,max,round,sqrt,sin,cos}=Math
const unit=x=>x<0?0:x>1?1:x*x*(3-2*x)
const quays=[
  [-39,22.4,22.44,5.49],[-39.5,-7.6,18.48,5.64],[-23.2,23.7,7.53,4.98],
  [51.2,-22.9,16.46,6.67],[39.8,-48.5,9.65,6.43],[36.3,25.8,8.11,6.99],
  [39.4,2.5,3.45,7.61],[-12.6,21.8,12.52,5.12],
  [-20.8,10.1,2.4,6.87],[-23.1,-6.7,1.2,6.39],[29.6,-30.7,-2.68,6.84],[31.3,-16.8,-2.46,5.82]
]
function exposure(x,y,z){
  if(y<=2.8||y>=31.4||z<=-46||z>=40||x<=-51||x>=94)return 0
  // The outer ridge, the broken western spur, the basalt above the
  // brewery viaduct and the two shoulders facing the inverted span.
  let f=max(
    min((x-43)/5,(y-12)/6,(z+23)/7,(40-z)/6,(94-x)/10),
    min((-x-25)/4,(y-4.5)/5,(z+13)/7,(36-z)/7,(x+51)/7),
    min((-x-20)/3,(y-21)/3,(z-8)/5,(36-z)/7,(x+40)/5),
    min((x-37)/4,(y-2.8)/4,(z+46)/7,(-12-z)/7,(59-x)/5),
    min((x-27)/8,(y-7)/3,(z-13)/6,(37-z)/6,(57-x)/6),
    min((-x-10)/4,(y-7)/3,(z-17)/6,(37-z)/6,(x+36)/6))
  if(f<=0)return 0
  // The upturned beds facing the lift have their own fracture planes in
  // the sculpt. Use one envelope across tile borders and both rock types.
  f*=unit(max((-x-37.1)/3,(x+28.4)/2.4,(-z-7.3)/3,(z-15.4)/3,(7.4-y)/2.9,(y-26.5)/2.5))
  // The original level beds carry real landings. Also leave intact
  // the high crossings and the feeder footbridges along the exposed wall.
  for(let i=0;i<quays.length;i++){
    const row=quays[i],a=row[0],b=row[1],h=row[2],r=row[3]
    if(y<h-5||abs(x-a)>r+3||abs(z-b)>r+3)continue
    // The exposed northwestern rim rises above the lantern house roof.
    const high=unit((y-h-(i===2?14.32:5.41))/1.9)
    const guard=r+.68-(i===0?3.08:i===2?4.28:1.62)*high
    f=min(f,(sqrt((x-a)**2+(z-b)**2)-guard)/(1.95-.98*high))
  }
  // Sleeper ends, end walls and the pump and furnace corbels are
  // tenoned into the actual rock, including a proxy-only buttress.
  if(x>35)f=min(f,max((x-41.84)/1.72,(abs(z+23.246)-4.65)/1.72,(y-14.35)/1.58))
  if(x<-24)f=min(f,max((-x-34.45)/1.7,(abs(z-2.725)-4.41)/1.76,(y-11.64)/1.5))
  if(x<0&&x>-40&&x<-22)f=min(f,max((abs(y-22.44)-1.92)/1.07,(abs(z-22.4-.0823*(x+39))-1.83)/1.43))
  if(x<-27&&z< -6)f=min(f,max((abs(y-18.48)-1.92)/1.07,(abs(x+39.5+.65*(z+7.6))-2.3)/1.57))
  if(x>38&&z< -21)f=min(f,max((abs(y-16.46)-1.92)/.91,(abs(x-51.2-.4453*(z+22.9))-1.96)/1.57))
  if(x>45&&z< -21)f=min(f,max((abs(y-16.46)-1.92)/.91,(abs(x-51.2+.1791*(z+22.9))-1.96)/1.57))
  if(x>31&&z< -30)f=min(f,max((abs(y-9.65)-1.92)/1.07,(abs(x-29.6+.573*(z+30.7))-2.01)/1.43))
  if(x>29&&z>2&&z<27)f=min(f,max((abs(y-8.11)-1.92)/1.07,(abs(x-39.4+.133*(z-2.5))-1.84)/1.43))
  if(x< -18&&z>10&&z<25)f=min(f,max((abs(y-7.53)-1.92)/1.07,(abs(x+20.8+.1765*(z-10.1))-1.84)/1.43))
  return unit(min(f,(31.4-y)/1.1))
}

// All charts share one displacement field, even at hard normals, UV cuts
// and texture changes. Bedding dips in the same direction as the film.
function fault(p,q,s,i,f){
  const k=3*i,b=8*i,x=p[k],y=p[k+1],z=p[k+2]
  const h=y-.177*x+.077*z
  const fold=sin(.743*x+.559*z+.212*h)+.63*cos(.549*z-.502*x+.328*h)
  const shear=sin(1.36*x-.463*z+.295*h+fold*.42)
  const joint=cos(1.447*z+.722*x-.337*h)
  const step=sin(h*2.462+fold*.633+.346*joint)
  const cut=max(0,1-abs(shear+.183*step)*3.19)
  const vein=sin(2.063*z-1.864*x+.397*h+.66*fold-.437*joint)
  const scab=sin(4.103*z+.795*x-.309*y+.58*shear)
  const cleft=max(0,1-abs(vein+.21*scab)*2.4)
  const shelf=fold*.289+joint*.196+shear*.104+.122*step-.209*cut*cut+.131*vein-.099*cleft
  const g=f*(1+.226*unit((x-47)/7))
  p[k]+=g*((x<0?.825:-.811)*shelf+joint*.103)
  const edge=unit((y-16)/6)
  const split=sin(x*2.247+.379*y+z*1.393-.344*joint)
  p[k+1]+=g*(.292*fold+.224*shear-.242*cut*cut+.103*joint+.091*step+
     edge*(.238*split+.199*vein-.23*cleft+.107*scab-.201*unit((y-28)/2)))
  p[k+2]+=g*((.51-1.03*unit((z+5)/10))*shelf+.157*shear-.149*joint+.062*scab)
  // The joint above the eastern inlet steps back towards the high water.
  // Continue the incline through the splits, away from pier sockets.
  const rim=g*unit((x-47.8)/5.91)*unit((z+7.17)/7.05)*unit((24-z)/11.3)
  if(rim>0){
    const crown=unit((y-18.7)/8.58)
    const notch=unit((x-52.2)/6.23)
    const seam=unit((54.35-x)/5.17)
    const slope=unit((y-9.21)/12.31)
    p[k]+=rim*(.81*seam*fold-1.238*crown+1.8*notch*slope)
    p[k+1]-=rim*crown*(1.71+.398*split+.33*shear+1.72*seam+1.44*notch+.79*fold)
    p[k+2]+=rim*(.66*joint+(y-14.7)*.249*notch-.773*fold)
  }
  const weather=1+f*(.154*step+.095*joint-.166*cut-.143*cleft+.094*vein-.047)
  const moss=q[b+7]===5
  q[b]=round(q[b]*weather*(moss?1-.088*f:1))
  q[b+1]=round(q[b+1]*weather*(moss?1-.076*f:1))
  q[b+2]=round(q[b+2]*weather*(moss?1+.148*f:1))
  s[4*i]=round(s[4*i]*(1-f*(cut*cut*.182+cleft*cleft*.132)))
}
function rock(q,j){
  return q[j+7]===3&&(q[j]===60&&q[j+5]===201||q[j]===104&&q[j+5]===232)
    ||q[j+7]===5&&q[j]===100&&q[j+5]===229
}
// Resolve detail where the crown or the side of the rock is exposed.
// The protected support beds remain coarse, and the denser diagonal
// scarps still agree on the midpoint of every shared edge.
function spacing(x,y,z){
  if(y>18&&x>44&&x<48.2&&z> -32.4&&z< -28.4)return .327
  if(y>16&&x>42&&x<50&&z> -35.3&&z< -27.6)return .435
  if(y>6&&x>39&&x<46&&z> -34.7&&z< -27.9)return .728
  if(y>27&&x>77&&x<83&&z> -17&&z< -2)return .864
  if(x>67)return y>25&&z> -18&&z<3?1.359:2.876
  if(x<-41)return 2.821
  if(x<-24&&z<17){
    if(y<17.5)return 2.541
    if(y<22.2)return 1.846
    if(x>-37.7&&z>2&&z<9.4)return .661
    return 1.107
  }
  if(y>28&&x<-33&&z>16&&z<23)return .549
  if(y>23&&x<-21&&z<26.5)return .789
  if(y>=26)return x>55?(z>17?1.41:1.211):.991
  return y<12.5?2.236:y<18.5?1.78:x>53?1.723:1.364
}
const sections=new Set(['wall -40','wall -46','wall -44','wall -38'])
export function dressScarps(tile){
  const ridge=sections.has(tile.desc.name),bank=bridgeBanks.has(tile.desc.name)
  if(!ridge&&!bank)return
  const {position,properties,ix}=tile,n0=position.length/3
  const gain=new Float32Array(n0)
  let active=0
  for(let i=0;i<n0;i++){
    const b=i*8,k=i*3,stone=rock(properties,b)
    if(!stone&&!(bank&&properties[b+7]===5&&properties[b]===117&&properties[b+5]===222))continue
    const x=position[k],y=position[k+1],z=position[k+2]
    const f=max(ridge&&stone?exposure(x,y,z):0,bank?bankWeight(x,y,z):0)
    if(f>0){gain[i]=f;active++}
  }
  if(!active)return
  // Splits are indexed and share the packet's one colour and shadow draw.
  const enlarge=(a,n)=>{const b=new a.constructor(n);b.set(a);return b}
  let size=n0+8192,n=n0
  let p=enlarge(position,size*3),q=enlarge(properties,size*8)
  let a=enlarge(tile.nrm,size*3),s=enlarge(tile.lighting,size*4),uv=enlarge(tile.uv,size*2)
  let w=enlarge(gain,size),out=new Uint32Array(ix.length+49152),len=0
  // Interpolate the requested edge density across each source face. A
  // binary change of pitch mid-edge can keep an oblique sliver splitting.
  let pitch
  if(bank){
    pitch=new Float32Array(size)
    for(let i=0;i<n0;i++)if(w[i]){
      const x=p[3*i],y=p[3*i+1],z=p[3*i+2]
      pitch[i]=bankWeight(x,y,z)/bankPitch(x,y,z)**2
    }
  }
  const space=()=>{
    size+=16384
    if(bank)pitch=enlarge(pitch,size)
    p=enlarge(p,size*3);a=enlarge(a,size*3);q=enlarge(q,size*8)
    uv=enlarge(uv,size*2);s=enlarge(s,size*4);w=enlarge(w,size)
  }
  const face=(i,j,k)=>{
    if(len>=out.length)out=enlarge(out,out.length+98304)
    out[len++]=i;out[len++]=j;out[len++]=k
  }
  const cache=new Map()
  function midpoint(i,j){
    const key=min(i,j)*1048576+max(i,j)
    const used=cache.get(key)
    if(used!==undefined)return used
    if(n>=size)space()
    const h=n++
    for(let d=0;d<3;d++){
      p[3*h+d]=.5*(p[3*i+d]+p[3*j+d])
      a[3*h+d]=round(.5*(a[3*i+d]+a[3*j+d]))
    }
    for(let d=0;d<2;d++)uv[2*h+d]=round(.5*(uv[2*i+d]+uv[2*j+d]))
    for(let d=0;d<4;d++)s[4*h+d]=round(.5*(s[4*i+d]+s[4*j+d]))
    for(let d=0;d<8;d++)q[8*h+d]=q[8*i+d]
    // Derive eligibility from the actual parent edge. This also keeps
    // skinny faces that straddle a landing from splitting indefinitely.
    w[h]=.5*(w[i]+w[j])
    if(bank)pitch[h]=.5*(pitch[i]+pitch[j])
    cache.set(key,h)
    return h
  }
  function rank(i,j){
    const rate=max(w[i],w[j])
    if(rate===0)return 0
    const k=i*3,l=j*3
    const d=(p[k]-p[l])**2+(p[k+1]-p[l+1])**2+(p[k+2]-p[l+2])**2
    const x=(p[k]+p[l])*.5,y=(p[k+1]+p[l+1])*.5,z=(p[k+2]+p[l+2])*.5
    if(bank&&(pitch[i]||pitch[j]))return d*max(pitch[i],pitch[j])
    const step=spacing(x,y,z)
    return d*rate/(step*step)
  }
  // Choosing the longest eligible edge recursively leaves neighbouring
  // triangles in agreement about every point along their common edge.
  function split(i,j,k){
    const u=rank(i,j),v=rank(j,k),t=rank(k,i)
    if(max(u,v,t)<=1)return face(i,j,k)
    if(v>u&&v>=t){const tmp=i;i=j;j=k;k=tmp}
    else if(t>u&&t>v){const tmp=k;k=j;j=i;i=tmp}
    const h=midpoint(i,j)
    split(i,h,k);split(h,j,k)
  }
  for(let l=0;l<ix.length;l+=3){
    const i=ix[l],j=ix[l+1],k=ix[l+2]
    if(w[i]+w[j]+w[k]===0)face(i,j,k)
    else split(i,j,k)
  }
  for(let i=0;i<n;i++){
    const plant=bank&&i<n0&&outcropPlant(q,8*i)
    if(!w[i]&&!plant)continue
    const x=p[3*i],y=p[3*i+1],z=p[3*i+2]
    const shore=bank?bankWeight(x,y,z):0
    if(plant){
      if(shore)outcrop(p,q,s,a,i,shore,true)
      continue
    }
    const high=ridge&&rock(q,i*8)?exposure(x,y,z):0
    w[i]=min(w[i],max(high,shore))
    if(shore)outcrop(p,q,s,a,i,min(w[i],shore))
    if(high)fault(p,q,s,i,min(w[i],high)*(1-shore))
  }
  // Blend the scanned normals with local shear facets. A split texture
  // border retains separate lighting, while both sides meet in space.
  const acc=new Float32Array(n*3)
  for(let l=0;l<len;l+=3){
    const i=out[l],j=out[l+1],k=out[l+2]
    if(w[i]+w[j]+w[k]===0)continue
    const b=i*3,c=j*3,d=k*3
    const x=p[c]-p[b],y=p[c+1]-p[b+1],z=p[c+2]-p[b+2]
    const u=p[d]-p[b],v=p[d+1]-p[b+1],r=p[d+2]-p[b+2]
    const nx=y*r-z*v,ny=z*u-x*r,nz=x*v-y*u
    for(let m=l;m<l+3;m++){
      const h=out[m]*3
      acc[h]+=nx;acc[h+1]+=ny;acc[h+2]+=nz
    }
  }
  for(let i=0;i<n;i++)if(w[i]){
    const k=3*i
    const x=acc[k],y=acc[k+1],z=acc[k+2],d=sqrt(x*x+y*y+z*z)
    if(d<.00001)continue
    const v=w[i]*.817,u=1-v
    const xx=u*a[k]+127*v*x/d,yy=u*a[k+1]+127*v*y/d,zz=u*a[k+2]+127*v*z/d
    const r=127/max(.001,sqrt(xx*xx+yy*yy+zz*zz))
    a[k]=round(xx*r);a[k+1]=round(yy*r);a[k+2]=round(zz*r)
  }
  // Roots are barycentric samples of the actual worn rock, including
  // on the far side. No free-standing stones or view-dependent decals.
  const surfaceEnd=len,links=[]
  let seed=0x193c56^n0
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
  for(let l=0;l<surfaceEnd;l+=3){
    const i=out[l],j=out[l+1],k=out[l+2]
    if(bank&&w[i]&&bankWeight(p[3*i],p[3*i+1],p[3*i+2])>0)continue
    if(w[i]+w[j]+w[k]<1.87||random()>(p[3*i]>56?.015:.023))continue
    const ax=3*i,bx=3*j,cx=3*k
    const dx=p[bx]-p[ax],dy=p[bx+1]-p[ax+1],dz=p[bx+2]-p[ax+2]
    const ex=p[cx]-p[ax],ey=p[cx+1]-p[ax+1],ez=p[cx+2]-p[ax+2]
    const nx=dy*ez-dz*ey,ny=dz*ex-dx*ez,nz=dx*ey-dy*ex
    const area=sqrt(nx*nx+ny*ny+nz*nz)
    if(area<.079||ny<area*(.076+random()*.593))continue
    const e=.12+random()*.43,m=.091+random()*(.827-e)
    const x=p[ax]+e*dx+m*ex,y=p[ax+1]+e*dy+m*ey,z=p[ax+2]+e*dz+m*ez
    if(y>30.937||sin(.83*x-.93*z+sin(y*1.71))<-.08)continue
    const blades=4+Math.floor(5*random()),angle=random()*6.283
    const damp=random()>.261
    links.push([l/3,n,blades,e,m])
    for(let b=0;b<blades;b++){
      const th=angle+b*2.42,tx=cos(th),tz=sin(th),span=.107+.217*random()
      const rise=(.071+.329*random())*(b%5===4?-.8:1)
      const lift=127/sqrt(rise*rise+span*span)
      function blade(t,flank,glint){
        if(n>=size)space()
        const h=n++,j=h*3,k=h*8
        p[j]=x+span*(t*tx-flank*tz)
        p[j+1]=y+rise*t+.046*sin(3.14*t)-.07*abs(flank)
        p[j+2]=z+span*(t*tz+flank*tx)
        a[j]=round(-lift*rise*tx);a[j+1]=round(lift*span);a[j+2]=round(-lift*rise*tz)
        uv[2*h]=round(512*t);uv[2*h+1]=round(512*flank)
        q[k]=round((damp?79:123)*glint);q[k+1]=round((damp?84:108)*glint)
        q[k+2]=round((damp?44:55)*glint);q[k+3]=255;q[k+5]=227;q[k+7]=5
        s[4*h]=max(81,s[4*i]);s[4*h+1]=s[4*i+1]
        return h
      }
      const stem=blade(0,0,.61),ridge=blade(.48,0,1.11),left=blade(.43,-.234,.86)
      const right=blade(.65,.233,1.046),bud=blade(1,0,1.16)
      face(stem,left,ridge);face(stem,ridge,right);face(left,bud,ridge);face(right,ridge,bud)
    }
  }
  tile.position=p.slice(0,n*3);tile.nrm=a.slice(0,n*3)
  tile.uv=uv.slice(0,n*2);tile.lighting=s.slice(0,n*4)
  tile.properties=q.slice(0,n*8)
  tile.ix=n>65534?out.slice(0,len):new Uint16Array(out.subarray(0,len))
  return {surfaceEnd,tufts:links.length,links}
}
