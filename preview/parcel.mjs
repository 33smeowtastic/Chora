/** Local details for the apothecary and tea barrow in the v2 street.
 * Coordinates below use the Blender workshop axes, in metres. Keep the
 * original wrapping, crossed cords, upper wax seal, lids and cart wheels.
 */
import * as T from 'three'
import {FIXED} from './occlusion.mjs'

const V=T.Vector3, p=(x,y,z)=>new V(x,y,z), tau=2*Math.PI
const dx=p(1,0,0),dy=p(0,1,0),dz=p(0,0,1)
// Display colour, metal, roughness, pattern, cavity visibility.
const iron=[71,57,50,188,125,6,181], dark=[51,36,29,173,116,6,153]
const brass=[173,118,63,191,99,10,213], edge=[205,153,88,211,84,10,220]
const wood=[132,83,43,0,150,1,182], oak=[96,59,39,0,167,1,151]
const twine=[152,109,65,0,209,23,193], flax=[193,148,94,0,209,23,213]
const dyed=[110,45,28,0,198,12,184], ink=[49,30,22,0,180,12,157]
const stock=[167,132,80,0,178,12,199], hem=[98,65,38,0,196,12,143]
const wax=[122,20,32,8,86,11,180], imprint=[178,51,43,6,104,11,212]

function workshop(world,name,origin){
  const position=[],normal=[],indices=[],texel=[],albedo=[],physical=[],sun=[]
  let shift,c,s
  function place(x,y,z,a){
    shift=p(x,y,z).sub(origin)
    c=Math.cos(a);s=Math.sin(a)
  }
  function face(ring,m){
    const n=ring[1].clone().sub(ring[0]).cross(ring[2].clone().sub(ring[0])).normalize()
    const i=position.length/3
    const [red,green,blue,metal,rough,id,ao]=m
    for(const v of ring){
      position.push(shift.x+c*v.x-s*v.y,shift.z+v.z,-shift.y-s*v.x-c*v.y)
      normal.push(Math.round(127*(c*n.x-s*n.y)),Math.round(127*n.z),Math.round(-127*(s*n.x+c*n.y)))
      const flat=Math.abs(n.z)>.66
      const u=flat?v.x:v.x*n.y-v.y*n.x
      const k=id===1?640:1350
      texel.push(Math.round(311+k*u),Math.round(294+k*(flat?v.y:v.z)))
      albedo.push(red,green,blue,255)
      physical.push(metal,rough,0,id)
      sun.push(ao,176,origin.y<30?28:8,3)
    }
    for(let k=2;k<ring.length;k++)indices.push(i,i+k-1,i+k)
  }
  function join(a,b,m){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      face([a[i],a[j],b[j],b[i]],m)
    }
  }
  function box(x,y,z,w,d,h,m){
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]]
    const ring=k=>corners.map(([i,j])=>p(x+w*.5*i,y+d*.5*j,z+k*h*.5))
    const bottom=ring(-1),top=ring(1)
    join(bottom,top,m)
    face(bottom.reverse(),m)
    face(top,m)
  }
  function tube(path,r,m,n=6,cap=true){
    let a,old
    for(let i=0;i<path.length;i++){
      const v=path[Math.min(path.length-1,i+1)].clone().sub(path[Math.max(0,i-1)]).normalize()
      if(!a)a=Math.abs(v.z)>.94?dy.clone():dz.clone()
      a.addScaledVector(v,-a.dot(v)).normalize()
      const b=v.clone().cross(a)
      const size=Array.isArray(r)?r[i]:r
      const row=[]
      for(let j=0;j<n;j++)row.push(path[i].clone()
        .addScaledVector(a,size*Math.cos(j*tau/n)).addScaledVector(b,size*Math.sin(j*tau/n)))
      if(old)join(old,row,m)
      else if(cap)face([...row].reverse(),m)
      old=row
    }
    if(cap)face(old,m)
  }
  function finish(){
    const g=new T.BufferGeometry()
    const put=(key,data,n,normalized=false)=>g.setAttribute(key,new T.BufferAttribute(data,n,normalized))
    put('position',new Float32Array(position),3)
    put('normal',new Int8Array(normal),3,true)
    put('texel',new Int16Array(texel),2)
    put('albedo',new Uint8Array(albedo),4,true)
    put('physical',new Uint8Array(physical),4,true)
    put('sun',new Uint8Array(sun),4,true)
    g.setIndex(indices)
    g.computeBoundingSphere()
    const object=new T.Mesh(g,world.materials[0])
    object.name=name
    object.position.set(origin.x,origin.z,-origin.y)
    object.layers.enable(FIXED)
    world.lower.add(object)
  }
  return {place,face,box,tube,finish}
}

