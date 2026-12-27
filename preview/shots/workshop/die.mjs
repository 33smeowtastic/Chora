// B1-only. One material pass on the original 1,491 solid dies and the
// actual steel socket. Nothing added to the scene and no visibility changes.
// The only lookup is 17x7 records (material, digit, physical relief in µm).
const cache = new WeakMap()
const sx=.0614,sy=.0688,origin=.533,step=.0084,edge=.0073,baseZ=.1055
const ramp=(lo,hi,x)=>{const u=Math.max(0,Math.min(1,(x-lo)/(hi-lo)));return u*u*(3-2*u)}
function ok(v,s){if(!v)throw Error('B1 / 03 / '+s)}
const round=x=>Math.round(x)
function records(panel,posts,steel,T){
  const cells=Array.from({length:119},()=>({p:new Set()})),bytes=new Uint8Array(119*4)
  const P=new T.Vector3(),Q=P.clone(),R=P.clone()
  let triangles=0,steelArea=0
  for(const [tone,m]of [...posts,steel].entries()){
    ok(m.matrix.equals(new T.Matrix4()),m.name+' changed local transform')
    const g=m.geometry,v=g.attributes.position,idx=g.index.array
    for(let j=0;j<idx.length;j+=3){
      P.fromBufferAttribute(v,idx[j]);Q.fromBufferAttribute(v,idx[j+1]);R.fromBufferAttribute(v,idx[j+2])
      const area=(Q.x-P.x)*(R.y-P.y)-(R.x-P.x)*(Q.y-P.y)
      if(area<1e-9||Math.abs(Q.z-P.z)+Math.abs(R.z-P.z)>1e-6)continue
      if(m===steel){if(Math.abs(P.z-baseZ)<.000001)steelArea+=area*.5;continue}
      ok(Math.abs(area-edge*edge)<1e-8,'post width')
      const x=(Math.min(P.x,Q.x,R.x)+Math.max(P.x,Q.x,R.x))*.5
      const y=(Math.min(P.y,Q.y,R.y)+Math.max(P.y,Q.y,R.y))*.5
      const cx=round(x/sx),cy=round((y-origin)/sy),c=cells[(cy+3)*17+cx+8]
      ok(Math.abs(cx)<=8&&Math.abs(cy)<=3,'panel extent')
      const col=round((x-cx*sx)/step)+2,row=round(2.5-(y-origin-cy*sy)/step)
      ok(col>=0&&col<5&&row>=0&&row<6,'die layout')
      if(c.tone==null){c.tone=tone;c.z=P.z}
      ok(c.tone===tone&&Math.abs(P.z-c.z)<1e-6,'mixed cell')
      c.p.add(row*5+col);triangles++
    }
  }
  ok(steelArea>.61&&steelArea<.63,'03 socket depth')
  const pattern=[
    '01110'+'10001'.repeat(4)+'01110',
    '00100'+'01100'+'00100'.repeat(3)+'01110'
  ]
  let total=0
  cells.forEach(({tone,p,z},i)=>{
    const bit=+(p.size===9)
    ok([...pattern[bit]].every((v,k)=>p.has(k)===(v==='1')),'stencil '+i)
    const dz=round((z-baseZ)*1e6)
    ok(dz>11000&&dz<18000,'depth '+i)
    bytes.set([tone,bit,dz>>8,dz&255],i*4);total+=p.size
  })
  ok(total===1491&&total===panel.userData.solids&&triangles===total*2,'solid registration')
  return {bytes,total,triangles,steelArea}
}

