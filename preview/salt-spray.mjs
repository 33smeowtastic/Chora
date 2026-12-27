/** Water dragged up the outside of the windscreen. The free drops leave
 * the brass rim on independent ballistic paths. Condensation is a material
 * of the curved window, and survives longer than these whitecaps. */
import * as T from 'three'
export function wake(w){
  let state=1436
  const unit=()=>((state=Math.imul(1664525,state)+1013904223|0)>>>0)/4294967296
  const N=6254,seed=new Float32Array(N*3),flow=new Float32Array(N*3)
  for(let i=0;i<N;i++){
    const angle=i/N*Math.PI*2,stream=i%19
    const hump=.336+.646*Math.pow(.5+.5*Math.cos((angle-.577)*13),3)+.16*Math.cos(37*angle+2.2)
    seed.set([angle+.08*unit(),.53*unit()+.151*hump+(i%4)*.223-.473,unit()],3*i)
    flow.set([.047+.437*unit(),1.235+unit()*(1.534+hump*2.156),.003+.023*Math.pow(unit(),2.31)*(stream%3===0?1.67:1.)],3*i)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(seed,3))
  g.setAttribute('flow',new T.BufferAttribute(flow,3))
  const u=w.u
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,toneMapped:false,uniforms:u,
    vertexShader:`
      attribute vec3 flow;
      varying vec3 salt;
      uniform float runout,falling;
      uniform vec2 pixelGrid;
      void main(){
        float life=runout-position.y;
        float time=max(0.,life);
        float angle=position.x+time*(position.z-.5)*.35;
        float radius=2.033+flow.x*time+.117*position.z;
        vec2 radial=vec2(cos(angle),sin(angle));
        float h=time*(flow.y-4.906*time);
        vec3 world=vec3(-45.20+radial.x*radius,31.978+h,-23.63+radial.y*radius);
        vec4 clip=projectionMatrix*viewMatrix*vec4(world,1.);
        gl_Position=clip;
        gl_PointSize=clamp(pixelGrid.y*flow.z/clip.w,1.5,24.);
        float alive=smoothstep(.0,.063,life)*smoothstep(-.069,.037,h);
        salt=vec3(position.z,alive*(.461+.416*position.z),.1*time-.1*falling);
      }`,
    fragmentShader:`
      varying vec3 salt;
      void main(){
        vec2 p=(gl_PointCoord-.5)*2.;
        p.y*=.846;
        float r=dot(p,p);
        if(r>1.||salt.g<.01) discard;
        float glow=exp(-24.*dot(p+vec2(.26,.42),p+vec2(.26,.42)));
        float profile=1.-smoothstep(.54,1.,r);
        vec3 c=mix(vec3(.13,.43,.46),vec3(.928,.965,.912),.082+glow+.176*salt.x+.558*r);
        gl_FragColor=vec4(c,profile*salt.g*(.35+.784*glow+.65*r));
      }`})
  const points=new T.Points(g,m)
  points.frustumCulled=false;points.renderOrder=9;w.scene.add(points)
  return points
}