// Survey of the two exposed faces of each skewed carton. Four corner
// offsets in millimetres, bottom pair then top pair. Each surface in v2
// is triangulated from the lower left to the upper right.
const east=[[-.7,-2.8,.3,1.9],[2.8,0,4.3,-3.4],[5,1.8,3.2,-3],[-3.9,3.9,.5,4.4],[-.3,-1.5,-4,4.1]]
const south=[[-2.8,-.9,3.9,2],[1.1,-3,-3.2,-.4],[-3.7,-4.7,3.1,-.5],[4,-1.2,-.1,-2.9],[1.7,1.2,-4.2,2.4]]
function relief([a,b,c,d],u,v){
  return ((1-Math.max(u,v))*a+Math.max(0,u-v)*b+Math.max(0,v-u)*c+Math.min(u,v)*d)*.001
}

function folds({face},i,w,d,h){
  const base=[[152,127,88],[175,151,113],[89,66,43],[101,73,46],[152,127,88]][i]
  const paper=[...base,0,196,12,195]
  const lip=[paper[0]+18,paper[1]+14,paper[2]+9,0,192,12,201]
  const shade=[...base.map(c=>Math.round(.72*c)),0,203,12,158]
  // Upper flap folds down over the original bottom gusset, with a turned
  // paper edge. Offset a little more where the earlier flap rises in relief.
  function end(x,z,raise){
    const X=x*w,Z=z*h
    const inset=relief(south[i],x+.5,z)
    const gusset=z<.61?d*.007+.004:0
    return p(X,-d*.5-Math.max(gusset,inset)-raise,Z)
  }
  const nose=[.421,.503,.372,.461,.528][i],skew=[.011,-.035,-.021,.013,.029][i]
  for(const side of [-1,1]){
    const a=end(.485*side,.973,.0007),b=end((i%2?.334:.296)*side+skew,.624+.5*skew*side,.002)
    const mid=end(.13*side,.83,.0028),c=end(.17*side+skew,nose+.013+.007*side,.0019)
    const e=end(skew,nose,.0032),f=end(skew,.966,.0013)
    face([a,mid,f],paper);face([a,b,mid],paper)
    face([mid,b,c,e],paper);face([f,mid,e],paper)
    const lipline=[a,b,c,e]
    for(let k=1;k<lipline.length;k++){
      const v=lipline[k-1],q=lipline[k]
      const inset=p(-.0015*side,.0007,-.0023)
      face([v,q,q.clone().add(inset),v.clone().add(inset)],lip)
      const seam=p(-.001*side,.0023,-.0045)
      face([v.clone().add(inset),q.clone().add(inset),q.clone().add(seam),v.clone().add(seam)],shade)
    }
  }
  // The long lap sits at a different height on each wrapping. The small
  // ridges and the return below the lip follow the two original triangles.
  const height=[.68,.39,.57,.29,.65][i]
  let last
  for(const a of [.008,.034,.077,.21,.354,.49,.628,.77,.92,.967,.991]){
    const off=Math.sin(13*a+i*2.4)
    const z=height+.012*off+.028*(a-.5)
    const taper=Math.min(1,18*Math.min(a,1-a))
    const q=(f,e)=>p(.5*w+relief(east[i],a,z+f*taper/h)+e*taper,(a-.5)*d,z*h+f*taper)
    const now=[q(.016,.0005),q(.005,.0024+.0006*off),q(.001,.0035+.0007*off),q(-.001,.0022),q(-.0027,.0004)]
    if(last)for(let j=0;j<4;j++)face([last[j],now[j],now[j+1],last[j+1]],[paper,paper,lip,shade][j])
    last=now
  }
}

