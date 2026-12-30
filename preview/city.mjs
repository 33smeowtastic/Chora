import {takeStreet} from './district-load.mjs'
import {dryBark} from './shots/tree/growth.mjs'
import {markerGLSL} from './shots/fittings/markers.mjs'
import {bankGLSL} from './shots/works/air.mjs'
import {kilnGLSL} from './shots/works/kiln.mjs'
import {bayContact} from './shots/south/bay.mjs'
import {throughSection,sectionGLSL} from './section.mjs'
import {waterLight} from './waterlight.mjs'
import {enamelGLSL} from './enamel.mjs'
import {caseGlass} from './crown-glass.mjs'
import {reliefGLSL,reliefSet,reliefUniforms} from './relief.mjs'
import {mantleGLSL} from './mantle.mjs'
import * as T from 'three'
import {prepareStepOver} from './step-over.mjs'
import {localGLSL} from './radiance.mjs'
import {FIXED,shadowGLSL,contactGLSL,paintCostume} from './occlusion.mjs'
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js'
const V=T.Vector3,Q=T.Quaternion,UP=new V(0,1,0),base=new Q().setFromAxisAngle(new V(1,0,0),-Math.PI/2)
const mult=(n,f=1)=>Math.round(n*f)
const cap=(x,min=0,max=1)=>Math.max(min,Math.min(max,x))
export const vec=([x,y,z])=>new V(x,z,-y)
export const qcam=([w,x,y,z])=>base.clone().multiply(new Q(x,y,z,w)).normalize()
export const qbody=q=>qcam(q).multiply(base.clone().invert())
import {stallLightGLSL} from './stalls-light.mjs'
export const ease=x=>{x=cap(x);return x*x*(3-2*x)}
export const between=(x,a,b)=>ease((x-a)/(b-a))
const TAU=Math.PI*2
const vert=`
  in vec2 texel;
  in vec4 albedo;
  in vec4 physical;
  in vec4 sun;
  out vec3 wp;
  out vec3 wn;
  out vec4 kd;
  out vec4 study;
  out vec4 mr;
  out vec2 grain;
  void main() {
    mat4 basis=modelMatrix;
    #ifdef USE_INSTANCING
      basis=modelMatrix*instanceMatrix;
    #endif
    vec4 pos=basis*vec4(position,1.);
    wp=pos.xyz;
    wn=normalize(mat3(basis)*normal);
    kd=vec4(pow(max(albedo.rgb,vec3(.0001)),vec3(2.2)),albedo.w);
    study=sun;
    mr=physical;
    grain=texel/768.;
    #ifdef USE_INSTANCING
      grain+=fract(instanceMatrix[3].xz*vec2(.641,.833));
    #endif
    gl_Position=projectionMatrix*viewMatrix*pos;
  }`
