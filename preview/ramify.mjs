import {forkGLSL} from './shots/tree/fork.mjs'
import {treeAir} from './shots/tree/shore.mjs'
import {axils} from './shots/tree/axils.mjs'
import {seatTwig} from './shots/tree/twig.mjs'
/** Crossing shoots of a single ginkgo. Survey metres, Y up.
 * The only load-bearing neck is the city mesh at (4.89,32,9.119).
 * Each lateral grows out of that bent neck. Waterline controls locate
 * its film, and the low terminal branch still follows the old elbow. */
import * as T from 'three'

const V=T.Vector3, tau=2*Math.PI
const leader=[
  [6.38,27.04,2.88,.922],[7.77,27.52,2.05,.832],[8.57,28.26,1.75,.79],
  [9.91,28.84,2.45,.804],[10.76,29.47,1.64,.676],
  [11.97,30.34,.39,.503],[12.72,32,-.61,.364],[12.98,32.71,-1.64,.282],
  [13.27,33.78,-2.04,.206],[13.11,34.21,-3.46,.126],[13.44,35.65,-4.44,.035]
]
const west=[
  [...leader[3].slice(0,3),.652],[12.83,28.65,2.03,.569],[14.88,29.68,1.21,.478],
  [15.77,30.74,.36,.364],[16.4,32,-.23,.29],[17.92,32.85,-.57,.234],
  [19.04,33.12,-1.47,.172],[20.45,34.32,-1.08,.114],[22.83,34.51,-2.04,.037]
]
const east=[
  [...leader[4].slice(0,3),.465],[10.25,29.12,-1.21,.417],[9.43,29.05,-3.14,.322],
  [8.61,30.21,-4.06,.245],[6.28,30.64,-5.83,.215],[5.56,31.45,-6.64,.164],
  [4.95,32,-7.79,.131],[4.95,33.43,-9.07,.08],[4.77,34.08,-9.79,.023]
]
const arch=[
  [5.89,27.43,2.61,.716],[4.84,28.43,1.96,.612],[3.64,28.56,.71,.55],
  [2.18,28.83,-.26,.524],[1.94,29.79,-1.74,.453],[1.08,30.57,-3.64,.338],
  [1.07,30.89,-5.29,.286],[.25,32,-6.48,.227],[-.69,32.37,-7.73,.141],
  [-1.46,33.46,-8.98,.092],[-1.59,34.17,-10.96,.024]
]
const reach=[
  [...arch[3].slice(0,3),.344],[.36,28.83,.72,.316],[-1.38,29.24,.87,.273],
  [-2.62,29.37,-.24,.235],[-3.73,29.52,-2.32,.199],[-4.68,30.48,-3.83,.135],
  [-6.3,30.97,-4.16,.086],[-7,32,-5.4,.069],[-8.94,33.18,-6.37,.014]
]
const leaders=[leader,west,east,arch,reach]
const point=p=>new V(...p)

// A distorted distance field, measured from the five real sections. The
// apparent ellipse and the separation of the waves come from perspective.
export const shoreDistance=leaders.map((knots,i)=>{
  const [x,,z,r]=knots.find(a=>a[1]===32)
  return `float inlet${i}=length(p-vec2(${x.toFixed(3)},${z.toFixed(3)}))-${Math.max(.17,r).toFixed(3)};`
}).join('\n')+`
  float atWood=min(min(inlet0,min(inlet1,inlet2)),min(inlet3,inlet4));
`

