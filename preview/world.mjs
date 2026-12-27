import {reflect} from './shots/ready.mjs'
import {dissolve,prepareDissolve,releaseDissolve} from './companions/dissolve.mjs'
import {directFinishes} from './direct-finishes.mjs'
import {firstView,streetPrograms} from './first-view.mjs'
import {installCollar,underRim} from './shots/crossing/index.mjs'
import {installDrift} from './shots/crossing/seal.mjs'
import {joinCrown,dryBark,preparePortBark} from './shots/tree/growth.mjs'
import {addStreet} from './shots/street/index.mjs'
import {mountShop} from './shots/workshop/room.mjs'
import {mountReading} from './shots/workshop/plates.mjs'
import {mountDie} from './shots/workshop/die.mjs'
import {setOptics} from './shots/daylight.mjs'
import {installInn} from './inn-gates.mjs'
import {installStalls} from './stalls.mjs'
import {prepareCases} from './stalls-case.mjs'
import {installOverture} from './prologue.mjs'
import {installSkycar,glaze} from './skycar.mjs'
import {lakeWindow} from './shots/fittings/lake-window.mjs'
import {installSwifts} from './shots/fittings/swifts.mjs'
import {attachTender} from './transit.mjs'
import {ripple} from './cloth.mjs'
import {landingBell} from './landing-bell.mjs'
import {sectionAt,sectionUniforms,throughSection} from './section.mjs'
import {ReturnLight,reflectionUniforms,tidalGlass} from './tidalglass.mjs'
import {currents,DrySide,waterFilm,summit} from './pelagic.mjs'
import {wetPlate} from './groundglass.mjs'
import {frag} from './city.mjs'
import {Vestibule,belowSkylight} from './visibility.mjs'
import {wickUniforms,lightWicks} from './mantle.mjs'
import * as T from 'three'
import {Occlusion} from './occlusion.mjs'
import {LanternLight} from './lanternlight.mjs'
import {RoomLight,lampUniforms,undersideGLSL} from './radiance.mjs'
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js'
import {mountFittings,prepareFittings} from './shots/south/fittings.mjs'
import {streets,readJSON,between} from './city.mjs'
import {loadCompanions} from './companions/index.mjs'
import {closeBrewery} from './brewery.mjs'
import {Survey} from './route.mjs'
import {loadCourier,poseCourier} from './courier.mjs'
import {installChairs} from './chairs.mjs'
import {installParcels} from './parcel.mjs'
import {seatForeshore} from './foreshore.mjs'
import {postbag} from './postbag.mjs'
import {installVapour} from './vapour.mjs'
import {bench} from './bench.mjs'
import {Waterline,windowGLSL,waterUniforms} from './waterline.mjs'
const V=T.Vector3,Q=T.Quaternion,UP=new V(0,1,0),mix=T.MathUtils.lerp
const shopCentre=new V(-17.6,3.3,-36.425),actualWick=new V()
const sunAxis=new V(.61,.817,.45).normalize()
const noise=`
  float hash(vec2 p){
    vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1071,.0931));
    p3+=dot(p3,p3.yzx+19.19);
    return fract((p3.x+p3.y)*p3.z);
  }
  float field(vec2 p){
    vec2 b=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(b),hash(b+vec2(1.,0.)),f.x),
                mix(hash(b+vec2(0.,1.)),hash(b+vec2(1.)),f.x),f.y);
  }
`
function sky(uniforms){
  const vertexShader=`
    varying vec3 vWorld;
    void main(){
      vWorld=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
    }`
  const fragmentShader=noise+`
    uniform float seconds,gravity;
    varying vec3 vWorld;
    void main(){
      vec3 d=normalize(vWorld-cameraPosition);
      float alt=smoothstep(-.3,.51,d.y);
      float sun=max(0.,dot(d,normalize(vec3(.61,.817,.45))));
      vec3 day=mix(vec3(.192,.365,.447),vec3(.62,.911,1.075),alt);
      day+=vec3(1.4,1.31,.957)*pow(sun,11.);
      vec3 twilight=mix(vec3(.029,.011,.022),vec3(.163,.023,.042),alt);
      day=mix(day,twilight+vec3(.407,.43,.466)*pow(sun,9.),gravity);
      vec2 uv=d.xz*3.32/(.261+abs(d.y));
      vec3 night=mix(vec3(.104,.062,.04),vec3(.004,.009,.026),smoothstep(-.031,.267,d.y));
      float band=field(uv*.72)+.46*field(uv*2.9)+.23*field(uv*6.6)+.147*field(uv*15.7);
      night+=vec3(.019,.022,.052)*pow(band,1.87);
      vec2 stars=vec2(atan(d.x,d.z),asin(d.y))*256.;
      vec2 fc=fract(stars)-.5;
      float light=smoothstep(.9881,1.,hash(floor(stars)))*(1.-smoothstep(.015,.344,dot(fc,fc)));
      night+=vec3(1.,.783,.634)*light*(.64+.2*sin(seconds*2.+field(floor(stars))*21.));
      vec3 col=mix(day*(.762+.241*band),night,smoothstep(30.88,32.944,cameraPosition.y));
      float shaft=1.-smoothstep(3.1,4.8,length(cameraPosition.xz+vec2(45.2,23.63)));
      float drop=shaft*smoothstep(27.37,31.71,cameraPosition.y);
      vec3 spray=vec3(.077,.167,.201)*(.689+.366*band);
      col=mix(col,spray,drop);
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  const sphere=new T.Mesh(new T.SphereGeometry(241,34,24),new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.BackSide,depthWrite:false}))
  sphere.renderOrder=20
  return sphere
}
function mirror(uniforms){
  const vertexShader=`
    uniform float seconds,gravity;
    varying vec3 vWorld;
    varying vec4 reflected;
    uniform mat4 mirrorProjection;
    void main(){
      vec3 p=(modelMatrix*vec4(position,1.)).xyz;
      p.y+=.042*sin(.754*p.x-.88*p.z-.85*seconds)+.024*sin(1.564*p.z+.337*p.x+seconds);
      vWorld=p;
      reflected=mirrorProjection*vec4(p,1.);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`
  const fragmentShader=noise+`
    uniform float seconds,gravity;
    uniform sampler2D mirrorMap;
    ${windowGLSL}
    ${undersideGLSL}
    varying vec3 vWorld;
    varying vec4 reflected;
    ${tidalGlass}
    ${summit}
      if(cameraPosition.y>31.943 && registered<.5){
        vec2 uv=reflected.xy/reflected.w*.5+.5;
        vec3 actual=texture2D(mirrorMap,clamp(uv+q*vec2(.026,.122),vec2(.002),vec2(.998))).rgb;
        deep=mix(vec3(.012,.052,.064),min(vec3(2.76),actual),(.381+gate*.456)*(.835+h*.33));
        deep+=vec3(.375,.26,.046)*cusp*.137;
        alpha=.978;
      }
      // Capillary draw around the living trunk. The join remains continuous
      // through a shallow, translucent belt rather than a hard horizontal cut.
      float bed=length(vWorld.xz-vec2(5.,9.));
      float skirt=smoothstep(1.97,6.51,bed+.813*(h-.43)+.575*field(p*.791));
      alpha*=mix(.072,1.,skirt);
      // The lateral sprays have their own small annuli in summit.
      // Keep the main opening centred on the single submerged bole.
      // Looking almost parallel to the lake, the next centimetre in the
      // image spans several metres on its surface. Feather the wet bark
      // along its height at the leading edge of the trunk. The collar is
      // the measured 3.22 m section of growth.py, just above the water.
      float collar=1.;
      if(cameraPosition.y>23.4 && cameraPosition.y<32.08){
        vec2 offset=vec2(4.89,9.119)-cameraPosition.xz;
        vec2 viewDir=-e.xz/max(.0001,length(e.xz));
        float along=dot(viewDir,offset);
        float side=abs(dot(viewDir,vec2(offset.y,-offset.x)));
        float depth=max(.37,along-sqrt(max(.0,10.3684-side*side)));
        vec2 hold=cameraPosition.xz+depth*viewDir;
        float heave=.061*sin(8.24*hold.x+4.84*hold.y+seconds*.974)+.045*(h-.44);
        float wet=cameraPosition.y-e.y*depth/max(.001,length(e.xz))-32.+heave;
        float gel=(1.-smoothstep(2.25,3.822,side))*smoothstep(.5,5.,along);
        gel*=smoothstep(23.4,27.3,cameraPosition.y)*(1.-smoothstep(31.51,31.946,cameraPosition.y));
        collar=mix(1.,.107+.893*smoothstep(-.08,1.024,wet),gel);
      }
      float farFilm=1.-smoothstep(44.,166.,r);
      float nearFilm=smoothstep(.061,1.513,r);
      gl_FragColor=vec4(deep,alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      // A dry cabin displaces the water inside the brass collar. Only
      // the outside wall shows the live view beyond the exposed line.
      if(registered>.5){
        float hull=length(vWorld.xz+vec2(45.20,23.63));
        if(hull<2.31)discard;
        // The golds in the underside come from the same moving canopy
        // that clears the water a moment later, with the view at grazing
        // angles dominated by reflections of the lower city.
        float peep=smoothstep(28.67,31.393,cameraPosition.y);
        if(peep>0.){
          vec2 samplePos=gl_FragCoord.xy/pixelGrid;
          vec3 view=transmitted(samplePos,q*vec2(.038,.089),1.35+1.02*(1.-peep));
          float glint=clamp(.63+.29*h+.239*cusp,.37,1.);
          vec3 glass=view*vec3(.66,.891,.923)*glint+vec3(.014,.099,.114)+.129*cusp;
          gl_FragColor.rgb=mix(gl_FragColor.rgb,glass,peep*glint);
          gl_FragColor.a=mix(gl_FragColor.a,.958,peep);
        }
        // Near the outlet, water against the glazing is resolved by
        // Waterline, including the diffuse return underneath the crest.
        // Keep the planar reflection out of this grazing ray bundle.
        farFilm*=1.-smoothstep(29.45,31.03,cameraPosition.y);
      }
      gl_FragColor.a*=nearFilm*farFilm*collar;
    }`
  // Concentrate the samples around the survey point of the moving entrance
  // pupil. The old uniform grid made 1.92 m facets on the lens at water level.
  const lake=new T.PlaneGeometry(366,366,258,258).rotateX(-Math.PI/2)
  const a=lake.getAttribute('position')
  const warp=x=>.011*x+.989*x*x*x/(183*183)
  for(let j=0;j<a.count;j++)a.setXYZ(j,-45.20+warp(a.getX(j)),0,-23.63+warp(a.getZ(j)))
  const surface=new T.Mesh(lake,new T.ShaderMaterial({
    uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}))
  surface.position.y=32
  surface.renderOrder=-10
  return surface
}
function particulate(u){
  const cloud=new T.BufferGeometry()
  const count=2123
  const positions=new Float32Array(3*count)
  let seed=1673
  const sample=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296)
  for(let i=0;i<count;i++){
    positions[3*i]=-24+sample()*57;positions[3*i+1]=-7+sample()*39;positions[3*i+2]=10-sample()*79
  }
  cloud.setAttribute('position',new T.BufferAttribute(positions,3))
  const motes=new T.Points(cloud,new T.ShaderMaterial({
    uniforms:u,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      uniform float seconds,gravity;
      varying float v;
      void main(){
        vec3 p=position+vec3(1.53*sin(.43*seconds+.72*position.z),.56*cos(.86*seconds+.81*position.x),.62*sin(.72*seconds+.21*position.y));
        vec4 q=modelViewMatrix*vec4(p,1.);
        float r=-q.z;
        gl_Position=projectionMatrix*q;
        gl_PointSize=clamp(25.4/(r+.13),1.,4.6);
        v=smoothstep(.48,3.,r)*(1.-smoothstep(17.,44.,r))*(.264+.194*sin(.965*seconds+23.*position.y));
      }`,fragmentShader:`
      varying float v;
      void main(){
        vec2 d=gl_PointCoord-.5;
        gl_FragColor=vec4(1.,.918,.588,v*(1.-smoothstep(.0,.266,dot(d,d))));
      }`
  }))
  motes.renderOrder=1
  return motes
}
export class World {
  constructor(canvas,quality='fine'){
    this.quality=quality
    this.scene=new T.Scene()
    this.scene.background=new T.Color(0x527379)
    this.lower=new T.Group()
    this.crest=new T.Group()
    this.scene.add(this.lower,this.crest)
    this.camera=new T.PerspectiveCamera(53,1,.039,395)
    this.reflCamera=this.camera.clone()
    this.capture=new T.WebGLRenderTarget(672,378,{type:T.HalfFloatType})
    this.lastMirror=-1
    this.renderer=new T.WebGLRenderer({canvas,powerPreference:'default',antialias:false,alpha:false,depth:true,stencil:false})
    this.renderer.toneMapping=T.ACESFilmicToneMapping
    this.renderer.toneMappingExposure=1.088
    this.renderer.debug.onShaderError=(gl,program,v,f)=>{
      const info=[gl.getProgramInfoLog(program),gl.getShaderInfoLog(v),gl.getShaderInfoLog(f)].join(' ')
      console.error(info)
      this.broken=info||'着色器不兼容'
    }
    if(!this.renderer.extensions.has('EXT_color_buffer_float'))this.capture.texture.type=T.UnsignedByteType
    this.moving=[]
    this.u={...reflectionUniforms(),...waterFilm(),...wickUniforms(),...waterUniforms(),...lampUniforms(),gravity:{value:0},imprints:{value:Array.from({length:5},()=>new T.Vector4(0,-750,0,0))},restFeet:{value:Array.from({length:4},()=>new V(0,-750,0))},pieces:{value:null},seconds:{value:0},footA:{value:new V()},footB:{value:new V()},lamp:{value:new V()},hearth:{value:[]},
      mirrorProjection:{value:new T.Matrix4()},mirrorMap:{value:this.capture.texture}}
    this.sectors=new Vestibule()
    Object.assign(this.u,sectionUniforms())
    this.shade=new Occlusion(this)
    this.cover=new T.ShaderMaterial({
      glslVersion:T.GLSL3,
      side:T.DoubleSide,depthTest:true,depthWrite:true,colorWrite:false,
      vertexShader:`
        void main(){
          mat4 basis=modelMatrix;
          #ifdef USE_INSTANCING
            basis=modelMatrix*instanceMatrix;
          #endif
          vec4 pos=basis*vec4(position,1.);
          gl_Position=projectionMatrix*viewMatrix*pos;
        }`,
      uniforms:this.u,
      fragmentShader:throughSection('out vec4 ink;void main(){ink=vec4(.0);}')})
    this.lens=new LanternLight(this.renderer)
    setOptics(T,this)
    this.rooms=new RoomLight(this)
    this.orb=sky(this.u)
    this.mirror=mirror(this.u)
    this.windowLake=lakeWindow(this.mirror)
    this.waterline=new Waterline(this)
    this.surfaceView=new DrySide(this)
    this.returnLight=new ReturnLight(this)
    this.scene.add(this.orb,this.mirror)
    this.lower.add(particulate(this.u))
    this.ambient=new T.HemisphereLight(0xd3e8ff,0xb87d58,1.51)
    this.sun=new T.DirectionalLight(0xffdfb4,2.253)
    this.rim=new T.DirectionalLight(0xffd69c,1.314)
    this.sun.position.copy(sunAxis).multiplyScalar(38)
    this.rim.position.set(-15,17,-31)
    this.oil=new T.PointLight(0xff9e4f,4.1,4.2)
    this.scene.add(this.ambient,this.sun,this.rim,this.oil)
    this.detail=1
    this.resize()
  }
  startSurfaces(){
    // These are the same lamp positions and return lip installed on the
    // finished cabin. Link the final code, never its unglazed predecessor.
    glaze(this);underRim(this)
    this.plate=wetPlate(this,dryBark(frag))
    // The direct path still needs the opaque wall and window programs.
    if(!globalThis.__bakingRadiance)this.checkFinishes=directFinishes(this)
    streetPrograms(this)
  }
  async load(set,onStream){
    const p=[0,0,0,0]
    const mark=(i,x)=>{p[i]=x;set(.05*p[0]+.66*p[1]+.15*p[2]+.14*p[3])}
    let [line,ride]=await Promise.all([readJSON('./line.json'),readJSON('./ride.json')])
    this.survey=new Survey(line,ride)
    mark(0,1)
    this.currentReady=currents(this.u)
    // Fetch the far shore and read the south-bank parts while the CPU worker
    // decodes the districts. Mount in the same scene slots as before. The
    // curtain still waits for the actual crown, glass, and both optical paths.
    if(!globalThis.__bakingRadiance){
      this.port().then(()=>{
        const r=this.renderer
        if(!r?.compile||!r.extensions.has('KHR_parallel_shader_compile'))return
        const prev=r.getRenderTarget()
        try{
          for(const target of [this.surfaceView.target,this.lens.negative]){
            r.setRenderTarget(target)
            r.compile(this.crest,this.camera,this.scene)
          }
        }finally{r.setRenderTarget(prev)}
      }).catch(()=>{}) // port() retries at the normal join point
      preparePortBark(T).catch(()=>{}) // Retried by joinCrown on a failed read.
      prepareCases()
      prepareFittings(this,GLTFLoader)
    }
    const rigReady=pair=>{
      // Their skinned layouts are visible in every street opening. Prepare
      // them while the district worker is still finishing the mesh stream.
      const r=this.renderer
      if(!globalThis.__bakingRadiance&&r?.compile&&r.extensions.has('KHR_parallel_shader_compile')){
        const target=r.getRenderTarget()
        try{
          r.setRenderTarget(this.lens.negative)
          r.compile(pair.root,this.camera,this.scene)
        }finally{r.setRenderTarget(target)}
      }
      return pair
    }
    const [manifest,companions,courier,workshop]=await Promise.all([
      streets(this,x=>mark(1,x),onStream),
      loadCompanions(this,(i,x)=>mark(2+i,x)).then(rigReady),
      loadCourier(this.u),mountShop(this,T,GLTFLoader),this.rooms.load()])
    performance.mark('chora:streets')
    this.workshop=workshop
    this.engraving=mountReading(workshop,T)
    this.field=mountDie(workshop,T)
    this.wicks=lightWicks(this.u)
    this.courier=courier;this.lower.add(courier);courier.visible=false
    this.companions=companions;this.manifest=manifest
    await closeBrewery(this)
    this.chairs=installChairs(this)
    this.stalls=installStalls(this)
    this.inn=installInn(this)
    await this.inn.ready
    this.overture=installOverture(this)
    this.skycar=installSkycar(this)
    this.swifts=installSwifts(this)
    this.collar=installCollar(this)
    this.ginkgoDrift=installDrift(this)
    this.tender=attachTender(this)
    installParcels(this)
    this.street=addStreet(this)
    this.fittings=await mountFittings(this,T,GLTFLoader)
    this.attachPlate?.()
    this.checkFinishes?.()
    // The lift hangs outside lower and the sky is absent from the dry
    // crown view. The actual display and the two optical surfaces use
    // different transfer functions. Link the cold variants before play.
    // Attach the same finishes that update() installs on the first frame.
    // An undefined clock leaves all animated transforms untouched.
    this.fittings.update()
    // Compile the close-up type and dot-matrix variants with the other
    // cold materials. The proxies share geometry and programs, never join
    // the live scene and do not change the visible captions or their LOD.
    const closeUps=new T.Group()
    for(const view of [this.engraving,this.field]){
      for(const [geometry,material] of view?.variants??[])closeUps.add(new T.Mesh(geometry,material))
    }
    // The close exhibit, dry crown and reflection are not visible at
    // the same time. Stage them on their real approaches, instead of
    // competing with the first few frames of the interactive title.
    this.prepareMarket=()=>this.marketReady??=this.prepareShell(null,this.lens.negative,closeUps).catch(()=>false)
    // Turning towards the first cabinet opens the camera cone onto the
    // instanced foliage and the gallery beyond the wall. Resolve those
    // layouts once, during the approach, also shared by the ordinary lift.
    this.prepareFittings=()=>this.fittingsReady??=this.prepareShell(null,this.lens.negative,this.fittings.root).catch(()=>false)
    this.prepareJourney=()=>this.shellReady??=(async()=>{
      const stage=async(...params)=>{
        await new Promise(done=>requestAnimationFrame(done))
        return this.prepareShell(...params)
      }
      if(!this.fittingsReady)await new Promise(done=>requestAnimationFrame(done))
      await this.prepareFittings()
      await stage(null,this.lens.negative,this.collar)
      await stage(this.materials[0],this.lens.negative)
      await stage(null,this.lens.negative,this.shutterSample)
      await stage(this.orb.material,this.capture,this.orb)
      return true
    })().catch(()=>false)
    this.vapour=installVapour(this,line.vapour)
    return this.survey
  }
  async prepareShell(material,target,subject){
    const r=this.renderer
    if(!r?.compile||(!this.plate&&!subject))return false
    const part=subject??this.skycar?.group?.children.find(o=>o.isMesh&&o.material===material&&!o.children.length)
    if(!part)return false
    const before=r.getRenderTarget()
    let linked
    try{
      r.setRenderTarget(target)
      linked=r.compile(part,this.camera,this.scene)
    }finally{r.setRenderTarget(before)}
    return reflect(r,linked)
  }
  port(){
    return this.loadPort??=new GLTFLoader().loadAsync('/assets/upper/port.glb').then(async({scene})=>{
      this.crest.position.copy(this.survey.origin)
      this.crest.quaternion.setFromRotationMatrix(this.survey.basis)
      this.crest.scale.setScalar(this.survey.line.scale)
      this.leaves=[];this.shores=[]
      scene.updateMatrixWorld(true)
      seatForeshore(scene)
      this.crownLinks=await joinCrown(T,scene)
      scene.traverse(obj=>{
        if(!obj.isMesh)return
        // The lake-bed bake of the upper project predates the through lift.
        // Trim it against the same 3.873 m moon pool and high-water datum as the Cycles shoot.
        if(obj.userData.atelierBole||obj.name.startsWith('Recessed_amber_vessel_'))return
        const shore=obj.name.startsWith('B78_')
        if(shore)this.shores.push(obj)
        const geo=obj.geometry
        geo.computeBoundingBox()
        if(obj.name.startsWith('Recessed_amber_vessel_')||geo.boundingBox.clone().applyMatrix4(obj.matrixWorld).min.y<-.22){
          const a=geo.getAttribute('position'), ix=geo.index.array
          const pos=new V(), cut=new Uint8Array(a.count)
          const centre=new V(-45.20,32,-23.63)
          const low=new Uint8Array(a.count)
          const world=this.survey.basis.clone().multiplyScalar(this.survey.line.scale)
          world.elements[15]=1
          world.setPosition(this.survey.origin).multiply(obj.matrixWorld)
          const toLocal=world.clone().invert()
          // The old island was built for the eye above the water. Carry its
          // submerged wood into the actual 3.22 m collar of the main root.
          // Compressing the flare vertically left a horizontal disk over it.
          const wood=shore?null:new Float32Array(a.count*3)
          for(let j=0;j<a.count;j++){
            pos.fromBufferAttribute(a,j).applyMatrix4(world)
            const dy=pos.y-32,r2=(pos.x-centre.x)**2+(pos.z-centre.z)**2
            cut[j]=Number(r2<3.873**2&&dy<.62)
            low[j]=Number(dy<-.21)
            if(wood){
              const rx=pos.x-5,rz=pos.z-9
              const radius=Math.hypot(rx,rz)
              const angle=Math.atan2(rz,rx)
              const flute=.149*Math.sin(angle*7+.326*dy)+.109*Math.cos(angle*12-.117*dy)
              const inner=1.934+.254*dy+.109*(radius-8.)+flute
              const reach=mix(Math.min(1,inner/Math.max(.01,radius)),1,between(dy,1.712,6.234))
              pos.x=5+rx*reach
              pos.z=9+rz*reach
              pos.applyMatrix4(toLocal).toArray(wood,3*j)
              cut[j]=0
            }
          }
          if(wood){
            geo.setAttribute('position',new T.BufferAttribute(wood,3))
            const n=geo.getAttribute('normal')
            geo.deleteAttribute('normal')
            geo.computeVertexNormals()
            const generated=geo.getAttribute('normal')
            const normal=new V()
            for(let j=0;j<a.count;j++){
              const y=pos.fromBufferAttribute(a,j).applyMatrix4(world).y
              if(y<=32.21)continue
              normal.fromBufferAttribute(generated,j).lerp(pos.fromBufferAttribute(n,j),between(y,32.21,37.827)).normalize()
              generated.setXYZ(j,normal.x,normal.y,normal.z)
            }
            geo.computeBoundingBox()
            geo.computeBoundingSphere()
          }
          const keep=[]
          for(let j=0;j<ix.length;j+=3){
            const a=ix[j],b=ix[j+1],c=ix[j+2]
            if(cut[a]+cut[b]+cut[c] || (shore&&low[a]*low[b]*low[c]))continue
            keep.push(a,b,c)
          }
          geo.setIndex(keep)
        }
        if(obj.name.startsWith('G6_')){
          this.leaves.push(obj)
          obj.material.color.setRGB(1.81,1.388,1.14)
        }
      })
      this.crest.add(scene)
      // firstView links the canopy with both target colour spaces.
      this.hasPort=true
    }).catch(err=>{this.loadPort=null;throw err})
  }
  outputSize(grade=this.quality){
    const w=Math.max(innerWidth,1),h=Math.max(innerHeight,1)
    const fine=grade!=='light'
    const n=Math.min(devicePixelRatio||1,Math.sqrt((fine?3888000:885760)/(w*h)))*(fine?1:this.detail)
    return {w,h,n,pixels:[Math.floor(w*n),Math.floor(h*n)]}
  }
  resize(){
    const {w,h,n}=this.outputSize()
    this.pendingSize=false
    this.camera.aspect=w/h
    this.camera.updateProjectionMatrix()
    if(this.quality!=='light'&&this.enamelReady)this.enamelReady()
    this.renderer.setDrawingBufferSize(w,h,n)
    this.capture.setSize(Math.round(488*Math.min(2.2,w/h)),488)
  }
  waterView(now){
    const height=this.camera.position.y
    if(this.u.registered.value||height<31.827||now-this.lastMirror<.071&&now>0)return
    this.lastMirror=now
    const cam=this.reflCamera.copy(this.camera)
    cam.position.y=64-height
    const dir=this.camera.getWorldDirection(new V())
    dir.y*=-1
    cam.up.copy(UP).applyQuaternion(this.camera.quaternion)
    cam.up.y*=-1
    cam.up.negate()
    cam.lookAt(dir.add(cam.position))
    cam.updateMatrixWorld()
    this.u.mirrorProjection.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    this.renderer.setRenderTarget(this.capture)
    this.lower.visible=this.mirror.visible=this.waterline.lens.visible=false
    // The lift collar is wholly underwater. It cannot reflect in the sky pass.
    const collar=this.collar,visible=collar?.visible
    if(collar)collar.visible=false
    try{this.renderer.render(this.scene,cam)}finally{
      if(collar)collar.visible=visible
      this.lower.visible=this.mirror.visible=true
      this.renderer.setRenderTarget(null)
    }
  }
  drawStreet(target=this.lens.negative,reuse=false){
    if(this.plate)return this.plate(target,reuse)
    if(!globalThis.__bakingRadiance)this.renderer.setRenderTarget(target)
    this.impress()
    this.renderer.setRenderTarget(null)
    const {calls,triangles}=this.renderer.info.render
    return {calls,triangles}
  }
  impress(){
    const {scene,camera,renderer:r,cover}=this
    if(globalThis.__bakingRadiance){r.render(scene,camera);return}
    const previous=scene.background,material=scene.overrideMaterial
    const layers=camera.layers.mask,auto=r.autoClear,update=scene.matrixWorldAutoUpdate
    r.autoClear=false
    try{
      scene.background=null
      r.setClearColor(previous,1)
      r.clear(true,true,false)
      scene.overrideMaterial=cover
      camera.layers.set(25)
      r.render(scene,camera)
      scene.matrixWorldAutoUpdate=false
      scene.overrideMaterial=material
      camera.layers.mask=layers
      r.render(scene,camera)
    }finally{
      r.autoClear=auto
      scene.matrixWorldAutoUpdate=update
      scene.background=previous
      scene.overrideMaterial=material
      camera.layers.mask=layers
    }
  }
  draw(shot,now){
    this.inn?.update(shot,now)
    // A city-wide return can have a roof between its two cameras. Expose
    // both viewpoints at the same instant without moving the walking party.
    // Also used for taking off from a long-lens section inside a building.
    // Never applied to walking, track changes or the lift.
    if(shot.handoff){
      const air=shot.handoff.air
      const crew=[shot.woman,...shot.party]
      const flags=crew.map(m=>m.hide)
      for(const m of crew){
        const x=air.p.clone().sub(m.p)
        const h=T.MathUtils.clamp(x.dot(m.u),.11,m===shot.woman?.997:2.257)
        m.hide=x.addScaledVector(m.u,-h).lengthSq()<(h>1 ? .289 : .19)
      }
      this.expose({...shot,handoff:null,cue:null,focalPlane:undefined,heldOptics:this.lens.retain(air),
        section:air.section||0,bridgeSlab:air.bridgeSlab||0,hallRail:air.hallRail,returnArc:air.returnArc||0,porch:air.porch||0,bendRail:air.bendRail||0,near:air.near,cam:air},now)
      this.lens.hold()
      crew.forEach((m,i)=>m.hide=flags[i])
    }
    this.expose(shot,now)
    if(shot.handoff)this.lens.join(shot.handoff.mix)
    else this.lens.clearHold()
  }
  expose(shot,now,prepare=null){
    const {cam,woman,man,open,height}=shot
    const camera=this.camera
    camera.position.copy(cam.p);camera.quaternion.copy(cam.q)
    this.chairs(camera.position)
    const vfov=cam.fov+Math.min(23,Math.max(0,1.568-camera.aspect)*16.75)*(1-between(camera.position.y,26,32.14))
    const near=shot.near||.039
    if(vfov!==camera.fov||Math.abs(camera.near-near)>.000001){
      camera.near=near;camera.fov=vfov;camera.updateProjectionMatrix()
    }
    const h=cam.p.y
    this.waterline.arm(shot)
    // Keep the canopy for as long as the transmitted image still samples
    // it. The far film, DrySide and the mirror leave together at the rim.
    this.crest.visible=!(shot.flying&&h>29.19)&&!(this.u.registered.value&&h>=31.031)
    sectionAt(this,shot)
    const above=between(h,30.82,35.2)
    this.orb.position.copy(cam.p)
    const night=shot.gravity??0
    this.u.gravity.value=night
    this.ambient.intensity=mix(1.421,.461,above)*(1-.22*night)
    this.sun.intensity=mix(2.577,1.64,above)*(1-.335*night)
    this.rim.intensity=mix(1.14,2.338,above)*(1+.079*night)
    this.sun.color.setHex(0xffdfb4).lerp(new T.Color(0xd5dffa),night)
    this.rim.color.setHex(0xffd69c).lerp(new T.Color(0xffbb99),night)
    this.ambient.color.setHex(0xd3e8ff).lerp(new T.Color(0xcebccc),night)
    this.ambient.groundColor.setHex(0xb87d58).lerp(new T.Color(0xc6888d),night)
    this.renderer.toneMappingExposure=mix(1.099,.811,above)
    this.u.seconds.value=now
    this.draught?.(now)
    this.vapour?.(camera,now)
    this.u.lamp.value.set(-45.2,height+2.393,-23.63)
    this.oil.position.copy(this.u.lamp.value)
    this.companions.update(shot,now)
    if(this.courier){
      this.courier.visible=!!shot.courier
      if(shot.courier){
        const {p,q,t,d}=shot.courier
        poseCourier(this.courier,p,q,t,d,shot)
      }
    }
    // The rolling chassis and each of the four planted heels make their
    // own penumbra. The local sole direction follows the authored roll.
    const im=this.u.imprints.value
    if(!this.soles){
      const [a,b]=this.companions.root.children
      this.soles=[a.getObjectByName('BootL'),a.getObjectByName('BootR'),
        b.getObjectByName('M_·_boot_1'),b.getObjectByName('M_·_boot_-1')]
    }
    for(let j=0;j<4;j++){
      const actor=j<2?woman:man,foot=this.soles[j],v=im[j]
      if(!actor||actor.hide||!foot){v.set(0,-750,0,0);continue}
      const h=j<2?.054:.14442
      const pos=new V(0,-h/.87,j<2?.018:.027).applyMatrix4(foot.matrixWorld)
      const gap=Math.max(0,pos.clone().sub(actor.p).dot(actor.u||UP))
      v.set(pos.x,pos.y,pos.z,1-T.MathUtils.smoothstep(gap,.011,.185))
    }
    if(shot.courier){
      const p=shot.courier.p
      im[4].set(p.x,p.y,p.z,1)
    }else im[4].set(0,-750,0,0)
    for(let i=0;i<6;i++){
      const f=i===0?woman:i===1?man:shot.party?.[i-1]
      const foot=i===0?this.u.footA.value:i===1?this.u.footB.value:this.u.restFeet.value[i-2]
      if(!f||f.hide)foot.set(0,-750,0)
      else foot.copy(f.p)
    }
    const si=Math.sin,co=Math.cos
    for(const {obj,m,start,axis} of this.moving){
      switch(m.kind){
        case 'bell':landingBell(obj,m.part,start,shot.liftTime);break
        case 'postbag':postbag(obj,m,now);break
        case 'ripple':ripple(obj,m,now);break
        case 'bench':bench(obj,m,start,now);break
        case 'gear':obj.quaternion.setFromAxisAngle(axis,m.speed*now);break
        case 'spool':obj.quaternion.setFromAxisAngle(axis,m.speed*height);break
        case 'fall':obj.scale.y=1+m.speed*height;break
        case 'returnWeight':obj.position.y=start.y-height;break
        case 'carrierRoller':obj.position.y=start.y+height;obj.quaternion.setFromAxisAngle(axis,m.speed*height);break
        case 'needle':obj.position.y=start.y+height;obj.quaternion.setFromAxisAngle(axis,Math.max(height,0)/34.34*Math.PI*1.575);break
        case 'sleeve':obj.position.y=start.y+Math.max(0,height-28.34);break
        case 'door':obj.rotation.y=m.speed*.665*open
        case 'lift':obj.position.y=height;break
        case 'sway':obj.rotation.x=m.speed*(si(now*1.94+m.phase)*.62+.33*co(.971*now));obj.rotation.z=-m.speed*.31*co(1.33*now+2*m.phase);break
        case 'drift':{
          const k=m.speed*1.913
          obj.position.copy(start).add(new V(1.536*si(.134*now+k),.38*co(.424*now+k)+.53*si(.129*now),-.67*si(.238*now+.4+k)))
          obj.rotation.y=.214*si(.25*now+k);obj.rotation.x=.038*si(.71*now+k);break}
        case 'breeze':obj.rotation.x=.014*si(1.77*now+m.speed);obj.rotation.z=.018*co(1.478*now+m.speed);break
      }
    }
    this.skycar?.(height,open,now,cam.p)
    this.swifts?.(shot,now)
    this.ginkgoDrift?.(shot,now)
    shot.readArc=this.reader?.step(shot)
    this.tender?.(shot)
    this.overture?.(shot,now)
    this.stalls?.update(shot,now)
    this.street?.update(shot,now,shot.delta??0,!!shot.calm)
    this.fittings?.update(shot,now)
    if(this.workshop){
      const {atelier:a}=shot
      const nearShop=!!a||cam.p.distanceToSquared(shopCentre)<64*64
      this.workshop.root.visible=nearShop
      if(nearShop){
        this.workshop.pose(shot.calm?0:now,this.stalls.light.w,a?.demo,a?.feature)
        const lens=a?{p:cam.p.toArray(),mm:12/Math.tan(camera.fov*Math.PI/360)}:null
        const pixels=this.renderer.domElement.height
        this.engraving?.update(lens,pixels)
        this.field?.update(lens,pixels)
      }
    }
    if(this.leaves){
      const sway=si(now*.78)+.216*si(now*2.36)
      for(const obj of this.leaves)obj.rotation.y=.003*sway
    }
    // The live upper render already supplies the bank to all transmitted rays.
    // Its low-detail proxy would otherwise float into the air beneath the wave.
    if(this.shores)for(const o of this.shores)o.visible=!this.u.registered.value && h>31.902
    if(prepare)return firstView(this,prepare)
    if(!this.marketReady&&(shot.atelier||shot.d>13&&shot.d<42))this.prepareMarket?.()
    // Looking back across the inverted walk can expose the south arcade
    // before the lift. Share the existing asynchronous material preparation
    // with that approach, including arrivals by map. Keep title load separate.
    if(!this.fittingsReady&&(shot.atelier||shot.d>=70&&shot.d<=134))this.prepareFittings?.()
    if(!this.shellReady&&(shot.onLift||shot.d>134||shot.flying))this.prepareJourney?.()
    this.shade.update(woman,man,shot.party,shot.courier)
    this.rooms.focus(cam.p)
    if(this.u.hasRelief)this.u.hasRelief.value=this.quality!=='light'&&this.u.relief.value.image.width>1?1:0
    const sheltered=shot.room==='folio'&&!shot.flying&&!shot.onLift&&this.plate&&belowSkylight(camera)
    this.orb.visible=!sheltered
    if(sheltered){
      this.crest.visible=false
    }else{
      this.returnLight.draw(now)
      this.surfaceView.draw(now)
      this.waterView(now)
    }
    this.waterline.position(camera)
    this.mirror.visible=!sheltered&&!(this.u.registered.value&&h>=31.031)
    this.lower.visible=!this.u.registered.value||h<33.17
    const throughCage=!!shot.onLift&&h<29.1&&!shot.flying&&!globalThis.__bakingRadiance
    this.sectors.draw(camera,this,throughCage,!!sheltered)
    this.windowLake(camera,throughCage)
    const cue=shot.cue??{}
    if(cue.wick&&this.companions.lampCentre?.(actualWick)){
      const depth=-actualWick.applyMatrix4(camera.matrixWorldInverse).z
      if(depth>camera.near+.11)shot.focalPlane=mix(cue.focus,depth,cue.wick)
    }
    this.lens.setFocus(shot,this)
    this.lens.shutter.start(camera,this,now)
    const cueWeight=shot.interrupt?.blade
    if(shot.interrupt?.black===1&&this.companions.revealReady)prepareDissolve(this.lens)
    if(!shot.interrupt&&this.lens.costumes)releaseDissolve(this.lens)
    this.lastDraw=cueWeight>0&&cueWeight<1&&shot.interrupt.flash===3&&this.companions.revealed
      ?dissolve(this,shot):this.drawStreet()
    this.lens.shutter.restore(camera)
    this.lens.expose(1-between(h,30.85,33.38))
    if(this.broken)throw Error(this.broken)
  }
}