const sampler=`
uniform mat4 b1DieLocal;
uniform sampler2D b1DieCells;
uniform float b1DieGain;
// Integral of a regular row of bars between 0 and x. Once adjacent
// projections overlap their union is continuous and counted only once.
vec4 b1DieIntegral(vec4 x,vec4 n,vec4 width) {
  vec4 s=clamp(x,vec4(0.),n-1.+width);
  vec4 w=min(width,vec4(1.));
  return floor(s)*w+min(fract(s),w);
}
vec4 b1DieBars(vec4 x,vec4 n,vec4 w,float aperture) {
  vec4 s=x+.5*(n-1.+w);
  return (b1DieIntegral(s+.5*aperture,n,w)-b1DieIntegral(s-.5*aperture,n,w))/aperture;
}
// The two ends of each die project onto the front and the actual socket,
// so horizontal and vertical silhouettes change as the eye moves. Use
// separable coverage of these spans. A doubly oblique corner is bounded
// by its projection rectangle; taper the filter before this becomes large.
float b1DieArea(vec2 mid,vec2 extent,vec2 aperture,float one) {
  vec4 nx=mix(vec4(3.,3.,1.,1.),vec4(3.,1.,1.,1.),one);
  vec4 ny=mix(vec4(1.,1.,4.,4.),vec4(1.,5.,1.,1.),one);
  vec4 ox=mix(vec4(0.,0.,-2.,2.),vec4(0.,0.,-1.,10.),one);
  vec4 oy=mix(vec4(-2.5,2.5,0.,0.),vec4(-2.5,.5,1.5,0.),one);
  vec4 x=b1DieBars(mid.x-ox,nx,vec4(extent.x),aperture.x);
  vec4 y=b1DieBars(mid.y-oy,ny,vec4(extent.y),aperture.y);
  vec4 a=clamp(x*y,vec4(0.),vec4(1.));
  // Disjoint left/right and top/bottom legs of a zero. The lower foot
  // of a one may overlap the stem in projection.
  vec2 legs=vec2(a.x+a.y*(1.-one*a.x),a.z+a.w);
  return clamp(legs.x+legs.y-legs.x*legs.y,0.,1.);
}
`
const v3=a=>'vec3('+a.map(x=>x.toFixed(8)).join(',')+')'
const optics=m=>[m.color.toArray(),m.emissive.toArray().map(x=>x*m.emissiveIntensity),[m.roughness,m.metalness,0]]
function patch(post,lamps,steel){
  const p=lamps.map(optics),b=optics(steel)
  const select=i=>'(b1Tag.x<.5?'+v3(p[0][i])+':(b1Tag.x<1.5?'+v3(p[1][i])+':'+v3(p[2][i])+'))'
  return `
    vec3 b1P=(b1DieLocal*vec4(shopXYZ,1.)).xyz;
    vec3 b1R=(b1DieLocal*vec4(cameraPosition,1.)).xyz-b1P;
    vec2 b1Slope=b1R.xy/max(.00001,b1R.z);
    vec2 b1Base=b1P.xy+(.1055-b1P.z)*b1Slope;
    vec2 b1Pilot=b1Base+.00725*b1Slope;
    vec2 b1dx=dFdx(b1Pilot),b1dy=dFdy(b1Pilot);
    vec2 b1Aperture=clamp(1.13*sqrt(b1dx*b1dx+b1dy*b1dy)/.0084,vec2(.035),vec2(1.65));
    const vec2 b1Pitch=vec2(.0614,.0688);
    vec2 b1Slot=floor((b1Pilot-vec2(0.,.533))/b1Pitch+.5);
    vec2 b1Centre=b1Slot*b1Pitch+vec2(0.,.533);
    vec4 b1Tag=floor(texture2D(b1DieCells,(b1Slot+vec2(8.5,3.5))/vec2(17.,7.))*255.+.5);
    vec2 b1Drift=b1Slope*dot(b1Tag.zw,vec2(256.,1.))*1.e-6;
    float b1Weight=b1DieGain*(1.-smoothstep(.0096,.0145,max(abs(b1Drift.x),abs(b1Drift.y))));
    float b1Area=${post?'1.':'0.'};
    vec2 b1Surface=b1Base+b1Drift;
    if(b1Weight>0. && b1R.z>0. && abs(b1Slot.x)<=8. && abs(b1Slot.y)<=3. && ${post?'true':'abs(b1P.z-.1055)<.000025'}){
      vec2 b1Mid=(b1Base+.5*b1Drift-b1Centre)/.0084;
      vec2 b1Extent=(vec2(.0073)+abs(b1Drift))/.0084;
      float b1Cover=b1DieArea(b1Mid,b1Extent,b1Aperture,b1Tag.y);
      // This pass precedes ACES and display conversion. Compensate the
      // rise of low fractional coverage on this very bright emissive type.
      float b1Energy=pow(b1Cover,2.08);
      b1Area=mix(b1Area,b1Energy,b1Weight);
      vec2 b1Mat=mix(${v3(b[2])},${select(2)},b1Area).xy;
      diffuseColor.rgb=mix(${v3(b[0])},${select(0)},b1Area);
      totalEmissiveRadiance=mix(${v3(b[1])},${select(1)},b1Area);
      roughnessFactor=b1Mat.x;
      metalnessFactor=b1Mat.y;
    }
  `
}

const block='#include <lights_physical_fragment>'
const end='#include <opaque_fragment>'
function probe(material){
  const s={uniforms:{},vertexShader:'',fragmentShader:end}
  material.onBeforeCompile(s)
  ok(s.uniforms.sweep&&s.uniforms.contrastField,'shop.pose hook')
  return s.uniforms
}

