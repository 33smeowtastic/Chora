// A common physical finish for the small pieces around the E4 dial.
// The skylight, lantern, cabinet and plinth are fixed in the room's real
// frame: x towards the visitor, y to the right, z up from the floor.
import * as T from 'three'
import {wallAir,wallLight,burnish} from './air.mjs'
import {markJoinery} from './cover.mjs'

const vertex=`
invariant gl_Position;
in vec4 albedo;
in vec4 physical;
in vec4 sun;
out vec3 place,faceNormal,base;
out vec4 stock;
out float seat;
void main() {
  vec4 world=modelMatrix*vec4(position,1.);
  place=world.xyz;
  faceNormal=mat3(modelMatrix)*normal;
  base=pow(max(albedo.rgb,vec3(.0001)),vec3(2.2));
  stock=physical;
  seat=sun.r;
  gl_Position=projectionMatrix*viewMatrix*world;
}
`
const fragment=wallAir+`
precision highp sampler2DArray;
uniform sampler2DArray pieces;
uniform sampler2D toolPlate;
uniform float plateReady;
in vec3 place,faceNormal,base;
in vec4 stock;
in float seat;
out vec4 outPigment;
#define gl_FragColor outPigment

// A soft contact extension on the horizontal board directly below each
// housing. A ray past the shelf or outside this room cannot receive one.
float relayShade(vec3 q,vec3 n) {
  float a=1.;
  if(q.z<.07) {
    vec2 r=q.xy-vec2(-.845,.161);
    float sole=smoothstep(.466,.559,length(r));
    float disc=smoothstep(.47,.925,length(r-vec2(-.064,.019)));
    a*=mix(.19,1.,sole)*mix(.40,1.,disc);
    a*=.46+.54*smoothstep(-1.71,-1.41,q.x);
    a*=1.-.54*smoothstep(1.23,1.56,abs(q.y));
  }
  if(q.x< -1.40) {
    float span=abs(q.y-.161);
    float setback=span<.4521?sqrt(.82*.82-span*span):
      .81259-sqrt(max(.0,.154*.154-pow(max(.0,.537-span),2.)));
    float shelf=1.-smoothstep(-.111,.072,q.x+.845+setback);
    float throat=1.-smoothstep(.0,.115,abs(.91-q.z));
    a*=1.-.31*throat*shelf*(1.-smoothstep(1.,1.022,q.z));
    if(q.z>1.004 && q.z<1.043 && n.z>.49) {
      float tube=length(vec2(q.x+1.872,max(0.,span-.274)));
      vec2 shoe=max(vec2(0.),abs(vec2(q.x+1.872,span-.269))-vec2(.084,.030));
      float stamp=length(q.xy-vec2(-1.763,.626));
      vec2 paper=max(vec2(0.),abs(q.xy-vec2(-1.741,.866))-vec2(.104,.163));
      a*=mix(.30,1.,smoothstep(.001,.032,length(shoe)));
      a*=mix(.52,1.,smoothstep(.009,.155,tube));
      a*=mix(.63,1.,smoothstep(-2.003,-1.896,q.x));
      a*=mix(.42,1.,smoothstep(.054,.119,stamp));
      a*=mix(.43,1.,smoothstep(.0,.053,length(paper)));
    }
    float overhead=1.-smoothstep(-2.238,-1.90,q.x);
    if(q.z>1.043&&q.x< -1.97){
      float cell=fract((q.z-1.025)/.346);
      a*=.72+.28*smoothstep(.0,.26,min(cell,1.-cell));
    }
    a*=1.-overhead*.53*smoothstep(1.027,1.39,q.z);
  } else if(abs(q.y)>.59 && abs(q.y)<.75) {
    float along=q.y<0.?-.513:.594;
    vec2 dv=vec2(q.x-along,abs(q.z-1.011)-.1435);
    a*=mix(.53,1.,smoothstep(.043,.112,length(dv)));
  }
  return a;
}

// Roughness widens a window reflection. It is projected from the actual
// light well into the reflected ray, so the brass moves as the eye turns.
float relayPane(vec3 v,vec3 toward,vec2 size,float softness) {
  vec3 side=normalize(cross(toward,vec3(0.,0.,1.)));
  vec2 p=abs(vec2(dot(v,side),dot(v,cross(toward,side))));
  vec2 b=1.-smoothstep(.57*size,size+softness,p);
  return b.x*b.y*max(0.,dot(v,toward));
}
void main(){
  vec3 q=place-vec3(-13.361,8.998,-58.883),ray=cameraPosition-place;
  float d=max(.001,length(ray));
  vec3 eye=ray/d;
  vec3 n=normalize(faceNormal);
  if(dot(n,eye)<0.)n=-n;
  float edge=1.-max(0.,dot(eye,n));
  int id=int(floor(stock.w*255.+.5));
  bool wood=id==1;
  bool paper=id==12;
  float metal=stock.x,roughness=stock.y;
  float far=smoothstep(3.7,14.6,d);
  vec2 plane=abs(n.z)>.64?q.xy:(abs(n.x)>.61?q.yz:q.xz);
  vec2 uv=plane*(wood?vec2(.86,2.54):paper?vec2(5.8):vec2(4.6,8.7));
  if(wood && abs(n.z)<.64 && q.x> -1.39)uv=plane.yx*vec2(.88,3.35);
  if(wood && q.z<.01)uv+=vec2(.431,.137)*floor((q.y+1.60)/.285);
  float layer=wood?0.:paper?7.:5.;
  float sampleTone=dot(texture(pieces,vec3(uv,layer)).rgb,vec3(.29,.57,.14));
  float grain=clamp(sampleTone-.51,-.38,.38);
  float abrasions=grain*(1.-far);
  // Tangent-space slope from the same metre-grain as the city. Limit
  // distant variations to subdue shimmer on the thin metal ribs.
  vec3 dx=dFdx(q),dy=dFdy(q);
  vec3 sx=cross(dy,n),sy=cross(n,dx);
  float det=dot(dx,sx);
  vec3 slope=(dFdx(sampleTone)*sx+dFdy(sampleTone)*sy)*sign(det)/max(.0000004,abs(det));
  vec3 bump=slope*(wood?.00082:paper?.00025:.00039);
  n=normalize(n-(1.-far)*bump/(1.+length(bump)*4.8));
  vec3 tint=base*(1.+abrasions*(wood?.83:paper?.25:.26));
  // The parent desk is installed +90 degrees around the vertical. Match
  // its mill scale and projection in local metres, including the plinth.
  vec3 bench=vec3(q.y-.161,-q.x-.845,q.z+.0024)/.133-vec3(0.,0.,5.50797);
  vec2 cut=bench.xy+bench.z*vec2(.383,.635);
  vec4 coat=texture(toolPlate,cut*.84);
  float rubbed=plateReady*(1.-far)*float(id==10||id==11||id==6);
  vec2 tool=(coat.xy-.5)*rubbed;
  vec3 toolNormal=vec3(-tool.y,tool.x,.75*dot(tool,vec2(.42,.78)));
  n=normalize(n+.085*toolNormal);
  float buff=(coat.z-.5)*rubbed,fleck=coat.w*rubbed;
  tint*=max(.17,1.+buff*.62-fleck*.56);
  float rough=clamp(roughness-.127*abrasions+.15*far-.233*buff+.176*fleck,.122,.91);
  vec3 skyRay=normalize(vec3(-1.105,-.235,3.13)-q);
  vec3 wick=vec3(-1.526,-.181,2.78)-q;
  vec3 side=normalize(vec3(.14,1.327,2.08)-q);
  vec3 entrance=normalize(vec3(1.35,-.12,1.46)-q);
  float sky=max(0.,dot(skyRay,n));
  float door=max(0.,dot(entrance,n));
  float fire=max(0.,dot(normalize(wick),n))/(1.+.43*dot(wick,wick));
  vec3 light=vec3(.196,.184,.18)+vec3(.38,.452,.534)*sky+
    vec3(.75,.619,.444)*fire+vec3(.39,.32,.267)*door+
    vec3(.247,.146,.081)*max(.0,dot(side,n));
  vec3 r=reflect(-eye,n);
  vec3 ambient=mix(vec3(.059,.036,.024),vec3(.25,.264,.31),smoothstep(-.49,.76,r.z));
  float exponent=.078+rough*rough*.75;
  vec3 mirror=ambient;
  mirror+=vec3(1.37,1.40,1.49)*relayPane(r,skyRay,vec2(.286,.172),exponent);
  mirror+=vec3(.97,.85,.69)*relayPane(r,entrance,vec2(.176,.377),exponent);
  mirror+=vec3(1.41,.79,.38)*relayPane(r,normalize(wick),vec2(.102,.057),exponent);
  mirror+=vec3(.77,.45,.246)*relayPane(r,side,vec2(.081,.332),exponent);
  // Follow the same two long rectangular returns that reveal the rim of
  // the instrument. Their locations are in E4's measured local coordinates.
  float local=(1.-far)*float(!paper&&!wood);
  if(local>0.){
    vec3 turned=vec3(r.y,-r.x,r.z);
    float gloss=1./(1.+12.*rough*rough);
    float blur=.04+rough*rough*1.17;
    vec3 west=normalize(vec3(-6.7,-1.5,4.6)-bench);
    vec3 high=normalize(vec3(-4.1,6.6,5.3)-bench);
    vec3 halo=normalize(vec3(-1.78,3.34,11.2)-bench);
    vec3 sill=normalize(vec3(2.25,-4.5,7.9)-bench);
    vec3 returns=vec3(1.03,.90,.73)*relayPane(turned,west,vec2(.48,.108),blur)+
      vec3(.56,.78,.98)*relayPane(turned,high,vec2(.39,.073),blur)+
      vec3(.67,.73,.93)*relayPane(turned,halo,vec2(.39,.18),blur)+
      vec3(.92,.86,.80)*relayPane(turned,sill,vec2(.24,.127),blur);
    mirror+=local*(vec3(.105,.115,.133)+returns*(.44+.51*gloss));
    light+=vec3(.138,.164,.192)*local;
  }
  float near=1.-far;
  float grazing=pow(clamp(edge,0.,1.),4.);
  vec3 spec=mix(vec3(wood?.029:paper?.013:.041),tint,metal);
  spec=mix(spec,vec3(.39),grazing*(.42+.58*metal));
  vec3 result=tint*light*(1.-.776*metal)+
    spec*mirror*(1.-.71*rough)*(.66+.34*near);
  // Return from the curved watch crystal, bounded by its retaining lip.
  vec2 bezel=vec2(q.y+.812,q.z-.918);
  float crystal=(1.-smoothstep(.159,.169,length(bezel)))*smoothstep(-1.620,-1.613,q.x);
  if(q.x< -1.482 && crystal>0.){
    vec3 crown=normalize(vec3(1.,bezel*1.57));
    float reflection=relayPane(reflect(-eye,crown),entrance,vec2(.32,.215),.086);
    result+=vec3(.058,.067,.082)*crystal*reflection;
  }
  result*=relayShade(q,n)*mix(.31,1.03,seat);
  result*=mix(.87,1.12,relayWindow)*mix(1.,.84,relayGravity)*(.99-.14*far);
  // Gentle shoulder on polished bevels retains warm metal without clipping.
  float peak=max(max(result.r,result.g),result.b);
  result/=1.+max(.0,peak-.20)*.87;
  gl_FragColor=vec4(relayAir(result,eye,d),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`
export function joineryLight(world){
  if(!world.u?.pieces)return world.materials[0]
  const mat=new T.ShaderMaterial({
    name:'造物集 · 星盘室天窗与壁灯',
    uniforms:{pieces:world.u.pieces,...wallLight(world),...burnish(world)},
    vertexShader:vertex,fragmentShader:fragment,
    glslVersion:T.GLSL3,side:T.DoubleSide
  })
  return markJoinery(mat)
}
