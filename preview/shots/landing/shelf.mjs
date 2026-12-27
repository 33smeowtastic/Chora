import {at,cast,finish,on,p,X,Y,Z} from '../street/metal.mjs'

// Both cut stones use the city's actual cliff atlas, material 3. The two
// seats are surveyed on the bank after the old fracture pass in scarps.mjs.
finish.landingSlate=[0x44484f,5,196,3,176]
finish.landingTuff=[0x675747,0,224,3,180]
const cos=Math.cos,sin=Math.sin,pi=Math.PI
const lerp=(a,b,k)=>a+(b-a)*k
const right=(a,b,c)=>p(a,b,c).normalize()

// Front X, station Y, cap Z, depth of broken bed, thickness, width in
// strike, dip, random phase. The back and both ends return into the bank.
const seams=[
  [-29.72,2.24,1.56,.643,.437,2.63,.181,1.11],
  [-29.58,2.85,1.22,.855,.529,3.32,.156,3.45],
  [-29.45,3.36,.849,.949,.282,2.31,.131,2.73],
  [-29.72,2.89,.491,.867,.67,3.77,.156,5.78],
  [-29.69,2.57,.045,.807,.408,2.31,.148,1.91],
  [-29.86,1.92,-.266,.616,.722,1.99,.161,1.51],
  [-30.13,5.51,.722,1.567,.46,1.93,.237,1.61],
  [-30.19,5.20,.347,1.546,.654,1.51,.205,2.33],
  [-30.32,6.01,-.049,1.315,.512,1.93,.224,3.54],
  [-30.03,7.78,3.413,1.114,.523,1.73,-.239,1.04],
  [-30.33,7.48,2.997,1.05,.782,2.049,-.223,5.11],
  [-30.23,8.28,2.234,1.253,.337,1.636,-.246,4.10],
  [-30.41,7.98,1.927,1.21,.429,2.021,-.217,1.88],
  [-30.37,7.78,.75,1.115,.475,2.382,-.274,.866],
  [-30.51,8.25,.373,1.141,.602,1.831,-.299,5.68],
  [-30.37,7.85,-.199,1.405,.585,2.106,-.264,4.275],
  [-30.019,7.41,-.671,1.57,.369,2.646,-.207,3.424],
  [-30.261,7.755,-.938,1.585,.589,2.535,-.285,1.147],
  [-30.51,7.576,-1.406,1.33,.794,2.743,-.26,2.275],
  [-30.43,8.14,-2.021,1.212,.554,1.83,-.284,2.466]
]

function slab(c,o,spec,i){
  const [x,y,z,d,h,w,dip,phase]=spec
  const sideY=t=>y+w*(t-.5)
  const stone=i<9||i===10||i===15?'landingSlate':'landingTuff'
  const count=Math.max(5,Math.round(w/.301))
  const gain=[.55,.63,.72,.88,.99,1.14,1.063,.77]
  function row(j){
    const t=j/count,l=sideY(t)
    const dx=.071*sin(phase+14*t)+.037*sin(15.7*l)+.041*sin(14*t+2.13)
    const bite=(j===0||j===count)?.65*d:.0
    const tip=x+dx-bite
    const crest=z+dip*(l-y)+.021*sin(14*t+phase)+.019*cos(5*l)
    const cut=1+.18*sin(19*t+phase)+.091*cos(4.43*l)
    const r=tip-(x-d)
    // Eight-sided cross section. Each arris is broken independently to
    // avoid a run of cut blocks or a perfectly extruded horizontal stripe.
    return [[-r,.956],[-.548*r,1],[-.179*r,.867],[-.038*r,.647],
      [0,.188],[-.061*r,.049],[-.356*r,0],[-r,.097]]
      .map(([e,a],k)=>p(tip+e,l+.041*sin(k*.6+phase),crest-h*a*cut).sub(o))
  }
  let a=row(0)
  c.face(a,stone,.769)
  for(let j=1;j<=count;j++){
    const b=row(j)
    for(let k=0;k<8;k++){
      const n=(k+1)%8,g=gain[k]*(.98+.113*sin(j+phase)+.054*sin(k*1.48+j))
      c.face([a[k],b[k],b[n]],stone,g)
      c.face([a[k],b[n],a[n]],stone,g*.982)
    }
    a=b
  }
  c.face(a.reverse(),stone,.812)
}