export const frag=bayContact(`
  precision highp sampler2DArray;
  ${shadowGLSL}
  ${contactGLSL}
  ${localGLSL}
  ${mantleGLSL}
  ${reliefGLSL}
  in vec3 wp;
  in vec3 wn;
  in vec4 kd;
  in vec4 study;
  in vec4 mr;
  in vec2 grain;
  uniform sampler2DArray pieces;
  uniform float seconds;
  uniform vec3 footA,footB;
  uniform vec4 imprints[5];
  uniform vec3 restFeet[4];
  uniform float gravity;
  uniform vec4 hearth[15];
  ${stallLightGLSL}
  uniform vec3 lamp;
  out vec4 finalColour;
  #define gl_FragColor finalColour
  ${waterLight}
  ${sectionGLSL}
  ${enamelGLSL}
  float sq(float x){return x*x;}
  float spot(vec3 v,float range){return max(0.,1.-dot(v,v)*range);}
  float reflectedLamp(vec3 ray,vec3 at,float horizontal,float vertical){
    vec3 d=at-wp;
    float t=dot(ray.xz,d.xz)/max(.001,dot(ray.xz,ray.xz));
    vec3 delta=d-ray*t;
    float gap=dot(delta.xz,delta.xz)/sq(horizontal)+sq(delta.y/vertical);
    return smoothstep(.1,.65,t)*max(.124,1.-.008*t*t)*(.714*exp(-gap*1.76)+.298*exp(-gap*.092));
  }
  void kindle(vec4 source,vec3 n,vec3 reflected,float alpha2,inout float win,inout float hot){
      vec3 l=source.xyz-wp;
      float r=dot(l,l);
      if(r<28.571){
        vec3 ray=l*inversesqrt(r+.0003);
        float ndl=max(0.,dot(n,ray));
        float falloff=source.w*(1.-r*.035)/(1.+r);
        win+=falloff*(.226+ndl);
        float align=max(0.,dot(reflected,ray));
        float a=alpha2+.0075/(r+.31);
        hot+=falloff*min(10.,a/(.000035+sq(1.-align*(1.-a)))*.26)*smoothstep(.0,.29,ndl);
      }
  }
  #ifdef WINDOW_GLASS
    ${caseGlass}
  #endif
  void main(){
    vec3 n=normalize(wn);
    vec3 dv=cameraPosition-wp;
    float distanceToEye=length(dv);
    vec3 e=dv/max(.001,distanceToEye);
    if(dot(e,n)<0.)n=-n;
    vec3 direction=normalize(vec3(.610,.817,.450));
    vec3 colour=kd.rgb;
    float metal=mr.r,rough=mr.g,luminous=mr.b*3.925;
    int id=int(floor(mr.a*255.+.5));
    // Eight surveyed maps. Higher ids select a light well or a finish, never an out-of-range slice.
    float layer=id<=8 ? float(max(id-1,0)) : (id==10||id==15||id==20?5.:(id==21?3.:6.));
    vec2 pulp=abs(n.y)>.69?wp.xz:(abs(n.x)>.68?wp.zy:wp.xy);
    bool bearing=id==25||id==26;
    bool oak=id==25;
    float serial=mr.r;
    vec2 groundUV=grain;
    if(bearing){layer=oak?0.:2.;metal=0.;groundUV=boardGrain(grain,serial,oak);}
    if(id==22){groundUV=pulp*vec2(1.487,3.23);layer=7.;}
    if(id==33)layer=7.;
    // Fired mineral slip on the market piers and the observatory threshold.
    // Metric texture scale keeps the fine grains consistent on both axes.
    if(id==41)groundUV=pulp*5.67+vec2(.217,.093);
    vec3 scan=texture(pieces,vec3(groundUV,layer)).rgb;
    float luma=dot(scan,vec3(.28,.61,.11));
    vec3 dx=dFdx(wp),dy=dFdy(wp);
    vec3 db=cross(dy,n),da=cross(n,dx);
    float dd=dot(dx,db);
    // Relief follows the UV grain of each limb. Diffuse colour and growth
    // on the shadow side also share a single world-space source across forks.
    vec2 ux=dFdx(groundUV),uy=dFdy(groundUV);
    float scribe=1.;
    if(bearing){
      vec2 mineral=groundUV*vec2(.824,1.481)+vec2(.16,.624);
      vec3 patina=textureGrad(pieces,vec3(mineral,5.),ux*vec2(.824,1.481),uy*vec2(.824,1.481)).rgb;
      wear(colour,rough,scribe,grain,serial,oak,luma,scan,patina,n,wp);
    }
    float heightSignal=luma,cleft=0.,dew=0.;
    vec3 lichens=vec3(0.);
    // Exposed cambium facing the portico. The ridges of the eastern knee
    // are dry and fibrous, with softer tangential relief than the wet graft.
    float rootKnee=1.-smoothstep(2.107,5.414,length((wp-vec3(5.292,2.265,-5.247))*vec3(1.,.767,1.)));
    if(id==2){
      vec2 d=wp.xz*mat2(.056,.161,-.206,.158)+wp.y*vec2(.088,-.074);
      vec2 ddx=dx.xz*mat2(.056,.161,-.206,.158)+dx.y*vec2(.088,-.074);
      vec2 ddy=dy.xz*mat2(.056,.161,-.206,.158)+dy.y*vec2(.088,-.074);
      vec3 moss=textureGrad(pieces,vec3(d,4.),ddx,ddy).rgb;
      float damp=smoothstep(.012,.188,1.17*moss.g-moss.r+.124*(scan.g-scan.b));
      float growth=smoothstep(.734,1.343,damp+.713*(moss.g-.28)+.395*n.y);
      // Stretch lenticels along the fibres. The derivative keeps thin lines
      // below the sampling lattice from sparkling in the ascending view.
      vec2 q=grain+vec2(.126*(moss.r-.42),.054*(scan.g-.31));
      vec3 flakes=textureGrad(pieces,vec3(q*vec2(2.,1.)+vec2(.261,.537),1.),ux*vec2(2.,1.),uy*vec2(2.,1.)).rgb;
      float shell=dot(flakes,vec3(.27,.58,.15));
      float visible=1.-smoothstep(.0034,.0265,max(length(ux),length(uy)));
      cleft=(1.-smoothstep(.169,.369, .72*luma+.28*shell))*(.48+.52*visible);
      dew=growth*(.38+.62*visible);
      lichens=vec3(.203,.235,.114)*moss;
      heightSignal=(.65*luma+.35*shell-.147*cleft+.124*moss.g)*(.76+.24*visible);
      colour*=vec3(.918,1.027,.921)*clamp(1.112+(shell-.345)*mix(1.834,1.136,rootKnee)+
              (moss.r-.401)*mix(1.183,.719,rootKnee)-mix(.633,.362,rootKnee)*cleft,.303,1.602);
    }
    vec3 ridge=(db*dFdx(heightSignal)+da*dFdy(heightSignal))/(abs(dd)+.000001);
    if(id>0 && id<=8){
      float mean=(id==2?.29:(id==8?.4:(id==5?.35:(id==7?.65:(id==1?.421:.483)))));
      float relief=clamp(.48+(luma/mean-.6)*1.17,.354,1.68);
      if(id==1)relief=mix(.96,relief,.754);
      if(metal>.4)relief=mix(.8,relief,.41);
      colour*=relief*mix(vec3(1.),scan/max(.1,luma),.194);
      n=normalize(n-clamp(ridge*sign(dd)*(id==2?mix(.041,.022,rootKnee):(id==3?.019:.0058)),vec3(-.31),vec3(.31)));
      rough=clamp(rough+.192*(.59-luma),.092,.965);
    }
    if(id==41){
      float fines=clamp(luma-.552,-.22,.22);
      colour*=1.+.148*fines;
      rough=clamp(rough-.057*fines,.39,.78);
      n=normalize(n-clamp(ridge*sign(dd)*.000124,vec3(-.021),vec3(.021)));
      ${kilnGLSL}
    }
    if(id==33){
      // Burgundy lake over sealed boards. Wear follows the curved body,
      // in carriage coordinates, as the moving sun picks out the grain.
      vec2 hull=wp.xz+vec2(9.2,.23);
      float level=wp.y-lamp.y+2.393;
      float rub=abs(level-.185)+.011*sin(dot(hull,vec2(32.,-11.)));
      rub+=.019*(luma-.399);
      float polish=(1.-smoothstep(.019,.086,rub))*(.33+.67*smoothstep(.31,.57,luma));
      float fibres=clamp(1.+1.242*(luma-.4),.564,1.27);
      colour=colour*vec3(.884,.818,.848)*fibres+vec3(.058,.022,.005)*polish;
      rough=clamp(.337-.141*polish+.223*(.427-luma),.156,.461);
      n=normalize(n-clamp(ridge*sign(dd)*.0027,vec3(-.104),vec3(.104)));
    }
    if(id==2){
      float wet=smoothstep(23.71,31.72,wp.y)+.48*cleft;
      float splinter=smoothstep(.255,.594,heightSignal);
      vec3 ash=vec3(.163,.127,.088);
      // Oxidised outer plates, pale cambium at exposed ridges and blue-grey
      // lichen. A matte, dry fibre breaks all long specular streaks.
      float chalk=clamp((scan.r-.09)*.71+splinter*.34-.19*cleft,0.,.92);
      colour=mix(colour*vec3(.93,1.22,1.31),ash*mix(.485,1.00,splinter),chalk*.542);
      colour*=.76+splinter*.482-mix(.532,.291,rootKnee)*cleft;
      colour+=rootKnee*vec3(.008,.0083,.0079)*(.45+.61*cleft);
      colour=mix(colour,lichens*vec3(1.016,1.222,.88),.814*dew);
      metal=0.;
      rough=clamp(.87-.215*wet+.114*dew,.5,.959);
    }
    if(id==7){
      // The pumice finish is rubbed at hand height and broken at its base.
      float wall=smoothstep(13.6,14.13,-wp.x)*(1.-smoothstep(16.4,19.2,-wp.x));
      float foot=smoothstep(2.13,3.423,wp.y);
      float preserve=.36*wall*foot*(1.-smoothstep(8.,11.81,wp.y));
      colour=mix(colour,kd.rgb*vec3(1.026,1.047,1.01),preserve);
    }
    if(id==5){
      float mossLobe=clamp(.52+(scan.g-scan.r)*2.379,.0,1.);
      colour*=mix(vec3(.741,.792,.619),vec3(.694,.847,.589),mossLobe);
      colour*=mix(vec3(1.),vec3(.694,.897,1.102),rootKnee);
      rough=max(.789,rough);
    }
    float polished=0.;
    if(id==20){
      // Thin polished running band, darker rolled shoulders. Construct
      // the crosswise normal from the real UV gradient, including on the
      // upside-down section. The edge catches the light while walking.
      float edge=(grain.x*768./29.-1.);
      float x=abs(edge);
      vec3 tangent=(db*dFdx(grain.x)+da*dFdy(grain.x))*sign(dd);
      tangent/=max(.0000001,length(tangent));
      float crown=1.-smoothstep(.581,.788,x+.064*(luma-.5));
      float grainLoss=1.-smoothstep(.21,.59,luma);
      polished=crown*(.4+.6*smoothstep(.16,.763,scan.g));
      colour*=mix(vec3(.193,.134,.087),vec3(.991,.984,.949),crown)*(.949-.416*grainLoss);
      float chips=1.-smoothstep(.0,.193,abs(luma-.29));
      rough=mix(.46,.158,crown)+.135*chips;
      metal=mix(.847,.946,crown);
      n=normalize(n+tangent*edge*(.109+.462*smoothstep(.764,1.,x))-
        clamp(ridge*sign(dd)*(.0012-.001*crown),vec3(-.108),vec3(.108)));
    }
    if(id==21){
      float warp=fract(grain.x*132.);
      float weft=fract(grain.y*121.);
      float clarity=1.-smoothstep(.0013,.0044,max(fwidth(grain.x),fwidth(grain.y)));
      float thread=(abs(warp-.5)+abs(weft-.5)-.5)*clarity;
      float pale=smoothstep(.094,.348,luma);
      colour=colour*mix(vec3(.257,.458,.291),vec3(.918,1.673,.793),pale)*(1.+.33*thread);
      colour+=colour.r*vec3(.0,.062,.021);
      n=normalize(n-clamp(ridge*sign(dd)*.0024,vec3(-.143),vec3(.143)));
      rough=.813;
    }
    if(id==22){
      // Uncoated rag paper and the coarser canvas used below the top box.
      // Cross threads fade before their pitch falls below a pixel.
      bool cloth=mr.g>.817;
      bool vellum=mr.g>.706&&!cloth;
      vec2 w=pulp*(cloth?158.:406.);
      vec2 seen=1.-smoothstep(vec2(.14),vec2(.48),fwidth(w));
      vec2 ribs=cos(w*6.2831853)*seen;
      float fibre=clamp(1.+(luma-.423)*(cloth?.77:.502),.807,1.18);
      float flax=(cloth?.329:(vellum?.607:.421))*(1.+(ribs.x+ribs.y)*(cloth?.076:.028));
      bool cart=wp.z< -30.;
      float h=cart?(cloth?(wp.y<2.907?2.745:2.908):3.067):(vellum?2.703:2.473);
      float hem=(1.-smoothstep(.001,.028,abs(wp.y-h)))*(1.-abs(n.y));
      // A thin turned edge and the shallow depression under the load above.
      float nextH=cart?(cloth?(wp.y<2.907?2.904:3.065):3.233):(vellum?2.832:2.706);
      float pressed=(1.-smoothstep(.0,.018,abs(wp.y-nextH)))*(1.-abs(n.y));
      vec3 base=cloth?(wp.y<2.907?vec3(.791,.821,.812):vec3(1.02,.959,.91)):
        (vellum?vec3(1.,1.064,1.25):vec3(.908,.917,.955));
      colour*=base*flax*fibre*(1.-hem*.327+pressed*.096);
      rough=clamp(.85+.176*(.55-luma),.72,.98);
      n=normalize(n-clamp(ridge*sign(dd)*(cloth?.0013:.00061),vec3(-.078),vec3(.078)));
    }
    if(id==23){colour*=vec3(.169,.159,.127);rough=.875;}
    if(id==24){colour*=vec3(.675,.675,.758);rough=.86;}
    if(id==9){
      float h=fract(grain.y);
      float lampHeight=mix(.24,.49,smoothstep(.637,1.12,luminous));
      float room=exp(-sq((h-lampHeight)*3.91))*smoothstep(.01,.134,h)*(1.-smoothstep(.673,.974,h));
      colour*=mix(vec3(.067,.078,.088),vec3(1.686,1.972,2.455),room)*(.723+.449*luma);
    }
    if(id==10 || id==11 || id==12 || id==15){
      float oxidation=clamp((.556-luma)*2.1,0.,1.);
      float finishLoss=(id==10||id==15)?.523:(id==12?.172:.058);
      colour*=1.-finishLoss*oxidation;
      rough=clamp(rough+finishLoss*.286*oxidation,.046,.977);
      n=normalize(n-clamp(ridge*sign(dd)*(.00139*finishLoss),vec3(-.074),vec3(.074)));
    }
    if(id==14){colour*=vec3(.163,.107,.076);rough=.157;}
    if(id==15){colour*=vec3(.598,.503,.399);rough=max(.237,rough);}
    if(hasRelief>.5 && distanceToEye<24. && (bearing||(id>0&&id<=8)||id==10||id==12||id==20||id==22)){
      vec3 grainScan=textureGrad(relief,vec3(groundUV,layer),ux,uy).rgb;
      float nearMap=1.-smoothstep(8.3,23.9,distanceToEye);
      float strength=(id==20?.079:(id==2?.389:(id==10||id==6?.161:(id==22||id==12?.147:(bearing?.516:.408)))));
      n=fettle(n,dx,dy,ux,uy,grainScan.xy*2.-1.,strength*nearMap);
      float heightRough=(grainScan.b-.582)*(metal>.4?.348:.527);
      rough=clamp(rough+nearMap*heightRough,.093,.974);
    }
    float facing=clamp(dot(e,n),0.,1.);
    vec3 reflected=reflect(-e,n);
    // Air refracted through the swell, static shadow visibility from the Blender bake.
    float wave=sin(wp.x*.91+wp.z*1.374+seconds*.63)+.42*sin(wp.y*.84-wp.z*1.44+seconds*1.13);
    float beam=currents>.5?causticAt(wp,distanceToEye):(1.-smoothstep(.0,.194,abs(wave-.17)));
    float clear=weather(wp,normalize(wn)*sign(dot(e,wn)),smoothstep(.063,.94,study.g));
    float shadow=contour(wp);
    // The balcony faces both the lake and the shop windows. A silhouette
    // in front of the sun does not occult those two broad sources.
    float planks=smoothstep(10.4,12.,wp.x)*(1.-smoothstep(25.8,27.4,wp.x))
               *smoothstep(29.5,31.7,-wp.z)*(1.-smoothstep(41.6,44.,-wp.z))
               *(1.-smoothstep(1.94,2.55,abs(wp.y-.64)))*smoothstep(.44,.87,n.y);
    float spillVisibility=mix(shadow,1.,.64*planks);
    float key=max(0.,dot(direction,n))*clear*shadow;
    vec3 ambient=mix(vec3(.155,.089,.058),vec3(.424,.537,.653),clamp(.52+.48*n.y,0.,1.));
    vec3 pewter=mix(vec3(.115,.047,.061),vec3(.231,.215,.247),clamp(.51+.49*n.y,0.,1.));
    ambient=mix(ambient,pewter,gravity);
    vec3 sourceKey=mix(vec3(2.875,1.957,1.067),vec3(1.324,1.441,1.552),gravity);
    // Directional window in the water column between the clock and the wine house.
    vec2 windowPos=overhead(wp);
    float castBand=exp(-sq((windowPos.x-8.08)*.096)-sq((windowPos.y+24.29)*.078));
    float lowSky=1.-smoothstep(9.,21.,wp.y);
    float sideSun=1.-gravity;
    float shades=1.-.269*lowSky*sideSun;
    ambient*=mix(vec3(1.),vec3(.872,.797,.721),lowSky*sideSun);
    sourceKey*=mix(vec3(1.),vec3(1.27,1.111,1.045),sideSun);
    sourceKey*=.939+.552*sideSun*castBand;
    // The broken shadow of the crown, projected along the same light
    // field as the lake. Keep highlights on its smaller openings mobile.
    vec2 ptr=windowPos*vec2(.157,.194);
    float veilA=.336*sin(2.61*ptr.x+ptr.y+.87*sin(.531*ptr.y+.092*seconds));
    float penumbra=.566*cos(.88*ptr.x+1.17*ptr.y+.94*veilA)+veilA+.212*cos(3.873*ptr.y-.71*ptr.x+.074*seconds);
    float opening=mix(.237,1.,smoothstep(-.601,.592,penumbra));
    float slant=smoothstep(-2.7,6.21,wp.y)*(1.-.697*inversesqrt(1.+.47*wp.y*wp.y));
    float topFacing=smoothstep(.39,.892,n.y)*(1.-smoothstep(3.1,7.33,wp.y));
    sourceKey*=mix(vec3(1.),vec3(1.09,1.103,1.047)*mix(.682,1.449,opening)*(1.-.394*topFacing),sideSun);
    vec3 light=ambient*(.192+.769*study.x)+sourceKey*key*(.689+.683*beam);
    // Broad return from the bright break in the water, on the edges of
    // the skyline and the top faces actually exposed to the lake.
    float clearHead=(.182+.587*clear+.192*study.x)*study.x;
    vec3 across=normalize(vec3(.307,.845,-.526));
    float rimDay=clearHead*pow(max(0.,dot(n,across)),1.77)*sideSun;
    light+=vec3(1.167,.797,.286)*(.194+.906*slant)*rimDay*(.625+opening)*(1.-.696*topFacing);
    light+=vec3(.113,.158,.196)*study.x*gravity*(.54+.46*max(.0,-n.y));
    // Irradiance from the actual film rig. Two spectral bases use log
    // encoding, so the dimly lit eaves keep precision next to hot glass.
    vec2 supplement=exp2(3.*study.zw)-1.;
    vec3 art=vec3(1.,.686,.361)*supplement.x+vec3(.448,.766,.994)*supplement.y;
    float inArcade=smoothstep(12.,15.,-wp.x)*smoothstep(16.8,18.,-wp.z)*(1.-smoothstep(43.5,45.7,-wp.z));
    float energy=mix(.851,.468,inArcade);
    if(id==21)energy=.286;
    if(id==20)energy=.174;
    if(id==15||id==14)energy=.078;
    if(id==12||id==11||id==22||id==23||id==24)energy*=.377;
    light+=art*energy*(.957+.297*beam)*(.41+.59*spillVisibility);
    // A low orange return from the bottle-house stucco. Unlike the
    // direct highlight it can still reach the boards under the travellers.
    light+=vec3(.596,.314,.163)*planks*(1.-shadow)*(.48+.52*study.r)*sideSun;
    float win=0.,hot=0.;
    float alpha2=max(.00165,sq(sq(rough)));
    // Each lamp has compact support (sqrt(28.571) m). These three
    // five-lamp rooms have disjoint bounds along Z, including this margin.
    if(wp.z> -9. && wp.z<7.23 && wp.x> -5.81 && wp.x<12.11 && wp.y> -3.66 && wp.y<12.4){
      for(int i=10;i<15;i++)kindle(hearth[i],n,reflected,alpha2,win,hot);
    }else if(wp.z> -45.81 && wp.z< -14.39 && abs(wp.x+15.)<5.53 && abs(wp.y-4.2)<5.58){
      for(int i=0;i<5;i++)kindle(hearth[i],n,reflected,alpha2,win,hot);
    }else if(wp.z> -62.11 && wp.z< -46.51 && abs(wp.x+9.9)<7.99 && abs(wp.y-9.3)<10.67){
      for(int i=5;i<10;i++)kindle(hearth[i],n,reflected,alpha2,win,hot);
    }
    float lampReach=max(.0,1.-length(lamp-wp)/3.87);
    light+=vec3(1.56,.616,.123)*(win+.846*lampReach*lampReach);
    if(lampReach>.383){
      // The light travels with the three deep-set cabin lamps. Brass
      // catches two moving edges while dark wood retains broad modelling.
      vec3 cage=wp-lamp+vec3(.034,2.393,.024);
      float reach=(1.-smoothstep(1.64,2.14,length(cage.xz)))*smoothstep(.383,.55,lampReach);
      vec3 pool=vec3(0.);
      for(int j=0;j<3;j++){
        vec3 socket=(j==0?vec3(-1.131,2.082,-.428):j==1?vec3(-.780,2.082,.924):vec3(1.096,2.082,-.511));
        vec3 l=socket-cage;
        float d2=dot(l,l)+.00001;
        vec3 towards=l*inversesqrt(d2);
        float incidence=.167+.83*max(.0,dot(n,towards));
        float falloff=(1.-smoothstep(.56,2.03,d2))/(.162+d2);
        vec3 fire=vec3(.402,.184,.062)*falloff;
        pool+=fire*incidence;
        hot+=.177*reach*falloff*pow(max(.0,dot(towards,reflected)),18.+108.*(1.-rough));
      }
      light+=pool*reach*(.28+.72*study.r);
    }
    // Two lamps in the reading bay. The ceiling reflector shades the bark
    // above the lamp, the lower bulb skims the open book and the paper fan.
    vec3 cosset=wp-vec3(5.33,2.146,-5.241);
    float alcove=1.-smoothstep(.76,1.26,length(cosset));
    if(alcove>.001&&id!=2){
      for(int j=0;j<2;j++){
        vec3 bulb=(j==0?vec3(5.306,2.035,-5.337):vec3(5.501,2.398,-5.169))-wp;
        float radius=length(bulb);
        vec3 ray=bulb/max(.0001,radius);
        float spot=(1.-smoothstep(.142,.536,radius))*(j==0?.18:.394)/(.0196+radius*radius);
        spot*=(.215+.785*smoothstep(-.51,.13,ray.y))*(.971+.029*sin(4.77*seconds+.91*float(j)));
        light+=vec3(1.82,.872,.245)*spot*(.344+.656*max(.0,dot(n,ray)));
        hot+=min(.974,.119*spot)*pow(max(.0,dot(reflected,ray)),11.+69.*(1.-rough));
      }
    }
    // Light returned by the reading lamp, just outside the curved sill.
    // Its falloff follows the aperture cut into the bark in rootseat.py.
    if(alcove>0. && (id==2||id==1||metal>.23||id==5)){
      vec3 lampSide=vec3(5.267,1.966,-5.061)-wp;
      float aperture=1.-smoothstep(.12,.45,dot(cosset.xz,vec2(.76,-.65)));
      float pool=alcove*aperture*(.62+.38*study.r)*(.985+.015*sin(seconds*4.77));
      float returnRay=max(.0,dot(n,normalize(lampSide+vec3(.0001))));
      float distance2=dot(lampSide,lampSide);
      light+=vec3(1.417,.631,.157)*pool*(.14+.86*returnRay)*.261/(.166+distance2);
    }
    if(id==21)light*=vec3(.596,.524,.413);
    if(id==1){
      float wax=smoothstep(.296,.776,luma);
      light*=mix(vec3(.726,.694,.661),vec3(1.04,1.061,.989),wax);
    }
    // A shaded hatch, the booth opposite it and the brewer's sample table.
    float hatch=(1.-smoothstep(.747,1.271,abs(wp.z+40.4)))*(1.-smoothstep(.713,1.346,abs(wp.x+15.001)))*
             (1.-smoothstep(.366,.91,abs(wp.y-2.937)));
    light*=1.-hatch*.357;
    if(id==11)light*=1.-.174*hatch;
    if(id==12 && hatch>.21){
      // The cupboard's white linen is an unpolished, absorbent textile.
      vec2 thread=mat2(.094,.996,-.996,.094)*pulp;
      vec2 w=thread*vec2(254.,391.);
      vec2 threads=(1.-smoothstep(vec2(.127),vec2(.57),fwidth(w)))*cos(w*6.283185);
      float nep=texture(pieces,vec3(w*.0131,7.)).g;
      float values=(.956+.629*(nep-.54))*(1.+dot(threads,vec2(.113,.09)));
      colour*=mix(vec3(1.),vec3(.472,.492,.528)*clamp(values,.51,1.18),hatch);
      rough=.923;
    }
    light+=vec3(.241,.173,.129)*exp(-.455*sq(wp.x-23.84)-.477*sq(wp.z+43.4)-.92*sq(wp.y-.416));
    if(id==2){
      float hair=1.-smoothstep(.03,.719,facing);
      float bark=(.664+.618*study.r)*(.77+.396*smoothstep(.19,.733,n.y+.389));
      vec3 salt=mix(vec3(.142,.17,.217),vec3(.298,.276,.186),smoothstep(.13,.82,n.y));
      light+=salt*bark*(.779+.627*hair)*(1.-.51*cleft);
      light+=rootKnee*vec3(.161,.127,.096)*smoothstep(.13,.88,hair+.2*n.y);
      // The broken edge of skylight arrives from the open valley. Keep
      // the cambium dry and dark in the deep folds around the root window.
      float skylip=smoothstep(.14,.868,dot(n,vec3(-.637,.587,-.497)));
      float dapple=.344+.43*opening+.46*min(1.,beam);
      light+=vec3(1.21,.812,.344)*rootKnee*skylip*dapple*study.r*sideSun*
             (1.-.61*cleft)*(.273+.753*hair);
    }
    // In the alley the reflected sun is filtered by the tall fretwork.
    float alley=smoothstep(9.97,11.67,-wp.x)*smoothstep(13.27,17.32,-wp.z)*(1.-smoothstep(41.3,47.8,-wp.z));
    if(id==3||id==26)light*=1.-(id==26?.712:.659)*alley;
    if(bearing)light*=.824+.19*scribe;
    if(oak)light*=1.-(.279+.137*alley)*smoothstep(.347,.88,n.y)*smoothstep(.089,.553,key);
    float porchFill=alley*(1.-smoothstep(4.579,8.521,wp.y))*(.594+.511*max(0.,n.x));
    light+=vec3(.083,.118,.152)*porchFill*(1.-.766*key);
    // The planisphere's two blue lamps and the small oil lamps stand in
    // front of the masonry. The glass and the enamel receive separate pools.
    float underRoof=0.,glass=0.,chimney=0.,ceiling=0.;
    if(wp.z< -43. && abs(wp.x+10.)<12. && abs(wp.y-9.27)<22.5){
      vec3 room=vec3(abs(wp.x+10.),wp.y,-wp.z);
      underRoof=(1.-smoothstep(4.04,6.92,room.x))*smoothstep(45.3,48.71,room.z)*(1.-smoothstep(61.74,63.1,room.z))*
        (1.-smoothstep(14.2,19.,room.y))*smoothstep(-.3,1.6,room.y);
      vec3 cool=room-vec3(4.32,10.219,59.775);
      glass=exp(-.334*dot(cool,cool));
      vec3 lampPost=vec3(room.x-4.116,min(abs(room.y-4.986),abs(room.y-13.06)),min(abs(room.z-45.8),abs(room.z-58.51)));
      chimney=exp(-3.274*dot(lampPost,lampPost));
      // Sun and moon windows on the western gallery. The tall cabinet,
      // flanking piers and slide of the armillary face this same pocket.
      // The opening stops short of the folio desk and the floor below.
      float alcove=smoothstep(-17.48,-15.23,wp.x)*(1.-smoothstep(-12.95,-9.54,wp.x))
           *smoothstep(45.97,50.37,room.z)*(1.-smoothstep(59.64,62.41,room.z))
           *smoothstep(2.1,4.61,room.y)*(1.-smoothstep(15.04,17.31,room.y));
      light*=1.-underRoof*mix(.691,.413,metal)*(1.-.56*alcove);
      light+=mix(vec3(.228,.479,.977),vec3(.471,.552,.594),alcove)*glass*
                 (1.72+2.51*max(.0,dot(n,normalize(-cool+.0001))));
      if(alcove>.0){
        vec3 ray=vec3(-13.026,room.y<9.41?5.086:13.746,-56.796)-wp;
        float d2=dot(ray,ray);
        float incident=max(.0,dot(ray,n)*inversesqrt(d2+.019));
        vec3 high=vec3(-13.242,8.971,-52.607)-wp;
        float high2=dot(high,high);
        float arch=max(.0,dot(high,n)*inversesqrt(high2+.019));
        light+=alcove*(vec3(1.891,1.19,.583)*(.28+.72*incident)/(1.+.49*d2)
             +vec3(1.567,1.219,.808)*(.31+.69*arch)/(1.+.386*high2)
             +vec3(.104,.115,.128)*(.55+.45*n.x));
      }
      float capDist=length(lampPost);
      light+=vec3(6.036,2.133,.752)*chimney*(.188+.812*smoothstep(.234,.584,capDist));
      vec3 vault=room-vec3(0.,9.266,57.104);
      ceiling=exp(-.273*sq(vault.x)-.028*sq(vault.y)-.117*sq(vault.z));
      light+=vec3(1.081,.972,.811)*ceiling*(.394+.616*max(.0,n.z));
      }
    // Parallax office: position, height and aim of the gas mantles.
    if(wp.x< -15.97 && wp.x> -21.76 && -wp.z>46.9 && -wp.z<55.3 && wp.y<6.36){
      vec3 a=vec3(-19.594,4.377,-49.723)-wp;
      vec3 b=vec3(-18.19,5.107,-53.619)-wp;
      vec3 c=vec3(-18.16,5.378,-49.821)-wp;
      float d2=dot(a,a),z2=dot(b,b),f2=dot(c,c);
      vec3 ray=normalize(a+vec3(.0001));
      float mask=smoothstep(.081,.961,dot(-ray,normalize(vec3(.164,-.609,-.645))));
      float lampA=mask*(.13+max(0.,dot(ray,n)))*1.725/(.254+d2*1.38+d2*d2);
      float lampB=(.144+max(0.,dot(normalize(b),n)))*1.382/(.371+z2+.753*z2*z2);
      float lampC=(.117+max(0.,dot(normalize(c),n)))*2.931/(.351+f2+.38*f2*f2);
      light+=vec3(1.06,.506,.164)*(lampA+lampB+lampC)*(.473+.527*shadow);
      hot+=pow(max(0.,dot(ray,reflected)),22.)*(.17+mask)*.676/(.38+.71*d2);
      hot+=pow(max(0.,dot(normalize(b),reflected)),21.)*.673/(.61+.81*z2);
      light+=vec3(.116,.159,.209)*exp(-.39*sq(wp.z+52.861)-.261*sq(wp.x+18.82));
    }
    // Return light from the peacock dome strikes the underside of the
    // high walk. Leave the railhead and the prints of visitors in relief.
    if(gravity>.00001 && abs(wp.y-16.24)<2.94){
    float apron=max(exp(-.19*sq(wp.x+10.)-.019*sq(max(0.,abs(wp.z+50.)-6.))),
                    exp(-.221*sq(wp.z+42.5)-.064*sq(max(0.,abs(wp.x-3.)-12.))));
    float heel=exp(-.644*sq(wp.y-16.24))*apron;
    if(heel>.004 && (id==1||id==6||id==8||id==3||id==0||bearing)){
      float floorBeam=smoothstep(.11,.89,-n.y);
      light+=vec3(.356,.256,.25)*heel*(.317+.74*floorBeam)*(.617+.382*study.r)*gravity;
      light+=vec3(.147,.227,.338)*heel*gravity*(.617+.38*cos(.926*wp.z+.577*wp.x))*floorBeam;
    }
    }
    // Slotted light under the return truss. Seen from the facing wall,
    // rungs on the curve catch a thin silver line ahead of the travellers.
    // The reflection moves with the water, the joist shadows stay fixed.
    if(wp.z< -38. && wp.z> -48. && wp.x> -12. && wp.x<24.){
      float trough=exp(-.173*sq(wp.z+42.95))
        *smoothstep(-12.,-6.,wp.x)*(1.-smoothstep(20.2,24.,wp.x));
      float band=exp(-.34*sq(min(wp.y-16.127,0.))-.134*sq(max(0.,wp.y-16.127)));
      float curve=exp(-.225*sq(wp.x-19.475))*smoothstep(.15,4.,wp.y)*(1.-smoothstep(14.8,17.9,wp.y));
      float frame=trough*max(band,curve);
      float stepUp=wp.x-.86*wp.y+.46*wp.z;
      float ripple=cos(1.78*stepUp+.72*cos(wp.z-.29*seconds)+seconds*.415);
      float sunshaft=.176+.824*smoothstep(-.75,.96,cos(.867*stepUp+.205*ripple));
      vec3 cold=normalize(vec3(-.43,-.367,-.822));
      float incidence=max(0.,dot(cold,n));
      vec3 moon=vec3(.528,.674,.874)*(.434+1.481*sunshaft)*(.277+.954*incidence);
      float furnace=.65+.35*cos(wp.x*1.54+.867*wp.y);
      light+=frame*(moon+vec3(.81,.27,.115)*(.2+.54*max(.0,n.z))*furnace)*(.47+.53*study.r);
      hot+=frame*sunshaft*.533*pow(max(0.,dot(reflected,normalize(vec3(.57,-.546,-.62)))),18.);
    }
    // Spill from the three street windows over the quay. The pools are
    // broken up by the iron railing and the folded hem of the awning.
    if(wp.x>16. && wp.x<29. && wp.z> -40. && wp.z< -30. && abs(wp.y)<4.9){
      vec3 fromWindow=vec3(24.78,.291,-35.42)-wp;
      float first=exp(-.467*sq(wp.x-24.78)-.264*sq(wp.z+35.42)-.53*sq(wp.y-.291));
      float second=exp(-.27*sq(wp.x-21.67)-.534*sq(wp.z+33.66)-.314*sq(wp.y-.927));
      float gas=first+second*.769;
      float bar=.691+.309*smoothstep(-.81,-.15,sin(5.714*wp.x+4.67*wp.z+.46*wp.y));
      vec3 oil=vec3(1.863,.855,.348)*gas*bar;
      light+=oil*(.38+.855*max(.0,dot(n,normalize(fromWindow+.0001))))*(.57+.43*study.r);
      hot+=gas*bar*.318*pow(max(.0,dot(reflected,normalize(fromWindow+.0001))),22.);
    }
    vec4 wick=nearbyWicks(wp,n,seconds);
    if(wick.w>.0003){
      float directed=max(0.,dot(wick.xyz,n));
      float incidence=(.131+directed)*(.78+.22*study.r);
      float cellar=smoothstep(14.8,20.7,wp.x);
      float radiance=(.952-.164*cellar)*wick.w*(.46+.54*spillVisibility)/(1.+(.059+.044*cellar)*wick.w);
      light+=mix(vec3(1.,.529,.221),vec3(1.,.589,.287),cellar)*radiance*incidence;
      float shine=max(0.,dot(reflected,wick.xyz));
      hot+=min(1.83,radiance*1.38)*pow(min(1.,shine),12.+56.*(1.-rough))*directed;
    }
    vec3 H=normalize(e+direction);
    float micro=(1.-rough);
    float fresnel=pow(1.-facing,5.);
    float glare=pow(max(.0,dot(H,n)),12.+174.*micro*micro)*clear*shadow;
    glare*=mix(1.,.781+1.251*opening,sideSun);
    glare+=pow(max(.0,dot(reflected,across)),12.+128.*micro*micro)*clearHead*sideSun*(.144+.632*slant);
    vec3 f0=mix(vec3(id==14?.007:(id==11?.083:.036)),min(colour*1.21,vec3(.98)),metal);
    vec3 sky=mix(vec3(.124,.069,.036),vec3(.645,.845,1.),smoothstep(-.26,.94,reflected.y));
    sky=mix(sky,mix(vec3(.057,.037,.049),vec3(.431,.116,.144),smoothstep(-.26,.94,reflected.y)),gravity);
    float canopy=smoothstep(.557,.648,reflected.y+.136*sin(13.7*reflected.x+7.8*reflected.z));
    sky*=.65+.35*canopy;
    if(metal>.28 || rough<.336 || kd.a<.995){
      float glossiness=clamp(micro*1.22,.0,1.);
      vec3 surroundingsLight=surroundings(wp,reflected,sky,rough,distanceToEye);
      sky=mix(sky,surroundingsLight,.915*glossiness);
    }
    vec3 bounce=mix(f0,vec3(.935),fresnel)*(sky*(.416+micro*.629)+
                mix(vec3(2.744,1.92,1.04),vec3(1.751,1.764,1.93),gravity)*glare*(.36+micro)+vec3(1.,.584,.258)*(.154*win+hot*2.07));
    if(id==2){
      float inclination=abs(dot(e,normalize(wn)));
      float wet=smoothstep(27.91,32.,wp.y);
      vec3 barkF=mix(vec3(.019),vec3(.153+.076*wet),fresnel);
      bounce=barkF*(sky*(.208+.33*micro)+
        mix(vec3(1.21,.934,.733),vec3(.827,.875,1.49),gravity)*glare*(.153+micro)+
        vec3(.91,.678,.442)*(.064*win+hot*(.158+.731*wet)));
      bounce*=max(.091,.864-.671*cleft-.277*dew)*(.31+.65*smoothstep(.041,.65,inclination));
    }else if(id==5)bounce*=.386;
    // Only the two amber saps. Narrow incandescent lines need a lower
    // apparent radiance as they recede. Vary the thickness with position
    // on each limb so the brightest parts become beads instead of wires.
    if(id==0 && wp.y>3.04 && wp.y<32.5 &&
       ((abs(mr.b-.49412)<.0017 && abs(metal-.23137)<.0017)||
        (abs(mr.b-.20784)<.0017 && abs(metal-.30980)<.0017))){
      float streak=sin(dot(wp,vec3(3.281,2.943,3.044)))+.61*sin(dot(wp,vec3(5.169,-4.413,5.182)));
      float bead=smoothstep(-1.22,1.741,streak);
      float fall=1.-.47*smoothstep(4.23,18.49,distanceToEye);
      float deep=mix(.474,1.,smoothstep(.011,.815,study.r));
      luminous*=mix(1.,(.184+.525*bead)*fall*deep,smoothstep(3.04,5.63,wp.y));
      colour*=mix(vec3(1.),vec3(.943,.629,.348)*(.529+.435*bead),smoothstep(3.04,5.63,wp.y));
      bounce*=.419+.305*bead;
    }
    float foot=max(spot(wp-footA,mix(3.33,10.84,planks)),spot(wp-footB,mix(3.4,5.13,planks)));
    for(int j=0;j<4;++j)foot=max(foot,spot(wp-restFeet[j],3.41));
    float fade=(1.-mix(.764,.603,planks)*foot*foot)*mix(.635+.29*planks,1.,shadow);
    if(distanceToEye<42.){
      float imprint=0.;
      for(int j=0;j<5;j++){
        vec3 delta=wp-imprints[j].xyz;
        float d2=dot(delta,delta)*(j<2?63.:(j==4?6.24:23.61));
        if(d2<4.5){
          float dark=1./(1.+d2*(1.+.57*d2));
          imprint=max(imprint,dark*imprints[j].w);
        }
      }
      fade*=1.-.837*imprint*(1.-smoothstep(35.,42.,distanceToEye));
    }
    #ifdef NEAR_DEPTH
      vec3 orig=normalize(wn);
      float contact=joinShadow(dot(e,orig)<0.?-orig:orig,distanceToEye);
      fade*=contact;
    #endif
    if(id==14 && hatch>.18){
      float rim=1.-abs(n.y);
      float headlight=reflectedLamp(reflected,vec3(-15.013,4.439,-41.026),.212,.176);
      float skylight=exp(-sq((reflected.z-.185)*4.11))*smoothstep(.017,.631,reflected.y);
      bounce=mix(vec3(.0243),vec3(.447,.377,.33),fresnel)*
        (sky*.919+vec3(1.66,1.28,.805)*(2.185*headlight+.293*skylight+.941*hot+.133*rim));
      bounce+=vec3(.044,.015,.004)*(.798+.174*sin(27.1*wp.x-21.7*wp.z));
    }
    if(id==12 && hatch>.0)bounce*=1.-.726*hatch;
    if(bearing)bounce*=.857*scribe;
    vec3 shade=(colour*light*(1.-metal*.814)+bounce)*mix(.246,1.,study.r)*fade;
    float fuelPhase=dot(floor(wp*.621),vec3(2.818,6.11,1.896));
    float flame=.031*sin(seconds*4.167+fuelPhase)+.022*cos(seconds*7.88+wp.z*2.619);
    shade+=colour*luminous*luminous*(.889+flame);
    if(id==39){
      // A molten vertical convection cell inside the actual spun glass.
      // Phase is evaluated at the surface in street metres, never in UV
      // screen space. The warm centre falls to garnet near the wall.
      vec3 q=wp-vec3(26.7,11.12,-4.7);
      float angle=atan(q.z,q.x);
      float hot=1.-smoothstep(.01,1.11,abs(q.y));
      float wake=sin(4.*angle-4.8*q.y+2.79*seconds+.91*sin(3.*angle+q.y*2.5));
      float eddy=sin(7.*angle+5.4*q.y+.93*seconds+wake*1.08);
      float tongue=pow(clamp(.5+.29*wake+.21*eddy,0.,1.),2.);
      float furnace=hot*(.53+.46*tongue)*smoothstep(.0,.95,abs(dot(n,e)));
      vec3 heat=mix(vec3(.341,.024,.003),vec3(1.76,.273,.009),.16+.64*hot+.2*tongue);
      heat=mix(heat,vec3(2.56,1.03,.158),furnace);
      shade=shade*.155+heat*luminous*(.753+flame);
    }
    // Constrained local bounce reaches only the real brackets and bell.
    if(wp.x>24.51&&wp.x<28.89&&wp.z> -6.89&&wp.z< -2.51&&wp.y>8.1&&wp.y<13.13&&id!=39){
      vec3 vHeat=vec3(26.7,11.12,-4.7)-wp;
      vHeat.y*=.8;
      float reach=dot(vHeat,vHeat);
      float sideHeat=max(.0,dot(n,vHeat))*inversesqrt(max(reach,.005));
      float weight=(1.-smoothstep(.46,4.41,reach))*(.101+.66*sideHeat);
      shade+=vec3(1.24,.388,.081)*weight*(.074+colour)*(.94+.069*sin(seconds*2.79));
    }
    if(id==10)shade+=art*colour*.098*micro;
    if(id>=34 && id<=38){
      // Five physical telltales. They respond to the car itself, including
      // on a reversal or when the user pauses halfway through the transfer.
      float progress=max(.0,lamp.y-2.393)*(4./31.019);
      float bulb=1.-smoothstep(.286,.767,abs(progress-float(id-34)));
      float edge=.34+.66*smoothstep(.14,.851,facing);
      shade=shade*(.31+.383*edge)+colour*(.014+2.436*bulb)*edge;
    }
    // A chased brass tide chart sits below the orbits of the four planets.
    // The arcs are centred on the physical spindle, not on the camera.
    if(wp.z< -59.76 && wp.z> -61.61 && abs(wp.x+10.)<8.18 && abs(wp.y-10.219)<8.18){
      vec2 xy=wp.xy-vec2(-10.,10.219);
      float radius=length(xy);
      if(abs(wp.z+61.442)<.029 && radius<7.589 && n.z>.913){
        float angle=atan(xy.y,xy.x);
        float shift=.019*sin(7.21*xy.x)*cos(6.24*xy.y);
        float brush=texture(pieces,vec3(xy*.249,5.)).r;
        float dust=texture(pieces,vec3(xy*.446,2.)).g;
        vec3 ink=shade*vec3(.887,.318,.143)+vec3(.004,.007,.006);
        ink*=.69+.473*brush+.248*dust;
        float fleck=abs(fract(angle*22.91831+.5)-.5);
        float notch=(1.-smoothstep(.048,.111,fleck))*(1.-smoothstep(.052,.097,abs(fract(radius*.733)-.49)));
        float rr=length(xy-vec2(1.306,1.743));
        float curved=abs(rr-5.214);
        float grid=min(abs(fract((radius+.218)*.733)-.5),.718*curved);
        grid=min(grid,abs(fract(angle*1.9098593+.5)-.5)*radius*.56);
        float footprint=max(.0022,.339*distanceToEye*max(.00135,sectionGate.y));
        float line=1.-smoothstep(.003,.004+1.83*footprint,grid);
        vec3 brass=vec3(.325,.172,.052)*(.45+.913*brush)*(.623+.48*sin(1.894*angle+.81*radius+shift));
        float marks=min(.92,(line+.361*notch)*min(1.,.0064/footprint));
        float lustre=pow(max(.0,dot(e,normalize(vec3(.492,.041,.861)))),20.);
        ink+=vec3(.013,.038,.052)*lustre*(.65+.35*dust);
        shade=mix(ink,brass,marks);
      }
    }
    if(id>=28 && id<=31)shade=lacqueredGlobe(id,grain/12.,n,e,distanceToEye,shade);
    shade+=underRoof*vec3(.191,.388,.758)*glass*.136;
    if(id==20)shade+=vec3(.671,.62,.572)*ceiling*(.306+.667*micro)*(.034+1.203*polished);
    if(luminous>0.)shade+=vec3(.356,.173,.084)*luminous*chimney;
    if(id==21){
      float wear=texture(pieces,vec3(grain*2.127,5.)).g;
      shade*=clamp(.367+1.393*wear,.317,1.213)*(.791+.249*abs(n.y));
    }
    // Less sky under the boxed girders. Only a thin worn rim on each tooth
    // receives the full warm light from above.
    vec3 pier=abs(wp-vec3(4.88,17.46,-42.5));
    float chord=(1.-smoothstep(11.,12.66,pier.x))*(1.-smoothstep(2.49,3.99,pier.z))*
          (1.-smoothstep(2.06,3.94,pier.y));
    float shadowWall=1.-.438*chord*(1.-smoothstep(18.44,20.17,wp.y));
    if(luminous<.51)shade*=shadowWall;
    float distanceToKiln=length(wp.xz-vec2(24.782,-45.68));
    if(id==4 && distanceToKiln<6.34 && (wp.y>2.664||wp.y<-.902)){
      // Orange mineral render. The copper flue and the lower cellar have
      // separate coatings. Keep an unbroken dark red strip below each tile.
      float ochre=smoothstep(.368,.659,scan.r);
      vec3 stain=vec3(1.062,.965,.521)*(.763+.181*ochre);
      shade=shade*stain+vec3(.257,.056,.001)*shade.r*clamp(.26+.743*ochre,.0,.987);
    }
    if(id==11 && distanceToKiln<6.48 && wp.y>2.664 && colour.r>colour.g*2.95){
      // Amber slip is iron-rich beneath a clear glaze. The sharp reflection
      // remains white even when the broad brick shoulder faces the sun.
      vec3 sheen=min(shade,max(vec3(0.),bounce))*smoothstep(.116,.775,glare);
      vec3 tile=shade-sheen;
      shade=tile*vec3(.78,.473,.216)+vec3(.021,.012,.0)*tile.r+sheen;
    }
    if(id==20)shade*=(.728+.305*smoothstep(.09,.86,luma))*(.54+.758*polished);
    if(id==18){
      float transmit=.624+.341*abs(dot(direction,n));
      shade+=colour*transmit*(.227+1.697*smoothstep(26.21,30.85,wp.y))*(.851+.361*beam);
    }
    if(id==32){
      // In the two low boughs beside the rising car, follow the UVs of
      // the actual lobes. Each primary vein forks as it leaves the petiole.
      float t=clamp(grain.y,0.,1.);
      float seed=fract(kd.g*13.576);
      float blur=max(0.,log2(max(1.,distanceToEye*.346)));
      float freckle=textureLod(pieces,vec3(grain*vec2(.261,.182)+seed,4.),blur).g;
      float dust=textureLod(pieces,vec3(grain*.447+seed,5.),blur+.63).r;
      float pigment=clamp(freckle*.763+dust*.512,.0,1.);
      float curl=.257*(1.-t)*sin(6.742*grain.x+seed*3.57);
      float rib=grain.x*22.7765+curl;
      float footprint=length(vec2(dFdx(rib),dFdy(rib)));
      float fork=pow(abs(sin(2.*rib)),16.)*smoothstep(.169,.851,t)*
          (1.-smoothstep(.37,1.44,footprint));
      float vein=max(fork,pow(abs(sin(rib)),15.)*(1.-smoothstep(.527,2.23,footprint)));
      float margin=smoothstep(.863,.994,t+.083*(dust-.572));
      float thick=mix(.31,1.,smoothstep(.0,.623,t))*(.63+.521*pigment);
      vec3 flesh=colour*vec3(1.064,.901,.689)*(.55+.807*pigment);
      float against=abs(dot(direction,n));
      float lumen=(.842+.882*against)*(.721+.373*beam)*(.79+.21*study.r);
      vec3 warm=flesh*lumen*(.488+.669*thick);
      vec3 inner=shade/(vec3(1.)+.39*shade);
      shade=inner*(.422+.264*pigment)+warm;
      shade=mix(shade,vec3(.731,.283,.042)*(.32+.785*pigment),.293*margin);
      shade+=vec3(.319,.198,.052)*vein*(.417+.583*t);
    }
    if(id==19)shade=mix(shade,colour*vec3(3.1,3.948,4.651),.71);
    // Golden images of the next clockmaker's door lantern and reflected
    // rail lights. The glints move with the observer across the bowed glass.
    bool windowBay=id==16 && wp.x< -14.235 && wp.x> -15.61;
    float glassAlpha=kd.a;
    #ifdef WINDOW_GLASS
    if(glassAlpha<.995){
      float veil=id==13?.034:.067;
      float glimmer=min(1.,glare+hot*.295);
      glassAlpha=clamp(glassAlpha*.69+.51*fresnel+glimmer*.761,veil,.891);
      vec3 tint=mix(vec3(.504,.387,.281),colour,smoothstep(.089,.43,kd.a));
      shade=mix(sky,tint,clamp(.326+kd.a-.24*fresnel,0.,.865))*.436+
         vec3(.054,.024,.008)*win+vec3(1.92,1.232,.728)*glimmer;
      if(id==16||id==0) bendGlass(e,reflected,sky,glimmer,distanceToEye,id,shade,glassAlpha);
      if(windowBay && wp.z< -39.19 && wp.z> -41.41 && wp.y<5.354){
          float gleam=reflectedLamp(reflected,vec3(-15.102,4.437,-41.6976),.119,.177);
          // The raised sash consists of two overlapping leaves with two
          // interfaces per pane. Split its reflectance over the actual faces.
          float doubleSash=smoothstep(3.716,3.908,wp.y)*(1.-smoothstep(4.49,4.787,wp.y));
          float eta=(.023+.409*fresnel+.066*glimmer+.075*gleam)*(1.-.443*doubleSash);
          glassAlpha=clamp(eta,.008,.387);
          shade=mix(sky,min(sky,vec3(.894,.818,.767)),.757)+vec3(.289,.188,.134)*gleam;
      }else if(id==16 && wp.x>2.843 && wp.z> -6.24 && wp.z< -.81){
        // The reading bay has just one blown, uneven front pane.
        vec3 ray=normalize(reflected+vec3(.023*cos(8.7*wp.y+2.61*wp.x),
            .024*sin(8.31*wp.x+9.26*wp.z),.018*sin(5.231*wp.z+10.08*wp.y)));
        float lampImage=reflectedLamp(ray,vec3(1.032,2.637,-5.7),.144,.211);
        float glint=reflectedLamp(ray,vec3(2.773,1.949,-4.378),.076,.136);
        glassAlpha=clamp(.093+.486*fresnel+.149*glimmer+.223*lampImage+.511*glint,.064,.731);
        shade=.047+min(sky,vec3(1.042,.961,.878))*.646+
              vec3(1.251,.829,.476)*(lampImage+.53*glimmer+2.049*glint);
      }
      if(id==17){
        shade=sky*.465*mix(vec3(1.),tint,.527)+vec3(.977,.767,.531)*glimmer;
        glassAlpha=.134+.486*fresnel+.252*glimmer;
      }
    }
    #endif
    shade=lightStall(shade,wp,n,colour,luminous);
    float veil=.000021+.000088*smoothstep(36.,78.,distanceToEye);
    float haze=1.-exp(-mix(veil,.000165,gravity)*sq(max(0.,distanceToEye-6.5)));
    vec3 mist=mix(vec3(.057,.153,.181),vec3(.339,.64,.774),smoothstep(-.42,.13,-e.y));
    float canyonLight=smoothstep(19.,68.,distanceToEye)*(1.-smoothstep(.12,.38,-e.y));
    mist+=vec3(.176,.194,.179)*canyonLight;
    float horizon=smoothstep(24.,66.,distanceToEye)*(1.-smoothstep(.23,.83,abs(e.y)));
    mist+=vec3(.034,.126,.151)*horizon;
    mist=mix(mist,vec3(.956,.817,.544),.302*slant*opening);
    vec3 ferric=mix(vec3(.014,.009,.023),vec3(.184,.029,.046),smoothstep(-.23,.22,-e.y));
    ferric+=vec3(.027,.032,.049)*smoothstep(16.,59.,distanceToEye);
    ferric+=vec3(.063,.069,.084)*smoothstep(34.,83.,distanceToEye)*(1.-smoothstep(.08,.55,abs(e.y)));
    ferric+=vec3(.159,.166,.197)*pow(max(0.,dot(-e,direction)),4.56);
    // The remote escarpment breaks through several shallow layers of
    // suspended silt. In silhouette, preserve its dark stone and lit
    // ledges rather than driving the entire face to the colour of the fog.
    if((id==3||id==5)&&gravity>.001&&distanceToEye>38.){
      float rockAir=gravity*smoothstep(38.,65.,distanceToEye);
      float strata=wp.y-.146*wp.x+.098*wp.z;
      float eddy=sin(.451*wp.x+.732*wp.z+.19*strata)+.53*sin(.74*strata+.182*wp.z);
      float vein=cos(.916*strata+.68*eddy+.17*wp.x);
      float cold=smoothstep(.23,.92,n.y)*(.35+.65*study.x);
      float shoal=smoothstep(19.33,30.21,wp.y);
      float rose=smoothstep(-.118,.26,-e.y);
      vec3 iron=vec3(.041,.022,.038)+vec3(.092,.008,.016)*rose;
      vec3 air=mix(iron,vec3(.194,.078,.102),.32+.11*vein+.104*eddy);
      ferric=mix(ferric,air,rockAir*(.81+.16*shoal));
      shade+=rockAir*(.57+.22*eddy+.11*vein)*vec3(.112,.101,.128)*cold;
    }
    mist=mix(mist,ferric,gravity);
    #ifdef NEAR_DEPTH
      shade+=aerial(wp,e,distanceToEye,gravity);
    #endif
    float line=smoothstep(30.16,32.045,wp.y+.081*wave);
    float waterFog=.172*exp(-sq((cameraPosition.y-31.998)*3.86));
    vec3 caustic=mix(vec3(.297,.636,.644),vec3(.993,.787,.446),.748+.189*wave);
    float brassFrame=1.-smoothstep(4.,7.,length(wp.xz+vec2(45.2,23.63)));
    float climbing=brassFrame*smoothstep(26.,32.9,cameraPosition.y);
    vec3 lowMoon=shade*vec3(.209,.197,.244)+vec3(.0028,.0041,.0062);
    vec3 wetEdge=vec3(.282,.219,.11)*smoothstep(.68,.982,1.-abs(dot(e,n)))*(.22+.61*wave*wave);
    // The bark stays visible all the way to the moving meniscus. A broad
    // whitish fog line here used to outline the trunk like the end of a log.
    float bank=(1.-smoothstep(13.3,19.,length(wp.xz-vec2(6.,3.))))*smoothstep(27.,30.6,wp.y);
    float wet=smoothstep(29.4,32.18,wp.y+.26*wave);
    float fringe=1.-smoothstep(.04,.329,abs(wp.y-31.919+.139*wave-.142*beam));
    vec3 shine=mix(caustic,vec3(.33,.37,.478),gravity);
    shade=mix(shade,shade*(1.3+.16*beam)+caustic*(.114+.078*beam),line*(1.-brassFrame)*(1.-bank*.913));
    shade*=1.-.189*bank*wet;
    shade+=shine*bank*(.073*wet+.315*fringe)*smoothstep(.27,.95,beam+.128*wave);
    shade=mix(shade,lowMoon+wetEdge,climbing);
    waterFog*=1.-.907*brassFrame;
    // Prussian shadows under the wet, upward looking windshield.
    float inWell=(1.-smoothstep(3.1,4.8,length(cameraPosition.xz+vec2(45.2,23.63))));
    float capillary=inWell*smoothstep(27.37,31.71,cameraPosition.y)*(1.-brassFrame);
    mist=mix(mist,mist*vec3(.081,.167,.191),capillary);
    shade=mix(shade,shade*vec3(.236,.397,.401),capillary);
    float spraybank=smoothstep(17.,58.,distanceToEye)*capillary*exp(-sq((e.y-.013+.014*wave)*12.4));
    shade=mix(shade,vec3(.076,.148,.177)*(.965+.118*wave),.27*spraybank);
    mist=mix(mist,vec3(.077,.167,.201)*(.983+.082*wave),.83*spraybank);
    if(id==2){
      float shoulders=smoothstep(6.4,21.,wp.y)*(1.-smoothstep(9.3,18.4,length(wp.xz-vec2(5.,9.))));
      float sunEdge=smoothstep(.31,.83,1.-abs(dot(n,e)));
      float raking=clamp(.78*n.y+.637*n.x-.231*n.z+.263,0.,1.);
      float flute=smoothstep(.39,.77,study.r+.113*wave+.074*sunEdge);
      float scattered=pow(max(0.,.454+.37*wave+.256*flute),2.61);
      shade+=shoulders*(.183+.982*sunEdge)*scattered*
             (vec3(.359,.126,.036)*raking+vec3(.192,.115,.039)*flute);
      float nearWater=smoothstep(29.91,32.931,wp.y+.32*wave);
      float inside=1.-smoothstep(3.4,6.565,length(wp.xz-vec2(4.89,9.119)));
      shade=mix(shade,shade*vec3(.422,.562,.773)+vec3(.029,.056,.076),nearWater*inside);
    }
    // Cross section of built foundations. Only exposed inner faces of the
    // cut support can receive end grain. An open passage stays transparent.
    if(sectionGate.w>.001){
      vec2 section=sectionEdge();
      float dep=-(viewMatrix*vec4(wp,1.)).z;
      float under=smoothstep(.052,.266,section.y)*smoothstep(.437,.949,sectionGate.w);
      float endFace=1.-smoothstep(-.301,.034,dot(e,normalize(wn)));
      float reach=1.-smoothstep(.718,1.65,dep-section.x);
      vec3 slice=mix(cameraPosition,wp,section.x/max(.01,dep));
      vec2 edge=vec2(dot(slice.xz,vec2(.891,-.714)),slice.y);
      bool wood=id==1||oak;
      vec2 span=wood?vec2(.637,2.443):vec2(.94,.971);
      vec3 grainEnd=textureLod(pieces,vec3(edge*span,wood?0.:2.),max(.16,log2(max(1.,dep*.19)))).rgb;
      vec3 pigment=wood?vec3(.109,.059,.031):vec3(.066,.051,.037);
      vec3 exposed=(pigment+.114*kd.rgb)*(.251+grainEnd)*(.953-.369*smoothstep(.055,.826,section.y));
      float rim=under*reach;
      shade=mix(shade,exposed,rim*(.48+.52*endFace));
      shade*=1.-under*(.258+.135*reach);
    }
    ${markerGLSL}
    ${bankGLSL}
    gl_FragColor=vec4(mix(mix(shade,mist,haze*.96),vec3(.266,.575,.563),waterFog),glassAlpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`)

