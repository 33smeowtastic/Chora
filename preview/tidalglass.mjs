/** The reflected eye is 2*datum-y. Project the whole downward hemisphere
 * onto a disk, so a roll or a 180-degree pan never needs another capture.
 * Reuses the actual city vertex buffers, with a separate index for the
 * roof silhouettes, large faces, moving cars and luminous panes. */
import * as T from 'three'

export const reflectionUniforms=()=>({
 lagoon:{value:null},lagoonEye:{value:new T.Vector3(0,64,0)},hasLagoon:{value:0}
})
const vert=`
  attribute vec4 albedo;
  attribute vec4 physical;
  attribute vec4 sun;
  uniform vec3 lagoonEye;
  varying vec3 film;
  varying vec2 depth;
  void main(){
    vec3 world=(modelMatrix*vec4(position,1.)).xyz;
    vec3 to=world-lagoonEye;
    float r=max(.1,length(to));
    vec3 n=normalize(mat3(modelMatrix)*normal);
    float light=max(0.,dot(n,normalize(vec3(.61,.817,.45))))*sun.y;
    vec3 base=pow(max(albedo.rgb,vec3(.0001)),vec3(2.2));
    vec3 led=vec3(1.,.59,.24)*(exp2(3.*sun.z)-1.)+vec3(.42,.76,.91)*(exp2(3.*sun.w)-1.);
    vec3 ambient=vec3(.34,.491,.549)*(.14+sun.x*.86);
    float e=3.925*physical.b;
    film=base*(ambient+vec3(3.21,2.04,1.088)*light+led*.71+e*e*2.07);
    film+=vec3(.25,.169,.081)*pow(max(0.,dot(n,normalize(vec3(.46,1.,.12)))),41.)*physical.r;
    vec2 projected=to.xz*(.99/max(.02,r-to.y));
    gl_Position=vec4(projected,(r/159.)*2.-1.,1.);
    depth=vec2(world.y,r);
  }`
const frag=`
  varying vec3 film;
  varying vec2 depth;
  void main(){
    if(depth.x>32.034)discard;
    gl_FragColor=vec4(min(vec3(3.),film),1.);
  }`