// Twist two fine strands into the existing 10.8 mm core. Ease both tips
// into the cord so a cut strand cannot jut through the parcel above it.
function string({tube},i,w,d,h,exposed){
  function wind(a,b,across,up,lift=0){
    const length=a.distanceTo(b),n=Math.ceil(length/.0065)
    const axis=Array.from({length:n+1},(_,j)=>
      a.clone().lerp(b,j/n).addScaledVector(up,lift*Math.sin(Math.PI*j/n)))
    if(Math.abs(lift)>.006)tube(axis.filter((_,j)=>j%3===0||j===n),.0046,twine,6,false)
    for(const sign of [-1,1]){
      const rows=[]
      for(let j=0;j<=n;j++){
        const t=j/n,phi=t*length*tau/.044+i
        const r=sign*.0045*Math.min(1,j*.5,(n-j)*.5)
        rows.push(axis[j].clone().addScaledVector(across,r*Math.cos(phi)).addScaledVector(up,r*Math.sin(phi)))
      }
      tube(rows,.00285,sign<0?flax:twine,4,false)
    }
  }
  for(const s of [-1,1]){
    const x=w*.51*s,y=d*.51*s
    wind(p(x,0,.011),p(x,0,h),dy,dx,s>0?.0031:0)
    wind(p(0,y,.011),p(0,y,h),dx,dy,s<0?-.0096:.0038)
  }
  if(!exposed)return
  wind(p(-w*.506,0,h),p(w*.506,0,h),dy,dz)
  wind(p(0,-d*.506,h),p(0,d*.506,h),dx,dz)
  // Bind off against the upright loop. The second loop is pressed flat.
  const S=i===1?-1:1
  const knot=[[-.017,-.004,.005],[-.027,.012,.016],[-.055,.022,.029],[-.073,.015,.032],
    [-.067,.001,.022],[-.039,-.002,.011],[-.014,.004,.011],[.006,.009,.008]]
  tube(knot.map(([x,y,z])=>p(x,y*S,h+z)),.0047,twine,6)
  for(const x of [-.009,-.002,.005]){
    const row=[]
    for(let j=0;j<=8;j++){
      const a=tau*j/8
      row.push(p(x+.002*Math.cos(a),.011*Math.cos(a),h+.008+.009*Math.sin(a)))
    }
    tube(row,.0036,flax,5,false)
  }
  const tail=[[-.004,.002,.006],[-.024,-.028,.015],[-.053,-.044,.017],[-.079,-.045,.009],[-.09,-.063,.003]]
  tube(tail.map(([x,y,z])=>p(x,y*S,h+z)),[.0045,.0044,.004,.0036,.002],twine)
}

