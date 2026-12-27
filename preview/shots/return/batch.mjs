// The writing is a translucent layer over both the city and the Watcher.
// A single instanced quad stream replaces thousands of drawImage calls.
// Positions, tangent projection and emission still come from optics.mjs.
// No readback, animation loop or second rendering of the world.
const support='#version 300 es\nprecision highp float;\n'
const glyph=`
layout(location=0) in vec4 base;
layout(location=1) in vec4 tilt;
layout(location=2) in float power;
layout(location=3) in vec2 quad;
uniform vec2 pixels,cell;
out vec2 uv;
out float strength;
void main(){
  vec2 corner=quad-.5;
  uv=cell*(tilt.zw+.5+corner);
  strength=power;
  vec2 p=base.xy+mat2(base.zw,tilt.xy)*corner;
  gl_Position=vec4((p*pixels-1.)*vec2(1.,-1.),0.,1.);
}`
const paint=`
in vec2 uv;in float strength;
uniform sampler2D atlas;
out vec4 outColor;
void main(){outColor=texture(atlas,uv)*strength;}`
const screen=`
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`
const filter=`
in vec2 uv;
uniform vec2 stepSize;
uniform sampler2D src;
out vec4 outColor;
void main(){
  vec2 d=stepSize;
  outColor=.25*(texture(src,uv+d)+texture(src,uv-d)+
                texture(src,uv+d*vec2(-1.,1.))+texture(src,uv+d*vec2(1.,-1.)));
}`
const soften=`
in vec2 uv;
uniform vec2 stepSize;
uniform sampler2D src;
out vec4 outColor;
void main(){
  vec2 d=stepSize;
  vec4 c=.202*texture(src,uv);
  for(int k=1;k<=4;k++){
    vec2 q=float(k)*d;
    c+=(texture(src,uv+q)+texture(src,uv-q))*(k==1?.184:k==2?.129:k==3?.064:.022);
  }
  outColor=c;
}`
const join=`
in vec2 uv;
uniform sampler2D face,edge,mist;
out vec4 outColor;
void main(){
  outColor=texture(face,uv)+.64*texture(edge,uv)+.44*texture(mist,uv);
}`

export function typesetter(canvas,atlas,cell,max){
  if(typeof WebGL2RenderingContext==='undefined')return null
  const gl=canvas.getContext('webgl2',{powerPreference:'low-power',antialias:false,
    depth:false,stencil:false,alpha:true,premultipliedAlpha:true,preserveDrawingBuffer:false})
  if(!gl)return null
  const {ARRAY_BUFFER:array,FRAMEBUFFER:frame,TEXTURE_2D:tex}=gl
  const programs=[]
  function program(vert,frag,uniforms){
    const p=gl.createProgram()
    for(const [source,stage] of [[vert,gl.VERTEX_SHADER],[frag,gl.FRAGMENT_SHADER]]){
      const shader=gl.createShader(stage)
      gl.shaderSource(shader,support+source);gl.compileShader(shader)
      gl.attachShader(p,shader);gl.deleteShader(shader)
    }
    gl.linkProgram(p)
    programs.push(p)
    return ()=>Object.fromEntries([['p',p],...uniforms.split(' ').map(k=>[k,gl.getUniformLocation(p,k)])])
  }
  const letters=program(glyph,paint,'pixels cell atlas')
  const small=program(screen,filter,'src stepSize')
  const haze=program(screen,soften,'src stepSize')
  const combine=program(screen,join,'face edge mist')
  const data=new Float32Array(max*9)
  const corners=gl.createBuffer()
  gl.bindBuffer(array,corners)
  gl.bufferData(array,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW)
  gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,2,gl.FLOAT,false,0,0)
  const stream=gl.createBuffer()
  gl.bindBuffer(array,stream);gl.bufferData(array,data.byteLength,gl.DYNAMIC_DRAW)
  for(let i=0;i<3;i++){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i===2?1:4,gl.FLOAT,false,36,16*i)
    gl.vertexAttribDivisor(i,1)
  }
  const texture=()=>{
    const t=gl.createTexture();gl.bindTexture(tex,t)
    gl.texParameteri(tex,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(tex,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.texParameteri(tex,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    return t
  }
  const paper=texture()
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
  gl.texImage2D(tex,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas)
  gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(tex,gl.TEXTURE_MAX_LEVEL,4)
  gl.generateMipmap(tex)
  const targets=[0,1,2,3].map(()=>({buffer:gl.createFramebuffer(),image:texture()}))
  const [face,edge,horizontal,mist]=targets
  const brush=letters(),down=small(),soft=haze(),finish=combine()
  if(programs.some(p=>!gl.getProgramParameter(p,gl.LINK_STATUS))){
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return null
  }
  const bind=(i,image)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(tex,image)}
  function pass(effect,target,input,x,y){
    gl.bindFramebuffer(frame,target.buffer)
    gl.useProgram(effect.p)
    bind(0,input.image);gl.uniform1i(effect.src,0)
    gl.uniform2f(effect.stepSize,x,y)
    gl.drawArrays(gl.TRIANGLES,0,3)
  }
  return {
    data,ready:true,
    draw(w,h,count){
      const u=Math.max(1,Math.round(w/5)),v=Math.max(1,Math.round(h/5))
      if(this.width!==w||this.height!==h){
        this.width=w;this.height=h
        for(const target of targets){
          bind(0,target.image)
          gl.texImage2D(tex,0,gl.RGBA,target===face?w:u,target===face?h:v,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
          gl.bindFramebuffer(frame,target.buffer)
          gl.framebufferTexture2D(frame,gl.COLOR_ATTACHMENT0,tex,target.image,0)
        }
      }
      gl.bindFramebuffer(frame,face.buffer);gl.viewport(0,0,w,h)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.useProgram(brush.p);bind(0,paper);gl.uniform1i(brush.atlas,0)
      gl.uniform2f(brush.pixels,2/w,2/h);gl.uniform2f(brush.cell,cell/atlas.width,cell/atlas.height)
      if(count){
        gl.bufferSubData(array,0,data,0,count*9)
        gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count)
        gl.disable(gl.BLEND)
      }
      gl.viewport(0,0,u,v)
      pass(down,edge,face,1.17/w,1.17/h)
      pass(soft,horizontal,edge,1/(360*u/h),0)
      pass(soft,mist,horizontal,0,1/(360*v/h))
      gl.bindFramebuffer(frame,null);gl.viewport(0,0,w,h)
      gl.useProgram(finish.p)
      bind(0,face.image);bind(1,edge.image);bind(2,mist.image)
      gl.uniform1i(finish.face,0);gl.uniform1i(finish.edge,1);gl.uniform1i(finish.mist,2)
      gl.drawArrays(gl.TRIANGLES,0,3)
    },
    get lost(){return gl.isContextLost()},
    dispose(){
      if(gl.isContextLost())return
      gl.deleteBuffer(corners);gl.deleteBuffer(stream);gl.deleteTexture(paper)
      for(const t of targets){gl.deleteTexture(t.image);gl.deleteFramebuffer(t.buffer)}
      for(const p of programs)gl.deleteProgram(p)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }
}
