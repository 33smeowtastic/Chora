// The original B1 Hush A portrait movement lives in
// the scene authoring tools. Keep Hush's millimetres,
// typography, exposure and rig intact. Change the observer before the
// glyph, shadow and refraction passes, in this same right/down/forward space.
const ramp=t=>t<=0?0:t>=1?1:t*t*t*(10+t*(-15+6*t))
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u]
const unit=v=>{const n=Math.hypot(...v);return v.map(x=>x/n)}
export function watchSize(width,height){
  const aspect=Math.max(.1,width/Math.max(height,1))
  // Keep the reference pixel scale for glyphs. Quantise storage only,
  // never the gate. A rising browser toolbar must not churn framebuffers.
  const w=Math.min(1920,Math.max(120,Math.round(1080*aspect/60)*60))
  const h=Math.min(1080,Math.max(120,Math.round(1920/aspect/60)*60))
  return {w,h,width:Math.min(1920,1080*aspect),height:Math.min(1080,1920/aspect),aspect}
}
export function watchLens(a,t,aspect,rest){
  if(aspect>=1.38)return a
  const k=1-ramp((aspect-.8)/.58)
  const ease=(lo,hi)=>ramp((t-lo)/(hi-lo))
  const v=a.view
  if(t<.814){
    const weight=(1-ease(.296,.814))*k
    const row=i=>[i,i+4,i+8].map(j=>v[j]+weight*(rest[j]-v[j]))
    const z=unit(row(2)),y=unit(cross(z,row(0))),x=cross(y,z)
    for(let i=0;i<3;i++){
      v[4*i]=x[i];v[4*i+1]=y[i];v[4*i+2]=z[i]
      v[12+i]+=weight*(rest[12+i]-v[12+i])
    }
  }
  if(t<1.536){
    a.focal*=Math.pow(3150/a.focal,k*(1-ease(.278,1.536)))
    const pull=k*(1-ease(.086,.836))
    a.focus=1/(pull/234+(1-pull)/a.focus)
  }
  const iris=k*ease(1.125,3.71)*(1-ease(4.232,5.172))
  const blade=k*ease(7.746,8.176)
  const recover=k*(1-ease(5.649,6.791))
  const back=ease(4.274,5.355)*recover
  const rush=ease(5.031,5.357)*recover
  v[12]-=126*iris+12*back+34*blade
  v[13]+=365*iris+65*back+6*blade
  v[14]+=2481*back
  a.focus+=2481*back
  a.focal+=(3825-a.focal)*rush
  // Below the original 500 x 1080 gate keep its horizontal aperture.
  a.focal*=Math.min(1,aspect*1080/500)
  for(let i=0;i<3;i++)a.cam[i]=-(v[i*4]*v[12]+v[i*4+1]*v[13]+v[i*4+2]*v[14])
  return a
}
