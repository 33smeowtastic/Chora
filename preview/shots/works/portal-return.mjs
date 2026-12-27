import {bench,p,at,X,Y,Z,sides,screw,bead} from './portal-foundry.mjs'

// The paired swept covers are fitted to the gate's old five radii, not to
// the image silhouette. The throat rolls over a dark bronze seal. Two short
// polished lands catch the light, leaving the large faces satin finished.
export function ferrules(world,parent){
  const c=bench(world,parent,'转角 · 收腰铜箍与压套',p(-14.42,46.052,0),true,7)
  const sleeve=[
    [-.003,.28,'rim'],[-.003,.305,'bronze'],[.007,.314],
    [.022,.315],[.038,.31],[.135,.313,'bronze'],[.148,.321],[.164,.321],
    [.19,.304],[.25,.254],[.265,.245,'rim'],[.279,.245,'bronze'],
    [.291,.254],[.303,.254],[.371,.274],[.405,.275,'bronze'],
    [.417,.278],[.427,.272],[.525,.256],[.538,.251],
    [.543,.231,'rim'],[.27,.207]
  ]
  for(const x of [0,-.89]){
    for(const floor of [2.254,3.165]){
      c.turn(p(x,0,floor),Z,sleeve,'satin',26,true)
    }
  }
  const mesh=c.emit()
  // Continuous lathe normals across small section changes. Keep the rim
  // edges sharp, so a shoulder rolls through the light instead of flashing.
  const {position:q,normal:n}=mesh.geometry.attributes
  const normals=new Map()
  const key=i=>q.getX(i)+','+q.getY(i)+','+q.getZ(i)
  for(let i=0;i<q.count;i++){
    const k=key(i),a=p().fromBufferAttribute(n,i)
    const previous=normals.get(k)
    if(!previous)normals.set(k,a)
    else if(previous.dot(a)>.53)previous.add(a).normalize()
  }
  for(let i=0;i<q.count;i++){
    const a=normals.get(key(i)),old=p().fromBufferAttribute(n,i)
    if(old.dot(a)>.86)n.setXYZ(i,...a)
  }
}

export function kettle(world,parent){
  const c=bench(world,parent,'茶窗 · 弯管、消光挡板与通风口',p(-15.362,40.50035,0),true,10)
  // Instrument ferrules fitted along the surveyed rising elbow. The kettle,
  // glass and delivery rail remain the original moving and reflective pieces.
  for(const [y,z,dy,dz]of [[.003,4.276,.158,.987],[.162,4.409,.998,-.027],
    [.321,4.384,.984,-.174],[.475,4.42,.272,.963]]){
    const axis=p(0,dy,dz).normalize()
    c.turn(p(0,y,z),axis,[[-.022,.056,'rim'],[-.018,.068,'satin'],[-.014,.071,'bronze'],
      [-.008,.071,'satin'],[-.003,.068],[.007,.068,'bronze'],[.011,.071],
      [.016,.071,'satin'],[.021,.057]],'satin',14)
  }
  // The existing slate-coloured return has a small louvre and three visible
  // metal rails. Keep its centre open and sit the two dull panels behind the
  // original brackets. The cap projects just 4 mm beyond the old face.
  const trim=(y,z,width,height,finish)=>c.block(p(.72,y,z),Y,Z,width,height,.012,finish,.0027)
  for(const k of sides){
    trim(.378*k,2.446,.188,.501,'ink')
    trim(.38*k,2.7,.202,.024,'satin')
    trim(.38*k,2.193,.202,.021,'satin')
    const along=.28*k
    bead(c,p(.722,along,2.207),p(.722,along,2.689),X,.012,.014)
    screw(c,p(.731,.329*k,2.646),X,.017,.35*k,.014,7)
  }
  trim(0,2.633,.55,.13,'ink')
  trim(0,2.223,.55,.071,'ink')
  for(const z of [2.266,2.551]){
    c.block(p(.765,0,z),Y,Z,.559,.031,.055,'satin',.006)
    bead(c,p(.79,-.256,z),p(.79,.256,z),X,.007,.007,'bronze')
  }
  for(const k of sides){
    c.block(p(.746,.259*k,2.409),Y,Z,.047,.288,.062,'satin',.008)
    for(const z of [2.282,2.531])
      screw(c,p(.782,.253*k,z),X,.015,z*k,.012,7)
  }
  c.emit()
}
