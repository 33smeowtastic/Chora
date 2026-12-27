// Only the four street apertures and their newly fired arch stones.
// Tile coordinates are in metres. The dormant bay, brass, Observatory
// and both sides of the vertical street use their existing treatments.
export const kilnGLSL=`
      if(wp.z>-38.95 && wp.z< -17.98 && abs(wp.x+15.66)<.184 &&
          wp.y>1.99 && wp.y<6.01 && mr.g>.585){
        // Use only the limited grey brush relief of the existing scan.
        // No stains, cracks, baked light or colour from the red plaster.
        vec2 s=vec2(-wp.z,wp.y);
        vec2 t=vec2(-dx.z,dx.y),u=vec2(-dy.z,dy.y);
        vec2 pitch=vec2(1.427,.889);
        vec3 plaster=textureGrad(pieces,vec3(s*pitch+vec2(.238,.031),3.),t*pitch,u*pitch).rgb;
        float strata=clamp(dot(plaster,vec3(.423,.449,.128))-.467,-.052,.052);
        float grainSlip=clamp(fines+.111,-.138,.138);
        float relief=1.+1.887*strata+.499*grainSlip;
        float hand=smoothstep(.137,.588,rough);
        float glaze=clamp(rough-.565*strata-.118*grainSlip,.492,.752);
        rough=mix(rough,glaze,hand);
        colour*=vec3(relief,relief-.15*strata,relief-.38*strata);
        n=normalize(n-clamp(ridge*sign(dd)*.000912,vec3(-.064),vec3(.064)));
        // A narrow shadow joint and a burnished lower arris. The joint
        // fades with its projected coverage instead of crawling in motion.
        // The voussoirs have true cut faces and never receive false joints.
        if(mr.g>.612 && abs(n.x)>.80){
          vec2 span=vec2(1.128,.469);
          vec2 tile=(s-vec2(18.,3.102))/span;
          tile.x+=.5*mod(floor(tile.y),2.);
          vec2 dist=fract(tile+.5)-.5;
          vec2 d=abs(dist*span);
          vec2 px=max(vec2(.001),abs(t)+abs(u));
          vec2 scale=vec2(.005)/max(vec2(.005),.57*px);
          vec2 seam=(1.-smoothstep(vec2(.001),.005+px*.47,d))*scale;
          vec2 roundness=(1.-smoothstep(vec2(.002),.013+px*.47,d))*sqrt(scale);
          float line=max(seam.x,seam.y);
          float arris=max(roundness.x,roundness.y)-line;
          float panel=fract(.381966*floor(tile.x)+.56569*floor(tile.y))-.5;
          colour*=1.+panel*.062-.305*line+.066*arris;
          rough=clamp(rough+.095*line-.029*arris,.478,.79);
          n=normalize(n+vec3(.0,-sign(dist.y)*roundness.y,sign(dist.x)*roundness.x)*.119);
        }
      }
`
