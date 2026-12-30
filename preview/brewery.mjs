import {hangGate} from './joy-signs.mjs'
/** The bottle is in service outside only. Keep the timber skins, the boom
 * tests and the swept flight camera in the same surveyed metre coordinates.
 * Portals come from the sixteen cellar staves and fourteen upper staves. */
import * as T from 'three'
import {chalkNotices} from './chalk.mjs'
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js'
const cx=24.782,cz=-45.68,pi=Math.PI
const floors=[
  {y:-.895,n:16,r:5.96,h:3.87,bays:[14,0]},
  {y:7.524,n:14,r:5.178,h:3.301,bays:[0]}
]
export function sealRooms(sectors){
  const layers=[]
  for(const {y,n,r,h} of floors){
    const points=[],ix=[]
    // Include the soles and the floor above, even where an old hatch was
    // never included in the artistic flight-mesh export. Adjacent triangles
    // deliberately share vertices so the lens cannot slip between staves.
    const high=y+h+.015,low=y-.02
    for(let j=0;j<n;j++){
      const a=(j-.5)*2*pi/n-pi*.5
      const x=cx+Math.cos(a)*(r+.063),z=cz-Math.sin(a)*(r+.063)
      points.push(x,low,z,x,high,z)
      const i=j*2,k=(i+2)%(2*n)
      ix.push(i,k,i+1,i+1,k,k+1)
      if(j&&j<n-1)ix.push(0,i,k,1,k+1,i+1)
    }
    const position=new Float32Array(points)
    sectors.air.add({ix,position,desc:{motion:{kind:'wall'},center:[cx,(low+high)*.5,cz],extent:[r+.064,h*.51,r+.064]}})
    const triangles=[]
    for(let i=0;i<ix.length;i+=3)triangles.push(ix.slice(i,i+3).map(k=>new T.Vector3().fromArray(position,k*3)))
    layers.push({sphere:new T.Sphere(new T.Vector3(cx,(low+high)*.5,cz),Math.hypot(r+.064,h*.51)),triangles})
  }
  const hit=new T.Vector3()
  sectors.restricted=(ray,length)=>{
    let cut=1e5
    for(const {sphere,triangles} of layers){
      if(sphere.distanceToPoint(ray.origin)>length+.27||!ray.intersectsSphere(sphere))continue
      for(const triangle of triangles)if(ray.intersectTriangle(...triangle,false,hit))
        cut=Math.min(cut,hit.distanceTo(ray.origin))
    }
    return cut
  }
}
// The two lamps over the door, the awning and the cold slit of water
// provide the reference directions. Each lamp casts its own soft shadow
// of the hand-sized notice on the timber behind it.
export function lanternOverDoor(s,city,tilts){
  s.uniforms.choraNight=city.u.gravity
  s.uniforms.choraDraught=city.u.seconds
  s.uniforms.choraTilts=tilts
  s.fragmentShader='uniform float choraNight;\nuniform float choraDraught;\nuniform vec3 choraTilts;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    {
      float viewDistance=length(vViewPosition);
      vec3 worldPoint=cameraPosition-vViewPosition*mat3(viewMatrix);
      vec2 radial=worldPoint.x<22.?vec2(-.70710678,.70710678):vec2(0.,1.);
      vec2 tangent=vec2(radial.y,-radial.x);
      vec2 wallXY=worldPoint.xz-vec2(24.782,-45.68);
      bool upper=worldPoint.y>5.;
      vec3 p=vec3(dot(wallXY,tangent)/(upper?1.05:1.),
                  upper?(worldPoint.y-7.524)/1.076:worldPoint.y+.895,
                  dot(wallXY,radial)-(upper?5.04817:5.84548));
      vec3 wn=normal*mat3(viewMatrix);
      vec3 n=vec3(dot(wn.xz,tangent),wn.y,dot(wn.xz,radial));
      vec3 bounce=reflect(-normalize(vViewPosition),normal)*mat3(viewMatrix);
      vec3 ray=vec3(dot(bounce.xz,tangent),bounce.y,dot(bounce.xz,radial));
      float shine=clamp(1.-roughnessFactor,0.,1.);
      float gold=metalnessFactor;
      float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      // Rack space in metres, same pivot and eyes as the scene authoring tools.
      float tilt=upper?choraTilts.z:(worldPoint.x<22.?choraTilts.x:choraTilts.y);
      vec2 upBoard=vec2(cos(tilt),sin(tilt));
      vec2 frontBoard=vec2(-upBoard.y,upBoard.x);
      vec3 fromPin=p-vec3(-.041,2.018,.153);
      float behind=-dot(frontBoard,fromPin.yz);
      float under=1.;
      vec3 warm=vec3(1.,.514,.211);
      vec3 reflected=vec3(.0);
      vec3 tint=vec3(.0);
      for(int i=0;i<2;i++){
        float side=i==0?-1.:1.;
        vec3 delta=vec3(side*1.037,2.284,.552)-p;
        float shade=0.;
        if(behind>.013&&p.y<2.05){
          vec3 hit=fromPin+delta*(behind/dot(frontBoard,delta.yz));
          vec2 q=vec2(abs(hit.x),dot(upBoard,hit.yz));
          float board=max(q.x-.294,abs(q.y+.451)-.157);
          vec2 cord=vec2(.231,-.327);
          float thread=length(q-cord*clamp(dot(q,cord)/dot(cord,cord),0.,1.));
          float pen=.009+.18*behind;
          float oak=1.-smoothstep(-pen,pen,board);
          float flax=1.-smoothstep(.003,.003+.74*pen,thread);
          shade=max(.77*oak,.198*flax)*smoothstep(.013,.038,behind);
          under*=1.-.16*shade;
        }
        float flux=(1.-shade)/(.72+dot(delta,delta));
        float wind=1.+.048*sin(choraDraught*3.16+side*1.81)+.024*cos(choraDraught*5.47+side*.93);
        vec3 l=normalize(delta);
        float nl=max(0.,dot(n,l));
        float sheen=smoothstep(.797+.14*shine,.999,dot(l,ray));
        tint+=warm*(.212+.727*nl)*wind*flux;
        reflected+=warm*sheen*wind*flux*(.638+shine);
      }
      // The long arc sweeps between the two warm lamps. There is a
      // smaller and cooler reflection of the parapet below the latch.
      float strip=smoothstep(.79,.993,dot(ray,vec3(-.338,.088,.937)));
      float oil=smoothstep(.862,.996,dot(ray,vec3(.662,-.409,.627)));
      reflected+=vec3(.411,.726,.827)*(.237*strip+.094*max(0.,ray.y));
      reflected+=warm*(.051+.264*oil+.088*(1.-facing));
      vec3 finish=mix(vec3(.032),sqrt(max(vec3(.0),diffuseColor.rgb)),gold);
      vec3 local=tint*diffuseColor.rgb*(.552-.413*gold)+reflected*finish*(.364+.875*shine);
      outgoingLight=(outgoingLight+local*(1.-.39*choraNight))*under;
      vec3 horizon=mix(vec3(.279,.461,.472),vec3(.22,.111,.119),choraNight);
      outgoingLight=mix(outgoingLight,horizon,1.-exp(-.000317*viewDistance*viewDistance));
    }
    #include <opaque_fragment>`)
}