// Tied-on bill with an eyelet, red seal, trimmed corners and a hanging curl.
// The upper tag and wax patch on the package are already in the base mesh.
function bill({face,tube},w,h,cart){
  const width=cart?.122:.094,length=cart?.151:.139
  const slope=cart?-.212:.19
  const x0=.5*w+.018,y0=cart?-.071:.063,z0=h-.017
  function tag(u,v,out=0){
    const y=(u-.5)*width,z=-v*length
    return p(x0+.008*v*v+.003*(u-.5)+out,y0+y*Math.cos(slope)-z*Math.sin(slope),z0+z*Math.cos(slope)+y*Math.sin(slope))
  }
  function stripe(a,b,c,d,m,high=.0015){
    face([tag(a,b,high),tag(c,b,high),tag(c,d,high),tag(a,d,high)],m)
  }
  const rows=[[.13,0],[0,.105],[0,.54],[0,.91],[.039,1]]
  for(let i=1;i<rows.length;i++){
    const [a,t]=rows[i-1],[b,s]=rows[i]
    face([tag(a,t),tag(1-a,t),tag(1-b,s),tag(b,s)],stock)
    for(const sign of [-1,1]){
      const x=sign<0?a:1-a,y=sign<0?b:1-b
      face([tag(x,t),tag(y,s),tag(y,s,-.002),tag(x,t,-.002)],hem)
    }
  }
  face([tag(.039,1),tag(.961,1),tag(.961,1,-.002),tag(.039,1,-.002)],hem)
  stripe(.08,.193,.92,.213,dyed)
  stripe(.08,.899,.44,.916,ink)
  for(let j=0;j<3;j++)stripe(.094,.598+j*.087,.71-.13*j,.614+j*.087,hem)
  // Two or three tally strokes match the number of bundles on the load.
  for(let j=0;j<(cart?3:2);j++){
    const x=.137+j*.106
    stripe(x,.283,x+.036,.499,ink)
  }
  stripe(.109,.265,cart?.42:.321,.294,ink)
  stripe(.109,.493,cart?.42:.321,.516,ink)
  const eye=tag(.5,.097,.002)
  tube([eye.clone().addScaledVector(dx,-.003),eye.clone().addScaledVector(dx,.003)],.009,brass,9)
  tube([eye,eye.clone().addScaledVector(dx,.0035)],.005,dark,8)
  const tie=p(w*.51,0,h-.018)
  const arc=eye.clone().lerp(tie,.54)
  arc.z+=.016
  tube([tie,arc,eye.clone().addScaledVector(dx,.009),eye],.0027,dyed,5)
  tube([tie.clone().addScaledVector(dz,-.006),arc.clone().addScaledVector(dz,-.014),eye.clone().addScaledVector(dx,-.003)],.0023,dyed,5)
  // Uneven edge of soft wax and a small recessed die impression.
  const centre=tag(.773,.737,.0024)
  const ring=[]
  for(let i=0;i<14;i++){
    const a=i*tau/14,r=.018+.0022*Math.sin(5*a)
    ring.push(centre.clone().add(p(.002,r*Math.cos(a),r*Math.sin(a))))
  }
  face(ring,wax)
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length]
    face([a,b,b.clone().addScaledVector(dx,-.006),a.clone().addScaledVector(dx,-.006)],imprint)
  }
  tube([centre,centre.clone().addScaledVector(dx,.0036)],.014,imprint,12)
  tube([centre,centre.clone().addScaledVector(dx,.0042)],.010,wax,12)
  const c=centre.clone().addScaledVector(dx,.005)
  for(let i=0;i<4;i++){
    const a=i*tau/4
    face([c.clone().add(p(0,-.002*Math.sin(a),.002*Math.cos(a))),
          c.clone().add(p(0,.008*Math.cos(a),.008*Math.sin(a))),
          c.clone().add(p(0,.002*Math.sin(a),-.002*Math.cos(a)))],imprint)
  }
}

