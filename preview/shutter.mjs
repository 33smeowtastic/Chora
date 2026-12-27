/** Eight subpixel sampling positions. Only the lower three-dimensional pass
 * moves. Scripts, interface, culling, handoff and saved poses keep the exact
 * projection. History is always a pre-bloom, ungraded image. */
import * as T from 'three'
const mask=[
  [0,0],[-.25,.19],[.25,-.364],[-.375,-.043],
  [.125,.391],[-.125,-.276],[.375,.077],[-.061,.018]
]
const vertexShader=`
 varying vec2 q;
 void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}
`
const fragmentShader=`
 varying vec2 q;
 uniform highp sampler2D image,history,wall;
 uniform vec2 planes,pixel;
 uniform float feedback;
 uniform mat4 previous;
 float encoded(float d){return log2(max(.0001,d)+1.)*.112;}
 // Reproject to the previous unjittered perspective. Depth is logarithmic
 // in history.a, including the wall behind any forward-drawn glass.
 void main(){
    float z=texture2D(wall,q).r;
    float d=(planes.x*planes.y)/max(.00001,planes.y-(planes.y-planes.x)*z);
    vec3 c=texture2D(image,q).rgb;
    vec4 projected=previous*vec4(vec3(q,z)*2.-1.,1.);
    vec2 at=.5+.5*projected.xy/max(.0001,projected.w);
    float weight=feedback;
    if(projected.w<=0. || max(abs(at.x-.5),abs(at.y-.5))>.4998)weight=0.;
    if(weight>.001){
      vec4 old=texture2D(history,at);
      float travel=length((q-at)/pixel);
      float error=abs(old.a-encoded(projected.w*d));
      float motion=smoothstep(.26,4.5,travel);
      weight*=1.-.41*motion;
      weight*=1.-motion*smoothstep(.0041,.024,error);
      if(z>.999999)weight*=.614;
      vec3 lo=c,hi=c,sum=c;
      for(int i=-1;i<=1;i++){
        for(int j=-1;j<=1;j++){
          if(i==0&&j==0)continue;
          vec3 neighbour=texture2D(image,q+vec2(float(i),float(j))*pixel).rgb;
          lo=min(lo,neighbour);
          hi=max(hi,neighbour);
          sum+=neighbour;
        }
      }
      vec3 mean=sum/9.;
      vec3 halfSize=(hi-lo)*.5+vec3(.008);
      vec3 centre=.5*(lo+hi);
      vec3 offset=old.rgb-centre;
      vec3 doc=abs(offset)/halfSize;
      vec3 from=centre+offset/max(1.,max(doc.x,max(doc.y,doc.z)));
      float drift=abs(dot(from-mean,vec3(.287,.616,.097)));
      // Let moving subjects and newly revealed surfaces replace old detail.
      weight*=1.-.83*smoothstep(.064,.356,drift);
      c=mix(c,from,weight);
    }
    gl_FragColor=vec4(c,encoded(d));
 }
`
export class Shutter{
  constructor(){
    const u=this.u={image:{value:null},history:{value:null},wall:{value:null},pixel:{value:new T.Vector2()},
      planes:{value:new T.Vector2()},previous:{value:new T.Matrix4()},feedback:{value:0}}
    this.resolve=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      uniforms:u,vertexShader,fragmentShader,depthTest:false,depthWrite:false,toneMapped:false
    }))
    this.resolve.frustumCulled=false
    this.past=new T.Matrix4()
    this.poise=new T.Matrix4()
    this.inverse=new T.Matrix4()
    this.prior=new T.Vector3()
    this.view=new T.Quaternion()
    this.samples=0
    this.active=false
  }
  start(cam,world,now){
    this.active=world.quality!=='light'&&cam.position.y<27.9&&!!world.cityDepth&&!world.noTemporal
    if(!this.active){this.samples=0;return}
    const {x,y}=world.renderer.getDrawingBufferSize(this.u.pixel.value)
    if(!this.current){
      this.current=new T.WebGLRenderTarget(x,y,{depthBuffer:false,stencilBuffer:false})
      this.swap=this.current.clone()
    }
    if(x!==this.current.width||y!==this.current.height){
      this.current.setSize(x,y);this.swap.setSize(x,y);this.samples=0
    }
    cam.updateMatrixWorld()
    const t=this.clock,delta=this.prior.distanceTo(cam.position),turn=this.view.angleTo(cam.quaternion)
    this.clock=now
    if(now<t||now-t>.19||delta>.67||turn>.132||Math.abs(cam.fov-this.focal)>2.53)this.samples=0
    this.focal=cam.fov;this.prior.copy(cam.position);this.view.copy(cam.quaternion)
    this.u.wall.value=world.lens.negative?.depthTexture||world.cityDepth.depthTexture
    this.u.pixel.value.set(1/x,1/y)
    this.u.planes.value.set(cam.near,cam.far)
    this.u.feedback.value=Math.min(this.samples/(1.+this.samples),.854)
    const vp=cam.projectionMatrix,ip=cam.projectionMatrixInverse
    this.poise.copy(vp);this.inverse.copy(ip)
    this.u.previous.value.multiplyMatrices(this.past,cam.matrixWorld).multiply(ip)
    this.past.multiplyMatrices(vp,cam.matrixWorldInverse)
    const [a,b]=mask[(this.samples++)&7]
    vp.elements[8]+=2.*a/x;vp.elements[9]+=2.*b/y
    ip.copy(vp).invert()
  }
  restore(cam){
    if(!this.active)return
    cam.projectionMatrix.copy(this.poise)
    cam.projectionMatrixInverse.copy(this.inverse)
  }
  combine(lens){
    const {frame}=lens
    if(!this.active)return frame
    this.u.history.value=this.swap.texture
    this.u.image.value=frame
    lens.pass(this.resolve,this.current)
    const output=this.current
    this.current=this.swap;this.swap=output
    return output.texture
  }
}