// Each paired leaflet is a closed, twisted eight-sided volume with a
// raised rib. Roots enter the actual fissure; only the flexible growth
// rocks about its buried heel. No billboards or punched alpha.
function leaflet(c,base,tip,curl,w,shade){
  const v=tip.clone().sub(base)
  const across=v.clone().cross(Z).normalize()
  const up=across.clone().cross(v).normalize()
  const rows=[]
  for(const t of [.24,.63]){
    const here=base.clone().lerp(tip,t).addScaledVector(up,w*.58*sin(pi*t))
    const side=on(across,up,curl*(t-.38))
    const high=on(up,across,-curl*(t-.38))
    const k=t<.4?.81:1
    rows.push([at(here,side,k*w),at(here,high,w*.32),at(here,side,-k*w),at(here,high,-w*.165)])
  }
  const [a,b]=rows
  for(let j=0;j<4;j++){
    const k=(j+1)%4,g=j<2?1:.70
    c.face([base,a[j],a[k]],shade,.79*g)
    c.face([a[j],b[j],b[k]],shade,g)
    c.face([a[j],b[k],a[k]],shade,g*.94)
    c.face([b[j],tip,b[k]],shade,g*1.126)
  }
}

function frond(c,length,dir,fall,phase,shade){
  const side=Z.clone().cross(dir)
  function stem(t){
    return dir.clone().multiplyScalar(length*(.83*t-.216*t*t))
      .addScaledVector(Z,length*(.597*t-fall*t*t))
      .addScaledVector(side,.029*sin(2*pi*t+phase))
  }
  const a=Array.from({length:10},(_,i)=>stem(i/9))
  c.tube(a,a.map((v,k)=>lerp(.011,.003,k/9)),'laurel',5)
  for(const s of [-1,1]){
    for(let j=1;j<=5;j++){
      const t=.053+j*.134+s*.023
      const q=stem(t)
      const l=length*(.098+.074*sin(pi*t))*(1.14-.497*t)
      const apex=stem(t+.18).addScaledVector(side,s*l).addScaledVector(Z,-l*.184)
      leaflet(c,q,apex,s*.717,l*.23,shade)
    }
  }
  leaflet(c,stem(.777),stem(1.063),.717,length*.029,shade)
}

const patches=[
  [-29.482,2.49,1.121,.87,1.15],
  [-29.371,3.312,.788,.51,2.32],
  [-30.045,5.463,.618,.638,3.85],
  [-30.167,8.162,2.055,.877,.78],
  [-30.392,7.836,-.234,.59,2.672],
  [-29.986,7.375,-.765,1.153,5.158],
  [-30.714,8.038,-1.551,.634,4.411]
]
export function outcrop(world,parent,move){
  const site=p(-30.21,5.48,.334)
  const b=cast(world,parent,'西驿 · 临峡层理与碎脊',site,true,8,5)
  seams.forEach((row,i)=>slab(b,site,row,i))
  b.emit()
  for(let i=0;i<patches.length;i++){
    const [x,y,z,d,ph]=patches[i]
    const c=cast(world,parent,'西驿 · 岩隙垂蕨 '+(i+1),p(x-.126,y,z),false,11,5)
    for(let k=0;k<4;k++){
      const a=-1.12+k*.742+.123*sin(ph+k)
      const h=d*(.682+.138*k+.092*sin(ph))
      frond(c,h,right(cos(a),sin(a),0),.487+.207*k+.11*sin(ph),ph+k,['laurel','sage','fern','laurel'][k])
    }
    const fern=c.emit()
    move(fern,'rotation','z',0,0,[.052,1.167,ph],[.021,1.404,ph*.744])
  }
}