export async function closeBrewery(city){
  sealRooms(city.sectors)
  const kit=await new GLTFLoader().loadAsync(new URL('./shutters.glb',import.meta.url).href)
  // Use the fitted ironwork as exported. The same carving is shared across
  // all portals. Maintain apparent depth against the teal of the water.
  const seen=new Set(),tilts={value:new T.Vector3()}
  kit.scene.traverse(o=>{
    if(!o.isMesh||seen.has(o.material))return
    const m=o.material
    seen.add(m)
    if(m.map){m.map.anisotropy=4;m.map.wrapS=m.map.wrapT=T.RepeatWrapping}
    m.onBeforeCompile=s=>lanternOverDoor(s,city,tilts)
    m.customProgramCacheKey=()=> 'Chora.Sills.2'
  })
  chalkNotices(T,kit.scene)
  const hangers=[]
  for(const {y,r,n,bays} of floors)for(const j of bays){
    const angle=j*2*pi/n-pi*.5
    const flat=r*Math.cos(pi/n)
    const shutter=kit.scene.clone()
    shutter.name='快乐发酵池 · 施工中，敬请期待'
    shutter.position.set(cx+Math.cos(angle)*flat,y,cz-Math.sin(angle)*flat)
    shutter.rotation.y=angle+pi*.5
    if(n===14)shutter.scale.set(1.05,1.076,1)
    shutter.traverse(o=>{
      if(o.userData.suspended)hangers.push({o,phase:n===14?3.42:j===0?2.13:.37,index:n===14?2:j===0?1:0})
    })
    hangGate(T,shutter,n,j)
    city.lower.add(shutter)
    city.shutterSample??=shutter
  }
  city.draught=now=>{
    for(const {o,phase,index} of hangers){
      o.rotation.x=-.019-.018*Math.sin(now*4.591+phase)*(.64+.36*Math.cos(now*.935+phase))
      tilts.value.setComponent(index,o.rotation.x)
    }
  }
}
