// Local lanterns are keyed in metres relative to the sill. Cornices and
// window recesses pick up the spill. No screen-space rectangle or view mask.
export const stallLightGLSL=`
  uniform vec4 stallGlow;
  uniform float galleryGlow;
  vec3 lightStall(vec3 body,vec3 p,vec3 normal,vec3 albedo,float source){
    if(p.x< -11.1&&p.x> -19.5){
      bool wall=p.z< -55.4&&p.z> -59.4&&p.y>6.74&&p.y<11.32;
      bool street=p.z< -17.61&&p.z> -44.45&&p.y>1.56&&p.y<13.02;
      if(street||wall){
        float along=wall?p.y:-p.z;
        float height=wall?p.z+58.89:p.y-2.;
        vec3 center=wall?vec3(9.04,2.15,galleryGlow):
          (along<23.50?vec3(20.75,2.75,stallGlow.x):
           along<28.45?vec3(25.975,2.475,stallGlow.y):
                       along<33.90?vec3(31.175,2.725,stallGlow.z):
                       along<38.95?vec3(36.425,2.525,stallGlow.w):vec3(41.475,2.525,0.));
        float depth=p.x+(wall?13.18:15.55);
        if(wall){
          // The red tube and paper in the *rear* cabinet share the shade of
          // its shelf. Leave the table, the projecting sign and the two
          // side clocks in their own light, from every direction.
          vec3 back=abs(p-vec3(-15.16,9.195,-57.79));
          vec3 box=1.-smoothstep(vec3(.22,.50,.13),vec3(.41,.74,.31),back);
          float rack=box.x*box.y*box.z;
          body*=1.-rack*(.183+.079*max(.0,normal.z));
        }
        float boundary=1.-smoothstep(center.y-.40,center.y+.15,abs(along-center.x));
        float glow=center.z*boundary*(1.-smoothstep(8.41,10.92,height));
        if(street){
          // Keep a pool of warm light to one shop, including its upper rooms.
          // The shallow foreground apron and the pedestrian path stay outside.
          float block=smoothstep(-19.5,-18.46,p.x)*(1.-smoothstep(-14.36,-13.15,p.x))
                     *smoothstep(1.7,2.53,p.y)*(1.-smoothstep(9.7,12.77,p.y))
                     *smoothstep(17.65,18.47,along)*(1.-smoothstep(43.28,44.42,along));
          float eave=smoothstep(4.1,5.11,p.y)*(1.-smoothstep(5.12,5.88,p.y));
          float ambient=.64+.06*smoothstep(33.45,35.22,along);
          float pool=(1.-smoothstep(1.44,2.92,abs(along-center.x)))*glow;
          body*=mix(1.,mix(ambient,1.05,pool)*(1.-.16*eave),block);
          // A shallow cornice catches spill from its own lamp. The central
          // display stays in the original pool; other bays stay unlit.
          float loftShade=smoothstep(5.55,6.42,p.y)*(1.-smoothstep(9.1,11.9,p.y));
          float paint=(1.-smoothstep(.28,.65,source))*block;
          float arch=pool*eave*(.32+.68*max(0.,-normal.y));
          body*=1.+paint*(.102*arch-.119*loftShade*(1.-.73*pool));
          if(along<38.95&&p.y>2.6&&p.y<5.65&&p.x< -13.82&&p.x> -16.6){
            // Project the four casings back onto the actual lintels. Outside
            // edges soften as distance from the suspended metal increases.
            vec4 plate=along<23.5?vec4(19.96,4.694,1.26,.394):
                       along<28.45?vec4(25.165,4.817,1.332,.398):
                       along<33.90?vec4(30.28,4.794,1.482,.41):
                       along<38.95?vec4(35.58,4.84,1.218,.398):
                                   vec4(40.783,4.843,0.,0.);
            float front=along<23.5?13.869:along<28.45?13.885:
                        along<33.90?13.907:along<38.95?14.036:14.154;
            float trail=-p.x-front;
            vec2 q=abs(vec2(along,p.y)-plate.xy-vec2(.33,-.62)*trail)-plate.zw+.074;
            float edge=length(max(q,vec2(0.)))+min(max(q.x,q.y),0.)-.074;
            float blur=.023+.14*max(trail,0.);
            float shadow=(1.-smoothstep(-blur,blur,edge))*smoothstep(.013,.081,trail)
                        *(1.-smoothstep(1.18,2.46,trail))*smoothstep(2.63,3.21,p.y);
            body*=1.-.51*shadow;
          }
        }
        if(street){
          float pavement=(1.-smoothstep(2.08,2.67,p.y))*smoothstep(-15.67,-14.3,p.x);
          float line=smoothstep(17.61,19.02,along)*(1.-smoothstep(40.8,44.,along));
          body*=1.-pavement*line*(.48-.065*glow);
          float fill=smoothstep(2.22,2.61,p.y)*(1.-smoothstep(5.84,8.32,p.y))*line;
          body*=1.-fill*(1.-glow)*.177;
        }
        if(glow>.001){
          float across=along-center.x;
          vec3 local=vec3(depth,across,height);
          vec3 n=wall?normal:vec3(normal.x,-normal.z,normal.y);
          vec3 bulb=(wall?vec3(-1.24,.0,1.48):vec3(.665,-1.01,1.70))-local;
          vec3 side=(wall?vec3(.66,.0,2.58):vec3(1.61,1.02,2.33))-local;
          float stepDown=1.-smoothstep(3.30,4.25,height);
          vec3 top=(wall?vec3(.23,.0,3.77):vec3(.68,.16,5.67))-local;
          float awning=(.21+.79*max(0.,dot(n,normalize(side))))/(1.+dot(side,side)*1.42);
          float window=(.43+.57*max(0.,dot(n,normalize(bulb))))/(1.+dot(bulb,bulb)*.82);
          float loft=(.41+.59*max(0.,dot(n,normalize(top))))/(1.+dot(top,top)*.78);
          vec3 tungsten=wall?vec3(.67,.90,1.):vec3(1.,.697,.348);
          float warmth=(awning*1.17+window*1.4)*stepDown+loft*.82;
          float fire=min(source,.74)*.57;
          // Preserve tonal separation between the lit staff and the
          // window behind it. Keep the fascia and the sign light unchanged.
          float caseBand=smoothstep(1.98,2.6,p.y)*(1.-smoothstep(3.82,4.26,p.y));
          float display=wall?0.:caseBand*(1.-smoothstep(1.62,2.05,depth));
          float wick=wall?1.:mix(.67,.464,display);
          body+=tungsten*glow*wick*((albedo*.95+vec3(.029))*warmth+fire);
          body*=1.+glow*vec3(.29,.231,.169)*clamp(warmth+.53,.0,1.29);
          float high=max(max(body.r,body.g),body.b);
          body*=1.-glow*display*.186*smoothstep(.42,1.42,high);
        }
      }
    }
    return body;
  }
`
