// Local material response on the forward-facing crook of 木 045, its
// hanging roots and their waterline tips. No lens / fog / clock inputs.
// Survey channels use the city in Blender coordinates (east, up, north).
export const forkFinish={
  east:[-15.5,-14.35,-2.38,.15],height:[13,14.34,21.82,24.45],north:[.55,2.02,7.12,8],
  woodScale:[.87,.88,.89],woodBounce:[.069,.062,.049],
  waxScale:[.432,.524,.738],waxBounce:[.027,.033,.034]
}
const v=a=>'vec'+a.length+'('+a.map(q=>q.toFixed(5)).join(',')+')'
const c=forkFinish
export const forkGLSL=`
float ginkgoLobe(float q,vec4 edge){
  return smoothstep(edge.x,edge.y,q)*(1.-smoothstep(edge.z,edge.w,q));
}
vec3 ginkgoFork(vec3 baseTone,vec3 worldPoint,float blade){
  float localW=ginkgoLobe(worldPoint.x,${v(c.east)})*
               ginkgoLobe(worldPoint.y,${v(c.height)})*
               ginkgoLobe(-worldPoint.z,${v(c.north)});
  vec3 reflectance=mix(${v(c.woodScale)},${v(c.waxScale)},blade);
  vec3 reflected=mix(${v(c.woodBounce)},${v(c.waxBounce)},blade);
  return mix(baseTone,baseTone*reflectance+reflected,localW);
}
`
