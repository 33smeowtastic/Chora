// Local lighting in the fixed workshop frame. Window, lamp and table centres
// match the mechanical room in atelier/house.py. All calculations are in
// scene-linear RGB before normal exposure, fog and depth of field.
export const light=`
varying vec3 shopXYZ;
varying vec2 shopFibre;
#if defined(AT_WOOD) || defined(AT_FELT)
  varying vec4 board;
#endif
uniform float atelierFocus,atelierTick;
uniform vec2 bootLeft,bootRight;

float shopHash(vec2 s){
  vec3 p=fract(s.xyx*vec3(.15317,.111,.1973));
  p+=dot(p,p.yzx+19.19);
  return fract((p.x+p.y)*p.z);
}
float fibres(vec2 v){
  vec2 i=floor(v), r=fract(v);
  r=r*r*(3.-2.*r);
  return mix(mix(shopHash(i),shopHash(i+vec2(1.,0.)),r.x),
             mix(shopHash(i+vec2(0.,1.)),shopHash(i+1.),r.x),r.y);
}

// Integrate a finite bulb by moving the specular sample towards the
// reflected ray and widening it by the bulb's apparent solid angle.
// Neither side of a cabinet changes source at the centre of the room.
vec3 shopBulb(vec3 ray,vec3 n,vec3 r,vec3 tint,float radius,float rr,float m,vec3 alb){
  float d2=dot(ray,ray);
  float len=inversesqrt(max(.0001,d2));
  vec3 l=ray*len;
  float lam=max(0.,dot(l,n));
  float beam=.19+.81*smoothstep(-.15,.63,l.z);
  float disk=min(.83,radius*len);
  float spread=.009+rr*rr*rr*.525+disk*disk*.61;
  float delta=max(.0,1.-dot(l,r));
  float film=spread/(spread+delta);
  vec3 f=mix(vec3(.036),alb,m);
  vec3 diffuse=alb*mix(.62,.113,m)*(.115+.885*lam);
  vec3 gloss=f*film*film*(.65+.72/(.27+rr))*smoothstep(-.14,.3,lam);
  return tint*(diffuse+gloss)*beam/(.49+d2);
}

// A finite, recessed strip of window, sampled in the direction of reflection.
// Unlike a cubemap highlight, the light moves from stile to stile with the eye.
float shopWindow(vec3 p,vec3 r,float rough){
  float travel=(5.317-p.y)/max(.012,r.y);
  vec2 q=p.xz+r.xz*travel;
  vec2 uv=vec2(abs(q.x)-1.717,q.y-2.056);
  float edge=.031+max(.0,travel)*rough*rough*.45;
  vec2 d=abs(uv)-vec2(.278,.475);
  vec2 k=1.-smoothstep(vec2(-edge),vec2(edge),d);
  float gate=smoothstep(.02,.41,r.y)*smoothstep(-.03,.35,travel);
  return k.x*k.y*gate/(1.+edge*2.24);
}

// Signed distance from the surveyed toes. Separate pads stay separate even
// in the low inspection view (the settings panel is an open two-leg bridge).
float shopSole(vec2 v,vec2 extent){
  vec2 outside=abs(v)-extent;
  return length(max(vec2(0.),outside))+min(max(outside.x,outside.y),0.);
}
float shopContact(vec3 p,vec3 n){
  float h=p.z-.861;
  float shade=1.;
  if(abs(h)<.17){
    vec2 lower=vec2(p.y-1.664,-p.x-1.858);
    vec2 rear=vec2(p.y-3.611,-p.x-1.858);
    vec2 cat=vec2(p.y-3.699,p.x-1.858);
    vec2 ctrl=vec2(abs(p.y-1.894)-.583,p.x-1.858);
    float intro=shopSole(lower,vec2(.476,.288));
    float binaryCase=shopSole(rear,vec2(.654,.263));
    float dial=shopSole(p.xy-vec2(.0,5.131),vec2(.736,.211));
    float pet=min(length(cat+vec2(0.,.029))-.357,length(vec2(abs(cat.x)-.465,cat.y-.139))-.067);
    float pads=length(vec2(ctrl.x,abs(ctrl.y)-.193))-.036;
    float body=shopSole(ctrl,vec2(.045,.229))+.015;
    float edges=min(min(min(intro,binaryCase),min(pet,dial)),min(pads,body));
    float dist=max(0.,edges);
    float contact=.61*exp(-dist*148.)+.44*exp(-dist*21.);
    float footShade=.79*min(1.,contact)*(1.-smoothstep(.0,.016,abs(h)));
    float hovering=max(.0,-n.z)+.37*exp(-max(.0,p.z-.88)*21.);
    float footShadow=min(.71,hovering*.64)*(1.-smoothstep(.0,.087,abs(h)));
    shade*=1.-mix(footShadow,footShade,smoothstep(.11,.88,n.z));
    // The open case can cast a low soft shadow but never a solid black block.
    float device=exp(-max(.0,abs(p.x-1.858)-.012)*12.)*(1.-smoothstep(.49,.591,abs(p.y-1.894)));
    shade*=1.-.25*device*smoothstep(.77,.96,n.z);
  }
  // The two side rows are directions, not independent camera zones.
  vec2 posts=vec2(abs(p.x)-2.165,p.y);
  float behind=min(abs(p.y-(p.x<0.?1.664:1.894)),abs(p.y-(p.x<0.?3.611:3.699)));
  if(abs(p.x)>1.1){
    float back=1.-smoothstep(.01,.067,abs(posts.x));
    float edge=1.-smoothstep(-.05,.15,abs(behind-.65));
    float table=exp(-abs(p.z-.881)*12.);
    shade*=1.-.34*back*max(edge,table);
    // Recess behind a drawer pull and at the lower edge of the counter.
    float front=abs(abs(p.x)-1.507);
    float lip=exp(-abs(p.z-.772)*18.)*(1.-smoothstep(.0,.125,front));
    shade*=1.-lip*.54;
  }
  float corner=1.-.39*(1.-smoothstep(.0,.263,p.z));
  float soffit=1.-.42*(1.-smoothstep(.61,.828,p.z))*
      max(smoothstep(1.27,1.46,abs(p.x)),smoothstep(4.47,4.76,p.y));
  float jamb=1.-.32*smoothstep(2.02,2.324,abs(p.x));
  float rib=1.-.23*smoothstep(5.08,5.365,p.y);
  return shade*corner*soffit*jamb*rib;
}

// The radiance of the first surface reached along the reflected ray. The
// bounds are the actual room, so a band sweeps a turned part as we walk.
// This is evaluated on polished cut faces and on metal, never on UI artwork.
vec3 shopReturn(vec3 p,vec3 r,float rr){
  vec3 signRay=mix(vec3(-1.),vec3(1.),step(vec3(0.),r));
  vec3 wall=mix(vec3(-2.28,.011,.0),vec3(2.28,5.313,2.81),step(vec3(0.),r));
  vec3 d=(wall-p)/(signRay*max(abs(r),vec3(.001)));
  float t=max(.0,min(d.x,min(d.y,d.z)));
  vec3 q=p+t*r;
  float b=.015+rr*rr*(.13+t*.61);
  float timber=.43+.32*smoothstep(-.45,.68,r.z);
  vec3 s=vec3(.076,.045,.025)*timber;
  vec3 moon=vec3(.68,.85,1.);
  vec3 gold=vec3(1.,.72,.45);
  float ceiling=smoothstep(1.87,2.80,q.z);
  float room=smoothstep(.52,2.4,q.z)*(1.-smoothstep(2.39,2.84,q.z));
  float nearDoor=1.-smoothstep(.11,.55,q.y);
  float back=smoothstep(4.81,5.29,q.y);
  float side=smoothstep(1.72,2.27,abs(q.x));
  float over=1.-smoothstep(.19,.48+b,abs(abs(q.x)-.91));
  float aisle=1.-smoothstep(.02,.16+b,min(abs(q.y-2.655),abs(q.y-4.402)));
  float mullion=min(abs(abs(q.x)-1.717),.82);
  float window=1.-smoothstep(.151,.351+b,mullion);
  float sideLamp=min(abs(q.y-(q.x<0.?1.664:1.894)),abs(q.y-(q.x<0.?3.611:3.699)));
  float aperture=1.-smoothstep(.069,.18+b,sideLamp);
  float crease=1.-smoothstep(.017,.089+b,abs(sideLamp-.598));
  float glazed=1.-smoothstep(.15,.8,abs(q.z-1.72));
  float overhead=1.-smoothstep(.031,.213+b,abs(q.z-2.093));
  float lower=1.-smoothstep(.027,.124+b,abs(q.z-.869));
  float glass=1.-smoothstep(.72,1.08+b,abs(q.x+1.027));
  float sill=1.-smoothstep(.018,.097+b,abs(q.x+.041));
  s+=ceiling*(.19*moon*over+gold*.97*aisle*(.31+.69*over));
  s+=side*(gold*(.91*overhead+.26*lower)*(.11+.89*aperture)+.35*room*crease*moon);
  s+=back*(window*(1.47*room*.93+.055)*moon+gold*.37*overhead);
  s+=nearDoor*(.73*glass*moon+.41*gold*sill)*glazed;
  // A faint narrow highlight from the angled reading lamps, filtered by
  // the surface roughness. Their bounce is brightest in the upper half.
  float skirt=1.-smoothstep(.007,.029+.18*rr,abs(r.z-.46+.17*r.x));
  float shelf=1.-smoothstep(.012,.07+.31*rr,abs(r.z+.34-.08*r.y));
  s+=.46*skirt*gold+.078*shelf*moon;
  return s/(1.+.75*rr);
}

vec3 polishedGlass(vec3 p,vec3 r,float tick){
  vec2 uv=vec2((abs(p.x)-1.717)/.193,(p.z-1.23)/.236);
  vec2 pane=floor(uv+.5);
  vec2 local=uv-pane;
  vec2 d=abs(local);
  vec2 rim=smoothstep(vec2(.25),vec2(.46),d);
  float glass=1.-.33*max(rim.x,rim.y);
  float depth=sin(2.07*uv.x-.73*uv.y+.22*tick)+sin(2.53*uv.y+.87*uv.x+.33*tick);
  vec2 rays=uv+vec2(.23,.08)*depth+vec2(.12,-.023)*tick;
  float arc=abs(sin(1.45*rays.x+.81*rays.y+sin(rays.y*.55)));
  float ripple=1.-smoothstep(.02,.46,arc);
  float haze=shopHash(pane+vec2(2.,17.))*.081;
  float film=.042+.12*rim.y+.083*rim.x-.111*rim.x*rim.y;
  float stroke=smoothstep(.21,.86,sin(3.1*local.x+2.3*local.y+1.37*r.y+1.8*r.x));
  float m=clamp(.39+.16*(p.z-1.22)+.038*depth+haze+.065*ripple,.19,.83);
  return mix(vec3(.044,.104,.162),vec3(.57,.85,.94),m*m)*glass+
         vec3(.78,.872,.95)*film*(.33+.57*stroke);
}
`

