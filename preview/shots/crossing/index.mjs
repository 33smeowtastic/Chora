import * as T from 'three'
import {build,readerHeight} from './rings.mjs'
import {installReader} from './reader.mjs'
import {bankGLSL} from '../works/air.mjs'
// Opaque solids on the fixed shaft belong outside the upper shore capture.
// The lamp and the weave of light on the metal follow the live water clock.
// There are no time windows or camera-aligned shapes in this assembly.
const vert=String.raw`
  varying vec3 surface,axis;
  void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    surface=p.xyz;
    axis=mat3(modelMatrix)*normal;
    gl_Position=projectionMatrix*viewMatrix*p;
  }
`
const frag=String.raw`
  uniform float seconds,gloss,metal,glow;
  uniform vec3 paint,lamp;
  uniform vec4 medium;
  uniform float polish;
  uniform float jacket,hub,rimSpan,returnLight;
  varying vec3 surface,axis;
  float pick(vec2 p){
    vec3 a=fract(p.xyx*vec3(.10473,.10981,.11041));
    a+=dot(a,a.yzx+32.19);
    return fract((a.x+a.z)*a.y);
  }
  float floss(vec2 p){
    vec2 cell=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(pick(cell),pick(cell+vec2(1.,0.)),f.x),
               mix(pick(cell+vec2(0.,1.)),pick(cell+vec2(1.,1.)),f.x),f.y);
  }
  void main(){
    vec3 d=surface-vec3(-45.2,0.,-23.63);
    float h=d.y;
    vec2 uv=vec2(atan(d.z,d.x)*2.24,h);
    vec3 view=normalize(cameraPosition-surface);
    vec3 n=normalize(axis);
    float wet=smoothstep(24.09,30.98,h);
    float steps=length(fwidth(surface));
    float grain=floss(uv*vec2(38.,418.))-.5;
    float pits=floss(uv*vec2(19.,13.))-.5;
    float fleck=floss(uv*vec2(5.72,6.18)+pits*.28)-.5;
    float patina=clamp(.6*fleck+.28*pits+.12*grain,-.42,.42);
    float inside=clamp(dot(n.xz,-normalize(d.xz)),0.,1.);
    float age=1.-smoothstep(.010,.047,steps);
    n=normalize(n+age*(.018+.057*gloss)*vec3(pits,grain,fleck));
    vec3 r=reflect(-view,n);
    vec3 L=lamp-surface;
    float dist=length(L);
    vec3 lampRay=normalize(L);
    float amber=clamp(dot(n,lampRay),.0,1.)*min(1.2,3.54/(.4+dist*dist));
    float f=pow(1.-max(.0,dot(n,view)),4.);
    float height=mix(.24,1.,smoothstep(-.817,.67,n.y));
    float wake=sin(uv.x*4.+sin(uv.y*1.716+seconds*.72)*2.41-uv.y*.71+seconds*.534);
    float current=pow(.5+.5*wake,6.)*.2;
    vec3 base=paint*(1.+(.32*pits+.42*fleck+.16*grain)*age);
    base=mix(base,vec3(.069,.156,.138),metal*smoothstep(.155,.344,patina)*.57);
    vec3 fill=mix(vec3(.204,.302,.302),vec3(.288,.532,.52),wet)*height;
    vec3 oil=vec3(1.,.593,.23);
    vec3 diffuse=base*(fill+oil*amber*.46+vec3(.077,.16,.18)*current);
    float line=smoothstep(.41,.94,r.y)*(.75+.25*wet);
    float band=pow(max(.0,dot(lampRay,r)),mix(111.,16.,gloss));
    float wire=exp(-10.*abs(r.y-.62+.16*sin(6.*uv.x)));
    float lustre=.076+line*.178+wire*.135+.082*current;
    vec3 glint=vec3(.42,.776,.841)*lustre+.523*oil*band*amber;
    vec3 sheen=glint*mix(vec3(.145),base+.044,metal);
    vec3 c=diffuse+sheen+f*vec3(.027,.051,.066);
    // The position of every inset light is fixed on a genuine round boss.
    float angle=atan(d.z,d.x)-.57637522;
    float local=(fract(angle/1.00530965+.5)-.5)*2.24;
    bool reader=abs(angle)<.425;
    float centre=reader?${readerHeight}:hub;
    float radial=length(vec2(local,uv.y-centre));
    if(!reader)c+=oil*inside*(.102*exp(-radial*4.94)+.062*exp(-radial*11.11));
    c+=base*glow;
    if(medium.x>.5){
      float light=(1.-smoothstep(.13,1.038,abs(local)))*(.63+.37*height);
      float veins=floss(uv*vec2(5.21,2.25)+.41*floss(uv*8.67))-.5;
      c+=vec3(.012,.042,.044)*light*(.92+.52*veins+.43*wake);
      c+=vec3(.016,.009,.002)*exp(-1.34*radial*radial);
    }
    if(medium.y>.5)c*=.62+.33*abs(dot(view,n));
    if(polish>.5){
      // Soft light enters the jacket through the two open ends. Lay the
      // reflections in unrolled, metre-scaled metal, never in screen UV.
      float rt=clamp(.5+.48*dot(view,n),.12,1.);
      float facing=smoothstep(.04,.96,inside);
      float bend=sin(3.05*uv.x+.88*seconds+.57*sin(2.77*h-.38*seconds));
      float ripple=sin(3.9*h+.86*bend+2.45*floss(uv*vec2(2.851,2.26))+.56*seconds);
      float water=pow(.5+.5*ripple,3.)*.37+.77;
      float eyeCurve=exp(-radial*2.55);
      float shadow=.91-.23*smoothstep(.79,1.106,abs(local));
      float shift=clamp((h-24.)*.146,0.,1.);
      vec3 underwater=mix(vec3(.19,.233,.197),vec3(.112,.205,.223),shift);
      vec3 velvet=underwater*water*shadow*(.81+.48*patina+.14*age*pits);
      vec3 gild=mix(vec3(.099,.076,.053),vec3(.52,.34,.184),.55+.45*n.y);
      float lineRT=.5+.5*sin(uv.x*15.+.81*sin(h*2.96+uv.x));
      float coat=.72+.18*age*grain+.125*age*fleck;
      float slit=.53+.47*smoothstep(.31,1.,lineRT);
      vec3 lace=mix(velvet*.56,gild*slit,medium.w);
      vec3 bloom=velvet;
      if(medium.x>.5){
        float salt=floss(uv*vec2(5.64,2.51)+.57*ripple);
        vec3 warm=vec3(.87,.536,.21)*(.062*exp(-.94*radial)+.176*eyeCurve);
        bloom=underwater*(.975+.212*salt+.166*bend-.136*current)*shadow;
        bloom+=warm+vec3(.01,.022,.024)*ripple;
      }
      vec3 reflected=mix(lace,bloom,max(medium.x,medium.z));
      c+=reflected*(.54+.46*facing)*coat*rt;
      c+=oil*inside*(.146*eyeCurve+.016*slit);
      c+=glint*(.18+medium.w*.51)*(.64+.36*wet);
      // Shadow the recessed glass with its actual raised ribs. Distances
      // are in the rolled sheet coordinates from rings.mjs, in metres.
      if(medium.x>.5){
        float sx=abs(local+.009),sy=abs(h-centre+.018);
        float q=clamp((sx/2.24-.028)/.351,0.,1.);
        float vane=.443*pow(max(0.,sin(3.14159265*q)),1.27);
        float spoke=.152*clamp(1.-(sx/2.24-.04)/.296,0.,1.);
        float dEdge=min(abs(sy-vane)-.016,min(sy-.011,abs(sy-spoke)-.006));
        float penumbra=(1.-smoothstep(-.005,.029,dEdge))*(1.-smoothstep(.76,.84,sx));
        if(reader){
          float t=smoothstep(.0,1.,(.872-sx)/.467);
          float rail=abs(sy-(.036+.223*t));
          float brace=abs(sy-(.018+.149*smoothstep(.0,1.,(.849-sx)/.388)));
          penumbra=1.-smoothstep(.004,.062,min(min(rail-.014,brace),sy));
        }
        float bowl=length(vec2(local/.878,(h-centre)/.699));
        float rim=1.-smoothstep(.90,1.024,bowl);
        float seat=reader?1.-smoothstep(.432,.582,length(vec2(local*.95+.012,h-centre+.027))):
          1.-smoothstep(.16,.222,length(vec2(local+.005,h-hub+.026)));
        float roll=.5+.5*sin(h*6.36+uv.x*1.53+1.33*ripple);
        vec3 shell=vec3(.097,.188,.177)*(.18+.82*roll)*smoothstep(.72,.97,r.y+.15*ripple);
        c=(c*.76+shell)*(.54+.46*rim)*(1.-(reader?.78:.48)*seat)*(1.-.34*penumbra);
        if(reader)c+=.041*oil*(1.-smoothstep(.425,.765,radial))*(.52+.48*water);
      }
      if(medium.w>.5&&radial<.18){
        // A darker joint at the throat where the brass captures the lens.
        float ring=1.-smoothstep(.003,.015,abs(radial-.098));
        float returnBand=smoothstep(.27,.83,r.y+.14*ripple);
        c*=.64+.22*returnBand-.34*ring;
        c+=vec3(.119,.083,.041)*returnBand;
      }
      if(medium.y>.5){
        // A small amber source sits behind a thick pressed-glass bull's
        // eye. A prism bends the skylight on each side of the casting.
        vec2 lens=vec2(local*(2.166/2.24),h-hub)/.094;
        float rho=length(lens);
        vec3 tangent=vec3(-d.z,0.,d.x)/length(d.xz);
        vec2 eye=vec2(dot(view,tangent),view.y);
        vec2 through=lens-eye*.28;
        float well=1.-smoothstep(.64,1.02,rho);
        float focus=length(through);
        float grooves=fract((rho-.43)*5.45);
        float cut=smoothstep(.408,.49,rho)*(1.-smoothstep(.62,1.,fwidth(rho)*8.));
        float facet=(grooves-.5)*cut;
        vec2 arc=lens*(1.-.36*facet)+eye*.44;
        float arch=length(arc+vec2(.078,-.105));
        float skyStrip=1.-smoothstep(.016,.105,abs(arch-.658));
        float skyLevel=smoothstep(.14,.59,arc.y-.35*arc.x+.072*ripple);
        float inner=exp(-6.3*focus*focus),centre=exp(-49.*focus*focus);
        vec3 resin=vec3(.042,.031,.021)+vec3(.38,.133,.024)*well;
        resin+=vec3(.59,.387,.116)*inner+vec3(.366,.342,.19)*centre;
        resin*=1.-.45*cut*(1.-smoothstep(.0,.26,grooves));
        resin+=vec3(.45,.254,.066)*cut*smoothstep(.52,.98,grooves)*max(.0,-arc.y+.36*arc.x);
        vec3 reflection=vec3(.304,.436,.432)*(skyStrip+.35)*skyLevel;
        reflection+=vec3(.76,.79,.71)*exp(-124.*dot(arc-vec2(-.30,.48),arc-vec2(-.30,.48)));
        c=resin+reflection+vec3(.202,.143,.067)*pow(clamp(1.-dot(n,view),0.,1.),2.);
      }
    }
    if(jacket>.5){
      // Exterior returns from the gate truss and the moving underside of
      // the water. The two rims shadow the rolled channel between them.
      float rr=length(d.xz);
      float back=smoothstep(2.323,2.415,rr)*(1.-smoothstep(.0,.62,inside));
      vec3 sunlight=normalize(vec3(.61,.817,.45));
      float direct=max(.0,dot(n,sunlight));
      float sep=rimSpan>0.?abs(abs(h-hub)-rimSpan):min(abs(h-30.119),abs(h-26.923));
      float sink=1.-smoothstep(.052,.44,sep);
      float under=.975-.441*sink*(1.-smoothstep(2.41,2.56,rr));
      float crest=.88+.12*sin(6.12*uv.y+1.38*seconds+1.86*sin(.63*uv.y+uv.x*3.107-.357*seconds));
      float flare=.78+.16*n.y+.058*cos(uv.x*4.1-uv.y*1.9);
      vec3 enamel=vec3(.047,.105,.109)*(.586+.414*height)+vec3(.053,.04,.023)*direct;
      vec3 spec=mix(vec3(.189,.317,.377),vec3(.618,.434,.237),medium.w);
      float cable=pow(max(.01,dot(r,normalize(vec3(.61,.38,.711)))),18.);
      float edging=pow(1.-max(.0,dot(n,view)),3.0);
      vec3 facing=mix(enamel,vec3(.205,.11,.052),medium.w)*(.89+.4*age*patina);
      vec3 gradient=spec*(.055+.179*line+.275*cable+.156*edging)*(.725+.275*crest);
      vec3 sunlightReturn=paint*(.23+.683*direct)*vec3(1.,.795,.514);
      c+=back*(facing*flare+sunlightReturn+gradient)*under*crest;
    }
    // The moving ceiling lamp washes the lower rolled edge. The cast
    // metal reflects a warmer tint than the jade glass above it.
    if(returnLight>0.){
      float lip=smoothstep(-1.475,-1.16,h-hub)*(1.-smoothstep(-1.02,-.21,h-hub));
      float reach=.35+.65*max(.0,dot(n,lampRay));
      float castLight=returnLight*lip*reach*min(1.,5.98/(.49+dist*dist));
      float glaze=.66+.34*inside;
      vec3 spill=mix(vec3(.071,.065,.049),vec3(.125,.082,.038),medium.w);
      c+=spill*castLight*glaze*(1.-smoothstep(2.26,2.42,length(d.xz)))*(.91+.22*patina);
    }
    float fog=1.-exp(-.000329*dot(cameraPosition-surface,cameraPosition-surface));
    vec3 finish=mix(c,vec3(.034,.081,.099),fog*.88);
    float reachEye=length(cameraPosition-surface);
    // The close finish is already in the receiving plate's space. Only
    // the distant atmosphere is linear, just like the steel of the mast.
    gl_FragColor=vec4(finish,1.);
    if(reachEye>30.){
      gl_FragColor=vec4(shaftAir(c,surface,view,reachEye),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb=mix(finish,gl_FragColor.rgb,smoothstep(30.,60.,reachEye));
    }
  }
`
// The collar is an opaque casting in the forward pass. Use the same
// atmosphere as the structural steel behind it, without fogging twice.
// Keep the close treatment intact throughout the vertical lift journey.
function collarAir(w){
  const source=w.materials[0].fragmentShader
  function block(a,b){
    const i=source.indexOf(a),j=source.indexOf(b,i)
    if(i<0||j<=i)throw Error('Missing city air block '+a)
    return source.slice(i,j)
  }
  const sky=block('vec2 overhead(','float swellAt(')
  const opening=block('vec2 ptr=windowPos*','float topFacing=')
  const mist=block('float veil=.000021+','// The remote escarpment')
  const sq=block('float sq(float x)','float spot(')
  const light=block('vec3 aerial(','\n  }')+'\n  }'
  // wetPlate selects the depth path after installCollar has returned.
  return shader=>{
    const lit=!!(w.cityDepth&&w.u.streetsMap&&w.u.streetsAt&&w.u.hasRelief)
    shader.uniforms.gravity=w.u.gravity
    if(lit)for(const name of ['streetsMap','streetsAt','hasRelief'])shader.uniforms[name]=w.u[name]
    const air=`
      uniform float gravity;
      ${sky}
      ${sq}
      ${lit?`uniform highp sampler2DShadow streetsMap;
      uniform mat4 streetsAt;
      uniform float hasRelief;
      ${light}`:''}
      vec3 shaftAir(vec3 shade,vec3 wp,vec3 e,float distanceToEye){
        vec3 direction=normalize(vec3(.610,.817,.450));
        vec2 windowPos=overhead(wp);
        ${opening}
        ${mist}
        mist=mix(mist,ferric,gravity);
        ${lit?'shade+=aerial(wp,e,distanceToEye,gravity);':''}
        ${bankGLSL}
        return mix(shade,mist,.96*haze);
      }
    `
    shader.fragmentShader=shader.fragmentShader.replace('void main(){',air+'\n  void main(){')
  }
}

