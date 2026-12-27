import {at,cast,on,p,ring,frame,X,Y,Z} from '../street/metal.mjs'

// A closed oval leaf with a raised edge, a central groove, a broad
// shoulder and a tapered tip. Side curvature, camber and droop vary along
// the stem. There is no transparency, billboard or camera-facing normal.
export function leaf(c,base,delta,width,key,seed){
  const d=delta.clone().normalize(),side=Z.clone().cross(d)
  if(side.lengthSq()<.04)side.copy(X).cross(d)
  side.normalize()
  const up=d.clone().cross(side)
  const flex=(.36+.17*Math.sin(seed)) * width
  let prev
  for(const [s,scale] of [[.24,.72],[.535,1],[.789,.678]]){
    const k=Math.sin(s*Math.PI),r=width*scale
    const bank=(.41*Math.cos(seed)+.23*Math.sin(2*seed+s*2.1))*k
    const u=on(side,up,bank),v=on(up,side,-bank)
    const o=at(base,delta,s).addScaledVector(up,k*flex).addScaledVector(side,.236*width*k*Math.sin(seed))
    const row=[[0,.111],[-.83,.225],[-1,.137],[0,-.195],[1,.1],[.814,.204]]
      .map(([x,y])=>at(o,u,x*r).addScaledVector(v,y*r))
    for(let i=0;i<row.length;i++){
      const j=(i+1)%row.length
      const gain=[1.03,1.083,.72,.751,.938,.895][i]*(.91+.173*s)
      if(prev){
        c.face([prev[i],prev[j],row[j]],key,gain)
        c.face([prev[i],row[j],row[i]],key,gain)
      }else c.face([base,row[j],row[i]],key,gain)
    }
    prev=row
  }
  const tip=base.clone().add(delta)
  for(let i=0;i<prev.length;i++)c.face([tip,prev[i],prev[(i+1)%prev.length]],key,[1.122,1.03,.767,.781,.964,.951][i])
}

function bloom(c,o,n,r,key,turn){
  const [u,v]=frame(n),throat=at(o,n,-r*.22),back=at(o,n,-r*.348)
  // Six scalloped petals and an actual reverse side. The deep base wraps
  // the upper stem. The central seed head remains visible from far above.
  const lip=ring(24,(a,i)=>{
    const open=[.485,.871,1,.917][i%4]
    return at(o,on(u,v,a+turn),r*open).addScaledVector(n,r*(open*.479+.112*Math.cos(a*3.0+turn)))
  })
  for(let i=0;i<lip.length;i++){
    const a=lip[i],b=lip[(i+1)%lip.length]
    c.face([throat,a,b],key,[1,.953,.93,1.02][i%4])
    c.face([back,b,a],key,.784)
  }
  c.turn(o,n,[[-.31*r,.17*r,'ochre'],[-.05*r,.312*r,'seed'],
    [.196*r,.234*r],[.269*r,.09*r]],'primrose',8)
}

const palette=['sage','fern','laurel','sage','vein','laurel','fern']
const outward=p(0,-1)
function plant(c,root,height,phase,tint,heads){
  // Leaves grow from nodes on a continuous stem. The plants lean away
  // from the casement. The rear tips cannot pierce the vertical muntins.
  const stalk=[]
  for(let j=0;j<7;j++){
    const f=j/6
    stalk.push(at(root,Z,height*f).add(p(.053*f*Math.sin(phase+3*f),
      -.093*f*f-.024*f*(1+Math.cos(phase+f)),0)))
  }
  for(let i=0;i<8;i++){
    const angle=-1.672+((phase+i*2.4)%3.344)
    const d=on(outward,X,angle),s=height*(.338+.115*Math.sin(2*i+phase))
    const base=stalk[1+Math.floor(i/2)]
    const delta=d.multiplyScalar(s).addScaledVector(Z,height*(.158+.128*Math.sin(phase*.4+i)))
    leaf(c,base,delta,s*(.235+.073*Math.cos(i)),palette[(Math.floor(phase)+i)%palette.length],phase+i)
  }
  for(let k=0;k<heads;k++){
    const arc=Math.sin(phase+k*2.732)
    const q=k===0?stalk[6]:at(stalk[5],X,.09*arc).addScaledVector(Y,-.067)
    if(k)c.tube([stalk[4],stalk[4].clone().lerp(q,.46).addScaledVector(Z,.035),q],[.005,.0045,.0035],'laurel',5)
    const n=p(arc*.55,-.48-.21*Math.cos(phase),.31+.382*Math.abs(arc)).normalize()
    bloom(c,q,n,.036+.019*(.5+.5*Math.sin(phase+k*3.112)),k?'cream':tint,phase)
  }
  c.tube(stalk,[.0078,.0069,.0061,.0058,.0053,.0046,.0041],'laurel',5)
}