// Cardinal interpolation for both the centreline and its local radius.
function sample(line,i,t){
  const a=line[Math.max(i-1,0)],b=line[i],c=line[i+1],d=line[Math.min(i+2,line.length-1)]
  const u=1-t
  return b.map((n,k)=>u*u*(1+2*t)*n+t*t*(1+2*u)*c[k]+.46*u*t*(u*(c[k]-a[k])-t*(d[k]-n)))
}
export function cast(extend=false){
  const positions=[],grain=[],indices=[],seams=[],sections=[]
  let seed=14719
  const roll=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const begin=()=>sections.push([positions.length/3,indices.length])
  function put(p,a,b,c,d){
    positions.push(p.x,p.y,p.z);grain.push(a,b,c,d)
  }
  function grow(line,sides=11,detail=4){
    const path=[],radii=[]
    for(let j=0;j<line.length-1;j++){
      for(let k=0;k<detail;k++){
        const p=sample(line,j,k/detail)
        path.push(point(p));radii.push(p[3])
      }
    }
    path.push(point(line.at(-1)));radii.push(line.at(-1)[3])
    let across,run=0
    const phase=roll()*tau,base=positions.length/3
    for(let j=0;j<path.length;j++){
      const p=path[j],prev=path[Math.max(j-1,0)],next=path[Math.min(j+1,path.length-1)]
      run+=p.distanceTo(prev)
      const f=next.clone().sub(prev).normalize()
      if(!across)across=Math.abs(f.z)<.81?new V(0,0,1):new V(1,0,0)
      across.projectOnPlane(f).normalize()
      const up=f.clone().cross(across)
      const start=positions.length/3
      seams.push([start,start+sides])
      const spin=phase+.28*run+.177*Math.sin(phase+run*.78)
      for(let i=0;i<=sides;i++){
        const a=tau*i/sides,b=a+spin
        const flute=.098*Math.sin(3*b+phase)+.042*Math.cos(7*b+.34*run)
          +.037*Math.sin(5*b-.32*run)+.019*Math.cos(13*b+.79*run)
        const r=Math.max(.004,radii[j])*(1+flute+.056*Math.sin(phase+1.92*run))
        const w=p.clone().addScaledVector(across,r*Math.cos(a)).addScaledVector(up,r*Math.sin(a)*.877)
        put(w,b,run,flute,0)
        if(j&&i<sides){
          const h=start+i,l=h-sides-1
          indices.push(l,l+1,h,h,l+1,h+1)
        }
      }
    }
    // Close the end grain so the native mesh can be moved away from
    // its parent, inspected from the dry side and edited independently.
    const end=positions.length/3-sides-1,cap=positions.length/3
    put(path[0],phase,0,0,0);put(path.at(-1),grain[4*end],run,0,0)
    for(let k=0;k<sides;k++){
      indices.push(cap,base+k+1,base+k,cap+1,end+k,end+k+1)
    }
  }
  // Folded, notched fans. The petiole, two lobes and backlit outer edge
  // turn together around the actual bearing of each short shoot.
  function fan(origin,along,size,tint){
    const n=positions.length/3
    const side=new V(roll()-.5,roll()-.5,roll()-.5).cross(along).normalize()
    const axis=along.clone().cross(side)
    put(origin,0,0,0,tint)
    for(let j=-3;j<=3;j++){
      const a=j*.331,span=size*(j===0?.79:(.93+.11*roll()))
      const p=origin.clone().addScaledVector(along,span*Math.cos(a))
        .addScaledVector(side,span*.854*Math.sin(a))
        .addScaledVector(axis,span*(.146*Math.abs(j)/3+.088*(j%2)))
      put(p,j/3,1,roll(),tint)
      if(j>-3)indices.push(n,n+j+3,n+j+4)
    }
  }
  function spray(root,direction,reach,size,count){
    const f=point(direction).normalize(),p=point(root),q=p.clone()
    const line=[[p.x,p.y,p.z,.047*reach]]
    const side=new V(-f.z,.14,f.x).normalize()
    for(let j=1;j<=4;j++){
      q.addScaledVector(f,reach*.25).addScaledVector(side,(roll()-.48)*.204*reach)
      q.y+=(roll()-.452)*.208*reach
      line.push([q.x,q.y,q.z,.008+.041*reach*(1-j/4)])
    }
    grow(line,5,2)
    const tone=.27+.57*roll()
    for(let k=1;k<=4;k++){
      const start=point(line[k])
      const angle=roll()*tau
      for(let i=0;i<count;i++){
        const phi=angle+2.39996*i
        const dir=new V(Math.cos(phi),roll()*1.65-.98,Math.sin(phi)).addScaledVector(f,.59).normalize()
        fan(start,dir,size*(.55+.67*roll()),Math.min(1.,tone+.23*roll()))
      }
    }
  }
  for(const line of leaders){
    begin()
    grow(line,line===leader?31:21,6)
  }
  const spurs=[
    [west[2],[16.26,28.98,1.76,.618],[17.66,30.61,2.89,.517],[20.11,29.93,4.46,.311],[22.6,31.08,5.62,.153],[23.44,32.21,6.53,.032]],
    [west[3],[15.87,31.29,-1.46,.546],[15.74,31.32,-2.86,.438],[15.42,32.09,-4.87,.292],[14.74,33.19,-5.13,.185],[15.07,35.77,-6.86,.074]],
    [east[2],[8.36,29.53,-5.52,.397],[8.56,30.39,-6.07,.293],[7.91,31.76,-7.04,.149],[6.16,32.65,-8.56,.051]],
    [reach[4],[-3.91,29.1,-4.42,.204],[-5.61,29.21,-4.96,.158],[-6.67,29.53,-5.56,.057]],
    [arch[5],[-.38,30.57,-6.15,.29],[-1.08,31.16,-6.22,.237],[-2.47,31.33,-6.82,.145],[-4.08,32.63,-7.26,.035]],
    [[-3.41,18.27,-2.97,.428],[-4.88,18.88,-3.41,.319],[-6.19,19.94,-4.31,.235],[-7.01,21.29,-4.19,.155],[-8.64,21.86,-4.79,.078],[-10.29,21.99,-5.13,.018]],
    [[-6.81,18.41,-3.24,.248],[-8.27,18.72,-3.19,.163],[-10.1,19.41,-3.65,.122],[-11.93,19.14,-4.55,.072],[-13.43,19.37,-5.11,.022]],
    [[-1.93,16.36,-2.84,.169],[-3.17,15.96,-3.28,.107],[-4.21,15.21,-3.54,.079],[-5.53,15.26,-4.01,.039]]
  ]
  for(const [j,line] of spurs.entries()){
    begin()
    const taper=[.458,.371,.473,.476,.525,1,1,1][j]
    for(let k=1;k<line.length;k++)line[k][3]*=taper
    line[0]=[...line[0].slice(0,3),Math.min(line[0][3],1.29*line[1][3])]
    grow(line,11,4)
  }
  for(const [i,line] of [...leaders,...spurs].entries()){
    begin()
    const low=i>=leaders.length+5
    const start=i<leaders.length?Math.max(2,line.length-6):2
    for(let j=start;j<line.length;j++){
      const knot=line[j],dir=point(knot).sub(point(line[j-1])).normalize()
      const lateral=dir.x>0?1:-1
      for(let k=0;k<(low?2:3);k++){
        const branch=dir.clone().multiplyScalar(.91).add(new V(lateral*roll(),roll()*1.68-.66,(k%2?1:-1)*(.58+roll()))).normalize()
        spray(knot,branch.toArray(),(low?.72:1.09)*(.732+roll()*1.91),low?.396:.537,low?4:5)
      }
    }
  }
  begin()
  const stock={positions,grain,indices,seams,sections}
  // The retained topology precedes the nine groups of new secondary twigs.
  // The edit cage for 上须 and the waterline sections still index that stock.
  if(extend)stock.axils=axils({positions,indices,put,roll,grow})
  return stock
}
export function wood(){
  const {positions,grain,indices,seams,axils}=seatTwig(cast(true))
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('grain',new T.Float32BufferAttribute(grain,4))
  geo.setIndex(indices);geo.computeVertexNormals()
  const normal=geo.getAttribute('normal')
  for(const [a,b] of seams){
    const n=new V().fromBufferAttribute(normal,a).add(new V().fromBufferAttribute(normal,b)).normalize()
    normal.setXYZ(a,n.x,n.y,n.z);normal.setXYZ(b,n.x,n.y,n.z)
  }
  geo.userData.axils=axils
  geo.computeBoundingSphere()
  return geo
}