// Soft occlusion at the glass facing the overhang. Measured from the lip
// and attenuated around the slot for the guide rails. A free eye outside the
// lift still sees the tint attached to the panes. The actor clock plays no
// part in the approach or in the reverse pass.
export function underRim(w,strength=.295){
  const pane=w.materials.find(m=>m.transparent&&m.isShaderMaterial&&m.userData.farBank)
  if(pane?.userData?.rimLift)return
  const anchor='glassAlpha*=smoothstep(.048,.289,distanceToEye);'
  if(!pane||pane.fragmentShader.split(anchor).length!==2)throw Error('Lift glazing has changed')
  pane.fragmentShader=pane.fragmentShader.replace(anchor,`
        vec2 outward=cagePoint.xz/max(.01,cabinRadius);
        float sill=27.90-wp.y;
        float port=smoothstep(-.874,-.685,dot(outward,vec2(.8384436,.5449884)));
        float shadeCone=(1.-smoothstep(.34,6.33,sill))*smoothstep(-.26,.59,sill);
        float underLip=port*hullMask*shadeCone;
        float lost=(1.-glassAlpha)*underLip*${strength.toFixed(3)};
        float glimmerLip=exp(-abs(sill-.73)*1.64);
        vec3 returnLip=vec3(.013,.034,.039)+vec3(.074,.038,.01)*glimmerLip;
        shade=(shade*glassAlpha+returnLip*lost)/max(.001,glassAlpha+lost);
        glassAlpha+=lost;
        ${anchor}`)
  pane.userData.rimLift=true
  pane.needsUpdate=true
}

