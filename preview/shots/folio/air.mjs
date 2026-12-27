// Room and instrument both see the wall air. Derive the path from the
// actual observing eye (including reflections) in metres, not E4 units.
export const wallAir=`
uniform float relayGravity;
uniform float relayWindow;
vec3 relayAir(vec3 body,vec3 eye,float d) {
  if(d<=6.5)return body;
  float veil=.000021+.000088*smoothstep(36.,78.,d);
  float path=max(0.,d-6.5);
  float fog=.96*(1.-exp(-mix(veil,.000165,relayGravity)*path*path));
  float y=eye.y;
  vec3 day=mix(vec3(.057,.153,.181),vec3(.339,.64,.774),smoothstep(-.42,.13,-y));
  day+=vec3(.176,.194,.179)*smoothstep(19.,68.,d)*(1.-smoothstep(.12,.38,-y));
  day+=vec3(.034,.126,.151)*smoothstep(24.,66.,d)*(1.-smoothstep(.23,.83,abs(y)));
  vec3 low=mix(vec3(.014,.009,.023),vec3(.184,.029,.046),smoothstep(-.23,.22,-y));
  low+=vec3(.027,.032,.049)*smoothstep(16.,59.,d);
  low+=vec3(.063,.069,.084)*smoothstep(34.,83.,d)*(1.-smoothstep(.08,.55,abs(y)));
  low+=vec3(.159,.166,.197)*pow(max(0.,dot(-eye,normalize(vec3(.610,.817,.450)))),4.56);
  return mix(body,mix(day,low,relayGravity),fog);
}
`

export const wallLight=world=>({
  relayGravity:world.u?.gravity??{value:0},
  relayWindow:world.u?.galleryGlow??{value:0}
})

// The city's pieces uniform survives both the deferred instrument load
// and reconstruction of a street group. Share the already resident E4
// buffing plate between the steelwork, drum and register (no second upload).
const plates=new WeakMap()
export function burnish(city){
  const key=city.u?.pieces??city
  if(!plates.has(key))plates.set(key,{toolPlate:{value:null},plateReady:{value:0}})
  return plates.get(key)
}

// Preserve E4's material program, plates, optical wedges and coverage. All
// four variants get the same incident spill before the final colour space.
const instrument=`
varying vec3 relayWorld;
vec3 inRoom(vec3 colour) {
  vec3 ray=cameraPosition-relayWorld;
  float d=max(.001,length(ray));
  vec3 eye=ray/d;
  vec3 q=relayWorld-vec3(-14.206,9.159,-58.8854);
  float height=smoothstep(.015,.75,q.z);
  float recessed=smoothstep(2.8,13.7,d);
  float remote=smoothstep(7.,26.,d);
  float shine=max(max(colour.r,colour.g),colour.b);
  // A broad sky return remains on the burnished shoe. At a distance
  // integrate narrow glints into the local brass instead of making a
  // black silhouette full of isolated, unattenuated white fragments.
  float wink=smoothstep(.074,.57,shine);
  float shade=mix(.75,1.,relayWindow)*mix(.924,.992,height);
  float window=.68+.32*clamp(.5+.8*q.x-.4*q.y,0.,1.);
  vec3 bounce=mix(vec3(.011,.009,.007),vec3(.008,.010,.013),height);
  vec3 gleam=colour*shade*(1.-wink*(.039+.30*recessed+.13*remote));
  gleam+=bounce*window*(.32+.77*recessed)*(1.-.56*wink);
  vec3 chamber=mix(vec3(.019,.016,.015),vec3(.023,.021,.025),height);
  gleam=mix(gleam,chamber,.07*recessed+.25*remote);
  return relayAir(gleam,eye,d);
}
`
export function lightInstrument(city,table) {
  const lights=wallLight(city)
  for(const m of new Set(table.meshes.flatMap(mesh=>mesh.material))){
    if(!m.isShaderMaterial||m.uniforms.relayGravity)continue
    if(m.uniforms.patina?.value){
      const plate=burnish(city)
      plate.toolPlate.value=m.uniforms.patina.value
      plate.plateReady.value=1
    }
    const v='vec4 world=modelMatrix*vec4(position,1.);'
    const f='#include <colorspace_fragment>'
    if(!m.vertexShader.includes(v)||!m.fragmentShader.includes(f))
      throw Error('Incompatible E4 surface')
    Object.assign(m.uniforms,lights)
    m.vertexShader='varying vec3 relayWorld;\n'+
      m.vertexShader.replace(v,v+'\n relayWorld=world.xyz;')
    m.fragmentShader=wallAir+instrument+
      m.fragmentShader.replace(f,' gl_FragColor.rgb=inRoom(gl_FragColor.rgb);\n'+f)
  }
}
