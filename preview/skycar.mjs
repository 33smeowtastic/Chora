// Water mirror / far-bank observation lift. Native city packets carry
// transformed world axes and their pivots. No secondary clock or substitute
// image is involved. Blender XYZ becomes (X,Z,-Y) in the browser.
import * as T from 'three'
import {installCabin} from './shots/fittings/cabin.mjs'
import {installApron} from './shots/fittings/apron.mjs'

export const liftSurvey=Object.freeze({
  center:[-45.20,0,-23.63], forward:[.8384436163,0,.5449883506],
  end:34.34, water:32, platform:3.2, observer:3.063
})
const selected=m=>m.parts.some(p=>p.chunks.some(c=>c.motion?.skycar===1))

// For a lift-only --parts lift --flat iteration, call once just after
// readJSON('./geometry/city.json'). A complete export never needs the fetch.
export async function addSkycar(m,base='skycar/'){
  if(selected(m))return m
  const response=await fetch('./geometry/'+base+'city.json')
  if(!response.ok)throw Error('观景梯数据未就绪 '+response.status)
  const part=await response.json()
  if(part.version!==m.version||part.atlas.join('|')!==m.atlas.join('|')||!selected(part))
    throw Error('观景梯与城市几何格式不相符')
  for(const packet of part.parts){
    if(!packet.chunks.every(c=>c.motion?.skycar===1))throw Error('独立包只能包含观景梯')
    m.parts.push({...packet,file:base+packet.file})
  }
  for(const key of ['bytes','triangles','verts'])m[key]=(m[key]||0)+(part[key]||0)
  m.lamps?.push(...part.lamps)
  return m
}

// Work inside the two city shaders. This keeps exposure, the return light,
// contact shadows, local caustics and glass depth order identical to the
// surrounding street and avoids compiling a second copy of the city.
const glass=String.raw`
      if(id==13 && length(wp.xz+vec2(45.20,23.63))<6.8){
        vec3 cagePoint=wp-lamp;
        float cabinRadius=length(cagePoint.xz);
        float hullMask=smoothstep(1.72,1.817,cabinRadius)*(1.-smoothstep(1.966,2.016,cabinRadius));
        float upper=smoothstep(30.82,32.23,wp.y);
        float droplets=hullMask*upper*(1.-smoothstep(5.6,12.,distanceToEye));
        float film=0.;
        if(droplets>0.){
          // Unwrapped arc length, not screen UVs. A pair of drops arriving
          // at a mullion stays attached to the surface as the view rotates.
          float angle=atan(cagePoint.z,cagePoint.x+.00001);
          float uDrop=angle*23.87;
          float channel=floor(uDrop);
          vec3 rnd=fract(sin((channel+.717)*vec3(18.742,47.654,15.219))*vec3(8465.,5616.,7754.));
          float fall=(.021+.139*rnd.z*rnd.z)*seconds;
          float along=fract(cagePoint.y*3.3+rnd.y+fall);
          float crossDrop=fract(uDrop)-.174-.652*rnd.x+.037*sin(cagePoint.y*6.+rnd.x*8.);
          float bead=length(vec2(crossDrop,4.8*(along-.15)));
          float footprint=min(.32,(length(dx)+length(dy))*4.);
          float beadMask=(1.-smoothstep(.038,.084+footprint,bead))*(1.-smoothstep(.052,.305,footprint));
          float wake=exp(-1779.*sq(crossDrop))*(1.-smoothstep(.17,.793,along))*smoothstep(.134,.17,along);
          float halo=exp(-sq((bead-.094)*18.));
          film=droplets*(beadMask+.081*wake+.26*halo);
        }
        vec3 ledge=vec3(0.,-.077,0.);
        float lampImage=reflectedLamp(reflected,lamp+ledge,.419,.106);
        float glint=reflectedLamp(reflected,lamp+vec3(1.1531,-.186,-1.1606),.074,.113)
                   +reflectedLamp(reflected,lamp+vec3(-.7055,-.186,-1.4761),.074,.113)
                   +reflectedLamp(reflected,lamp+vec3(-1.6354,-.186,-.0454),.074,.113)
                   +reflectedLamp(reflected,lamp+vec3(-.5925,-.186,1.5249),.074,.113);
        vec3 lensGold=vec3(1.118,.723,.364)*(.59*lampImage+1.63*glint);
        glassAlpha=clamp(.027+.341*fresnel+.147*glimmer+.085*lampImage+.242*glint+.314*film,.021,.648);
        shade=sky*vec3(.502,.638,.659)+lensGold+vec3(.756,.824,.827)*film;
        // The camera passes through the +Y pane during the dolly. Optical
        // highlights should evaporate at the near plane, not flash white.
        glassAlpha*=smoothstep(.048,.289,distanceToEye);
      }
`

