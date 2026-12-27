// World-space mist held between the return pipes and two cold cliff faces.
// Integrate the parabolic density over just the portion of the sight line
// inside the bank. Walking into it naturally shortens the optical path.
export const bankGLSL=`
    vec3 bankRay=wp-cameraPosition;
    if(max(cameraPosition.x,wp.x)>15.7 && min(cameraPosition.x,wp.x)<34.1 &&
       max(cameraPosition.z,wp.z)>-25.9 && min(cameraPosition.z,wp.z)<1.4){
      vec3 extent=vec3(1./9.16,1./10.83,1./13.44);
      vec3 offset=(cameraPosition-vec3(24.89,-.84,-12.25))*extent;
      vec3 ray=bankRay*extent;
      float len=max(.00001,length(ray));
      vec3 dir=ray/len;
      float seat=-dot(dir,offset);
      float cap=1.-dot(offset,offset)+seat*seat;
      if(cap>0.){
        float span=sqrt(cap);
        float a=max(-span,-seat),b=min(span,len-seat);
        if(b>a){
          float integral=(b-a)*(cap-(b*b+b*a+a*a)/3.)*distanceToEye/len;
          vec3 mid=cameraPosition+bankRay*((seat+.5*(a+b))/len);
          float drift=sin(mid.z*.496+mid.y*.79+seconds*.187);
          float ribbons=.85+.19*sin(mid.y*1.07+mid.x*.28+.92*drift+seconds*.164)+.077*drift;
          float density=(1.-exp(-.251*integral*ribbons))*smoothstep(1.55,8.05,distanceToEye);
          vec3 vapour=mix(vec3(.061,.076,.081),vec3(.242,.286,.293),smoothstep(-5.2,5.9,mid.y+.77*drift));
          vapour=mix(vapour,vec3(.105,.063,.082),gravity*.78);
          shade=mix(shade,vapour,clamp(density,.0,.889));
        }
      }
    }`

// Local x is vertical on the wall. Convert to the city's basis so a mirror,
// a normal approach and the roll all see the same incident light and mist.
export const folioAirGLSL=`
    float metres=length(eye-loc);
    vec3 observer=(eye-loc).zxy/max(.001,metres);
    float farSide=smoothstep(6.2,26.,metres);
    float falloff=.000021+.000088*smoothstep(36.,78.,metres);
    float path=max(.0,metres-6.5);
    float fog=1.-exp(-mix(falloff,.000165,wallGravity)*path*path);
    vec3 day=mix(vec3(.057,.153,.181),vec3(.339,.64,.774),smoothstep(-.42,.13,-observer.y));
    day+=vec3(.176,.194,.179)*smoothstep(19.,68.,metres)*(1.-smoothstep(.12,.38,-observer.y));
    day+=vec3(.034,.126,.151)*smoothstep(24.,66.,metres)*(1.-smoothstep(.23,.83,abs(observer.y)));
    vec3 underside=mix(vec3(.014,.009,.023),vec3(.184,.029,.046),smoothstep(-.23,.22,-observer.y));
    underside+=vec3(.027,.032,.049)*smoothstep(16.,59.,metres);
    underside+=vec3(.063,.069,.084)*smoothstep(34.,83.,metres)*(1.-smoothstep(.08,.55,abs(observer.y)));
    vec3 air=mix(day,underside,wallGravity);
    // Preserve brass relief at reading distance. Through the skylight well the
    // letters take on the same lowered contrast as the adjoining curved jamb.
    result*=mix(.57,1.01,glow);
    result=mix(result,result*vec3(.56,.53,.47)+vec3(.007,.005,.003),farSide);
    result=mix(result,air,.96*fog);
    gl_FragColor=vec4(result,1.);`