const mounted=new WeakMap()
// B1's low H casting and J return light. This is permanent harbour
// geometry. The ordinary lift, the return and an orbit all see one ring.
export function installCollar(w){
  if(mounted.has(w))return mounted.get(w)
  if(!w.surfaceView?.draw||!w.skycar?.group)throw Error('Missing two-sided lift')
  if(w.scene.getObjectByName('观景梯 · 水下抱环'))throw Error('Duplicate guideway')
  underRim(w)
  const packet=build()
  const atmosphere=collarAir(w)
  const hub=29.28,rimSpan=1.18
  const root=new T.Group()
  root.name='观景梯 · 水下抱环'
  const finishes=Object.entries(packet.finishes)
  for(const [id,p]of finishes){
    const coords=[],indices=[]
    for(const part of packet.parts.filter(x=>x.finish===id)){
      const offset=coords.length/3
      for(const v of part.xyz)coords.push(v)
      for(const j of part.tri)indices.push(j+offset)
    }
    if(!coords.length)continue
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(coords,3))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
    const mat=new T.ShaderMaterial({
      uniforms:{paint:{value:new T.Color(p.color)},metal:{value:p.metalness},gloss:{value:p.roughness},glow:{value:p.emission},
        lamp:w.u.lamp,seconds:w.u.seconds,medium:{value:new T.Vector4(Number(id==='glass'),Number(id==='lamp'),Number(id==='plate'),Number(['brass','gold','bronze'].includes(id)))},polish:{value:1},jacket:{value:1},hub:{value:hub},rimSpan:{value:rimSpan},returnLight:{value:1}},
      vertexShader:vert,fragmentShader:frag,toneMapped:true
    })
    mat.onBeforeCompile=atmosphere
    // The transmission layer copies its backdrop at renderOrder -9.
    // Exclude this near casting from that reflected far field, then write
    // its original opaque colour AND depth before the real cabin glazing.
    mat.transparent=true
    mat.blending=T.NoBlending
    mat.depthTest=true;mat.depthWrite=true
    const obj=new T.Mesh(geometry,mat)
    obj.renderOrder=w.waterline.lens.renderOrder+1
    obj.name='观景梯抱环 / '+id;obj.matrixAutoUpdate=false
    root.add(obj)
  }
  // The shaft is independent of the lower-city altitude cull. Exclude
  // it only from the far-shore return map, even if that pass throws.
  w.reader=installReader(root,w)
  w.scene.add(root)
  const far=w.surfaceView.draw
  w.surfaceView.draw=function(...args){
    const prior=root.visible
    root.visible=false
    try{return far.apply(this,args)}finally{root.visible=prior}
  }
  root.updateMatrixWorld(true)
  mounted.set(w,root)
  return root
}