const vertexShader=`
  uniform float seconds;
  attribute vec4 grain;
  varying vec3 woodP,woodN;
  varying vec4 fibre;
  varying float tide,depth;
  void main(){
    fibre=grain;
    woodN=normal;
    vec3 p=position;
    vec3 ray=p-cameraPosition;
    // Intersect the camera ray with the wave before displacing the tips.
    // A submerged knot is stationary, an emergent twig bends with the slope.
    vec2 q=cameraPosition.xz+ray.xz*clamp((32.-cameraPosition.y)/max(.01,ray.y),0.,1.);
    float a=.754*q.x-.88*q.y-.85*seconds;
    float b=1.564*q.y+.337*q.x+seconds;
    float h=32.+.042*sin(a)+.024*sin(b);
    depth=p.y-h;
    tide=sin(4.64*q.x+8.39*q.y+1.37*seconds+.78*sin(a));
    vec2 slope=.042*cos(a)*vec2(.754,-.88)+.024*cos(b)*vec2(.337,1.564);
    slope+=.026*vec2(tide,cos(5.387*q.x-3.121*q.y+seconds));
    p.xz+=min(3.4,max(0.,depth))*slope;
    if(grain.w>0.){
      p.xz+=grain.y*vec2(.042,.018)*sin(.91*seconds+.43*p.x+.24*p.z);
      p.y+=grain.y*.024*sin(1.753*seconds+.63*p.z);
    }
    woodP=p;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`
