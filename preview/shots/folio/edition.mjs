// The master also supports taking the instrument apart, lighting individual
// photographs and examining a screw under a microscope. The room fixes those
// inspection controls to zero (surface.mjs) and t to 18.52. Keep the original
// equations, but do not ask each small opaque tooth whether it is a print.
// A different edition or new finish falls back to the full optical program.
export function installed(doc,code){
  let key=2166136261
  for(const ch of code.studio+code.albedo)key=Math.imul(key^ch.charCodeAt(0),16777619)
  if(key>>>0!==3036661359)return code
  for(const {surface,spans} of doc.pieces){
    for(const s of spans){
      const {mode,lit}=doc.mats[s[5]]
      if(surface==='photo'&&(!(lit>0)||![0,13,14,15].includes(mode)))return code
      if(surface==='metal'&&(lit!==0||![0,6,16,17,18,22,23,24,25,26,27,31].includes(mode)))return code
    }
  }
  function keep(src,a,b){
    const from=src.indexOf(a),end=b?src.indexOf(b,from+1):src.length
    if(from<0||end<=from)throw Error('Folio optical range '+a)
    return src.slice(from,end)
  }
  const plate=(a,b)=>keep(code.albedo,a,b)
  // In this edition the full emulsion response *replaces* radiance. Retain
  // the buffed reflection, exact edge response and UV footprint of each reel.
  const shared=plate(' vec3 V=',' vec3 fres=').replace('mode>0.&&mode<4.','false')
  const air=plate(' float tabletop=',' // Blackened')
  const tail=plate(' float theater=',' float cove=')+
    plate(' // Side window',' if(t>7.09')+plate(' radiance*=1.+.016*',' if(t>7.24')+
    plate(' vec3 tone=rolloff(')
  const photo=shared+' vec3 radiance=vec3(0.);\n'+plate(' if(lit>0.){',' float cool=')+air+tail
  const albedo=shared+plate(' vec3 fres=',' float localSpot=')+
    plate(' float silver=',' if(micro){')+plate(' float ao=',' if(inspection>.01')+
    plate(' radiance+=emit;',' radiance+=color*(firelight')+
    plate(' if(mode==16.){',' if(mode==5.)')+plate(' if(mode==6.)',' if(mode==7.)')+
    plate(' float wide=',' float theater=')+tail

  // All derivatives stay outside these branches. Clamped zero response
  // cannot contribute to a reflection or a band-limited noise sample.
  const base=code.studio
    .replace('vec3 u=normalize(cross(dir,','if(dot(dir,R)<=0.)return 0.;\n vec3 u=normalize(cross(dir,')
    .replace('float c=dot(r,normal);','float c=dot(r,normal);\n if(c<=.02||D<=0.)return 0.;')
    .replace('return a*(noise(p)-.5);','if(a==0.)return 0.;\n return a*(noise(p)-.5);')
  // Retain slitLight for the actual twenty-face return ray in the glass.
  const studio=keep(base,'float sq(','vec3 skimLight(')+
    keep(base,'vec3 studio(',' if(lit>.0001')+keep(base,' return sky+k*mix(')
  return {...code,studio,albedo,photo}
}
