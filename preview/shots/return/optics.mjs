// Perspective rasterization of small tangent-aligned glyph faces in 3D.
// Like crestSurface in the source, this runs in the scene's existing HTML
// draw path, at the viewport's actual aspect ratio. No video plate.
import {typesetter} from './batch.mjs'
export function currents(o,b,build){
 if(!o.strata){
   if(b.__strata)b.__strata.canvas.hidden=true
   return
 }
 if(b.__strata?.fast?.lost){
   b.__strata.canvas.remove();b.__strata=null;b.simple=true
 }
 if(!b.__strata){
   let canvas=document.createElement('canvas')
   canvas.hidden=true
   canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none'
   canvas.setAttribute('aria-hidden','true')
   canvas.dataset.world='clarity'
   const {set,palette}=build()
   const atlas=document.createElement('canvas')
   const chars=[...new Set(set.flatMap(g=>g.run.map(p=>p[8])))]
   const S=92,H=56
   atlas.width=chars.length*S;atlas.height=palette.length*S
   const paint=atlas.getContext('2d',{willReadFrequently:true})
   paint.font=H+'px Georgia,serif';paint.textAlign='center';paint.textBaseline='middle'
   for(let r=0;r<palette.length;r++){
     paint.fillStyle=palette[r];paint.shadowColor=palette[r];paint.shadowBlur=7
     for(let i=0;i<chars.length;i++)paint.fillText(chars[i],S*(i+.5),S*(r+.5))
   }
   // Keep one static, prefiltered copy per footprint. Rebuilding mipmaps
   // from a live canvas for every tiny letter stalls the flight at the lip.
   let fast
   if(!b.simple){
     try{fast=typesetter(canvas,atlas,S,set.reduce((n,line)=>n+line.run.length,0))}
     catch{fast=null}
   }
   if(!fast&&typeof WebGL2RenderingContext!=='undefined')canvas=canvas.cloneNode(false)
   b.root.append(canvas)
   const context=fast?null:canvas.getContext('2d',{willReadFrequently:true})
   const levels=fast?[]:[S,46,23,12,6].map(size=>{
     const slate=typeof OffscreenCanvas==='function'?new OffscreenCanvas(chars.length*size,palette.length*size):document.createElement('canvas')
     slate.width=chars.length*size;slate.height=palette.length*size
     const ctx=slate.getContext('2d',{willReadFrequently:true})
     ctx.imageSmoothingQuality='high'
     ctx.drawImage(atlas,0,0,slate.width,slate.height)
     return {size,plate:slate.transferToImageBitmap?.()??slate}
   })
   for(const layer of set)for(const p of layer.run)p[8]=chars.indexOf(p[8])
   const halo=document.createElement('canvas')

   b.__strata={canvas,fast,context,levels,set,S,H,halo,bloom:fast?null:halo.getContext('2d',{willReadFrequently:true})}
 }
 if(o.preload)return
 const {canvas,fast,context:ctx,levels,set,S,H,bloom,halo}=b.__strata
 const W=b.root.clientWidth||innerWidth,Hs=b.root.clientHeight||innerHeight
 const ratio=Math.min(window.devicePixelRatio||1,1920/W,1080/Hs)
 const w=Math.max(1,Math.round(W*ratio)),h=Math.max(1,Math.round(Hs*ratio))
 if(canvas.width!==w||canvas.height!==h){
   canvas.width=w;canvas.height=h
   halo.width=Math.max(1,Math.round(w/5));halo.height=Math.max(1,Math.round(h/5))
 }
 canvas.hidden=false
 const {flow,alpha}=o.strata

 const [x,y,z,k]=o.q
 const right=[1-2*(y*y+z*z),2*(x*y+k*z),2*(x*z-k*y)]
 const above=[2*(x*y-k*z),1-2*(x*x+z*z),2*(y*z+k*x)]
 const dir=[-2*(x*z+k*y),-2*(y*z-k*x),2*(x*x+y*y)-1]
 const f=h*o.mm/24
 const dot=(a,b,c,t)=>a*t[0]+b*t[1]+c*t[2]
 if(!fast){
   ctx.resetTransform();ctx.clearRect(0,0,w,h)
   ctx.globalCompositeOperation='lighter'
   ctx.imageSmoothingQuality='low'
 }
 const groups=new Set()
 let drawn=0,sum=0
 for(const layer of set){
   const step=flow*layer.turns,c=Math.cos(step),s=Math.sin(step)
   const [X,Y,Z]=layer.origin.map((a,j)=>a-o.p[j])
   const drift=layer.layer<2?(o.strata.drop??0)*[2.38,1.57][layer.layer]:0
   const vv=Y-layer.v*flow-drift
   for(const p of layer.run){
     const a=p[0]*c-p[2]*s+X,b=p[1]+vv,e=p[2]*c+p[0]*s+Z
     const d=dot(a,b,e,dir)
     if(d<=.07)continue
     const u=dot(a,b,e,right)/d,v=dot(a,b,e,above)/d
     const px=w*.5+f*u,py=h*.5-f*v
     if(px< -80||px>w+80||py< -80||py>h+80)continue
     const dx=p[3]*c-p[5]*s,dy=p[4],dz=p[5]*c+p[3]*s
     const depth=dot(dx,dy,dz,dir),scale=f*p[6]/(H*d)
     const A=scale*(dot(dx,dy,dz,right)-u*depth)
     const B=scale*(v*depth-dot(dx,dy,dz,above))
     // Project the vertical of each face, with partial transport along
     // the current's tangent. The upstream side is slightly foreshortened.
     const C=-scale*(right[1]-u*dir[1])-.71*B
     const D=scale*(above[1]-v*dir[1])
     const light=alpha*p[7]*(.94+.06*Math.sin(17*p[0]/layer.radius+5.3*flow+layer.layer))
     if(light<.002)continue
     if(fast){
       const a=fast.data,i=drawn*9
       a[i]=px;a[i+1]=py;a[i+2]=S*A;a[i+3]=S*B;a[i+4]=S*C;a[i+5]=S*D
       a[i+6]=p[8];a[i+7]=p[9];a[i+8]=Math.min(1,light)
       groups.add(layer.layer);drawn++;sum+=light
       continue
     }
     ctx.globalAlpha=Math.min(1,light)
     ctx.setTransform(A,B,C,D,px,py)
     const footprint=Math.min(A*A+B*B,C*C+D*D)
     const {size,plate}=levels[footprint>.5?0:footprint>.125?1:footprint>.03125?2:footprint>.0078125?3:4]
     ctx.drawImage(plate,p[8]*size,size*p[9],size,size,-S*.5,-S*.5,S,S)
     groups.add(layer.layer);drawn++;sum+=light
   }
 }
 canvas.dataset.frame=o.n
 canvas.dataset.sample=JSON.stringify([drawn,groups.size,+sum.toFixed(4)])
 if(fast){fast.draw(w,h,drawn);return}
 ctx.globalAlpha=1;ctx.resetTransform()
 // Forward scatter from the actually emitting strokes. Do not raise
 // the black floor outside them. The hot inner curl stays in focus.

 bloom.clearRect(0,0,halo.width,halo.height)
 bloom.imageSmoothingQuality='high'
 bloom.drawImage(canvas,0,0,halo.width,halo.height)
 ctx.imageSmoothingQuality='medium'
 ctx.globalAlpha=.64
 ctx.drawImage(halo,0,0,w,h)
 bloom.save()
 bloom.filter='blur('+Math.max(1,h/180)+'px)'
 bloom.globalCompositeOperation='copy'
 bloom.drawImage(canvas,0,0,halo.width,halo.height)
 bloom.restore()
 ctx.globalAlpha=.44
 ctx.drawImage(halo,0,0,w,h)
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'
}