function spill(c,root,length,phase,sign){
  const branch=[]
  for(let j=0;j<=10;j++){
    const f=j/10
    const out=.169*Math.sin(Math.min(f*3.4,Math.PI/2))+.077*f
    const tip=p(sign*(.104*f+.041*Math.sin(4*f)), -out,
      .089*Math.sin(f*Math.PI)-length*f*f)
    branch.push(root.clone().add(tip))
    if(j<2)continue
    const k=(j%2?1:-1),dx=.106-.0025*j
    leaf(c,branch[j],p(k*dx,-.054-.028*Math.cos(j+phase),.045-j*.012),
      (.037-.0008*j),palette[(j+sign)%7],j+phase)
  }
  c.tube(branch,[.008,.007,.006,.006,.005,.005,.005,.005,.004,.004,.0035],'laurel',5)
}

export function verge(world,bank,move){
  const copper=cast(world,bank,'南岸 · 雨槽唇边与土床',p(),true)
  copper.block(p(0,-.612,.105),X,Y,2.027,.146,.026,'soil',.008)
  // The original 210 mm copper trough stays attached to its two struts.
  // A return lip and two folded hangers locate the herbs on that trough.
  copper.block(p(0,-.697,.085),X,Y,2.09,.021,.048,'marine',.006)
  for(const hand of [-1,1]){
    const x=hand*.745
    copper.tube([p(x,-.643,-.075),p(x,-.668,-.07),p(x,-.707,-.027),
      p(x,-.709,.076),p(x,-.697,.102),p(x,-.672,.112)],.008,'brass',6)
    copper.turn(p(x,-.71,.05),outward,[[-.05,.018],[.003,.021],[.012,.013]],'bronze',8)
  }
  copper.emit()
  // Separate roots and phases let the slow draught travel along the sill.
  const beds=[
    [-.735,1.52,[[ -.216,.286,1,'cream'],[-.093,.478,2,'cream'],[.105,.396,1,'primrose']]],
    [-.089,3.81,[[ -.251,.298,1,'coral'],[-.041,.372,1,'cream'],[.136,.221,0,'cream'],[.289,.361,2,'coral']]],
    [.625,5.67,[[ -.203,.421,1,'primrose'],[.054,.49,2,'cream'],[.273,.319,1,'cream']]]
  ]
  for(const [i,[x,phase,items]] of beds.entries()){
    const c=cast(world,bank,'南岸 · 香草丛 '+(i+1),p(x,-.617,.098))
    for(const [j,[dx,h,n,key]] of items.entries())
      plant(c,p(dx,.02*Math.sin(j*3.87+phase),0),h,phase+j*1.42,key,n)
    if(i===0)spill(c,p(-.093,-.023,.015),.315,phase,-1)
    if(i===2)spill(c,p(.227,-.022,.015),.269,phase,1)
    move(c.emit(),'rotation','x',.008,0,[.044,1.637,phase],[.022,2.513,phase*.49],[.009,4.415,phase+1.41])
  }
}