function casework({box,tube},w,d,h,cart){
  const X=w/2+.0115,Y=d/2+.0095,planks=cart?3:4
  function peen(v,n,size,m=brass){
    tube([v.clone().addScaledVector(n,-.004),v.clone().addScaledVector(n,.004),
      v.clone().addScaledVector(n,.007)],[size,size,.67*size],m,6)
  }
  for(const sign of [-1,1]){
    // Join the plank ends to the square posts behind the boards.
    for(let j=0;j<planks;j++){
      const z=h*(j+.47)/planks
      peen(p(X,sign*(d*.5-.036),z),dx,.0115,iron)
      peen(p(sign*(w*.5-.026),-Y,z),dy.clone().negate(),.011,iron)
    }
    const x=sign*w*.386
    const z=cart?h-.066:h-.056
    box(x,-Y-.003,z,.049,.011,.131,iron)
    for(const hh of [-.044,.034])peen(p(x,-Y-.008,z+hh),dy.clone().negate(),.01)
    if(!cart){
      box(x,-Y+.002,h+.02,.053,.019,.04,iron)
      box(x,-Y+.005,h+.035,.053,.027,.011,iron)
      peen(p(x,-Y+.023,h+.04),dz,.01)
    }
  }
  // Suspended grip, pinned through the original end boards.
  const z=h*.64
  box(0,-Y-.002,z,.212,.014,.052,dark)
  for(const sign of [-1,1]){
    const x=.085*sign
    tube([p(x,-Y-.008,z),p(x,-Y-.032,z),p(x,-Y-.061,z-.009)],[.022,.013,.014],iron,8)
    peen(p(x,-Y-.061,z-.009),dy.clone().negate(),.012)
  }
  tube([p(-.087,-Y-.056,z-.01),p(-.067,-Y-.056,z-.01),p(.067,-Y-.056,z-.01),
    p(.087,-Y-.056,z-.01)],[.016,.021,.021,.016],wood,10)
  for(const sign of [-1,1]){
    tube([p(.052*sign,-Y-.056,z-.01),p(.062*sign,-Y-.056,z-.01)],.0225,brass,9)
  }
  if(cart){
    // A raised shelf carries this stack. Its back stops short of the jugs.
    for(const y of [-.394,.072])box(0,y,.162,.387,.042,.254,oak)
    box(0,-.163,.294,.438,.556,.025,wood)
    for(const sign of [-1,1]){
      const y=sign*.402
      box(X+.002,y,.159,.011,.054,.313,iron)
      for(const z of [.053,.164,.274])peen(p(X+.007,y,z),dx,.0125)
    }
  }else{
    // The iron lid runners flank two thinner pieces of packing wood.
    for(const y of [-.159,.146])box(0,y,h+.030,.371,.039,.015,oak)
    // Hinged hasp on the long face of the closed crate.
    box(X+.002,0,h-.052,.011,.085,.128,iron)
    box(X+.001,0,h-.001,.013,.119,.043,iron)
    tube([p(X+.011,-.053,h-.003),p(X+.011,.053,h-.003)],.011,dark,9)
    box(X+.013,0,h-.061,.012,.047,.104,brass)
    box(X+.021,0,h-.082,.012,.031,.033,dark)
    tube([p(X+.024,-.031,h-.08),p(X+.024,.031,h-.08)],.008,edge,8)
    peen(p(X+.019,0,h-.032),dx,.009)
    for(const s of [-1,1])peen(p(X+.008,s*.046,h-.001),dx,.007)
  }
}

