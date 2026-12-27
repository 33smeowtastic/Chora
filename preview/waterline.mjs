/** Observation of the upper world by the water. Inactive beyond the short
 * crossing. The receiving view is produced by the live arbor renderer,
 * sampled here in world space around the same measured camera axis.
 */
import * as T from 'three'
import {Gate} from './transit.mjs'
import {wake} from './salt-spray.mjs'
import {lakeGLSL} from './shots/crossing/film.mjs'
import {coupledLens} from './shots/crossing/contact.mjs'
const V=T.Vector3
// Mean datum, long swells and capillaries at the camera centre. Keep this
// in step with the water disc and the meniscus below.
export function waterLevel({x,z},t){
  return 32+.042*Math.sin(.754*x-.88*z-.85*t)+.024*Math.sin(1.564*z+.337*x+t)
    +.009*Math.sin(15.1*x+13.77*z+t*2.83)+.003*Math.sin(43*x-33*z-3*t)+.0024*Math.cos(56*z+73*x+3.02*t)
}
export const windowGLSL=`
  uniform sampler2D receiving;
  uniform float registered;
  uniform vec2 pixelGrid;
  uniform mat4 toReceiver;
  uniform vec3 opticalAxis,atMirror;
  vec2 atCrown(vec3 dir){
    float travel=dot(atMirror-cameraPosition,opticalAxis)/max(.05,dot(dir,opticalAxis));
    vec4 clip=toReceiver*vec4(cameraPosition+dir*travel,1.);
    return clip.xy/max(.001,clip.w)*.5+.5;
  }
  vec3 transmitted(vec2 uv,vec2 bend,float spread){
    // Constrain parallax at the sensor edge. Clamping the receiving samples
    // directly would repeat the outermost pixels into horizontal streaks.
    vec2 screen=gl_FragCoord.xy/pixelGrid;
    // Projective squeeze into a finite receiver rather than a clamped border.
    // The first derivative remains positive at both edges, even on a phone.
    vec2 parallax=uv-screen;
    vec2 curve=clamp(4.*parallax,vec2(-.46),vec2(.46));
    vec2 scale=exp(curve);
    vec2 base=screen*scale/(1.+screen*(scale-1.));
    vec2 edge=min(base,1.-base);
    bend*=smoothstep(vec2(.002),vec2(.07),edge);
    vec2 coord=base+bend;
    vec3 col=textureLod(receiving,coord,spread).rgb;
    if(spread>.02){
      // A finite cone of rays reaches the pupil through the rocking
      // interface. Constrain to the immediate neighbourhood of this ray.
      vec2 slope=normalize(bend+vec2(.000017,.000037));
      vec2 delta=slope*(exp2(spread)-1.)*.925/pixelGrid;
      col=.54*col+.23*(textureLod(receiving,coord+delta,spread*.87).rgb+
                       textureLod(receiving,coord-delta,spread*.87).rgb);
      return col;
    }
    if(length(bend)>.00042){
      col.r=texture2D(receiving,clamp(coord+.032*bend,vec2(0.),vec2(1.))).r;
      col.b=texture2D(receiving,clamp(coord-.028*bend,vec2(0.),vec2(1.))).b;
    }
    return col;
  }
`
export const waterUniforms=()=>({
  threshold:{value:0},runout:{value:0},falling:{value:0},
  receiving:{value:null},registered:{value:0},toReceiver:{value:new T.Matrix4()},
  atMirror:{value:new V()},opticalAxis:{value:new V()},
  lineRays:{value:new T.Matrix4()},pixelGrid:{value:new T.Vector2(1,1)}
})
export class Waterline{
  constructor(w){
    this.w=w;this.ready=false;this.spray=wake(w);this.spray.visible=false
    this.image=document.createElement('canvas')
    this.context=this.image.getContext('2d',{alpha:false})
    const u=w.u
    const lens=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      uniforms:u,transparent:true,depthWrite:true,depthTest:true,toneMapped:false,
      vertexShader:`
        varying vec3 ray;
        uniform mat4 lineRays;
        void main(){
          ray=(lineRays*vec4(position.xy,1.,1.)).xyz;
          gl_Position=vec4(position.xy,0.,1.);
        }
      `,
      fragmentShader:windowGLSL+lakeGLSL
    }))
    lens.frustumCulled=false
    lens.visible=false
    lens.renderOrder=-9
    this.lens=lens
    this.contact=coupledLens(w,lens)
    w.scene.add(lens)
  }
  clear(){
    this.ready=false;this.w.u.registered.value=0
    this.contact?.clear()
  }
  receive(canvas,pose,moving=false){
    const {w,image,context}=this
    const {survey,u}=w
    if(!survey||!context||!canvas?.width||!canvas.height||!pose)return false
    const approach=survey.landing
    const dock=approach||survey.dock
    if(!Number.isFinite(pose.fov)||pose.fov<12||pose.fov>120||
       ['position','target'].some(k=>!Array.isArray(pose[k])||dock[k].some((v,j)=>!Number.isFinite(pose[k][j])||Math.abs(v-pose[k][j])>(moving?84:.00005))))return false
    if(!moving&&!approach&&Math.abs(pose.fov-dock.fov)>.0001)return false
    if(image.width!==canvas.width || image.height!==canvas.height || !u.receiving.value){
      u.receiving.value?.dispose()
      image.width=canvas.width
      image.height=canvas.height
      const tex=u.receiving.value=new T.CanvasTexture(image)
      tex.minFilter=T.LinearMipmapLinearFilter
      tex.magFilter=T.LinearFilter
      tex.generateMipmaps=true
    }
    // This dispatch is synchronous with the other renderer's presentation.
    // Transfer the live opaque drawing buffer before the browser clears it.
    // Static and moving exposures share this synchronous transfer. The
    // uploaded texture survives a stationary view. Fall back on platforms
    // that cannot share a live canvas, including the first dock exposure.
    const tex=u.receiving.value
    let copied=false
    if(!this.indirect){
      try{
        tex.image=canvas
        tex.needsUpdate=true
        w.renderer.initTexture(tex)
        copied=true
      }catch{this.indirect=true}
    }
    if(!copied){
      context.drawImage(canvas,0,0)
      tex.image=image
      tex.needsUpdate=true
      w.renderer.initTexture(tex)
    }
    const eye=survey.getPose(pose)
    const cam=this.pupil??=new T.PerspectiveCamera(eye.fov,w.camera.aspect,.05,395)
    cam.fov=eye.fov;cam.aspect=w.camera.aspect
    if(cam.view)cam.view.enabled=false
    cam.updateProjectionMatrix()
    if(pose.shiftY||pose.shiftX){
      const a=image.width,b=image.height
      cam.setViewOffset(a,b,(pose.shiftX||0)*a,(pose.shiftY||0)*b,a,b)
    }
    cam.position.copy(eye.p)
    cam.quaternion.copy(eye.q)
    cam.updateMatrixWorld()
    u.toReceiver.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    cam.getWorldDirection(u.opticalAxis.value)
    u.atMirror.value.copy(survey.map(pose.target))
    this.live=moving
    if(!this.ready&&!moving&&this.contact){
      const prep=()=>{if(this.ready&&!this.live)this.contact.prepare()}
      if(typeof requestIdleCallback==='function')requestIdleCallback(prep,{timeout:1150})
      else setTimeout(prep,70)
    }
    this.ready=true
    return true
  }
  arm(shot){
    const u=this.w.u
    u.registered.value=Number(!!(this.ready&&shot.onLift&&!shot.flying&&shot.liftTime>=Gate.first))
    this.contact?.arm(shot)
    u.runout.value=(shot.down?-1:1)*((shot.liftTime??0)-Gate.cross)
    u.falling.value=Number(!!shot.down)
    u.threshold.value=T.MathUtils.smoothstep(shot.liftTime??0,Gate.dock-.214,Gate.exit)
    this.spray.visible=!!u.registered.value&&u.runout.value>-.61&&u.runout.value<2.47
    this.lens.visible=false
  }
  position(cam){
    const u=this.w.u
    if(u.registered.value)this.w.renderer.getDrawingBufferSize(u.pixelGrid.value)
    this.lens.visible=!!u.registered.value&&cam.position.y>29.21
    if(!this.lens.visible)return
    // Build world rays. Translation must not affect the directions.
    const ray=u.lineRays.value
    ray.makeRotationFromQuaternion(cam.quaternion)
    ray.multiply(cam.projectionMatrixInverse)
  }
}