const fragmentShader=`
  ${treeAir}
  ${forkGLSL}
  uniform highp sampler2DArray pieces;
  uniform float gravity,seconds;
  varying vec3 woodP,woodN;
  varying vec4 fibre;
  varying float tide,depth;
  void main(){
    vec3 eye=cameraPosition-woodP;
    float path=length(eye);
    vec3 e=eye/max(path,.001),n=normalize(woodN);
    float radial=fibre.x,run=fibre.y;
    float facing=abs(dot(n,e)),edge=pow(max(0.,1.-facing),2.);
    float light=dot(n,normalize(vec3(.47,.79,.55)));
    float sun=smoothstep(-.24,.91,light);
    float dry=smoothstep(-.08,.92,depth);
    float drift=.5+.5*sin(1.32*woodP.x+.68*woodP.z+.43*woodP.y-.29*seconds);
    float gleam=exp(-abs(depth)*3.62)*(.44+.56*drift);
    float opacity=1.;
    vec3 shade;
    if(fibre.w>.0){
      // Folded fans transmit more of the light at their thin margins.
      float amber=smoothstep(.374,1.158,fibre.w+.087*light+.079*drift);
      float ribs=.5+.5*cos(29.2*fibre.x/(.071+fibre.y)+fibre.z*1.2);
      float margin=smoothstep(.71,1.,fibre.y);
      shade=mix(vec3(.084,.033,.009),vec3(1.413,.661,.107),amber);
      shade*=.38+.13*margin+.063*ribs+.23*facing+.217*drift;
      shade+=vec3(.37,.243,.082)*margin*amber*(.34+.49*drift);
      opacity-=dry*(.314+.221*(1.-amber)+.079*tide);
    }else{
      vec2 uv=vec2(radial*.159155,run*.086);
      vec3 pattern=texture(pieces,vec3(uv+vec2(.183,.286),1.)).rgb;
      vec3 scan=texture(pieces,vec3(uv*vec2(3.,1.913)+.146*pattern.rg,1.)).rgb;
      float bark=dot(scan,vec3(.27,.58,.15));
      float mineral=dot(pattern,vec3(.27,.58,.15));
      float iron=sin(6.*radial+.116*run+.72*sin(5.*radial-.44*run)+3.47*mineral);
      float cleft=1.-smoothstep(.034,.359,abs(iron+1.417*(bark-.29)));
      float furrow=clamp(.964+3.063*(bark-.301)+3.214*(mineral-.298)+fibre.z*1.56-.286*cleft,.229,1.88);
      float flecks=smoothstep(.245,.403,bark+.083*sin(run*4.7+radial*4.));
      vec3 cool=vec3(.047,.031,.019)+vec3(.008,.012,.013)*(1.-sun);
      shade=mix(cool,vec3(.211,.113,.052),sun)*furrow;
      shade+=vec3(.17,.096,.051)*edge*(.27+.756*sun)*(.275+.865*bark)*furrow;
      shade+=vec3(1.21,.413,.048)*cleft*flecks*smoothstep(.63,1.,drift)*(.324+.509*sun);
      shade+=vec3(.078,.057,.031)*smoothstep(29.,32.8,woodP.y)*(.471+.6*drift)*furrow;
      opacity-=dry*clamp(.209+.052*depth+.096*tide,.139,.693);
    }
    // Fine meniscus on the bark coincides with the capillary reflected
    // in the lake. Deeper down the same fillets pick up the cold city haze.
    shade+=gleam*vec3(.627,.382,.093)*(.32+.91*edge+.144*tide);
    float blade=step(.001,fibre.w);
    shade=ginkgoFork(shade,woodP,blade);
    shade=ginkgoMedium(shade,path,e.y,gravity,blade);
    shade=mix(shade,vec3(.62,.41,.39)*shade+.017*edge,gravity);
    opacity*=1.-.7*smoothstep(.14,.93,gravity);
    opacity*=1.-smoothstep(23.,29.1,cameraPosition.y);
    if(opacity<.002)discard;
    gl_FragColor=vec4(shade,opacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export function ramify(w){
  const geometry=wood()
  const branch=new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms:w.u,vertexShader,fragmentShader,transparent:true,depthWrite:true,
    side:T.DoubleSide,forceSinglePass:true
  }))
  // Transmit the actual lake's colour through the dry tips. Depth is
  // still tested against the city and written for the particles and mist.
  branch.name='水缘侧枝 · Eastern ginkgo'
  branch.renderOrder=-9.5
  w.lower.add(branch)
  return branch
}
