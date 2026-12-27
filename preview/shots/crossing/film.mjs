// Same GLSL as Clarity. Local copy of the lower colour attachment,
// the live upper receiver, and the physical depth of the curved window.
export const lakeGLSL=String.raw`
uniform float lakeStep;
uniform sampler2D submergedPlate;
uniform float contactStyle;

        uniform float seconds,runout,falling,threshold;
        uniform mat4 projectionMatrix;
        varying vec3 ray;
        float salt(vec2 p){
          vec3 x=fract(p.xyx*vec3(.1031,.11369,.13787));
          x+=dot(x,x.yzx+19.19);
          return fract((x.x+x.y)*x.z);
        }
        float swell(vec2 uv){
          vec2 p=floor(uv),f=fract(uv);
          f=f*f*(3.-2.*f);
          return mix(mix(salt(p),salt(p+vec2(1.,0.)),f.x),
                     mix(salt(p+vec2(0.,1.)),salt(p+1.),f.x),f.y);
        }
        void main(){
          vec3 dir=normalize(ray);
          vec2 rel=cameraPosition.xz+vec2(45.20,23.63);
          vec2 axis=normalize(dir.xz);
          float p0=dot(axis,rel);
          // Intersect the whole ray bundle with the *outside* of the
          // cabin. A foreground upright, handle or rider always wins Z.
          float hull=mix(2.336,8.3,threshold);
          float solve=p0*p0+hull*hull-dot(rel,rel);
          float radial=sqrt(max(.0001,solve))-p0;
          float travel=radial/max(.01,length(dir.xz));
          vec3 world=cameraPosition+dir*travel;
          // The topmost pane has dried. Preserve the GL depth and all
          // foreground brass while avoiding the noise work in clear air.
          if(cameraPosition.y>=35.555&&world.y>=33.){
            vec4 dry=projectionMatrix*viewMatrix*vec4(world,1.);
            gl_FragDepth=.5+.5*dry.z/dry.w;
            gl_FragColor=vec4(textureLod(receiving,gl_FragCoord.xy/pixelGrid,0.).rgb,1.);
            return;
          }
          vec2 p=world.xz;
          float a=.754*p.x-.88*p.y-.85*seconds;
          float b=1.564*p.y+.337*p.x+seconds;
          float ripple=.009*sin(15.1*p.x+13.77*p.y+seconds*2.83)
                 +.006*sin(43.*p.x-33.*p.y-3.*seconds)+.004*cos(56.*p.y+73.*p.x+3.02*seconds);
          float bearing=atan(axis.y,axis.x);
          float tide=swell(p*5.+vec2(.92,-.89)*seconds);
          float surge=smoothstep(-1.25,-.08,runout)*(1.-smoothstep(.32,1.59,runout));
          float chop=.029*sin(17.*bearing+seconds*2.13)+.017*cos(53.*bearing+3.465*seconds)
                   +.053*sin(10.*bearing-1.37*seconds)+.074*(tide-.538);
          // A contact wave runs out from each pilaster. Most of the glass
          // clears quickly; the crossheads feed two slower rivulets.
          float posts=pow(.5+.5*cos((bearing-.577)*13.),6.);
          float spill=swell(vec2(18.*bearing+.06*seconds,-.386*seconds));
          float slap=surge*posts*(.043+.116*spill*spill);
          float datum=32.+.042*sin(a)+.024*sin(b)+ripple+surge*(.025+chop)+slap;
          float y=world.y-datum;
          float f=swell(vec2(137.*bearing+seconds*1.5,24.*y-5.74*seconds));
          float grain=swell(vec2(316.*bearing-7.2*seconds,90.*y+15.*seconds))-.4;
          float h=y+(.011+.027*posts)*(f-.5)+.0076*grain;
          float lock=smoothstep(32.003,35.553,cameraPosition.y);
          float meniscus=1.-smoothstep(.001,.079,abs(h));
          float edgePower=smoothstep(-.115,.05,h);
          // Near-horizontal submerged rays gradually lose contrast before
          // meeting the far bank. A single, rough air boundary is pinned to
          // the cylindrical window. No planar horizon behind it.
          float upright=dir.y/max(.18,length(dir.xz));
          float opticalDepth=32.-cameraPosition.y;
          float live=smoothstep(29.411,30.966,cameraPosition.y);
          float veil=clamp(.51*tide+.27*f+.22*spill,.0,1.);
          float rippleView=(veil-.48)*.04+.009*sin(83.*bearing+.319*seconds);
          float bankRange=max(4.,dot(vec2(5.12,9.38)-cameraPosition.xz,axis)-4.14);
float distant=upright-opticalDepth/bankRange;
vec2 atSill=cameraPosition.xz+bankRange*axis;
float shoreRise=.039*sin(2.3*atSill.x+2.29*seconds)+.055*cos(atSill.y*1.29-.42*seconds)+.037*(tide-.5);
float seam=distant-shoreRise/bankRange+.216*rippleView+.0067*(tide-.462);
          float attenuate=live*smoothstep(-.036,.027,seam)*(.84+.16*(1.-smoothstep(.13,.50,-h)));
          float edge=smoothstep(-.096,.004,h);

    float activeGlass=smoothstep(29.41,30.96,cameraPosition.y);
    float shallows=smoothstep(.183,1.162,-opticalDepth);
    float screenAlpha=max(activeGlass,edge);
    if(screenAlpha<.002)discard;

          vec2 grid=gl_FragCoord.xy/pixelGrid;
          vec2 uv=grid;
          float film=1.-smoothstep(.029,.713+.244*spill,h);
          float bearing1=bearing+.0047*sin(31.*bearing+world.y*.54)+.0028*sin(62.*bearing+world.y*2.47);
          float cap=swell(vec2(33.*bearing1,world.y*.4+.525*seconds));
          float channel=smoothstep(.47,.715,cap);
          float ribbons=smoothstep(.385,.885,cap)*(1.-smoothstep(.57,2.72,h));
          float draining=clamp(.27*film+channel*(.69*film+.24*ribbons),0.,1.);

    float underFilm=1.-smoothstep(-.04,.063,h);
    float inAir=1.-underFilm;
    if(contactStyle>2.5){
      ribbons*=inAir;
      draining*=inAir;
    }
    float dripT=seconds*.291;
          vec2 droplet=vec2(bearing1*48.,(world.y+.044*sin(bearing*101.))*6.49+seconds*.231);
          float column=salt(vec2(floor(droplet.x),1.));
          droplet.y+=dripT*(.18+1.36*column)+2.*column;
          vec2 cell=floor(droplet);
          float bead=salt(cell);
          vec2 dx=fract(droplet)-.5;
          dx.x+=.43*(bead-.5);
          dx.y*=.656+.27*smoothstep(.27,.64,bead);
          float amp=.018+.153*bead*bead;
          float radialD=length(dx);
          float spot=(1.-smoothstep(amp-.009,amp+.011,radialD))*smoothstep(.31,.683,bead);
          float sparkle=(1.-smoothstep(.01,.071,length(dx+vec2(.39,-.45)*amp)))*spot;

    if(contactStyle>2.5){spot*=inAir;sparkle*=inAir;}
    vec2 tangent=vec2(dx.x,dx.y*1.42);
          vec2 bend=vec2(chop+.206*(f-.5),.382*cos(bearing*17.+seconds*3.2)+.136*grain)
                     *(.0045*draining+.029*meniscus)+tangent*spot*.218;
          // Tangential flow breaks up into curtains parallel to the brass.
          float run=sin(133.*bearing1+1.18*cos(19.*bearing+world.y*4.)+1.99*f);
          bend.y+=.0042*draining*run;
          bend.x+=(.0024+.0045*run)*ribbons;
          float under=1.-smoothstep(-.102,.046,h);
          // At grazing incidence let the same canopy turn blue through the
          // glass. The exposed portion keeps its undistorted pinhole pose.
          float volume=under*live*(.69+.21*film);
          vec2 snell=vec2(.014*(spill-.53)+.006*chop,
                .009*sin(36.*bearing+3.*h-.57*seconds)+.024*(veil-.417));

    // Distant land is occluded by its real shelf. The shallow, irregular
    // transition follows that shore, not another white edge on the glass.
    vec2 refractOffset=(bend*(1.-.56*volume)+snell*volume*.37)*(1.-lock);
    float sH=seam+refractOffset.y*1.32;
    // The cylindrical near pane and the free surface are distinct. Only
    // the latter bends the ray connecting us to the *upper* real scene.
    // y=32 m, same two swells as the displaced water disc in world.mjs.
    vec2 lakeBend=vec2(0.);
    vec3 lakeN=vec3(0.,1.,0.);
    float wetLens=0.,lakeReturn=0.,lakeGain=1.;
    if(opticalDepth>-.035&&underFilm>.0001&&upright>-.009){
      float elev=max(.024,upright);
      float hit=clamp(opticalDepth/elev,radial,bankRange);
      vec2 swA=vec2(.754,-.88),swB=vec2(.337,1.564);
      vec2 xz=cameraPosition.xz+hit*axis;
      float rise=.042*sin(dot(swA,xz)-.85*seconds)+.024*sin(dot(swB,xz)+seconds);
      hit=clamp((opticalDepth+rise*smoothstep(.028,.116,elev))/elev,radial,bankRange);
      xz=cameraPosition.xz+hit*axis;
      float throughWater=hit-radial;
      wetLens=underFilm*activeGlass*smoothstep(-.035,.176,opticalDepth)
              *smoothstep(-.009,.041,upright)*smoothstep(-.007,.021,seam)
              *smoothstep(0.,.62,throughWater);
      // Pixel and shutter footprints on the inclined plane. Bound
      // high frequencies in metres of travel per frame at 24 fps.
      float pixelSpan=2.*hit/(projectionMatrix[1][1]*pixelGrid.y);
      float trackSpan=max(pixelSpan,lakeStep)/elev;
      vec2 polar=xz+vec2(45.20,23.63);
      float reachM=max(.01,length(polar));
      vec2 spoke=polar/reachM;
      // A thin ring wave radiates from the rising car, rather than riding
      // the screen. The short capillary uses the window's existing phase.
      vec2 ringK=spoke*2.91;
      vec2 shortK=vec2(15.1,13.77);
      vec4 wave=vec4(dot(swA,xz)-.85*seconds,dot(swB,xz)+seconds,
                      reachM*2.91-5.34*seconds,dot(shortK,xz)+2.83*seconds);
      vec4 norm2=vec4(dot(swA,swA),dot(swB,swB),8.4681,dot(shortK,shortK));
      vec4 phaseRate=abs(vec4(dot(swA,axis),dot(swB,axis),dot(ringK,axis),dot(shortK,axis)));
      vec4 foot=max(sqrt(norm2)*pixelSpan,phaseRate*trackSpan);
      vec4 band=1.-smoothstep(vec4(.46),vec4(2.47),foot);
      vec4 amp=band*vec4(.042,.024,.010*(1.-smoothstep(6.,23.,reachM)),.009);
      vec4 slope=amp*cos(wave);
      vec2 grad=swA*slope.x+swB*slope.y+ringK*slope.z+shortK*slope.w;
      lakeN=normalize(vec3(-grad.x,1.,-grad.y));

      // Differential Snell transport. The registered shore is the calm
      // ray. Undo that ideal surface, then refract through the local wave.
      // Smooth the critical angle over a small cone of incident rays;
      // lost transmission is returned to the live submerged view below.
      float ior=1.333;
      vec2 flatXZ=dir.xz/ior;
      vec3 inLake=vec3(flatXZ.x,sqrt(max(.0,1.-dot(flatXZ,flatXZ))),flatXZ.y);
      float mu=dot(inLake,lakeN);
      float k=1.-ior*ior*(1.-mu*mu);
      float k0=dir.y*dir.y;
      float normalOut=sqrt(.5*(sqrt(k*k+.00028)+k));
      float flatOut=sqrt(.5*(sqrt(k0*k0+.00028)+k0));
      vec3 change=(normalOut-ior*mu)*lakeN-vec3(0.,flatOut-ior*inLake.y,0.);
      vec3 outRay=dir+change*.168;
      vec4 tang=projectionMatrix*viewMatrix*vec4(outRay,0.);
      vec2 delta=.5+.5*tang.xy/max(.01,tang.w)-grid;
      lakeBend=wetLens*delta*inversesqrt(1.+dot(delta,delta)*342.);
      float grazing=pow(1.-clamp(normalOut,0.,1.),5.);
      lakeReturn=.25+.31*grazing+.22*(1.-smoothstep(-.044,.028,k));
      // Beam compression follows the local wave curvature. Keep the
      // strongest crests faint so the branch silhouette survives.
      float curvature=dot(amp*sin(wave),min(norm2,vec4(13.)));
      float refractGain=clamp(curvature*1.36+.38*(.37-grazing),-.32,.29);
      lakeGain=1.+wetLens*refractGain;
    }
    // At the crossing a crest on the glass is closer than the far shore.
    // Couple the exit ray to this moving interface only around contact.
    if(contactStyle>4.5){
      float awash=1.-smoothstep(.049,.421,abs(opticalDepth));
      float contactSlope=h/max(.41,radial);
      float bias=contactStyle>5.5?.54:.887;
      sH+=awash*bias*clamp(contactSlope-sH,-.183,.183);
    }
    float shoreLine=smoothstep(-.017,.023,sH+.006*(f-.5));
    float horizon=mix(shoreLine,1.,shallows);
    vec3 amber=transmitted(uv,refractOffset+lakeBend,
      (.169*draining+meniscus*.496+spot*.325+.169*volume)*(1.-lock));
    vec2 d=clamp(uv+refractOffset,vec2(.002),vec2(.998));
    vec3 jade=texture2D(submergedPlate,d).rgb;
    vec2 dir2=normalize(refractOffset+vec2(.00001,.00006))*(.27+1.53*meniscus+.65*volume)/pixelGrid;
    jade=.58*jade+.21*(texture2D(submergedPlate,d+dir2).rgb+texture2D(submergedPlate,d-dir2).rgb);
    float ridge=1.-smoothstep(.0,.087,abs(sH));
    float emerged=1.-smoothstep(.18,1.12,-opticalDepth);
    float density=contactStyle>2.5?.43:mix(.57,.79,contactStyle-1.);
    vec3 midTide=vec3(.075,.201,.211)*(.71+.43*tide+.126*f);
    vec3 low=mix(jade,jade*vec3(.87,.881,.837)+midTide*.24,ridge*.72);
    vec3 high=mix(amber,amber*vec3(.83,.893,.81)+midTide*.56,ridge*.79*emerged);
    // A grazing ray that crosses the lake between the window and the
    // far bank sees a reflection of the upper shore. Project the reflected
    // direction through the same camera, never reflect in screen space.
    if(contactStyle>2.5){
      float oblique=max(.0008,abs(upright));
      float reach=clamp(abs(opticalDepth)/oblique,radial,bankRange);
      vec2 lake=cameraPosition.xz+axis*reach;
      float wind=dot(lake,vec2(.719,-.695));
      float plank=dot(lake,vec2(.695,.719));
      vec2 broad=vec2(.020*sin(plank*2.29-seconds*1.527)+.009*cos(wind*.811+1.813*seconds),
                      .011*cos(1.42*plank+.667*seconds)+.012*sin(1.963*wind+1.551*seconds));
      float little=swell(vec2(wind*.831+seconds*.83,plank*3.674+seconds*.581))-.5;
      vec3 n=normalize(vec3(broad.x+.033*little,1.,broad.y+.012*little));
      n=normalize(mix(n,lakeN,wetLens));
      vec3 reflected=reflect(dir,n);
      vec4 proj=projectionMatrix*viewMatrix*vec4(reflected,0.);
      vec2 rayUV=.5+.5*proj.xy/max(.01,proj.w);
      float fresnel=pow(1.-abs(dot(n,dir)),5.);
      float border=smoothstep(.0,.097,min(min(rayUV.x,rayUV.y),min(1.-rayUV.x,1.-rayUV.y)));
      vec3 sun=textureLod(receiving,clamp(rayUV,vec2(.002),vec2(.998)),.777+.51*grain).rgb;
      float basin=smoothstep(.004,.092,-opticalDepth)*inAir*(1.-smoothstep(.0,.037,sH));
      vec3 tint=vec3(.818,.876,.906);
      float gleam=contactStyle>3.5?.91:.629;
      low=mix(jade,jade*vec3(.78,.88,.89)+midTide*.146,ridge*.49);
      low=mix(low,sun*tint+vec3(.028,.071,.074),gleam*(.34+.66*fresnel)*border*basin);
      low*=1.-.172*basin*(.5+little);
      // Beneath the horizon a fraction of the flooded city is reflected
      // back into the upper cone. The line is behind the meniscus.
      float ceiling=smoothstep(.01,.227,opticalDepth)*underFilm*smoothstep(-.03,.024,sH);
      vec3 bounce=texture2D(submergedPlate,clamp(rayUV,vec2(.003),vec2(.997))).rgb;

      high=mix(high*lakeGain,bounce*vec3(.63,.78,.762)+vec3(.019,.054,.064),
               ceiling*border*gleam*mix(.61,lakeReturn,wetLens));
      horizon=mix(smoothstep(-.019,.026,sH+.007*little),1.,shallows);
    }
    vec3 c=mix(low,high,horizon);
    vec3 shade=c*vec3(.362,.754,.817)+vec3(.024,.116,.144);
          c=mix(c,shade,draining*(1.-lock)*(.24+.088*run)*(.48+.52*film));

    // Vary absorption with the length in water. No hard edge at the horizon.
    float path=clamp(.11+max(0.,-h)*1.57,.11,1.);
    float back=1.-smoothstep(-.084,.057,h);
    vec3 refracted=c*vec3(.395,.771,.826)+midTide*(.301+.133*path);
    float waterColumn=back*(.42+density*.53+.124*path);
    c=mix(c,refracted,clamp(waterColumn,0.,.968));
    c+=midTide*meniscus*(.31+.265*spill);
    float thread=exp(-17569.*h*h);
          float lace=exp(-832.*(h-.012*f)*(h-.012*f));
          float bubbles=smoothstep(.629,.883,f+.61*grain)*lace*(.21+.86*posts);
          c*=1.-.37*exp(-1301.*(h-.029)*(h-.029))*(1.-.631*tide);
          c+=vec3(.063,.096,.099)*ribbons*run*(1.-lock);
          c+=(1.-c)*vec3(.978,1.,.972)*min(1.,
               (.067+.287*posts+.19*grain)*thread+.054*lace+.71*bubbles
              +(.084*spot+.639*sparkle)*(1.-lock)*(.4+.6*film));
          vec4 clip=projectionMatrix*viewMatrix*vec4(world,1.);
          gl_FragDepth=.5+.5*clip.z/clip.w;

    gl_FragColor=vec4(c,screenAlpha);
        }
      `
