/**
 * Pigment for the four Blender shells. A globe gets an atlas in its own
 * equatorial frame. All markings, including the gilt graticule, travel with
 * the spindle. The only view-dependent term is the varnish reflection.
 */
export const enamelGLSL=`
  vec3 lacqueredGlobe(int kind,vec2 st,vec3 normal,vec3 viewDir,float meters,vec3 bounced){
    float longitude=6.28318531*st.x;
    float latitude=3.14159265*(st.y-.5);
    float land=cos(latitude);
    vec3 axis=vec3(cos(longitude)*land,sin(longitude)*land,sin(latitude));
    vec2 map=vec2(st.x,st.y);
    vec2 coast=vec2(axis.x+.53*axis.z,axis.y-.36*axis.z);
    // Three different scales. Continuous across the two edges of a gore.
    vec2 relief=texture(pieces,vec3(coast*.58+.244,4.)).rg;
    float fleck=texture(pieces,vec3(coast*2.72+axis.z*.19,5.)).r;
    float crack=texture(pieces,vec3(map*vec2(9.,4.)+relief*.015,2.)).g;
    float wash=clamp(.417*relief.y+.298*fleck+.551*crack,.0,1.);
    float incidence=clamp(dot(normal,viewDir),0.,1.);
    vec3 lampN=normalize(vec3(-.54,.636,.799));
    vec3 lightRay=reflect(-viewDir,normal);
    float zenith=max(0.,dot(normal,lampN));
    float side=max(0.,dot(normal,normalize(vec3(.88,-.342,.365))));
    float fres=pow(1.-incidence,3.62);
    float hot=max(dot(lightRay,lampN),.0);
    float edge=max(dot(lightRay,normalize(vec3(.83,-.2,.493))),.0);
    vec3 gold=vec3(.527,.268,.07)*(.51+.76*wash);
    vec3 dye;
    if(kind==29){
      // Cobalt and malachite, then a discontinuous lip of gold leaf at
      // the shore. Keep the chart abstract, without an Earth coastline.
      float drift=3.62*axis.x+4.81*axis.y+1.26*axis.z;
      float sea=sin(drift+.876*sin(3.9*axis.z-2.1*axis.x));
      sea+=.56*cos(7.613*axis.z-3.353*axis.x+2.87*axis.y+sea);
      sea+=.382*sin(7.312*axis.x+4.214*axis.z-7.15*axis.y);
      sea+=1.648*(relief.y-.399)+.836*(fleck-.613)+.54*(crack-.474);
      vec3 pool=mix(vec3(.007,.033,.066),vec3(.014,.253,.283),clamp(.323+.436*wash+.174*sea+.125*axis.z,.0,1.));
      float shore=smoothstep(.16,.271,sea);
      dye=mix(pool,gold*mix(vec3(.409,.43,.454),vec3(.99,1.01,.971),wash),shore);
      float border=1.-smoothstep(.014,.102,abs(sea-.198));
      dye=mix(dye,vec3(.94,.621,.212),border*.75);
      // Fine etched circles under the raised brass parallels. Fade
      // subpixel strokes before they could shimmer at the far end of the hall.
      vec2 lines=abs(fract(map*vec2(16.,12.)+.5)-.5);
      float arc=min(lines.x*land,lines.y*.62);
      float width=clamp(.00115*meters,.004,.049);
      float rule=1.-smoothstep(.0035,.013+width,arc);
      float inlay=rule*min(.75,.0062/width)*smoothstep(.08,.235,land);
      dye=mix(dye,vec3(.507,.307,.106)*(.72+.51*wash),inlay);
    }else if(kind==28){
      float belts=sin(26.*axis.z+1.21*sin(3.*longitude)*land+.584*wash);
      float grain=.51+.31*belts+.14*sin(71.*axis.z+wash*2.638);
      dye=mix(vec3(.184,.049,.019),vec3(.701,.44,.218),grain)*(.61+.64*wash);
    }else if(kind==30){
      dye=mix(vec3(.136,.016,.024),vec3(.785,.197,.045),smoothstep(.216,.86,wash));
    }else{
      dye=mix(vec3(.069,.108,.14),vec3(.571,.524,.426),smoothstep(.183,.881,wash));
    }
    vec3 base=dye*(vec3(.164,.201,.258)+vec3(.96,.843,.661)*zenith+vec3(.114,.279,.493)*side);
    base+=.092*min(bounced,vec3(1.));
    vec3 glint=vec3(1.05,.891,.649)*(.784*pow(hot,79.)+.095*pow(hot,16.));
    glint+=vec3(.168,.611,.917)*(.396*pow(edge,55.)+.046*pow(edge,7.));
    return base+glint*(.614+.584*wash)+vec3(.059,.223,.294)*fres;
  }
`
