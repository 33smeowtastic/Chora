import {mantleGLSL} from './mantle.mjs'
/** Sun projected onto all of the fixed streets, then the moving silhouettes.
 * Occluders are the indexed meshes already in use. Transparent casements do
 * not black out the rooms. The smaller frustum follows local gravity on the
 * wall, the underside of the bridge, and inside the lift.
 */
import * as T from 'three'
const V=T.Vector3,up=new V(0,1,0),key=new V(.61,.817,.45).normalize()
const centre=new V(4.2,5.6,-26.91)
export const FIXED=25,PLAYERS=26
export const depthMaterial=new T.MeshBasicMaterial({colorWrite:false,depthWrite:true,side:T.DoubleSide})
const toImage=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1)
class Shadow {
  constructor(layer,width,range,size){
    const depth=new T.DepthTexture(size,size,T.UnsignedShortType)
    depth.compareFunction=T.LessEqualCompare
    depth.minFilter=depth.magFilter=T.LinearFilter
    this.target=new T.WebGLRenderTarget(size,size,{format:T.RedFormat,depthTexture:depth,stencilBuffer:false})
    this.camera=new T.OrthographicCamera(-width*.5,width*.5,width*.5,-width*.5,.05,range)
    this.camera.layers.set(layer)
    if(layer===PLAYERS)this.actors=new T.Scene()
    this.image=new T.Matrix4()
    this.texture=depth
    this.texel=width/size
  }
  update(world,p,toLight){
    const {renderer,lower,courier}=world,cam=this.camera
    let scene=world.scene
    const pair=world.companions?.root
    // Only the travellers and their guide use PLAYERS. The layer mask
    // alone would still update every street matrix and traverse the city.
    // Borrow their two roots for this synchronous depth pass. They retain
    // their real parents, all descendants, and the enclosing visibility.
    // Other scene layouts, baking, and the fixed sun keep the full pass.
    if(this.actors&&lower&&lower.parent===scene&&pair?.parent===lower&&
        courier?.parent===lower&&scene.matrixWorldAutoUpdate&&!globalThis.__bakingRadiance){
      lower.updateWorldMatrix(true,false)
      if(scene.visible&&lower.visible)this.actors.children.push(pair,courier)
      scene=this.actors
    }
    cam.position.copy(p).addScaledVector(toLight,cam.far*.697)
    cam.up.set(0,Math.abs(toLight.y)>.96?0:1,Math.abs(toLight.y)>.96?1:0)
    cam.lookAt(p)
    cam.updateMatrixWorld()
    this.image.copy(toImage).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse)
    const back=scene.background
    const old=renderer.getRenderTarget()
    scene.background=null
    scene.overrideMaterial=depthMaterial
    try{
      renderer.setRenderTarget(this.target)
      renderer.render(scene,cam)
    }finally{
      if(scene===this.actors)scene.children.length=0
      scene.overrideMaterial=null
      scene.background=back
      renderer.setRenderTarget(old)
    }
  }
}
export class Occlusion {
  constructor(world){
    this.world=world
    const size=Math.min(world.renderer.capabilities.maxTextureSize,matchMedia('(pointer:coarse)').matches?2048:4096)
    const sun=this.sun=new Shadow(FIXED,92,183,size)
    const cast=this.cast=new Shadow(PLAYERS,5.36,16.24,560)
    const u=world.u
    Object.assign(u,{
      streetsMap:{value:sun.texture},streetsAt:{value:sun.image},sunStep:{value:1/size},
      figuresMap:{value:cast.texture},figuresAt:{value:cast.image},figuresOn:{value:1}
    })
  }
  // WebGLRenderer.compile() walks mesh.material, never the scene's
  // overrideMaterial used by the player shadow. Link the same skin /
  // morph variants as this second view before the short wardrobe flash.
  async prepareCast(root){
    const {renderer:r,scene}=this.world
    const original=[],target=r.getRenderTarget()
    let linked
    try{
      root.traverse(o=>{
        if(!o.isMesh||!this.cast.camera.layers.test(o.layers))return
        original.push([o,o.material])
        o.material=depthMaterial
      })
      if(!original.length)return
      r.setRenderTarget(this.cast.target)
      linked=r.compileAsync(root,this.cast.camera,scene)
    }finally{
      for(const [o,m] of original)o.material=m
      r.setRenderTarget(target)
    }
    await linked
    const programs=r.properties.get(depthMaterial)?.programs
    if(!programs||!programs.size)return
    for(const p of programs.values()){
      // 'currentProgram' can name an older variant. Poll each distinct one.
      while(p.isReady&&!p.isReady())await new Promise(next=>requestAnimationFrame(next))
      if(!r.properties.get(depthMaterial)?.programs?.size)return
      p.getUniforms?.();p.getAttributes?.()
    }
  }
  fixed(){
    if(!this.ready){this.sun.update(this.world,centre,key);this.ready=true}
  }
  update(woman,man,party,guide){
    this.fixed()
    const visible=[woman,...(party??[man])].filter(k=>k&&!k.hide)
    if(guide&&guide.p.distanceToSquared(woman.p)<128)visible.push(guide)
    const moving=visible.length>0
    this.world.u.figuresOn.value=+moving
    if(moving||!this.framed){
      const p=new V()
      if(visible.length){
        for(const f of visible)p.add(f.p)
        p.divideScalar(visible.length)
      }else p.copy(woman.p)
      const radius=Math.max(2.68,...visible.map(f=>p.distanceTo(f.p)+1.34))
      const im=this.cast.camera
      im.left=im.bottom=-radius;im.right=im.top=radius
      im.updateProjectionMatrix()
      const normal=up.clone().applyQuaternion(woman.q).add(up.clone().applyQuaternion(man.q)).normalize()
      const c=normal.dot(key)
      const dir=key.clone().addScaledVector(normal,Math.max(.0,.7-c)).normalize()
      this.cast.update(this.world,p.addScaledVector(normal,.48),dir)
      this.framed=true
    }
  }
}
export const shadowGLSL=`
  precision highp sampler2DShadow;
  uniform sampler2DShadow streetsMap;
  uniform mat4 streetsAt;
  uniform float sunStep;
  float weather(vec3 p,vec3 surface,float fallback){
    vec3 q=(streetsAt*vec4(p+surface*(92.*sunStep*1.33),1.)).xyz;
    float bounds=max(abs(q.x-.5),abs(q.y-.5));
    if(bounds>.498||q.z<=.002||q.z>=.997)return fallback;
    q.z-=.5*sunStep;
    vec2 d=sunStep*vec2(.743,.39);
    float s=texture(streetsMap,q+vec3(d,0.))+texture(streetsMap,q-vec3(d,0.))+
        texture(streetsMap,q+vec3(-d.y,d.x,0.))+texture(streetsMap,q+vec3(d.y,-d.x,0.));
    return mix(s*.25,fallback,smoothstep(.441,.499,bounds));
  }`