const dir=new T.Vector3(),corner=new T.Vector3()
// At the shaft, a grazing view reaches only the outer part of the disk.
// Bound every ray, including Shutter's subpixel offset, from this frame's
// actual projection. The water mesh never dips below 32 - .042 - .024.
function rimView(c,u,buffer){
   const {x,y:h,z}=c.position
   if(h<8||h>15||u.gravity.value!==0||Math.hypot(x+45.2,z+23.63)>3||
      !c.isPerspectiveCamera||c.parent||dir.x<.50||dir.z<.54||
      buffer.width<128||buffer.height<128)return false
   const horizontal=Math.hypot(dir.x,dir.z)
   let k=0
   for(let i=0;i<4;i++){
     const d=corner.set(i&1?1.01:-1.01,i&2?1.01:-1.01,0)
       .applyMatrix4(c.projectionMatrixInverse).transformDirection(c.matrixWorld)
     const forward=(dir.x*d.x+dir.z*d.z)/horizontal
     if(!(forward>0))return false
     k=Math.max(k,d.y/forward)
   }
   return k>0&&k<=.32&&31.934-h>=70*k
}
// With r >= 70 m, the unchanged pelagic slope and fall, and .438 m of
// cached eye motion, upside() reads radius >= .554. The bound below
// projects inside .5063 including all three vertices. At 896 px this
// leaves 21 texels for trilinear sampling through mip 3.
function rimIndex(geo,ix){
   const p=geo.attributes.position.array,step=3*112
   const keep=new Uint8Array(Math.ceil(ix.length/step))
   let count=0
   for(let i=0;i<ix.length;i+=step){
     const end=Math.min(ix.length,i+step)
     let x=0,y=-Infinity,z=0
     for(let j=i;j<end;j++){
       const a=3*ix[j]
       x=Math.max(x,Math.abs(p[a]+45.2))
       y=Math.max(y,p[a+1])
       z=Math.max(z,Math.abs(p[a+2]+23.63))
     }
     if(Math.hypot(x,z)+3<1.385*(49-y))continue
     keep[i/step]=1
     count+=end-i
   }
   if(count===ix.length)return
   // One immutable element buffer, always in the original triangle order.
   // A wholly excluded mesh needs no extra storage.
   if(count){
     const both=new ix.constructor(ix.length+count)
     both.set(ix)
     let at=ix.length
     for(let i=0;i<ix.length;i+=step)if(keep[i/step]){
       both.set(ix.subarray(i,i+step),at)
       at+=step
     }
     geo.setIndex(new T.BufferAttribute(both,1))
   }
   geo.setDrawRange(0,ix.length)
   return [geo,ix.length,count]
}
export class ReturnLight{
 constructor(world){
   this.w=world
   this.pass=new T.Scene()
   this.eye=new T.Camera()
   this.last=-100
   this.list=[]
   this.rims=[]
   this.rim=false
   this.glass=new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,side:T.DoubleSide,toneMapped:false,uniforms:{lagoonEye:world.u.lagoonEye}})
   this.surface=new T.WebGLRenderTarget(896,896,{
      type:world.capture.texture.type,depthBuffer:true,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
   })
   world.u.lagoon.value=this.surface.texture
   this.clear=new T.Color()
 }
 add(parent,ix){
    if(!ix?.length)return
    const geo=new T.BufferGeometry(),g=parent.geometry
    for(const k of ['position','albedo','normal','sun','physical'])geo.setAttribute(k,g.attributes[k])
    geo.setIndex(new T.BufferAttribute(ix,1))
    const obj=new T.Mesh(geo,this.glass)
    obj.frustumCulled=false;obj.matrixAutoUpdate=false
    this.pass.add(obj)
    if(parent.position.lengthSq()||parent.userData.dynamic)this.list.push([obj,parent])
    else{
      const entry=rimIndex(geo,ix)
      if(entry){
        this.rims.push(entry)
        if(this.rim)geo.setDrawRange(entry[1],entry[2])
      }
    }
 }
 draw(t){
   const {u,camera:c,renderer:r,quality}=this.w
   const h=c.position.y
   u.hasLagoon.value=0
   if(!this.pass.children.length||quality==='light'||h>30.117||globalThis.__bakingRadiance)return
   c.getWorldDirection(dir)
   // The flat frame will still work for looking just beyond a doorway.
   if(dir.y<-.739)return
   const p=u.lagoonEye.value
   const moved=Math.hypot(p.x-c.position.x,p.z-c.position.z,p.y+h-64)
   u.hasLagoon.value=1
   const rim=rimView(c,u,r.domElement)
   // A full disk may serve a grazing view. The reverse must never wait
   // for the ordinary movement/cooldown test, even on a stationary pan.
   if((!this.rim||rim)&&this.last>=0&&t>=this.last&&t-this.last<1.08&&moved<.438)return
   if(rim!==this.rim){
     for(const [g,full,outer] of this.rims)g.setDrawRange(rim?full:0,rim?outer:full)
     this.rim=rim
   }
   for(const [a,b] of this.list){
     b.updateWorldMatrix(true,false)
     a.matrix.copy(b.matrixWorld)
     a.matrixWorldNeedsUpdate=true
   }
   p.set(c.position.x,64-h,c.position.z)
   const old=r.getRenderTarget(),alpha=r.getClearAlpha()
   r.getClearColor(this.clear)
   try{
     r.setRenderTarget(this.surface);r.setClearColor(0x000000,0)
     r.render(this.pass,this.eye)
     this.triangles=r.info.render.triangles
     this.last=t
   }finally{r.setRenderTarget(old);r.setClearColor(this.clear,alpha)}
 }
}
export const tidalGlass=`
  uniform sampler2D lagoon;
  uniform vec3 lagoonEye;
  uniform float hasLagoon;
  vec4 upside(vec3 world,vec3 ray,float radius){
    vec3 to=world-lagoonEye;
    float fall=min(56.,16./max(.027,-ray.y));
    vec3 dir=normalize(to+ray*fall);
    vec2 xy=dir.xz*.495/(1.-dir.y)+.5;
    float level=clamp(.12+.014*radius,.23,2.4);
    vec4 land=textureLod(lagoon,clamp(xy,vec2(.001),vec2(.999)),level);
    land.a*=1.-smoothstep(-.12,.032,dir.y);
    return land;
  }
`
