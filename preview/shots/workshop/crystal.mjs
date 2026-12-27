// In the original DSH intro, a ray through the projected hull sees the
// later of two facets in the plugin's topology. Recover that pair on the
// actual 3-D solid. The nearest surface still writes depth, so props,
// reflections, DOF and the cabinet glass occlude it exactly once.
import {scale,planes,inradius} from './obsidian.mjs'

const rays=`
varying vec4 seedHit;
varying vec3 seedEye;
`
const vertex=`
seedHit=vec4(transformed/${scale},seedFace);
// Rigid mount. Change to unit-radius seed coordinates for this camera.
vec3 seedCamera=cameraPosition-modelMatrix[3].xyz;
seedEye=(seedCamera*mat3(modelMatrix))/(${scale}*dot(modelMatrix[0].xyz,modelMatrix[0].xyz));
`

export function cutSeed(shader){
  shader.uniforms.seedNormals={value:new Float32Array(planes.flat())}
  shader.vertexShader='attribute float seedFace;'+rays+
    shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n'+vertex)
  shader.fragmentShader=rays+'uniform vec3 seedNormals[20];\n'+
    shader.fragmentShader.replace('#include <opaque_fragment>',opticalSurface)
}

const opticalSurface=`
{
  // The front index is the rasterized triangle. Find the first exit
  // plane along the continuing ray, not a guessed opposite triangle.
  vec3 ray=normalize(seedHit.xyz-seedEye);
  const float radius=${inradius};
  float best=3.;
  int entry=int(seedHit.w+.5),chosen=entry;
  for(int i=0;i<20;i++){
    vec3 n=seedNormals[i];
    float k=dot(n,ray);
    float gap=radius-dot(n,seedHit.xyz);
    if(k>0. && gap<best*k && i!=entry){
      best=max(0.,gap)/k;
      chosen=max(entry,i);
    }
  }
  // officialFacetGray in sRGB. The neutralRgb luminance rounds to
  // level - 1; the face's centre is its unit normal times the inradius.
  float z=dot(seedNormals[chosen],normalize(seedEye));
  float level=clamp(floor(48.5+(23.+7.*radius)*z+(z>0.?8.:0.)),18.,86.);
  float gray=(level-1.)/255.;
  outgoingLight=vec3(pow((gray+.055)/1.055,2.4))*mix(.35,1.,atelierFocus);
}
#include <opaque_fragment>
`
