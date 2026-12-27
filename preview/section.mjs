/** An optical near surface for the two dog-legs in profile. The riders
 * actually occupy different depths there. A flat film gate either slices
 * their clothes or leaves the entry wall between the second and third.
 * The recorded street, the party's geometry and the world stay intact.
 */
import * as T from 'three'
import {portico} from './shots/shots.mjs'
export const sectionUniforms=()=>({
  sectionNear:{value:.039},apronGate:{value:0},jamb:{value:new T.Vector4()},
  shopScale:{value:new T.Vector4()},
  rollScale:{value:new T.Vector2()},
  bendRail:{value:new T.Vector3()},
  shorePlane:{value:new T.Vector4()},
  shoreStrength:{value:0},
  sectionGate:{value:new T.Vector4()},
  sectionArc:{value:Array.from({length:8},()=>new T.Vector4())}
})
const size=new T.Vector2(),v=new T.Vector3()
// Outermost corners in the lower ramp, front to back. The copper
// straps sit just proud of the crossheads. Use the existing geometry
// rather than substituting a different facade while the lens turns.
const apron=[
  [-8.88,1.78,-44.67],[-8.88,1.78,-46.16],
  [-8.75,2.10,-46.24],[-8.68,2.31,-46.50],
  [-8.60,2.39,-47.02],[-8.51,2.49,-47.68],
  [-8.41,2.55,-48.48],[-8.41,2.35,-49.17]
].map(c=>new T.Vector3(...c))
const forward=new T.Vector3()
// The approved dolly opens the nearer building face as the party leaves
// the shop. The guide rolls between that facade and the lens. Preserve
// the architectural section without cutting off its moving brass shell.
export function admitGuide(shot){
  const n=shot.cue?.n,[a,b,c,d]=portico.guide
  if(!shot.courier||shot.handoff||shot.flying||!shot.near)return
  const ease=T.MathUtils.smoothstep
  // The Q detour does not use the street's distance clock. The trolley
  // remains on the outer rail and its top passes through the bottom of
  // the picture after the cat has already reached the inner corridor.
  const lane=n>a&&n<d?ease(n,a,b)*(1-ease(n,c,d)):0
  const approach=shot.turnout>0&&shot.turnout<1?ease(1-shot.turnout,0,.092):0
  const hall=shot.room==='hall'?1-ease(shot.roomAt,4.78,6.58):0
  const open=Math.max(lane,approach,hall)
  if(!open)return
  const {p,q}=shot.cam
  const local=shot.courier.p.clone()
  local.y+=.47
  local.sub(p).applyQuaternion(q.clone().invert())
  const clear=Math.max(.039,-local.z-.58)
  let near=Math.min(shot.near,T.MathUtils.lerp(shot.near,clear,open))
  if(shot.rampSection){
    forward.set(0,0,-1).applyQuaternion(q)
    let edge=Infinity
    for(const corner of apron)edge=Math.min(edge,corner.dot(forward))
    const toe=Math.max(.039,edge-p.dot(forward)-.042)
    near=Math.min(near,T.MathUtils.lerp(shot.near,toe,shot.rampSection))
  }
  if(near>=shot.near)return
  shot.fascia=shot.near
  shot.near=near
}
export function sectionAt(world,shot){
  const {sectionGate,sectionArc}=world.u
  const gate=sectionGate.value
  gate.w=0
  world.u.apronGate.value=shot.rampSection||0
  world.u.jamb.value.set(0,0,0,0)
  world.u.rollScale.value.set(0,0)
  world.u.bendRail.value.set(0,0,0)
  const {camera}=world,shop=world.u.shopScale.value
  // The approach to the shop windows swings across the lamp rail before
  // the flat near plane can clear it. Start the optical cut at the foot of
  // the rail, while it is still below the frame. Use the same sightline in
  // reverse. A walking lens or free flight with a short near stays intact.
  shop.z=0
  const here=shot.woman.p,s=T.MathUtils.smoothstep
  const quay=!!shot.cue&&!shot.flying&&shot.person<.12
  const optic=shot.fascia??camera.near
  const shopFront=optic>.14&&Math.abs(here.x+12.07)<2.61&&here.z< -13.69&&here.z>(quay?-56.4:-49.61)
  if(shopFront)shop.z=s(Math.min(optic,camera.position.x+11.84),.14,1.419)
    *s(-here.z,13.69,16.94)*(quay?s(here.z,-56.4,-53.9):s(here.z,-49.61,-47.1))
  const corner=shot.bendRail||0
  if(!shot.section&&shop.z<=.001&&!corner&&!shot.through)return
  world.u.sectionNear.value=optic
  camera.updateMatrixWorld()
  const arc=sectionArc.value
  const {x:w,y:h}=world.renderer.getDrawingBufferSize(size)
  const focal=camera.projectionMatrix.elements[5]
  if(shot.through&&!shot.flying)
    world.u.jamb.value.set(camera.aspect/focal,1/focal,shot.through.pier,shot.through.door)
  if(corner)world.u.bendRail.value.set(camera.aspect/focal,1/focal,corner)
  if(shot.porch)shop.set(camera.aspect/focal,1/focal,-shot.porch,0)
  if(shop.z>.001)shop.set(camera.aspect/focal,1/focal,shop.z,here.z)
  if(shot.hallRail)world.u.rollScale.value.set(camera.aspect/focal,1/focal)
  // At the bottling bridge the eaves, fence and windows are parallel.
  // Use their surveyed line for the entire width of the lens, avoiding
  // an oblique cut through individual posts while travelling beside them.
  const {shorePlane,shoreStrength}=world.u
  const m=camera.matrixWorld.elements
  // Once the cabin has left the foreground, open the entire eave
  // against the mirror. Keep the near handrail out of the way separately.
  const slab=-43.51-camera.position.z-9.18*(shot.returnArc||0)
  if(shot.bridgeSlab)world.u.rollScale.value.set(-camera.aspect/focal,1/focal)
  shoreStrength.value=(shot.bridgeSlab||0)*T.MathUtils.smoothstep(slab,.11,.84)
    *T.MathUtils.smoothstep(-m[10],.38,.635)
  if(shoreStrength.value>0)shorePlane.value.set(m[2]*camera.aspect/focal,m[6]/focal,-m[10],slab)
  const crew=[shot.woman,...shot.party]
  if(shot.porch&&shot.courier)crew.push(shot.courier)
  for(let j=0;j<crew.length;j++){
    v.copy(crew[j].p).applyMatrix4(camera.matrixWorldInverse)
    const depth=Math.max(.064,-v.z)
    arc[j].set(v.x*focal/(depth*camera.aspect),1/depth,v.y*focal/depth,depth/focal)
  }
  // Extend either side of a bend with the depth of its last clear station.
  for(let i=crew.length;i<arc.length;i++)arc[i].set(99,0,0,0)
  arc.sort((a,b)=>a.x-b.x)
  gate.set(2/w,2/h,crew.length,Math.max(shot.section||0,(shop.z>.001||corner>.001||shot.through)?.01:0))
}
export const sectionGLSL=`
  #define WALK_SECTION
  uniform vec4 sectionGate,sectionArc[8],jamb;
  uniform float sectionNear,shoreStrength,apronGate;
  uniform vec4 shorePlane,shopScale;
  uniform vec2 rollScale;
  uniform vec3 bendRail;
  vec2 sectionEdge(){
    vec2 xy=gl_FragCoord.xy*sectionGate.xy-1.;
    vec4 m=sectionArc[0];
    for(int i=1;i<8;i++){
      if(float(i)>=sectionGate.z)break;
      vec4 b=sectionArc[i];
      float along=clamp((xy.x-m.x)/max(.039,b.x-m.x),.0,1.);
      m=mix(m,b,along);
      if(b.x>xy.x)break;
    }
    float behind=(m.z-xy.y)*m.w;
    float margin=.359+.575*smoothstep(.012,.363,behind);
    float plane=1./max(.001,m.y)-margin;
    if(shoreStrength>.0001){
      float z=dot(shorePlane.xyz,vec3(xy,1.));
      float span=shorePlane.w/max(.06,z);
      plane=mix(plane,span,shoreStrength);
    }
    return vec2(max(plane*sectionGate.w,sectionNear),behind);
  }
  void stageGate(){
    // The inverted path turns on a radius of 4.5 m about (-5.5,-47).
    // Only the brass returning handrail is nearer than the guide. Behind
    // it the boards, full-width truss and far handrail must stay intact.
    if(bendRail.z>.001){
      vec2 xy=(gl_FragCoord.xy*sectionGate.xy-1.)*bendRail.xy;
      vec3 p=cameraPosition+(vec3(xy,-1.)*mat3(viewMatrix))/gl_FragCoord.w;
      // The shorter face of the inverted arcade crosses the outer edge of
      // the lens just before the turn. Section the entire bay from behind
      // its jamb as we enter, while that return is still out of frame.
      if(p.x> -6.75&&p.x<10.18&&p.y>8.71&&p.y<20.08&&p.z> -47.16&&p.z< -43.815){
        float grain=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
        if(grain<bendRail.z)discard;
      }
      if(p.y>14.598&&p.y<16.233&&p.z> -50.644&&p.x<4.88){
        float radius=length(max(vec2(-p.x-5.5,p.z+47.),vec2(0.)));
        if(abs(radius-3.33)<.238){
          float cut=bendRail.z*smoothstep(-50.644,-49.18,p.z)*(1.-smoothstep(3.62,4.88,p.x));
          float rank=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
          if(rank<cut)discard;
        }
      }
    }
    if(jamb.z>0.){
      vec2 xy=(gl_FragCoord.xy*sectionGate.xy-1.)*jamb.xy;
      vec3 p=cameraPosition+(vec3(xy,-1.)*mat3(viewMatrix))/gl_FragCoord.w;
      // The red leaf is seen edge-on at the exit. Open the transom
      // along with the near part of the jamb, down to its springing line.
      bool transom=p.y>5.083&&p.z> -53.321&&p.x< -13.84;
      if(p.z< -49.088&&(p.z> -51.72||transom)&&p.x> -16.116&&p.x< -13.19&&p.y>2.753&&p.y<7.18){
        float rank=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
        if(rank<(p.z< -49.391?jamb.z:jamb.w))discard;
      }
    }
    if(sectionGate.w<=.001)return;
    if(shopScale.z<-.001){
      // Keep the deck in the foreground of the arch. Only the overhang
      // on the valley side of the curved kerb crosses the lens here.
      vec2 xy=(gl_FragCoord.xy*sectionGate.xy-1.)*shopScale.xy;
      vec3 p=cameraPosition+(vec3(xy,-1.)*mat3(viewMatrix))/gl_FragCoord.w;
      float dx=clamp(p.x-4.69,0.,6.71);
      float side=-.816-.098*dx*dx+.62*smoothstep(1.44,3.32,p.y);
      float top=.014+.0255*dx*dx;
      if(p.y<=top||p.z>side||p.x<3.387)return;
      float travel=mix(0.,max(6.91,sectionEdge().x+2.64)+max(0.,p.y)*.62,-shopScale.z);
      if(1./gl_FragCoord.w<travel)discard;
      return;
    }
    if(shopScale.z>.001){
      vec2 xy=(gl_FragCoord.xy*sectionGate.xy-1.)*shopScale.xy;
      vec3 p=cameraPosition+(vec3(xy,-1.)*mat3(viewMatrix))/gl_FragCoord.w;
      // Preserve the complete sill below the rails, independent of the
      // cut above it. Only applies on the calendar-room threshold.
      float foot=2.+.75*smoothstep(44.62,50.,-p.z);
      if(apronGate>.99&&p.z> -49.32&&p.z< -44.63&&p.x> -11.3&&p.x< -8.34&&p.y>1.38&&p.y<=foot+.003)return;
      if(1./gl_FragCoord.w<sectionNear)discard;
      // On the downstream dolly the side of the signal box slips through
      // the near plane. Open the whole bay as one section while it is
      // still outside the view. The actual deck, wheels and cart stand
      // on the far side of x = -9.72. Free and walking lenses stay whole.
      if(cameraPosition.z< -24.5&&sectionNear>.143&&p.x> -9.72&&
        p.z< -37.414&&p.z> -41.38&&p.y>1.31&&p.y<6.82)discard;
      // Only the inner brass handrail, its lamp and ferrules. Keep both
      // rails, the stone curb and the distant line of lights in the shot.
      bool outer=abs(p.x+8.83)<.24&&p.z< -16.848;
      bool inside=abs(p.x+11.17)<.167&&p.z< -17.72;
      if((outer||inside)&&p.y>foot+.003&&p.y<foot+1.638&&p.z> -52.11){
        // Keep posts wholly behind the optical section until their bases
        // have left the far edge of the registered long-lens street view.
        float room=smoothstep(2.,9.,cameraPosition.x);
        float cut=shopScale.z*(1.-smoothstep(3.72+room*5.4,6.43+room*6.5,abs(p.z-shopScale.w)));
        float rank=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
        if(rank<cut)discard;
      }
      if(sectionGate.w<=.0101)return;
    }
    if(rollScale.x<0.){
      vec2 xy=(gl_FragCoord.xy*sectionGate.xy-1.)*abs(rollScale);
      vec3 p=cameraPosition+(vec3(xy,-1.)*mat3(viewMatrix))/gl_FragCoord.w;
      // A returning trolley reaches the curve about three metres before
      // the others. Limit the planar cut to the fascia outside that arc.
      if(p.y>16.047&&p.y<18.113&&p.x< -5.382&&p.z> -47.16){
        float r=length(vec2(min(0.,p.x+5.5),max(0.,p.z+47.)));
        if(r>3.176&&r<5.98)return;
      }
      if(p.z> -44.56&&p.z< -43.56){
        vec2 bend=max(vec2(p.x-14.495,abs(p.y-9.25)-2.),vec2(0.));
        float height=5.-length(bend);
        if(height>.017&&height<1.771&&p.x>6.52){
          // One continuous handrail just inside the return. Give the
          // post and both bars the same coverage as the crane pulls in.
          float cut=smoothstep(.012,.976,sectionGate.w);
          float rank=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
          if(rank<cut)discard;
          return;
        }
      }
    }
    if(rollScale.x>0.){
      // The right handrail is one continuous sweep. As the tracking lens
      // turns broadside, fade all of it together before the near surface
      // can cut through a post. The timber nosing and both rails stay solid.
      vec2 xy=(gl_FragCoord.xy*sectionGate.xy-1.)*rollScale;
      vec3 p=cameraPosition+(vec3(xy,-1.)*mat3(viewMatrix))/gl_FragCoord.w;
      if(abs(p.x+8.83)<.108&&p.z< -46.5){
        vec2 bend=max(vec2(-54.-p.z,abs(p.y-9.5)-1.75),vec2(0.));
        float height=5.-length(bend);
        if(height>.033&&height<1.06){
          float cut=smoothstep(.26,.59,sectionGate.w)*(1.-smoothstep(-47.3,-46.5,p.z));
          // Screen-stable coverage shared by the depth, colour and
          // deferred passes. The result also works without multisampling.
          float rank=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
          if(rank<cut)discard;
          return;
        }
      }
      // The entering and leaving rails curve away from the actors in
      // screen depth. Cut parallel to both quarter-circles, clear of the
      // ends of the sleepers. A depth interpolated from the cast cuts a
      // notch directly under the leading wheels when seen foreshortened.
      // The abutment changes its axis at the tangent. An infinite
      // cutting plane across x would also remove the whole next span.
      if(p.z> -47.14)return;
      if(cameraPosition.x> -8.61){
        if(p.x>mix(cameraPosition.x,-8.61,sectionGate.w))discard;
        return;
      }
    }
    if(1./gl_FragCoord.w<sectionEdge().x)discard;
  }
`
export const throughSection=source=>source.replace('void main(){',(source.includes('#define WALK_SECTION')?'':sectionGLSL)+'void main(){stageGate();')