// The iron axle already passes through the ten-spoked wheels. Fit the
// missing axle boxes, cuff and fasteners to it rather than adding wheels.
function runningGear({box,face,tube}){
  const h=2.346-2.44
  for(const sign of [-1,1]){
    const x=.231*sign
    box(x,0,-.022,.082,.224,.05,oak)
    box(x,0,-.049,.096,.211,.014,iron)
    box(x,0,-.067,.074,.092,.049,iron)
    const axle=(a,b,r,m,n=12)=>tube([p(a,0,h),p(b,0,h)],r,m,n)
    axle(x-.044,x+.044,.054,iron)
    for(const side of [-1,1]){
      const a=x+side*.039
      axle(a-.006,a+.006,.058,brass)
      const y=.078*side
      tube([p(x,y,-.067),p(x,y,-.049)],.014,dark)
    }
    // Ferrules on the bottoms of the two leaning supports.
    const base=sign<0?1.996:2.003
    box(x,.575,(base+2.023)*.5-2.44,.073,.064,2.023-base,iron)
    box(x,.572,2.027-2.44,.072,.063,.014,brass)
    // Small stop pegs leave the front clear for hitching the barrow.
    const peg=(y,z,r)=>tube([p(x+.021*sign,y,z),p(x+.037*sign,y,z)],r,iron)
    peg(.568,2.041-2.44,.012)
  }
  // Pin both sides through the rim. The wooden centre was already capped,
  // but the low-resolution proxy omitted the small outboard hex heads.
  for(const side of [-1,1]){
    const x=.367*side
    for(let j=0;j<10;j++){
      const a=tau*j/10
      const at=(offset,r)=>p(x+side*offset,r*Math.cos(a),h+r*Math.sin(a))
      tube([at(.019,.284),at(.025,.284),at(.028,.284)],[.013,.013,.011],dark,8)
      tube([at(.026,.284),at(.033,.284)],.0089,brass)
      // A ferrule grips the turned end of the spoke at the inner rim.
      tube([at(0,.246),at(0,.252),at(0,.276)],[.016,.019,.018],iron,7)
    }
    const hub=(a,b,r,m,n)=>tube([p(x+side*a,0,h),p(x+side*b,0,h)],r,m,n)
    hub(.037,.063,.067,iron,12)
    hub(.059,.068,.056,brass,12)
    hub(.094,.101,.034,dark,12)
    hub(.099,.108,[.026,.022],brass,6)
    // A split pin is secured against the central nut.
    const t=x+.108*side
    tube([p(t,-.013,h-.005),p(t,.013,h+.005)],.003,dark,5)
  }
  // A wedge bridges the measured 11.8 mm under the outer tyre. Its
  // upper face runs along the inclined flat of the 16-sided steel tyre.
  const section=[[-.173,1.9938],[.021,1.9938],[.021,2.006],[0,2.0084],
    [-.118,2.0318],[-.152,2.049],[-.173,2.049]]
  const side=x=>section.map(([y,z])=>p(.367+x,y,z-2.44))
  const a=side(-.03),b=side(.044)
  for(let j=0;j<a.length;j++){
    const k=(j+1)%a.length
    face([a[j],a[k],b[k],b[j]],j===0?oak:wood)
  }
  // Split the shallow concave end profile into convex faces.
  for(const v of [a,b]){
    face([v[0],v[1],v[2],v[3],v[4]],oak)
    face([v[0],v[4],v[5],v[6]],wood)
  }
  tube([p(.408,-.14,2.019-2.44),p(.415,-.14,2.019-2.44)],.0078,dark,7)
}

export function installParcels(world){
  // The planter is now seated in the exported street.
  const shop=workshop(world,'入市货箱 · 折边与收货签',p(-14.338,23.342,2.005))
  shop.place(-14.338,23.342,2.005,-.115)
  casework(shop,.574,.685,.435,false)
  shop.place(-14.338,23.342,2.475,.235)
  folds(shop,0,.396,.54,.227)
  string(shop,0,.396,.54,.227,false)
  bill(shop,.396,.227,false)
  shop.place(-14.338,23.399,2.704,.192)
  folds(shop,1,.319,.424,.126)
  string(shop,1,.319,.424,.126,true)
  shop.finish()

  const cart=workshop(world,'茶车 · 箍件与麻绳',p(-14.079,38.827,2.44))
  cart.place(-14.079,38.827,2.44,0)
  casework(cart,.557,1.021,.319,true)
  runningGear(cart)
  // Fixed barrow angles from the delivery run in the scene authoring tools.
  const angles=[-.008056,-.030823,-.028745]
  for(let j=0;j<3;j++){
    cart.place(-14.079,38.664,2.745+.163*j,angles[j])
    folds(cart,2+j,.447,.542,.157)
    string(cart,2+j,.447,.542,.157,j===2)
    if(j===2)bill(cart,.447,.157,true)
  }
  cart.finish()
}