export async function maps(names){
  const size=512,area=size*size*4
  const data=new Uint8Array(area*names.length)
  await Promise.all(names.map(async (name,i)=>{
    const response=await fetch('./scans/'+name+'.jpg')
    if(!response.ok)throw Error('缺少表面纹理 '+name)
    const img=await createImageBitmap(await response.blob(),{imageOrientation:'flipY'})
    const box=document.createElement('canvas')
    box.width=box.height=size
    const ctx=box.getContext('2d',{willReadFrequently:true})
    ctx.drawImage(img,0,0,size,size)
    data.set(ctx.getImageData(0,0,size,size).data,i*area)
    img.close()
  }))
  const tex=new T.DataArrayTexture(data,size,size,names.length)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.anisotropy=2
  tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
}
function readMesh(tile,city){
  const {desc,position,nrm,uv,properties,lighting,ix}=tile
  const mesh=new T.BufferGeometry()
  const a=T.BufferAttribute
  mesh.setAttribute('position',new a(position,3))
  mesh.setAttribute('normal',new a(nrm,3,true))
  mesh.setAttribute('texel',new a(uv,2,false))
  const physical=new T.InterleavedBuffer(properties,8)
  mesh.setAttribute('albedo',new T.InterleavedBufferAttribute(physical,4,0,true))
  mesh.setAttribute('physical',new T.InterleavedBufferAttribute(physical,4,4,true))
  mesh.setAttribute('sun',new a(lighting,4,true))
  mesh.setIndex(new a(ix,1))
  mesh.boundingSphere=new T.Sphere(new V(...desc.center),Math.hypot(...desc.extent))
  const obj=new T.Mesh(mesh,city.materials[+desc.glass])
  obj.name=desc.name
  const m=desc.motion
  obj.position.fromArray(m.pivot)
  if((m.kind==='wall'||m.kind==='ripple')&&!desc.glass)obj.layers.enable(FIXED)
  if(m.kind!=='wall')city.moving.push({obj,m,start:obj.position.clone(),axis:m.axis?new V(...m.axis).normalize():UP})
  // Wall pivots are authored once. Keep world transforms live while
  // avoiding a fresh local matrix composition for every exposure.
  if(m.kind==='wall'){obj.updateMatrix();obj.matrixAutoUpdate=false}
  city.lower.add(obj)
  obj.userData.dynamic=m.kind!=='wall'
  city.returnLight?.add(obj,tile.silhouette)
  city.sectors.register(obj,tile)
}
export async function streets(city,progress,onStream){
  const {manifest,bind,release}=takeStreet(city.quality)
  const m=await manifest
  const uniforms=city.u
  uniforms.galleryGlow??={value:0}
  uniforms.stallGlow??={value:new T.Vector4(0,0,0,0)}
  Object.assign(uniforms,reliefUniforms())
  const texture=maps(m.atlas).then(t=>uniforms.pieces.value=t)
  uniforms.hearth.value=[
    [-15.07,4.208,-19.79,2.55],[-15.047,4.316,-24.93,2.388],[-14.98,4.17,-30.1,2.28],[-15.12,4.12,-35.39,2.47],[-15.06,4.06,-40.4,2.141],
    [-7.365,4.13,-51.92,4.97],[-12.415,4.32,-52.31,4.116],
    [-7.667,10.277,-56.649,1.392],[-12.375,10.32,-56.66,1.574],
    [-10.32,14.416,-55.882,1.093],
    [3.5,2.1,1.52,2.62],[6.7,2.06,1.51,2.849],[-.39,1.76,1.27,2.12],[3.874,2.31,-3.6,1.53],[4.027,6.933,1.821,3.441]
  ].map(p=>new T.Vector4(...p))
  city.materials=[false,true].map(glass=>new T.ShaderMaterial({uniforms,vertexShader:vert,fragmentShader:throughSection(dryBark(frag)),
    defines:glass?{WINDOW_GLASS:1}:{},glslVersion:T.GLSL3,side:T.DoubleSide,transparent:glass,depthWrite:!glass,forceSinglePass:true}))
  city.startSurfaces?.()
  let n=0,startedFinishes=false
  const read=new Promise((resolve,reject)=>{
    bind(v=>{
      if(v.type==='mesh'){
        m.triangles+=(v.tile.ix.length-v.tile.desc.indices)/3
        m.verts+=v.tile.position.length/3-v.tile.desc.n
        readMesh(v.tile,city)
      }
      if(v.type==='district'){
        n+=v.bytes
        progress(n/m.bytes)
        if(!startedFinishes&&n>=.42*m.bytes&&!globalThis.__bakingRadiance){
          // These are required immediately after the street. Let the browser
          // queue their compressed responses at low priority. Do not decode
          // additional districts concurrently on memory-constrained phones.
          startedFinishes=true
          for(const path of ['geometry/mantle.bin.gz','shutters.glb','curios/vitrines.bin.gz',
            'shots/landing/station.bin.gz','shots/landing/notices.bin.gz']){
            const hint=document.createElement('link')
            hint.rel='preload'
            hint.as='fetch'
            hint.crossOrigin='anonymous'
            hint.fetchPriority='low'
            hint.href='./'+path
            document.head.appendChild(hint)
          }
        }
      }
      if(v.type==='ready'){release();resolve()}
      if(v.type==='error'){release();reject(Error(v.message))}
    })
    // Hide audio device setup behind the independent district decompressor.
    if(onStream)setTimeout(onStream,36)
  })
  // Decode the normal maps behind the district worker. Wait for the small
  // colour atlas first so the two canvas readbacks never compete.
  city.enamelReady=()=>city.enamel??=reliefSet(m.atlas,city.renderer,uniforms).catch(()=>false)
  await Promise.all([texture.then(()=>{if(city.quality!=='light')city.enamelReady()}),read])
  return m
}
export async function readJSON(url){
  const r=await fetch(url)
  if(!r.ok)throw Error(url+' '+r.status)
  return r.json()
}
export async function actor(city,key){
  const {scene,animations}=await new GLTFLoader().loadAsync('/assets/actors/'+key+'.glb')
  const stepOver=prepareStepOver(scene,key)
  const mixer=new T.AnimationMixer(scene)
  const [walk,idle]=['walk','idle'].map(n=>mixer.clipAction(animations.find(c=>c.name===n)).play())
  const rig=new T.Group()
  rig.add(scene);city.lower.add(rig)
  paintCostume(scene,city.u)
  const foot=key==='woman'?city.u.footA:city.u.footB
  return (p,q,d,speed,clock,shown=true,crossing)=>{
    rig.visible=shown
    if(!shown){foot.value.set(300.,300.,300.);return}
    foot.value.copy(p)
    rig.position.copy(p)
    rig.quaternion.copy(q)
    let cycle=d/(key==='woman'?.94:1.048)
    walk.time=(cycle-Math.floor(cycle))*walk.getClip().duration
    idle.time=clock%idle.getClip().duration
    const t=ease(Math.abs(speed)/.62)
    walk.weight=t
    idle.weight=1-t
    mixer.update(0)
    stepOver(p,q,crossing,d,speed)
  }
}
