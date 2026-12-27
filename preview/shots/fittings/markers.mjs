// Centres of the first four measured ten-sided bridge indicators, Z up.
// Sign and order are intentional. The two rails carry staggered lights.
export const beacons=[
  [-38.03457,20.97614,.69328],[-35.15124,15.04188,.68805],
  [-28.50229,14.55711,.68059],[-26.64824,8.19480,.67534]
]
const theta=-Math.atan(.65)
export const doors=[0,34.34].flatMap(z=>[-1,1].map(s=>[
  -45.2+2.427*Math.cos(theta)-s*1.267*Math.sin(theta),
   23.63+2.427*Math.sin(theta)+s*1.267*Math.cos(theta),z+1.982]))

// Analytic spill on the actual posts, moving cabin, rail and deck surfaces.
// No new lights, shadow passes or transparent impostors. Receivers see no
// contribution beyond the local aperture. The globe itself is emissive.
const glsl=([x,y,z])=>'vec3('+[x,z,-y].map(a=>a.toFixed(5)).join(',')+')'
const closest=(list,offset)=>list.map(([x,y,z])=>
  '        socketDir='+glsl([x,y,z+offset])+'-wp;\n'+
  '        if(dot(socketDir,socketDir)<dot(nearSocket,nearSocket))nearSocket=socketDir;'
).join('\n')
export const markerGLSL=`
    if(luminous<.455 && wp.x< -24.5 && wp.x> -45.15 && wp.z< -6.1 && wp.z> -24.63 &&
      (id==0||id==1||id==6||id==10||id==11||id==25||id==26)){
      bool footlight=wp.x> -40. && wp.y>-.34 && wp.y<1.88 && wp.z> -22.92;
      bool sideLantern=wp.x< -41.38 && wp.z< -20.21 &&
          (abs(wp.y-1.982)<1.04 || abs(wp.y-36.322)<1.04);
      vec3 socketDir,nearSocket=vec3(3.);
      if(footlight){
${closest(beacons,.141)}
      }else if(sideLantern){
${closest(doors,0)}
      }
      float rangeSq=dot(nearSocket,nearSocket);
      float openingSq=sideLantern?1.03:2.67;
      if(rangeSq<openingSq){
        vec3 lampDir=nearSocket*inversesqrt(max(.002,rangeSq));
        float tilt=max(0.,dot(n,lampDir));
        float shutter=sideLantern?.93:1.-smoothstep(.23,.84,-lampDir.y);
        float irradiance=(1.-smoothstep(openingSq*.149,openingSq,rangeSq))*
          (.096+.904*tilt)*shutter/(rangeSq+(sideLantern?.102:.313));
        vec3 diffuse=vec3(.062)+.52*min(vec3(.49),max(vec3(0.),colour));
        float glint=pow(clamp(dot(reflect(-lampDir,n),e),0.,1.),12.)*(.027+.061*metal);
        shade+=vec3(1.,.493,.166)*(glint+diffuse)*irradiance*
                (sideLantern?.247:.762)*(1.-.45*gravity);
      }
    }
`
