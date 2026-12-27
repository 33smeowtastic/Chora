/** The underside of the water is an optical surface, not the sky sphere.
 * The dry side of the plane, looking from the submerged eye, includes the
 * live wood and moving canopy. City radiance comes from the four lake probes.
 * The portal supplies its own transmitted view during the actual crossing. */
import * as T from 'three'
import {ramify,shoreDistance} from './ramify.mjs'
export const waterFilm=()=>({
  crownProjection:{value:new T.Matrix4()},crownView:{value:null},dryView:{value:0},
  facets:{value:null},currents:{value:0}
})
export async function currents(u){
  try {
    const res=await fetch('./scans/swell.bin')
    if(!res.ok)throw Error('spectrum '+res.status)
    const data=new Uint8Array(await res.arrayBuffer())
    if(data.byteLength!==256*256*4*3)throw Error('spectrum size')
    const tex=new T.DataArrayTexture(data,256,256,3)
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.generateMipmaps=true
    tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
    tex.anisotropy=2
    tex.needsUpdate=true
    u.facets.value=tex
    u.currents.value=1
    return true
  }catch(e){console.warn('水面使用长涌',e.message);return false}
}
const P=new T.Vector3()
export class DrySide{
  constructor(w){
    this.w=w
    this.boughs=ramify(w)
    this.target=new T.WebGLRenderTarget(640,360,{type:w.capture.texture.type,depthBuffer:true})
    w.u.crownView.value=this.target.texture
    this.cam=w.camera.clone()
    this.colour=new T.Color()
    this.last=-10
  }
  draw(t){
    const {hasPort,camera,scene,renderer:r,orb,waterline,lower,mirror,u}=this.w
    const h=camera.position.y
    // The lift registers early. Branches and their ripples share the 23–29.1 m fade.
    this.boughs.visible=h<29.1&&!globalThis.__bakingRadiance
    // If a visitor beats the stream to the root, let the missing portion
    // of the high canopy resolve through the moving shallows. Do this
    // only once on arrival, never on a pan back or a second crossing.
    if(!hasPort){
      this.unreadyAt=t
      ;(this.unreadyEye??=new T.Vector3()).copy(camera.position)
      ;(this.unreadyView??=new T.Quaternion()).copy(camera.quaternion)
    }
    if(!hasPort||(u.registered.value&&h>=31.031)||h>31.976||globalThis.__bakingRadiance){u.dryView.value=0;return}
    const newShot=this.unreadyAt!=null&&(camera.position.distanceToSquared(this.unreadyEye)>4.84||camera.quaternion.angleTo(this.unreadyView)>.41)
    const opacity=this.unreadyAt==null||!t||t<this.unreadyAt||newShot ? 1 :
      T.MathUtils.smoothstep(t-this.unreadyAt,0,.48)
    if(opacity===1)this.unreadyAt=null
    if(u.dryView.value)u.dryView.value=opacity
    // The crown is confined to the cone over the trunk.
    const off=P.set(5,48,9).sub(camera.position)
    const view=off.clone().normalize().applyQuaternion(camera.quaternion.clone().invert())
    if(view.z>.65||off.length()>112){u.dryView.value=0;return}
    const c=this.cam
    const scale=this.w.quality==='light'?.53:1
    const field=Math.min(123,camera.fov*1.59)
    const motion=c.position.distanceToSquared(camera.position)
    const interval=motion>.024?(.068+.043*(1-scale)):.203
    if(u.dryView.value&&Math.abs(t-this.last)<interval&&c.quaternion.angleTo(camera.quaternion)<.066&&motion<.196&&c.aspect===camera.aspect&&Math.abs(field-c.fov)<5.4)return
    const detail=scale<1?496:662
    this.target.setSize(Math.min(1464,Math.round(detail*camera.aspect*scale)),Math.round(detail*scale))
    this.last=t
    c.copy(camera);c.fov=field;c.updateProjectionMatrix()
    c.updateMatrixWorld()
    u.crownProjection.value.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)
    const bg=scene.background,alpha=r.getClearAlpha(),was=[lower,mirror,orb,waterline.lens].map(a=>a.visible)
    const old=r.getRenderTarget()
    r.getClearColor(this.colour)
    // The moving car is mounted outside lower. The submerged shell
    // cannot project onto the dry crown. Leave the upper gate, lifting
    // cables and headframe in place even when looking straight up.
    const inside=[]
    if(u.lamp.value.y<28.7)for(const {obj,m} of this.w.skycar?.crew??[]){
      if(obj.visible&&(m.kind==='lift'||m.kind==='door'||m.kind==='needle')){
        inside.push(obj);obj.visible=false
      }
    }
    lower.visible=mirror.visible=orb.visible=waterline.lens.visible=false
    scene.background=null;r.setClearColor(0x000000,0)
    try{
      r.setRenderTarget(this.target)
      r.render(scene,c)
      u.dryView.value=opacity
    }finally{
      r.setRenderTarget(old);r.setClearColor(this.colour,alpha)
      for(const obj of inside)obj.visible=true
      scene.background=bg
      ;[lower.visible,mirror.visible,orb.visible,waterline.lens.visible]=was
    }
  }
}
export const summit=`
    uniform sampler2DArray facets;
    uniform sampler2D crownView;
    uniform mat4 crownProjection;
    uniform float dryView,currents;
    // The three spectra have independent travel, support and azimuth.
    // Use explicit differentials at the horizon. Advection never follows
    // the eye or changes phase when the cast comes to a standstill.
    vec4 train(vec2 p,vec2 dx,vec2 dy,float L,float i,vec2 flow){
      vec2 at=(p+flow*seconds)/L;
      return textureGrad(facets,vec3(at,i),dx/L,dy/L)-.5;
    }
    void main(){
      vec3 e=cameraPosition-vWorld;
      float r=length(e);
      e/=max(.001,r);
      vec2 p=vWorld.xz;
      vec2 dx=dFdx(p),dy=dFdy(p);
      float swell=dot(p,vec2(.754,-.88))-.85*seconds;
      float crossing=dot(p,vec2(.337,1.564))+seconds;
      float ridge=dot(p,vec2(.789,.346))+.47*seconds+.17*cos(.875*swell);
      vec2 slope=.042*vec2(.754,-.88)*cos(swell)+.024*vec2(.337,1.564)*cos(crossing);
      slope+=vec2(.027,.013)*sin(ridge);
      float lift=.31*sin(swell)+.211*sin(crossing)-.19*cos(ridge);
      float peak=.13*lift;
      float caplet=0.;
      if(currents>.5){
        vec2 slip=.089*vec2(cos(crossing),sin(.72*swell));
        vec2 anisotropy=vec2(.366,.914);
        vec2 bed=p;
        p*=anisotropy;
        dx*=anisotropy;
        dy*=anisotropy;
        vec4 mainSea=train(p,dx,dy,23.31,0.,vec2(-.28,.89));
        vec4 surge=train(p+slip,dx,dy,13.74,1.,vec2(.611,-.327));
        vec4 lenslet=train(p+slip*.66+mainSea.xy*.23,dx,dy,5.346,2.,vec2(.094,.343));
        p=bed;
        float eddy=smoothstep(.2,.89,field(p*.078+.012*seconds));
        float capillary=mix(.51,1.,eddy)*(1.-smoothstep(36.,97.,r)*.69);
        slope+=(mainSea.xy*.271+surge.xy*.222+lenslet.xy*.114*capillary)*vec2(.628,1.29);
        // A short cross sea interrupts the long specular paths along
        // the cap. Keep explicit gradients, including at a grazing angle.
        mat2 curl=mat2(.846,.533,-.533,.846);
        vec4 riffle=train(curl*bed+slip*.46+.17*mainSea.yx,curl*(dx/anisotropy),curl*(dy/anisotropy),3.28,2.,vec2(-.191,.151));
        slope+=capillary*riffle.xy*vec2(.116,.097);
        lift+=mainSea.w*.83+surge.w*.404+lenslet.w*.228+riffle.w*.107*capillary;
        peak+=riffle.z*.276*capillary;
        peak+=mainSea.z*.427+surge.z*.542+lenslet.z*.381;
        // The far face lies in the wind shadow of the town. Long, crossing
        // wave trains carry the reflection. Suppress unresolved glints before
        // the Fresnel test instead of stippling every little crest in silver.
        if(gravity>.0001){
          mat2 wind=mat2(.797,-.604,.604,.797);
          vec2 tangentX=dx/anisotropy,tangentY=dy/anisotropy;
          vec2 drift=vec2(.29*surge.w,.68*mainSea.w)+.12*slip;
          vec4 tide=train(wind*bed+drift,wind*tangentX,wind*tangentY,37.84,0.,vec2(.397,.193));
          vec2 longWave=vec2(.048,.035)*cos(.66*ridge)+vec2(-.022,.049)*sin(.55*swell+.34*lift);
          vec2 windSlope=(tide.xy*wind)*.22+mainSea.xy*vec2(.104,.237)+surge.xy*.082;
          float reach=1.-.56*smoothstep(17.,88.,r);
          vec2 leeSlope=longWave+windSlope+reach*(.039*lenslet.xy+.022*riffle.xy);
          slope=mix(slope,leeSlope,gravity);
          peak=mix(peak,.379*tide.z+.267*mainSea.z+.101*surge.z+.041*lift,gravity);
          lift=mix(lift,.802*lift+.561*tide.w,gravity);
          caplet=tide.w*.27+mainSea.w*.36+.177*surge.w;
        }
      }
      // Short waves wrap each section on the near shore. Their centres
      // are the exact waterline knots of the five branches in ramify.mjs.
      ${shoreDistance}
      float shore=(1.-.7*smoothstep(.14,.93,gravity))*
        (1.-smoothstep(23.,29.1,cameraPosition.y))*smoothstep(.18,.55,-e.y);
      float gust=sin(1.63*p.x+.571*p.y+.39*seconds+.81*lift);
      float chaff=sin(2.43*p.y-.818*p.x-.317*seconds+4.7*peak);
      float meander=atWood+.216*lift+.163*gust+.136*chaff;
      float cap=shore*(1.-smoothstep(.14,3.41,meander));
      float widthOfWake=clamp(fwidth(meander),.036,.611);
      float track=meander*(6.31+.844*gust)-1.413*seconds+1.77*lift+.71*chaff;
      float broken=smoothstep(-.13,.846,.64*chaff+.56*gust+peak*1.282);
      float echo=cap*(1.-smoothstep(.123,.47,widthOfWake))*sin(track)*(.239+.731*broken);
      // Recover the gradient in lake metres even when the eye is oblique.
      vec2 ux=dFdx(p),uy=dFdy(p);
      float det=ux.x*uy.y-ux.y*uy.x;
      vec2 grad=vec2(uy.y,-uy.x)*dFdx(atWood)+vec2(-ux.y,ux.x)*dFdy(atWood);
      slope+=.041*echo*grad*sign(det)/max(.00001,length(grad));
      vec2 q=-slope*.52;
      float h=clamp(.415+.52*lift,.01,.993);
      vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
      vec3 refl=reflect(-e,n);
      float alignment=clamp(abs(dot(e,n)),0.,1.);
      float gate=pow(1.-alignment,4.);
      float far=smoothstep(42.,162.,r);
      float cusp=smoothstep(.031,.288,peak);
      vec3 axis=normalize(vec3(.61,.817,.45));
      float sunCos=max(0.,dot(refl,axis*vec3(1.,-1.,1.)));
      float glint=pow(sunCos,49.);
      float heart=1.-smoothstep(5.,23.,length(p-vec2(5.,9.)));
      float height=max(0.,-e.y);
      float width=clamp(fwidth(alignment)*1.3,.009,.154);
      float opening=smoothstep(.658-width,.663+width,alignment);
      vec3 refracted=refract(-e,-n,1.331);
      float pane=smoothstep(.632-width,.679+width,alignment);
      vec3 skylight=normalize(mix(-e,refracted,.831*opening));
      float elevation=smoothstep(.017,.913,skylight.y);
      vec3 sky=mix(vec3(.161,.751,.766),vec3(.021,.38,.54),elevation);
      float glider=max(0.,dot(skylight,axis));
      sky+=vec3(1.41,1.102,.517)*(pow(glider,27.)+.078*pow(glider,5.12));
      float pool=smoothstep(-.07,.619,-refl.y);
      float fold=sin(.296*p.y+.188*p.x+.947*lift+.111*seconds);
      float rim=smoothstep(.476,.663,alignment)-smoothstep(.666,.796,alignment);
      float windows=smoothstep(.18,.91,field(p*.022+vec2(.114,.661)+.006*seconds));
      float spec=pow(max(0.,1.-alignment),3.);
      float TIR=1.-opening;
      float stripe=clamp(.41*lift+.16*fold+.32*peak,-.52,.62);
      float shelf=smoothstep(-.51,.69,.514*fold+lift+peak);
      vec3 ocean=mix(vec3(.064,.357,.389),vec3(.009,.123,.149),pool);
      vec3 city=vec3(.05,.117,.136);
      if(lit>.5)city=underGlass(vWorld,refl,.18+1.341*far);
      float reflectedLight=.36;
      if(hasLagoon>.5){
        vec4 land=upside(vWorld,refl,r);
        city=mix(city,land.rgb,land.a*.891);
        reflectedLight+=.443*land.a;
      }
      float gild=dot(city,vec3(.281,.608,.111));
      vec3 calm=mix(vec3(.021,.219,.282),vec3(.072,.611,.617),windows);
      vec3 below=mix(calm*vec3(.681,.791,.845),city*vec3(.636,.952,.998)+vec3(.011,.113,.163),reflectedLight);
      below+=vec3(.076,.317,.298)*max(.0,(lift*.66+.154*fold+.31))*windows;
      below*=.741+.148*pool+.552*stripe+.247*rim;
      below+=vec3(.104,.296,.331)*spec;
      float fresnel=.0203+.9797*pow(1.-max(0.,refracted.y),5.);
      // Outside the critical angle a moving piece of the city is visible.
      // Inside it the warm sky and the ginkgo appear under refracted rays.
      vec3 through=mix(vec3(.135,.62,.77),sky,.766)+vec3(.348,.21,.055)*windows;
      float scatter=clamp(.167+.448*windows+.217*height-.33*pool,.13,.789);
      vec3 deep=mix(below,through,opening*(1.-fresnel)*.762);
      float slit=abs(refl.y);
      float alpha=.993;
      float shadowLeaf=0.;
      // Sample the actual tree at the upper end of this same ray.
      if(dryView>.0001){
        vec3 delta=normalize(mix(-e,refracted,.425*opening)+vec3(-slope.x,0.,-slope.y)*.58);
        // The bright cone opens over the great root. The last fathoms
        // of the ray are in air. At the edge, compression bends high
        // boughs into view while the submerged foot remains stationary.
        float toStem=distance(p,vec2(5.,9.));
        float arch=smoothstep(1.42,8.28,toStem)*(1.-smoothstep(28.,55.,toStem));
        float front=smoothstep(.12,.82,height)*(1.-smoothstep(12.,28.,cameraPosition.y));
        // In the quiet pool next to the buttress the undulation has a
        // longer period than the wind ripples in mid-channel. Keep a
        // legible branch behind the shorter wavelets on the surface.
        float lee=front*(1.-smoothstep(21.,39.,toStem));
        delta=normalize(mix(delta,-e,.958*lee));
        vec3 aim=vWorld+delta*17.8;
        aim.y+=front*arch*(37.4+.72*fold);
        aim.xz=mix(aim.xz,vec2(5.,9.),.237*front*arch);
        vec4 clip=crownProjection*vec4(aim,1.);
        vec2 st=clip.xy/max(.031,clip.w)*.5+.5;
        vec2 edge=min(st,1.-st);
        float safe=smoothstep(.001,.037,min(edge.x,edge.y));
        vec4 tree=texture2D(crownView,st);
        float bough=smoothstep(.018,.56,tree.a)*safe;
        bough*=1.-registered*smoothstep(28.601,31.511,cameraPosition.y);
        // This is the transmission pass. It already contains leaf
        // occlusion and directional light from the real upper crown.
        // A second sun image should not flatten its shaded side.
        float canopy=clamp(bough*(.771+.195*pane+.143*heart),.0,.99);
        float mottled=smoothstep(.32,1.29,tree.r+tree.g*.35);
        float gold=smoothstep(.033,.13,tree.r-tree.b)*smoothstep(.02,.128,tree.g);
        float thin=mix(.682,1.,mottled)*(1.+.14*gold*lee);
        vec3 leaf=max(vec3(.0),pow(max(vec3(.0),tree.rgb),vec3(1.+.24*lee))-.015)*vec3(1.161,.934,.601);
        leaf*=mix(vec3(1.),vec3(1.268,1.612,1.045),gold)*thin*(.912+.274*h+.303*peak);
        leaf+=mix(1.,.13,lee)*vec3(.286,.134,.012)*gold*(.62+.91*rim+.65*windows);
        leaf*=mix(1.,.858,lee)*vec3(1.05,.921,.694);
        leaf+=vec3(.013,.023,.021)+ocean*(.041+.076*rim);
        deep=mix(deep,leaf,dryView*max(canopy,bough*gold*.943));
        shadowLeaf=dryView*canopy*(.941-.258*mottled-.071*gold);
      }
      float fray=smoothstep(.119,.318,peak+.067*fold)*smoothstep(.0,.26,abs(slope.y));
      float spark=smoothstep(.686,.941,alignment+.17*glider+.091*fold);
      deep+=vec3(.051,.309,.316)*(rim*.178+cusp*.107+fray*.123);
      float transmit=(1.-shadowLeaf)*mix(1.,.488,smoothstep(.05,.29,shadowLeaf));
      deep+=transmit*vec3(2.53,1.974,1.014)*(glint*.62+2.67*pow(sunCos,249.)+.164*spark*rim);
      deep+=transmit*vec3(1.724,.849,.23)*heart*(spark+.074*fold)*(.068+.315*fray+.267*cusp);
      // Turbidity grows with path length. A broad band of skylight above the
      // west arcade separates the silhouetted bridge from the dark gallery.
      vec3 afar=mix(vec3(.428,.721,.826),vec3(.096,.343,.412),height);
      float air=smoothstep(23.,126.,r);
      vec3 veil=mix(afar*.741,afar*vec3(1.171,1.09,1.02),windows);
      deep=mix(deep,veil,.642*air*(1.-.566*shadowLeaf));
      // Thin, bright crests break up the silver patch. At a shallow eye the
      // unresolved facets integrate into cyan, instead of long stretched bands.
      float sunpool=smoothstep(.27,.969,glider);
      float edgeWave=smoothstep(.036,.233,peak+.032*fold+.104*lift);
      float stroke=smoothstep(.45,.74,abs(sin(9.33*alignment+9.4*peak+1.91*lift)));
      deep*=mix(vec3(.741,.996,1.007),vec3(1.),(.178+.788*heart)*(.31+.69*opening));
      float sparkle=sunpool*(.121+1.33*pow(sunCos,21.)+.756*heart)*(1.-.715*shadowLeaf);
      deep+=vec3(1.114,1.063,.834)*stroke*edgeWave*sparkle;
      float contact=1.-smoothstep(.042,.149+widthOfWake,abs(meander-.112));
      float glimmer=smoothstep(.09,.731,.48+.42*fold+1.87*peak+.36*lift);
      float braid=smoothstep(.531,.983,cos(track)+.27*peak+.157*stroke)*broken;
      float foam=cap*((.241+.421*broken)*contact+(.143+.472*glimmer)*braid);
      deep*=1.-.214*cap*smoothstep(-.32,.66,-echo+.28*fold);
      deep+=vec3(1.41,.818,.203)*foam*(.147+.61*glimmer+.51*edgeWave);
      deep+=vec3(1.063,1.017,.779)*cap*stroke*glimmer*(.19*contact+.311*braid);
      float slip=smoothstep(30.33,31.915,cameraPosition.y)*(1.-smoothstep(.0,.077,height));
      deep=mix(deep,vec3(.059,.273,.289)+vec3(.261,.472,.501)*windows+.081*stripe,slip*.939);
      deep*=.918+.123*shelf;
      if(gravity!=0.){
        // A second light source over the same lake. Keep the refracted
        // tree, city probes and capillary film in the red hour as well.
        // The slope points the small silver flashes, not the position of
        // the broad swell. That keeps a roll from exposing parallel bars.
        float incident=dot(max(deep,vec3(0.)),vec3(.226,.673,.101));
        float image=dot(max(below,vec3(0.)),vec3(.306,.553,.141));
        vec2 leeWind=vec2(-.114,.091)*seconds;
        vec2 poolUV=p*.061+.118*vec2(peak,lift)+.103*refl.xz;
        float cloud=field(poolUV+leeWind*.082);
        float lace=field(poolUV*3.74+leeWind*.287);
        float current=clamp(.56*cloud+.32*windows+.12*lace,.0,1.);
        float basin=smoothstep(.23,.86,current+.161*height+.098*lift);
        float tint=clamp(incident*.814+image*.397,0.,1.);
        vec3 ink=mix(vec3(.002,.003,.008),vec3(.028,.004,.009),.27+.71*current);
        vec3 ruby=mix(vec3(.074,.005,.011),vec3(.24,.009,.016),basin);
        float metal=smoothstep(.105,.766,incident+.16*image+.123*peak);
        float jet=clamp(.718+.379*height-.416*metal,.32,1.);
        vec3 burn=mix(ink,ruby,smoothstep(.096,.612,tint+.062*peak)*jet);
        burn+=.143*min(city,vec3(1.1))*vec3(.79,.821,.905)*(.912-.327*opening);
        vec3 argent=vec3(.649,.83,1.028);
        float moon=pow(sunCos,28.)+.357*pow(glider,19.);
        // Reflected moonlight opens out across the crest in broad, soft
        // pools. Only a few ridges catch an outline inside those pools.
        float roll=.46*field(p*.055+leeWind*.17)+.32*cloud+.22*windows;
        float pathLight=smoothstep(.34,.8,roll+.249*moon+.059*caplet);
        float lobe=smoothstep(.02,.49,.62*peak+.314*lift+.246*caplet+.209*dot(slope,vec2(.724,.69)));
        float coat=smoothstep(.05,.91,metal)*(.21+.72*pathLight);
        float streak=smoothstep(.167,.4,.68*peak+.129*lift+.21*caplet+.272*dot(slope,vec2(-.42,.907)));
        float silver=(.123+.153*moon+.082*rim)*coat;
        silver+=(.025+.151*pathLight+.066*moon)*lobe*lobe;
        silver+=(.173+.342*moon)*pathLight*pathLight*streak;
        // A narrow break in the cloud bank appears only in the reflected
        // solid angle of the opening. Keep the whole rest of the lake quiet.
        float lightGap=dot(refl,normalize(vec3(.543,-.637,.415)));
        float slitLight=smoothstep(.934,.987,lightGap);
        float crestLight=smoothstep(.079,.32,.39*lift+.44*peak-.53*slope.y+.06*caplet);
        float windowSun=pow(max(0.,lightGap),193.);
        silver+=.352*pow(sunCos,114.)*(.54+.46*lobe);
        silver+=(.233*slitLight+.426*windowSun)*crestLight;
        silver+=.044*pathLight*edgeWave*edgeWave*rim;
        // Resolve only the shoulders of the bright reflection into little
        // wave fronts. There is no screen-space grain in the dark water.
        float glade=smoothstep(.807,.978,max(sunCos,lightGap))*smoothstep(.11,.45,silver);
        float flake=.68*lift+.51*peak+.35*caplet+.233*fold+.718*dot(slope,vec2(-.28,.96));
        float parting=smoothstep(-.141,.166,flake);
        float lip=smoothstep(.032,.217,flake)*(1.-smoothstep(.221,.437,flake));
        silver*=1.-glade*.72*(1.-parting);
        silver+=glade*lip*.269;
        silver*=1.-.56*shadowLeaf;
        burn*=1.-.55*smoothstep(.044,.351,silver);
        burn+=argent*silver;
        burn+=vec3(.231,.059,.009)*shadowLeaf*clamp(incident-.291,.0,1.18);
        burn=mix(burn,vec3(.087,.053,.069),smoothstep(56.,155.,r)*.721);
        deep=mix(deep,burn,gravity);
      }
`
