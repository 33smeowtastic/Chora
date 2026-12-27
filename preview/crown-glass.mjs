/** Curved lights of the window cases. Coordinates are taken from the
 * actual sills, mullions, lamp shades, handrails and the opposite tower.
 * Each case sees its own capture, regardless of which way we approach it. */
export const caseGlass=`
  float distanceToLead(float angle,int bay){
    if(bay==1){
      return min(min(angle,3.14159265-angle),min(abs(angle-.723),min(abs(angle-1.821),abs(angle-2.449))));
    }
    if(bay==2){
      // The armillary sits behind a wider centre light than its neighbours.
      float end=min(angle,3.14159265-angle);
      return min(end,min(abs(end-.62831853),abs(end-1.116)));
    }
    float stepAngle=3.14159265/(bay==3?7.:5.);
    return abs(fract(angle/stepAngle+.5)-.5)*stepAngle;
  }
  vec3 windowImage(vec3 ray,vec3 eyeOfGlass,float capture,vec3 sky,float lod){
    if(lit<.5)return sky;
    // Correct for the distance from the centre of the light probe.
    // Low rays meet the paving. High rays clear the farther copper rail.
    float t=mix(14.,min(14.,max(.244,wp.y-2.)/max(.01,-ray.y)),smoothstep(.0,.22,-ray.y));
    vec3 d=normalize(wp-eyeOfGlass+t*ray);
    vec2 uv=vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.318309886+.5);
    vec3 c=textureLod(wells,vec3(uv,capture),lod).rgb;
    return (exp2(c*5.735)-1.)*.125;
  }
  void bendGlass(vec3 e,vec3 lensRay,vec3 sky,float glimmer,float dist,int id,
                 inout vec3 shade,inout float alpha){
    if(wp.y<2.68||wp.y>5.322||wp.z> -16.739||wp.z< -45.226||wp.x> -14.345||wp.x< -21.956||dist>33.)return;
    vec2 origin,front=vec2(1.,0.);
    vec3 centre,lampCentre;
    int bay;
    float R,cap;
    if(wp.x< -16.34){
      bool south=wp.z> -27.;
      bay=south?23:24;
      origin=south?vec2(-20.8168,-17.91):vec2(-17.7911,-44.09);
      front=vec2(0.,south?1.:-1.);
      R=1.124;cap=south?.52:.54;
      centre=south?vec3(-20.8168,3.56,-16.51):vec3(-17.7911,3.56,-45.51);
      lampCentre=south?vec3(-18.6348,4.437,-17.552):vec3(-19.8996,4.437,-44.448);
    }else{
      float y=-wp.z;
      bay=y<22.29?0:y<27.57?1:y<32.78?2:3;
      R=bay==0?1.0945:bay==1?.98505:bay==2?1.08455:1.00495;
      cap=bay==0?.62:bay==1?.47:bay==2?.52:.38;
      float z=bay==0?-19.6545:bay==1?-25.01965:bay==2?-30.12315:-35.45035;
      origin=vec2(-15.46,z);
      centre=vec3(bay==0?-13.88:bay==1?-13.91:bay==2?-13.892:-13.9,
                  bay==0?3.48:bay==1?3.43:bay==2?3.63:3.46,z);
      lampCentre=vec3(-15.102,4.437,bay==0?-21.168:bay==1?-26.2214:bay==2?-31.4344:-36.6536);
    }
    vec2 q=wp.xz-origin;
    float radial=length(q)/R;
    float height=wp.y,top=4.65+.978*cap;
    bool shoulder=id==0 && kd.a>.21 && height>4.557 && height<top+.004 &&
                  radial>.698&&radial<.999;
    if(dot(q,front)<-.004||(!shoulder&&(id!=16||abs(radial-.99)>.011||height>4.592)))return;
    vec2 axis=q/(radial*R);
    float angle=acos(clamp(dot(axis,vec2(-front.y,front.x)),-1.,1.));
    float upright=distanceToLead(angle,bay)*R;
    float high=abs(height-4.588)-.063;
    float raised=height-(bay==1?.127:0.);
    float band=min(abs(raised-3.27)-.018,abs(raised-4.024)-.0195);
    if(bay==2)band=min(abs(height-2.936)-.018,abs(height-4.219)-.0195);
    float seat=shoulder?min(high,top-height-.043):min(band,min(high,abs(height-2.744)-.037));
    float seam=min(upright-(shoulder?.03:.0185),seat);
    float putty=1.-smoothstep(.0,.037,seam);
    float frost=1.-smoothstep(.01,.134,seam);
    float dirt=textureLod(pieces,vec3(vec2(angle*2.381,height*1.463),5.),clamp(dist*.287,.2,3.4)).g;
    // The bend in each piece is much broader than the small hand blown
    // undulations. The joints are bedded in putty on both sides.
    vec3 side=vec3(axis.x,0.,axis.y);
    float wave=.011*sin(angle*31.+height*4.15)+.005*cos(23.46*height+20.69*angle);
    vec3 ray=shoulder?lensRay:reflect(-e,normalize(side+vec3(side.z*wave,
          .012*cos(13.2*height+angle*11.7)+.0057*sin(height*38.61+angle*6.78),-side.x*wave)));
    float facing=clamp(abs(dot(side,e)),0.,1.);
    float cant=smoothstep(.107,.869,1.-facing);
    float fresnel=pow(1.-facing,5.);
    float white=reflectedLamp(ray,lampCentre,.122,.181);
    if(bay<4){
      white+=.756*reflectedLamp(ray,vec3(-8.737,3.062,-17.017),.085,.146);
      white+=.624*reflectedLamp(ray,vec3(-11.16,2.989,-23.062),.083,.121);
      white+=.579*reflectedLamp(ray,vec3(-11.16,2.989,-31.015),.083,.121);
      white+=.564*reflectedLamp(ray,vec3(-11.16,2.989,-38.968),.083,.121);
      if(bay>=2){
        white+=.919*reflectedLamp(ray,vec3(-8.20,7.589,-36.77),.13,.201);
        white+=.787*reflectedLamp(ray,vec3(-8.20,7.589,-38.43),.13,.201);
      }
    }
    // The apothecary polishes the centre of the display, leaving the
    // full room image at the seams and on the curved side lights.
    float clear=(bay==1?.686:1.)*(1.-.54*putty);
    float windowPane=bay==1 && !shoulder ?
        smoothstep(.71,.957,dot(axis,front))*(1.-smoothstep(.175,.394,abs(height-3.445))) : 0.;
    clear*=1.-.301*windowPane;
    float gleam=min(.98,glimmer*.817+white);
    float soften=1.-smoothstep(19.,33.,dist);
    vec3 light=windowImage(ray,centre,float(bay),sky,clamp(.299+.073*dist+.612*frost,.4,2.632));
    float opening=smoothstep(.04,.54,ray.y);
    float setting=smoothstep(.73,.918,abs(dot(axis,front)));
    vec3 silver=vec3(.112,.247,.341)*opening*(1.-.749*gravity);
    float streak=textureLod(pieces,vec3(angle*.831,height*.343,6.),clamp(dist*.23,.16,3.8)).r;
    vec3 wick=vec3(3.73,2.137,.934)*gleam;
    vec3 pigment=mix(vec3(.027,.032,.03),vec3(.093,.124,.128),dirt);
    vec3 image=light*mix(2.536,.654,smoothstep(.468,2.071,light.g))+silver+wick+.011;
    image*=.929+.129*streak;
    float edge=clamp(putty*.9+frost*.26*clamp(.65-dirt,.0,.57),.0,.937);
    if(shoulder){
      // Oxides in the cap colour the reflected room twice at shallow
      // angles, leaving the surface glint neutral.
      vec3 coat=kd.rgb*vec3(.81,.646,.586);
      float banded=textureLod(pieces,vec3(angle*2.751,height*1.32,4.),.91+.061*dist).g;
      float seal=.37+.542*setting;
      image=light*mix(vec3(.041),coat,.479)+.73*wick+
            (.319+.46*banded)*coat*seal+silver*.063+.021*fresnel;
    }
    image*=1.-.34*windowPane;
    vec3 glass=mix(image,pigment,edge);
    float spec=clear*(.156+.189*cant+.39*fresnel+.51*gleam+.055*opening);
    spec+=(shoulder?.603*kd.a+.069:.0)+.247*edge+.115*frost*max(.0,streak-.38);
    shade=mix(shade,glass,soften);
    alpha=mix(alpha,clamp(spec,.071,.919),soften);
  }
`
