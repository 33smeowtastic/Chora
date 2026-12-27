// Only the two independent ginkgo materials go through this function.
// Match the main stem's distance and inclination law from the opaque city.
// e points from the surface towards the eye, in world space, Y up.
export const treeAir=`
vec3 ginkgoMedium(vec3 surface, float path, float ey, float night, float leaf){
  float silt=.000021+.000088*smoothstep(36.,78.,path);
  float gap=max(0.,path-6.5);
  float air=1.-exp(-mix(silt,.000165,night)*gap*gap);
  vec3 mist=mix(vec3(.057,.153,.181),vec3(.339,.64,.774),smoothstep(-.42,.13,-ey));
  mist+=vec3(.176,.194,.179)*smoothstep(19.,68.,path)*(1.-smoothstep(.12,.38,-ey));
  mist+=vec3(.034,.126,.151)*smoothstep(24.,66.,path)*(1.-smoothstep(.23,.83,abs(ey)));
  vec3 iron=mix(vec3(.014,.009,.023),vec3(.184,.029,.046),smoothstep(-.23,.22,-ey));
  iron+=vec3(.027,.032,.049)*smoothstep(16.,59.,path);
  iron+=vec3(.063,.069,.084)*smoothstep(34.,83.,path)*(1.-smoothstep(.08,.55,abs(ey)));
  // Bright terminal blades transmit light from the edge. Gold stays in
  // the wax, while the hot centre rolls off towards the colour of bark.
  float pigment=.91/(1.+.39*max(0.,surface.r-.22));
  surface*=mix(1.,pigment,leaf);
  return mix(surface,mix(mist,iron,night),air*.96);
}
`