export const interior=`
{
  vec3 p=vec3(-shopXYZ.z-36.425,-shopXYZ.x-15.55,shopXYZ.y-2.275);
  vec3 wn=normalize(normal*mat3(viewMatrix));
  vec3 n=vec3(-wn.z,-wn.x,wn.y);
  vec3 evec=normalize(cameraPosition-shopXYZ);
  vec3 v=vec3(-evec.z,-evec.x,evec.y);
  vec3 alb=diffuseColor.rgb;
  float rr=roughnessFactor;
  float met=metalnessFactor;
  #if defined(AT_WOOD) || defined(AT_FELT)
    // One direction follows the saw, the other runs across this face.
    // Width and distance both live on the mesh, independent of framing.
    vec2 extent=board.xy+board.zw;
    vec2 edgeDist=min(board.xy,board.zw);
    vec2 footprint=max(fwidth(board.xy),vec2(.00018));
    float inRoom=smoothstep(.56,1.11,p.y)*smoothstep(.09,.211,p.z);
    float joinery=inRoom*smoothstep(.005,.026,min(extent.x,extent.y));
    vec2 radius=min(extent*.21,vec2(.0048));
    vec2 w=.5*footprint+.00015;
    vec2 eased=(1.-smoothstep(radius*.14-w,radius+w,edgeDist))*min(vec2(1.),radius/(w*1.3));
    float lip=joinery*max(eased.x,eased.y);
    vec2 du=dFdx(board.xy),dv=dFdy(board.xy);
    vec3 dx=dFdx(p),dy=dFdy(p);
    float det=du.x*dv.y-du.y*dv.x;
    vec2 outward=sign(board.xy-board.zw)*eased;
    vec3 axis=(dx*dv.y-dy*du.y)*outward.x+(dy*du.x-dx*dv.x)*outward.y;
    vec3 roll=joinery*axis*sign(det)/max(.000000001,abs(det));
    n=normalize(n+roll*.69);
  #endif
  float nv=clamp(dot(n,v),0.,1.);
  float grazing=pow(1.-nv,3.);
  vec2 fineUV=vec2(p.x+p.y*.553,p.z+p.y*.712);
  #ifdef AT_WOOD
    float along=shopFibre.x;
    float seedOffset=along-board.x;
    float across=board.y+.31*seedOffset;
    float coarse=fibres(vec2(along*1.35,across*16.5));
    float wave=across+.0038*sin(along*4.1+seedOffset)+.009*(coarse-.5);
    float annulus=fibres(vec2(along*1.95,wave*58.));
    float pores=fibres(vec2(along*15.8+annulus,wave*302.));
    float lines=1.-smoothstep(.0027,.014,footprint.y);
    float veryFine=1.-smoothstep(.0011,.005,footprint.y);
    float figure=.28*(coarse-.5)+(.348*(annulus-.5)-.048*cos(58.*annulus))*lines;
    figure+=.217*(pores-.5)*veryFine;
    float insideRough=clamp(rr+.036-.182*lip+.12*(.5-annulus)*lines,.29,.669);
    float insideTint=1.+figure*joinery+.072*lip;
    if(inRoom<1.){
      vec2 knot=shopFibre*vec2(1.67,24.);
      float line=fibres(knot);
      float oldPore=fibres(knot*4.6+vec2(0.,1.8*line));
      float timber=.75+.51*line-.057*cos(line*49.+oldPore*2.63)+.17*(oldPore-.5);
      insideRough=mix(clamp(rr+.063+.115*(.52-oldPore),.44,.73),insideRough,inRoom);
      insideTint=mix(timber,insideTint,inRoom);
    }
    rr=insideRough;
    alb*=insideTint;
  #endif
  #ifdef AT_METAL
    float brushed=fibres(fineUV*vec2(14.1,97.5));
    float lint=fibres(fineUV*vec2(92.,13.6));
    float finish=mix(brushed,lint,abs(n.z));
    rr=clamp(rr+.007+.082*(finish-.5),.233,.482);
    alb*=.932+.135*finish;
    #ifdef AT_BOW
      // Four concentric profiles and their straight legs. The black
      // reredos, daylight screens and dial face are other glTF slots.
      vec2 course=vec2(p.x,max(.0,p.z-1.865));
      float rad=length(course);
      float gate=float(rad>.845 && rad<1.064 && p.z>.645 && p.y>5.189 && p.y<5.404);
      // Avoid crossbars and the adjacent water pipes even within this
      // batch. The nearest 9 mm strips are exposed polished returns.
      float run=p.z<1.865?1.865-p.z:atan(course.y,max(.001,abs(course.x)));
      float cutback=min(min(abs(rad-1.061),abs(rad-.935)),min(abs(rad-.871),abs(rad-.846)));
      cutback=min(cutback,min(abs(rad-.921),abs(rad-.895)));
      float px=max(fwidth(rad),.0006);
      float lip=(1.-smoothstep(.001,.004+.48*px,cutback))*(1.-smoothstep(.007,.019,px));
      float cut=fibres(vec2(run*9.2,rad*111.7));
      float boot=1.-smoothstep(.01,.081,abs(p.z-.855));
      float stud=1.-smoothstep(.927,.939,rad);
      float reveal=1.-smoothstep(.004,.021,abs(rad-.927));
      float satin=gate*(1.-.79*lip);
      rr=mix(rr,.426+.071*stud+.094*(.5-cut),satin);
      alb*=1.+gate*(.201*(cut-.5)-.22*reveal-.17*boot);
      vec3 across=vec3(course.x,0.,course.y)/max(rad,.001);
      float crown=rad>.927?.998:rad>.88?.908:.8585;
      vec3 curve=across*clamp((rad-crown)/.016,-1.,1.);
      // Convex polished shoulders capture thin moving window reflections
      // while the broad centre stays satin. No camera-position fade.
      n=normalize(n+curve*gate*(.028+.223*lip)*max(.0,-n.y));
    #endif
  #endif
  #ifdef AT_FELT
    // The nap changes lobe with the direction of the last brush pass.
    // The finest fibres fade first, leaving a longer, quieter layer.
    float runner=1.-smoothstep(.01,.021,abs(p.z-.8605));
    float fibresNear=1.-smoothstep(.0018,.0061,max(footprint.x,footprint.y));
    float broadNap=fibres(board.xy*vec2(12.,32.));
    float crossing=fibres(board.xy*vec2(69.,117.)+broadNap);
    float pile=fibresNear*(fibres(board.xy*vec2(286.,329.))-.5);
    float weave=.146*(broadNap-.5)+.179*(crossing-.5)+.29*pile;
    alb*=1.+weave;
    rr=clamp(.81+.14*(crossing-.5),.73,.93);
  #endif
  rr=clamp(rr,.16,.94);
  vec3 r=reflect(-v,n);
  vec3 warm=vec3(1.,.676,.402);
  vec3 cool=vec3(.557,.794,.99);
  vec3 lit=shopBulb(vec3(0.,2.655,2.435)-p,n,r,warm*1.53,.243,rr,met,alb);
  lit+=shopBulb(vec3(0.,4.402,2.435)-p,n,r,warm*1.51,.243,rr,met,alb);
  lit+=shopBulb(vec3(-1.,.233,1.773)-p,n,r,cool*1.84,.68,rr,met,alb);
  lit+=shopBulb(vec3(1.081,-.421,2.117)-p,n,r,vec3(1.,.822,.615)*1.94,.7,rr,met,alb);
  vec3 left=vec3(-1.619,1.668,1.928)-p;
  vec3 right=vec3(1.619,1.89,1.928)-p;
  lit+=shopBulb(left,n,r,warm*.859,.163,rr,met,alb);
  lit+=shopBulb(right,n,r,warm*.859,.163,rr,met,alb);
  lit+=shopBulb(left+vec3(0.,1.947,0.),n,r,warm*.86,.163,rr,met,alb);
  lit+=shopBulb(right+vec3(0.,1.805,0.),n,r,warm*.86,.163,rr,met,alb);

  float sky=0.;
  for(int side=-1;side<=1;side+=2){
    vec3 ray=vec3(1.717*float(side),5.288,2.02)-p;
    vec3 l=normalize(ray);
    float intoRoom=smoothstep(-.007,.475,ray.y);
    float falloff=intoRoom/(1.3+.41*dot(ray,ray));
    sky+=falloff*(.275+.725*max(.0,dot(n,l)));
  }
  // Broad reflected bands of the glass, brass valances and the ceiling.
  float broad=shopWindow(p,r,rr);
  float ceiling=smoothstep(.21,.96,r.z);
  float door=smoothstep(.32,.96,-r.y)*(1.-.44*abs(r.x));
  vec3 bounce=mix(vec3(.039,.037,.044),vec3(.205,.21,.218),.5+.5*n.z);
  bounce+=vec3(.042,.027,.017)*(1.-abs(n.z))+.025;
  vec3 roomRef=cool*(.13*ceiling+.717*broad+.29*door)+warm*.041;
  lit+=alb*bounce*(.84-.35*met)+roomRef*mix(vec3(.037),alb,met);
  sky*=.977+.023*sin(1.71*p.x+.89*p.y+atelierTick*.77);
  lit+=cool*sky*(alb*1.48+.029+grazing*.061);
  lit+=grazing*(.058+.128*met)*mix(cool,warm,smoothstep(-.3,.7,r.z));
  lit+=outgoingLight*.194;
  #ifdef AT_FELT
    float rail=min(edgeDist.x,edgeDist.y);
    float pressed=1.-smoothstep(.002,.024,rail);
    float nap=pow(max(.0,dot(v,normalize(vec3(.436,.697,.55)))),3.);
    float lightPath=abs(dot(r.xy,normalize(vec2(.22,.963))));
    float blueSky=.31+.69*smoothstep(.81,5.34,p.y);
    float warmEdge=1.-smoothstep(.01,.322,abs(board.y-.087));
    float diagonal=.5+.5*dot(v,normalize(vec3(.47,-.733,.4)));
    float soft=.49+.51*diagonal;
    vec3 down=vec3(.012,.012,.013)*(.452+.548*soft);
    down+=vec3(.008,.012,.016)*blueSky*(.37+.63*lightPath);
    down+=vec3(.014,.008,.003)*warmEdge*(.46+.54*nap);
    vec3 cloth=(lit*.509+down+alb*.087)*(1.+1.246*weave);
    cloth*=1.-.42*pressed;
    lit=mix(lit,cloth,runner);
  #endif
  #ifdef AT_WOOD
    // Warm sill and cool window run over polished edges, disappearing
    // smoothly as the angle closes. Broad faces remain satin finished.
    vec3 buff=shopReturn(p,r,.23);
    float edgeGloss=(.012+.042*lip+.016*grazing)*joinery;
    vec3 wax=mix(vec3(.741,.453,.271),vec3(.511,.71,.824),smoothstep(-.03,.72,r.y));
    lit*=1.+.46*figure*joinery;
    lit+=edgeGloss*buff+.014*lip*wax;
    lit+=.0033*joinery*(.25+.75*max(.0,n.z))*wax;
    lit*=1.-.14*joinery*(1.-smoothstep(.009,.024,min(edgeDist.x,edgeDist.y)))*(1.-lip);
  #endif
  #ifdef AT_METAL
    vec3 studio=shopReturn(p,r,rr);
    vec3 f=mix(vec3(.045),alb,met);
    lit*=.663;
    lit+=studio*(.59*f+.052*met+.083*grazing);
    float vertical=1.-smoothstep(.11,.65,abs(n.z));
    float shaft=vertical*smoothstep(.34,1.36,p.y)*smoothstep(.23,.74,p.z);
    float glassLine=1.-smoothstep(.017,.173,abs(r.x+.31*r.z));
    lit+=shaft*glassLine*(.104*f+.012)*mix(cool,warm,smoothstep(-.28,.67,r.z));
    #ifdef AT_BOW
      float sweep=.5+.5*dot(across,normalize(vec3(.38,0.,1.)));
      vec3 buff=mix(cool,warm,.18+.78*sweep);
      vec3 low=(.031+.064*sweep)*f+.008*buff;
      vec3 highlight=lit/(1.+.93*lit);
      vec3 floss=lip*(.126+.083*sweep)*(f+.059)*buff;
      lit=mix(lit,highlight*(.624+.209*lip)+low+floss,gate);
    #endif
  #endif
  #ifdef AT_GLAZE
    lit=lit*.78+.046*shopReturn(p,r,rr);
    float enamel=(1.-smoothstep(.081,.131,abs(p.z-.961)))*smoothstep(.61,.91,n.z);
    lit+=enamel*(.014*cool*smoothstep(.25,.73,r.y)+.005*warm*max(.0,r.z));
  #endif
  lit*=shopContact(p,n);
  lit+=.783*totalEmissiveRadiance;
  #ifdef AT_DIAL
    // Only the installed dial at the rear of the room. Other white
    // ceramic parts and the small street-facing dial share the same
    // source materials. Keep the command glyphs and coloured artwork.
    float station=smoothstep(4.46,4.69,p.y)*(1.-smoothstep(.78,1.,abs(p.x)));
    // A monotonic knee preserves stroke contrast at subpixel sizes.
    float white=max(.119,min(alb.r,min(alb.g,alb.b)));
    float slope=.333+.139*smoothstep(1.21,2.32,p.z)+.079*grazing;
    float gain=slope+(1.-slope)*.119/white;
    lit*=mix(1.,gain,station);
  #endif
  #ifdef AT_WINDOW
    lit=polishedGlass(p,r,atelierTick);
  #endif
  float sole=min(length((shopXYZ.xz-bootLeft)*vec2(1.,.71)),length((shopXYZ.xz-bootRight)*vec2(1.,.71)));
  float ivory=(1.-smoothstep(.004,.034,abs(p.z-1.063)))*smoothstep(.56,.91,n.z);
  float diffuseFoot=.51*exp(-sole*sole*91.)+.443*exp(-sole*sole*734.);
  lit*=1.-ivory*diffuseFoot;
  vec2 overheadGap=vec2(p.x,min(abs(p.y-2.655),abs(p.y-4.402)));
  float fixture=1.-smoothstep(.185,.38,length(overheadGap));
  lit*=1.-.46*fixture*smoothstep(2.32,2.56,p.z);
  vec3 street=outgoingLight*.672+alb*vec3(.43,.309,.171)+lit*.152+totalEmissiveRadiance*.24;
  outgoingLight=mix(street,lit,smoothstep(-.46,.645,p.y))*mix(.35,1.,atelierFocus);
}
#include <opaque_fragment>
`