export const contactGLSL=`
  uniform sampler2DShadow figuresMap;
  uniform mat4 figuresAt;
  uniform float figuresOn;
  float contour(vec3 p){
    vec3 q=(figuresAt*vec4(p,1.)).xyz;
    if(figuresOn==0. || abs(q.z-.5)>.494 || max(abs(q.x-.5),abs(q.y-.5))>.493)return 1.;
    q.z-=.00045;
    const vec2 d=vec2(.00347,.00481);
    return .2*(texture(figuresMap,q)+texture(figuresMap,q+vec3(d,0.))+texture(figuresMap,q-vec3(d,0.))+
        texture(figuresMap,q+vec3(-d.y,d.x,0.))+texture(figuresMap,q+vec3(d.y,-d.x,0.)));
  }`
export function paintCostume(scene,u){
  const installed=new Set()
  scene.traverse(o=>{
    if(!o.isMesh)return
    o.layers.enable(PLAYERS)
    const m=o.material
    if(installed.has(m))return
    installed.add(m)
    m.onBeforeCompile=shader=>{
      for(const k of ['streetsAt','streetsMap','sunStep','figuresAt','figuresMap','figuresOn','hearth','lamp','mantles','warmOn','seconds','gravity'])shader.uniforms[k]=u[k]
      shader.uniforms.clothFill={value:m.name.endsWith('porcelain')?.311:(m.name.endsWith('hair')?.071:.041)}
      shader.vertexShader='varying vec3 coatP;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        coatP=(modelMatrix*vec4(transformed,1.)).xyz;
      `)
      shader.fragmentShader=shadowGLSL+contactGLSL+mantleGLSL+'\nvarying vec3 coatP; uniform float clothFill,seconds,gravity; uniform vec4 hearth[15]; uniform vec3 lamp;\n'+
        shader.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 coatN=transformDirectionByInverseViewMatrix(normal,viewMatrix);
          float clear=weather(coatP,coatN,1.);
          // The hat, plumes and cape shade each other. Reuse the shadow
          // already projected along local gravity rather than adding a pass.
          vec3 lightAxis=normalize(vec3(figuresAt[0].z,figuresAt[1].z,figuresAt[2].z));
          float self=contour(coatP+coatN*.0081-lightAxis*.008);
          float hearthLight=0.;
          for(int j=0;j<15;j++){
            vec3 to=hearth[j].xyz-coatP;
            float rr=dot(to,to);
            if(rr<22.)hearthLight+=hearth[j].w*(1.-rr/22.)*(.41+max(.0,dot(to,coatN)*inversesqrt(rr+.01)))/(1.+rr);
          }
          outgoingLight=outgoingLight*mix(vec3(.622,.594,.568),vec3(1.19,1.077,.947),clear)
            +diffuseColor.rgb*hearthLight*vec3(.755,.346,.132);
          float bridge=smoothstep(9.,13.3,coatP.y)*(1.-smoothstep(16.64,19.2,coatP.y));
          float hall=smoothstep(48.,53.,-coatP.z);
          float edgeLight=pow(1.-clamp(dot(coatN,normalize(cameraPosition-coatP)),0.,1.),2.);
          outgoingLight+=diffuseColor.rgb*(.22+edgeLight*.33)*(1.-.83*clear)*
            (vec3(.47,.788,.96)*bridge+vec3(.773,.723,.659)*hall);
          float room=smoothstep(46.,51.9,-coatP.z)*(1.-smoothstep(12.,17.2,coatP.y));
          float dome=1.-smoothstep(3.2,6.5,length(vec2(coatP.x+9.,coatP.z)));
          float redCloth=(1.-smoothstep(4.1,8.3,length(vec2(coatP.x+1.36,coatP.z+2.36))))*(1.-smoothstep(2.7,4.9,coatP.y));
          outgoingLight*=mix(.851,1.,self);
          outgoingLight*=max(vec3(.194),1.-room*vec3(.627,.735,.775)-.356*bridge);
          float counter=smoothstep(.616,.992,coatN.y);
          // The red awning filters the direct beam. Slate bounce from
          // the window and the grazing reflection in dark braids stay cool.
          float fibre=1.-smoothstep(.092,.255,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)));
          float cloth=1.-smoothstep(.13,.197,clothFill);
          outgoingLight*=1.-redCloth*mix(vec3(.282,.583,.774),vec3(.245,.414,.49),cloth);
          outgoingLight+=vec3(.703,.805,.937)*fibre*cloth*redCloth*
            (.0068+.00361*max(.0,coatN.y)+.0122*edgeLight)*(.612+.388*self);
          outgoingLight+=diffuseColor.rgb*vec3(1.018,.878,.776)*counter*(.53*redCloth+.17*room);
          outgoingLight+=diffuseColor.rgb*vec3(.787,.86,1.038)*redCloth*clothFill*(.691+.381*max(.0,coatN.y));
          outgoingLight+=diffuseColor.rgb*vec3(.188,.154,.128)*dome*(1.-smoothstep(3.,8.,coatP.y));
          // The braid, cape and side of the collar see the same lamps as the
          // room. Silver light from the dome grazes the edges of dark cloth.
          vec4 wick=nearbyWicks(coatP,coatN,seconds);
          float cosine=max(0.,dot(coatN,wick.xyz));
          float fire=wick.w*(.107+cosine)*(.63+.37*self);
          outgoingLight+=diffuseColor.rgb*vec3(.697,.367,.185)*fire;
          outgoingLight+=vec3(1.,.534,.231)*fibre*cloth*min(fire,1.57)*(.007+.012*edgeLight);
          float opening=smoothstep(4.6,9.7,coatP.y)*(1.-smoothstep(16.4,18.8,coatP.y));
          float silver=opening*(.59+.41*gravity)*(.517+.483*self);
          float fold=.366+.349*max(.0,-coatN.y)+.441*max(.0,dot(coatN,normalize(vec3(.3,.8,.5))));
          outgoingLight+=vec3(.745,.819,.957)*silver*
             (diffuseColor.rgb*(.14+.129*edgeLight)*fold+fibre*cloth*(.0049*fold+.013*edgeLight));
          #include <opaque_fragment>
        `)
    }
  })
}
