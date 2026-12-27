/** Irradiance beneath the lake. Map every point along the parallel daylight
 * field to the same moving wave footprint, including the mist between objects.
 * Perspective depth is not a height. All projections here use world metres. */
export const waterLight=`
  uniform highp sampler2DArray facets;
  uniform float currents;
  vec2 overhead(vec3 p){
    return p.xz+(32.-p.y)*vec2(.746634,.550796);
  }
  float swellAt(vec2 p,float lod,float clock){
    vec2 here=p*vec2(.366,.914);
    vec4 a=textureLod(facets,vec3((here+clock*vec2(-.28,.89))/23.31,0.),lod)-.5;
    vec4 b=textureLod(facets,vec3((here+clock*vec2(.611,-.327)+.447*a.xy)/13.74,1.),lod+.177)-.5;
    return a.z*.76+.91*b.z+.266*a.w+.207*b.w;
  }
  float causticAt(vec3 p,float faraway){
    vec2 q=overhead(p);
    float fade=smoothstep(26.,32.,p.y);
    float focus=currents>.5?swellAt(q,clamp(.009*faraway+.057*(25.-p.y),.14,3.19),seconds):.0;
    return clamp(exp2(4.761*focus)-.59,.0,1.31+.644*fade);
  }
  // Fraction of this optical path exposed to the key. Shadows come directly
  // from the city, with a blue-noise-like stable interlace between taps.
  vec3 aerial(vec3 p, vec3 e,float faraway,float gravityHere){
    float march=min(faraway,74.);
    if(march<4.61||hasRelief<.5)return vec3(0.);
    vec3 a=(streetsAt*vec4(cameraPosition,1.)).xyz;
    vec3 b=(streetsAt*vec4(-e*march,0.)).xyz;
    float offset=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    vec2 origin=overhead(cameraPosition);
    vec2 foot=overhead(cameraPosition-e*march)-origin;
    float sum=0.,streak=0.;
    float splay=1.-.897*gravityHere;
    for(int i=0;i<12;i++){
      float g=(float(i)+offset)/12.;
      vec3 uv=a+b*g;
      float w=smoothstep(.0,.144,g)*(1.-smoothstep(.377,.522,max(abs(uv.x-.5),abs(uv.y-.5))));
      float open=texture(streetsMap,uv)*w;
      sum+=open;
      vec2 spot=origin+g*foot;
      // Open paths are strongest in the broad slits between wave trains.
      float k=cos(dot(spot,vec2(.349,-.185))+.278*sin(.149*seconds+spot.x*.583));
      float stripe=smoothstep(.418,.966,k);
      streak+=open*stripe;
    }
    float forward=max(0.,dot(-e,normalize(vec3(.61,.817,.45))));
    float fall=smoothstep(4.61,24.,march)*march/12.;
    float port=pow(max(0.,dot(-e,normalize(vec3(.326,.583,-.691)))),3.86);
    float weight=(.001149+.00659*pow(forward,4.87)+.00144*port)*splay;
    return weight*fall*(vec3(.147,.192,.213)*sum+vec3(1.458,1.103,.549)*streak);
  }
`