const brushing=String.raw`
    if((id==6||id==10)&&metal>.43&&distanceToEye<13. && length(wp.xz+vec2(45.20,23.63))<6.89){
      vec2 lapping=vec2(.494,8.127);
      vec3 brush=textureGrad(pieces,vec3(groundUV*lapping,5.),ux*lapping,uy*lapping).rgb;
      float stroke=clamp(.524*brush.r+.476*brush.g-.498,-.413,.414);
      float detail=1.-smoothstep(5.,12.91,distanceToEye);
      float damp=smoothstep(30.77,32.393,wp.y)*(1.-smoothstep(34.92,36.84,wp.y));
      float trace=smoothstep(.195,.751,scan.g);
      rough=clamp(rough+(.219*stroke-.126*damp*trace)*detail,.104,.736);
      colour*=1.+detail*(stroke*.26-damp*(.146-.116*trace));
    }
`

export function glaze(city){
  const bulbs=[
    'vec3(1.1531,2.204,-1.1606)','vec3(-.7055,2.204,-1.4761)',
    'vec3(-1.6354,2.204,-.0454)','vec3(-.5925,2.204,1.5249)'
  ]
  for(const mat of city.materials){
    if(!mat?.isShaderMaterial||mat.userData.farBank)continue
    let src=mat.fragmentShader
    src=src.replace('4./31.019','4./34.34')
      .replace('vec2(9.2,.23)','vec2(45.2,23.63)')
      .replace('vec3(.034,2.393,.024)','vec3(0.,2.393,0.)')
      .replace(/for\(int j=0;j<3;j\+\+\)\{\s*vec3 socket=[^;]+;/,
        'for(int j=0;j<4;j++){ vec3 socket=j==0?'+bulbs[0]+':j==1?'+bulbs[1]+':j==2?'+bulbs[2]+':'+bulbs[3]+';')
      .replace('float facing=clamp(dot(e,n),0.,1.);',brushing+'\n    float facing=clamp(dot(e,n),0.,1.);')
    if(mat.transparent)src=src.replace('if(id==16||id==0) bendGlass(',glass+'\n      if(id==16||id==0) bendGlass(')
    mat.fragmentShader=src
    mat.userData.farBank=true
    mat.needsUpdate=true
  }
}

export function installSkycar(city){
  if(city.skycar?.group)return city.skycar
  const pieces=city.moving.filter(({m})=>m.skycar===1)
  if(!pieces.length)return null
  const group=new T.Group()
  group.name='远岸 · 水镜观景梯'
  for(const {obj} of pieces)group.add(obj)
  // Use the opaque parents already registered for city occlusion. Their
  // pivots include the live elevation. The fixed landings never ride along.
  const seat=(kind,name)=>pieces.find(({m,obj})=>
    m.kind===kind&&obj.name===name&&!obj.material.transparent)?.obj
  const car=seat('lift','lift 0')
  if(car)installCabin(city,car)
  for(const [above,label] of [[false,'渡岸候梯台'],[true,'上界出舱台']]){
    const apron=seat('skyframe','岸门 · '+label)
    if(apron)installApron(city,apron,above)
  }
  city.scene.add(group)
  glaze(city)
  const needles=pieces.filter(({m})=>m.kind==='needle')
  const crew=pieces.filter(({m})=>m.kind!=='skyframe')
  // The standard moving-geometry pass drives the cars and ropes. Apply
  // the revised instrument scale and relight before camera and mirror passes.
  function skycar(height,open,now,eye){
    const level=Math.max(0,Math.min(liftSurvey.end,height))
    for(const {obj,start,axis} of needles){
      obj.position.y=start.y+level
      obj.quaternion.setFromAxisAngle(axis,level/liftSurvey.end*Math.PI*1.575)
    }
    city.u.lamp.value.set(-45.20,level+2.393,-23.63)
    city.oil?.position.copy(city.u.lamp.value)
  }
  skycar.group=group
  skycar.crew=crew
  skycar.survey=liftSurvey
  skycar(0,0,0,null)
  city.skycar=skycar
  return skycar
}
