import {at,X,Y,Z,on,p,ring,frame} from './metal.mjs'

// Closed sections along a curved midrib. A narrow lower keel keeps the
// folded leaf visible from the low walk on the other side of the bridge.
function leaf(c,o,d,length,w,rise,fold,key,slope=0){
  const side=Z.clone().cross(d).normalize()
  const peak=at(o,d,length*.49).addScaledVector(Z,rise*.54+fold)
  const tip=at(o,d,length).addScaledVector(Z,rise).addScaledVector(side,slope)
  const row=[at(peak,side,w),at(peak,Z,.46*w),at(peak,side,-w),at(peak,Z,-.17*w)]
  for(let i=0;i<4;i++){
    const j=(i+1)%4
    c.face([o,row[j],row[i]],key,i<2?.88:.69)
    c.face([tip,row[i],row[j]],key,i<2?1.16:.85)
  }
}

function flower(c,o,n,r,color,angle){
  const [u,v]=frame(n)
  const south=at(o,n,-r*.32),cup=at(o,n,r*.18),core=at(o,n,r*.36)
  // Five broad lobes with a notch between petals and a separate underside.
  const mid=ring(15,(a,i)=>at(o,on(u,v,angle+a),r*(i%3?.97:.53))
    .addScaledVector(n,r*(i%3?.51+.13*Math.cos(a*2):.29)))
  for(let i=0;i<mid.length;i++){
    const a=mid[i],b=mid[(i+1)%mid.length]
    c.face([cup,a,b],color,[1,.99,.91][i%3])
    c.face([south,b,a],color,.78)
  }
  const mound=ring(7,a=>at(core,on(u,v,a),r*.275))
  const center=at(core,n,r*.16)
  for(let i=0;i<mound.length;i++){
    const a=mound[i],b=mound[(i+1)%mound.length]
    c.face([o,b,a],'ochre')
    c.face([center,a,b],color==='primrose'?'cream':'seed')
  }
}

export function sprig(c,base,size,phase,tone,heads=4){
  const verdure=['laurel','fern','sage','fern','laurel','vein','sage']
  // Basal crowns fan out into the air and down over the rim.
  for(let i=0;i<14;i++){
    const a=phase+2.399963*i,t=on(X,Y,a)
    const o=at(base,t,size*.017)
    leaf(c,o,t,size*(.18+.056*Math.sin(i*6.1+phase)),size*(.027+.014*(i%2)),
      size*(.103+.092*Math.cos(i*.98)),size*.062,verdure[i%7],.03*size*Math.sin(a))
  }
  for(let i=0;i<heads;i++){
    const a=phase+2.399963*i,d=on(X,Y,a)
    const root=at(base,d,.05*size).addScaledVector(Z,-.011*size)
    const q=at(root,d,size*(i===0?.021:.085))
      .addScaledVector(Z,size*(i===0?.381:.193+.11*(.5+.5*Math.sin(i*1.48+phase))))
    const m=root.clone().lerp(q,.43).addScaledVector(d,-.028*size)
    c.tube([root,m,q],[.011*size,.008*size,.006*size],'laurel',5)
    leaf(c,m,on(X,Y,a+.94),.125*size,.027*size,.055*size,.036*size,'fern')
    leaf(c,m.clone().lerp(q,.33),on(X,Y,a-1.22),.086*size,.022*size,.044*size,.024*size,'sage')
    const n=d.clone().addScaledVector(Z,i===0?1.15:.54).normalize()
    const color=i%4===3?'cream':i===2?'primrose':tone
    flower(c,q,n,size*(i===0?.077:.058),color,a)
  }
}

export function trailer(c,base,dir,size,phase){
  const side=Z.clone().cross(dir),path=[]
  for(let i=0;i<=8;i++){
    const f=i/8,a=phase+4.9*f,s=.21*f+.077*Math.sin(2.42*f)
    const v=at(base,dir,s*size).addScaledVector(side,.068*Math.sin(a)*size*f)
      .addScaledVector(Z,size*(.094*Math.sin(3*f)-.28*f*f))
    path.push(v)
    if(i>1){
      const k=(i%2?1:-1)
      leaf(c,v,on(dir,side,1.033*k),size*(.103-.005*i),.022*size,
        size*(.046-.011*i),.029*size,i%3?'fern':'sage')
    }
  }
  c.tube(path,.005*size,'laurel',5)
}