export function mountDie(shop,T){
  if(!shop?.root)return null
  if(cache.has(shop.root))return cache.get(shop.root)
  let panel
  shop.root.traverse(n=>{if(n.userData.role==='binary'){ok(!panel,'duplicated binary field');panel=n}})
  ok(panel,'field')
  const posts=panel.children.filter(n=>n.isMesh)
  const backing=panel.parent.children.find(n=>n.name.includes('机壳、手轮'))
  const steel=backing?.children.find(n=>n.material?.name.endsWith('发黑钢'))
  ok(posts.length===3&&steel&&backing.matrix.equals(panel.matrix),'material layout')
  const info=records(panel,posts,steel,T)
  const atlas=new T.DataTexture(info.bytes,17,7,T.RGBAFormat,T.UnsignedByteType)
  atlas.name='03 · 字钉材质和印面深度'
  atlas.minFilter=atlas.magFilter=T.NearestFilter
  atlas.generateMipmaps=false;atlas.flipY=false;atlas.needsUpdate=true
  const lamps=posts.map(n=>n.material),socket=steel.material,source=probe(lamps[0])
  const state={b1DieLocal:{value:new T.Matrix4()},b1DieCells:{value:atlas},b1DieGain:{value:0}}
  const nodes=[...posts,steel]
  const originals=nodes.map(m=>m.material)
  const replacements=originals.map((base,i)=>{
    const post=i<3,mat=base.clone()
    const before=base.onBeforeCompile.bind(base)
    const key=base.customProgramCacheKey()+'-b1-die-area-v1-'+i
    mat.customProgramCacheKey=()=>key
    mat.onBeforeCompile=(s,r)=>{
      before(s,r)
      ok(s.fragmentShader.includes(block)&&s.fragmentShader.includes('shopXYZ')&&s.fragmentShader.includes(end),'workshop shader')
      Object.assign(s.uniforms,state)
      let code=s.fragmentShader.replace(block,patch(post,lamps,socket)+'\n'+block)
      if(post){
        // Preserve the exact sweep and discrete y bin formula in shop.mjs.
        ok(code.includes('vec2 centerCell=')&&code.includes('outgoingLight*=contrastField;'),'sweep')
        code=code.replace('vec2 centerCell=', 'vec3 b1Below=outgoingLight;\nvec2 centerCell=')
          .replace('outgoingLight*=contrastField;', 'outgoingLight*=contrastField;\noutgoingLight=mix(b1Below,outgoingLight,b1Area);')
      }else{
        // Uncovered centre pixels on the backing may still receive a
        // fractional edge. Reuse the same live uniforms as the real dies.
        s.uniforms.b1Sweep=source.sweep;s.uniforms.b1Contrast=source.contrastField
        code='uniform float b1Sweep,b1Contrast;\n'+code.replace(end,`
          vec2 b1Bin=floor(b1Surface/b1Pitch+.5)*b1Pitch;
          vec2 b1Dist=(b1Bin-vec2(b1Sweep,.542+.112*sin(b1Sweep*9.)))*vec2(.9,.86);
          float b1Pulse=b1Sweep> -3.?.19+2.54*exp(-29.*dot(b1Dist,b1Dist)):1.;
          outgoingLight*=mix(1.,b1Pulse*b1Contrast,b1Area);
          ${end}`)
      }
      s.fragmentShader=sampler+code
    }
    return mat
  })
  const eye=new T.Vector3()
  function set(amount){
    state.b1DieGain.value=amount
    for(const [i,m]of nodes.entries())m.material=amount>0?replacements[i]:originals[i]
  }
  const report={...info,pixels:0,gain:0,angle:0}
  const api={
    report,
    variants:nodes.map((n,i)=>[n.geometry,replacements[i]]),
    update(o,h){
      if(!o?.p||!o.mm||!h){set(0);report.gain=0;return}
      const inv=state.b1DieLocal.value.copy(panel.matrixWorld).invert()
      eye.fromArray(o.p).applyMatrix4(inv)
      eye.y-=origin;eye.z-=.12
      const d=Math.max(1e-8,eye.length())
      const px=edge*h*o.mm/(24*d),angle=eye.z/d
      // Tangent/back and macro views always retain original unfiltered materials.
      const amount=ramp(.56,.82,angle)*(1-ramp(6.2,10.,px))
      Object.assign(report,{pixels:px,gain:amount,angle})
      set(amount)
    },
    dispose(){
      set(0);for(const m of replacements)m.dispose();atlas.dispose();cache.delete(shop.root)
    }
  }
  cache.set(shop.root,api);return api
}
