// Cylindrical wavefronts around the final plumb line in city metres.
// The circles are complete. No placement depends on aspect, field-of-view
// or screen coordinates. DCC and live inspection use these same samples.
export function yarn(){
 const {sin,cos,PI}=Math
 const copy='Quod est inferius, est sicut quod est superius.  '
 const palette=['#ffefd7','#ffb084','#d3503d','#a4d1ce','#ffd694']
 const origin=[-.0788350885770994,31.998639117908997,-12.888292710770578]
 // Radius, unperturbed altitude at N6553, stream speed, scale, brightness,
 // pigment and phase. Distant writing slows down; the last curls fall clear
 // of the camera at the lip of the upper world.
 const rings=[
  [2.38,31.807,.025,.0102,.54,3,1.37],
  [1.57,31.886,.054,.0121,.78,3,2.20],
  [1.05,31.870,.097,.0130,.86,4,6.49],
  [.735,31.909,.114,.0169,.89,1,3.48],
  [.507,31.955,.152,.0147,.94,2,1.47],
  [.389,31.992,.198,.0194,.97,0,6.13],
  [.281,32.008,.218,.0216,.86,1,2.68],
  [.193,32.035,.202,.0194,.81,4,4.22],
  [.154,32.066,.213,.0254,.64,0,5.44]
 ]
 let seed=0x7261696c
 const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const set=[]
 const east=.9763329651365162,north=.21627283969037397
 for(const [layer,[radius,base,v,size,strength,pigment,phase]] of rings.entries()){
  const grade=(layer%2?1:-1)
  const profiles=[
   [-.078,.70,.17,2],[-.042,.51,.26,1],[-.023,.41,.29,4],
   [0,1,1,pigment],[.016,.40,.36,pigment],[.039,.57,.30,2],[.073,.42,.15,0]
  ]
  for(const [row,[offset,scale,gain,ink]] of profiles.entries()){
    const centre=row===3
    const phi=phase+(row-3)*.17
    const r=radius*(1+offset*.61),du=size*scale,cap=Math.round(2*PI/(du*.634))
    const turns=grade*(.014+layer*.004)
    const h=t=>.028*sin(7*t+phi)+.014*cos(16*t-1.2*phi)+
           .0047*cos(39*t+phase)+.0022*sin(84*t+phi)+offset*(1+.42*sin(9*t+phase))
    const radial=t=>r*(1+.093*sin(t*9-phi)+.042*sin(23*t+phase*.7)+.013*cos(38*t-phi))
    const point=t=>{
      const u=radial(t),a=u*sin(t),b=u*cos(t)
      return [east*a-north*b,r*h(t),-north*a-east*b]
    }
    const run=[],word=Math.floor(noise()*copy.length)
    const sample=(t,i,jitter,dot=false)=>{
      const p=point(t),b=point(t+.00005),a=point(t-.00005)
      let x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
      const d=Math.hypot(x,y,z)
      const jolt=sin(14*t+phi*3.83),light= .45+.55*(.5+.5*cos(21*t+phase*2+2*jolt))**2
      const flicker=.80+.20*cos(115*t-phi)
      const weight=(centre?1.44:1.97)*gain*strength*light*flicker*(.71+.48*noise())
      const letter=dot?'·':copy[(i+word)%copy.length]
      const luminance=dot?weight*(.4+1.9*noise()):weight
      if(letter===' '||luminance<.012)return
      const height=r*du*(.87+.15*sin(46*t+phi))*(dot?.34+.89*noise():1)
      p[1]+=jitter*height
      const pigment=centre&&noise()<.075?0:ink
      run.push([...p,x/d,y/d,z/d,height,luminance,letter,pigment])
    }
    for(let k=0;k<cap;k++){
       const t=2*PI*k/cap
       const a=noise()
       if(centre||a>.16+.17*sin(33*t-phi))sample(t,k,(noise()-.5)*(centre?.072:.19))
       if(centre&&noise()<.88)sample(t+.003,k,(noise()-.5)*8,true)
    }
    set.push({layer,row,origin:[origin[0],base,origin[2]],v,turns,radius:r,run})
  }
 }
 return {origin,palette,set}
}
