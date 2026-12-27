import {cast,at,p,X,Y,Z} from './metal.mjs'

// The east return of the star gate has an 11 cm stone arris, two
// different bearing heights and a short unfilled slot under the ramp.
// Each crosshead below is an existing web beam, measured at both ends.
const joists=[
  [46.348,46.514,2.007,2.214],
  [47.519,47.685,2.123,2.330],
  [48.690,48.856,2.123,2.330]
]
// Y, finished top Z, X of the outside arris. The cheek widens as the
// timber narrows. Keep clear of the optical section on entry and return.
const profile=[
  [46.514,2.289,-8.718],[46.72,2.325,-8.684],
  [47.02,2.372,-8.632],[47.519,2.438,-8.555],
  [47.685,2.458,-8.537],[48.076,2.493,-8.489],
  [48.461,2.517,-8.453]
]

export function apron(world,root){
  cablePost(world,root)
  const base=p(-8.755,45.51,1.911)
  const atSite=(x,y,z)=>p(x-base.x,y-base.y,z-base.z)
  const c=cast(world,root,'星门 · 检修梁与回风槽',base,true,10,6)
  function section(y,z,h){
    const left=base.x,right=h
    return [[left,z-.038],[left,z-.008],[left+.008,z],
      [right-.009,z],[right,z-.009],[right,z-.028],
      [right-.009,z-.038]].map(([x,z])=>atSite(x,y,z))
  }
  for(let i=1;i<profile.length;i++){
    const a=section(...profile[i-1]),b=section(...profile[i])
    for(let j=0;j<a.length;j++){
      const k=(j+1)%a.length
      c.face([a[j],a[k],b[k],b[j]],j===3||j===4?'bronze':'iron')
    }
    if(i===1)c.face([...a].reverse(),'brass')
    if(i===profile.length-1)c.face(b,'bronze')
  }
  function outer(y){
    const b=profile.findIndex(row=>row[0]>=y)
    if(b<=0)return b===0?profile[0]:profile.at(-1)
    const a=profile[b-1],t=(y-a[0])/(profile[b][0]-a[0])
    return a.map((q,i)=>q+t*(profile[b][i]-q))
  }
  const stops=[46.632,47.061,47.478,47.726,48.058,48.408]
  // Collared uprights carry the edge right down to the existing slab.
  // Between each pair an open gallery shows the drawn copper return tube.
  for(const y of stops){
    const [,z,x]=outer(y),w=x-base.x,h=z-.031-1.907
    const q=atSite(x-.015,y,1.907)
    c.block(atSite(base.x+w*.5,y,1.907+h*.5),X,Y,w-.01,.045,h,'iron',.007)
    c.block(atSite(base.x+w*.5,y,1.929),X,Y,w,.076,.044,'bronze',.008)
    c.turn(at(q,Z,h-.038),X,[[0,.017],[.017,.018],[.024,.012]],'brass',6)
  }
  for(let i=1;i<stops.length;i++){
    const lo=stops[i-1],hi=stops[i]
    if(joists.some(([a,b])=>lo<=a&&hi>=b))continue
    const [a,u,x]=outer(lo),[b,v,y]=outer(hi)
    // Cut a louvred aperture in each bay. The slats and packed back are
    // distinct solid pieces, with a set-back plane between consecutive ribs.
    const h=Math.min(u,v)-.048-1.918
    c.block(atSite(base.x+.013,(lo+hi)/2,1.918+h/2),X,Y,.022,hi-lo-.027,h,'rim',.006)
    const m=Math.max(1,Math.floor((hi-lo-.08)/.067))
    for(let j=0;j<m;j++){
      const t=lo+.041+(hi-lo-.082)*(j+.5)/m
      const [,z,x]=outer(t),back=base.x+.025,d=Math.min(.048,x-back-.005)
      const s=atSite(back,t-.014,1.947),e=atSite(back+d,t+.014,z-.055)
      c.tube([s,e],.008,'bronze',5)
    }
    c.tube([atSite(x-.029,a,1.968),atSite(y-.029,b,1.968)],.015,'bronze',8)
    c.tube([atSite(x-.026,a,u-.081),atSite(y-.026,b,v-.081)],.017,'ink',8)
    if(i>=2){
      const count=Math.max(3,Math.floor((hi-lo)*11))
      for(let j=0;j<count;j++){
        const d=lo+(hi-lo)*(j+.5)/count
        const [,z,x]=outer(d)
        c.tube([atSite(base.x+.026,d,z-.004),atSite(x-.023,d,z-.004)],.007,'bronze',5)
      }
    }
  }
  // Pack the old crossheads. Their different shoulders are deliberate.
  for(const [a,b,lo,hi] of joists){
    const y=(a+b)*.5,x=outer(y)[2]-(a < 47 ? .088 : .046)
    c.block(atSite(x,y,(1.907+lo)*.5),X,Y,.082,.113,lo-1.902,'iron',.016)
    for(const z of [1.936,lo-.027])c.block(atSite(x,y,z),X,Y,.092,.127,.028,'bronze',.008)
    if(a<47){
      // The first lip sits on the free end of the joist. Tuck its tongue
      // into the rebate without intruding into the old sleeper above it.
      c.block(atSite(-8.74,b-.003,2.234),X,Y,.04,.084,.047,'bronze',.007)
    }else if(a<48){
      const cap=outer(y)[1]-.035
      c.block(atSite(x,y,(hi+cap)*.5),X,Y,.082,.105,cap-hi+.006,'bronze',.009)
    }
  }
  // The straight gallery under the first flat bay, below the old boards.
  const front=-8.536
  for(const [lo,hi] of [[48.473,48.696],[48.844,49.126]]){
    for(const z of [1.941,2.285]){
      c.block(atSite(front,(lo+hi)*.5,z),X,Y,.158,hi-lo,.069,'iron',.013)
      c.tube([atSite(front+.077,lo,z),atSite(front+.077,hi,z)],.013,'bronze')
    }
    const inside=lo<48.6?hi:lo,out=lo<48.6?lo:hi
    c.tube([atSite(front,inside,1.952),atSite(front,out,2.281)],.027,'bronze',8)
    c.turn(atSite(front,out,2.281),X,[[-.037,.04],[.076,.041],[.088,.023]],'brass',7)
  }
  toe(c,atSite)
  c.emit()
  tieBeam(world,root)
}

// Two solid, tapered shoes replace the first exposed slots. Their heads
// lie just under the rising sleepers, with a thinner tongue next to the
// existing diagonal timber. All elevations are measured from the old slab.
function toe(c,site){
  const foot=1.907
  function shoe(a,b,rear){
    function end([y,z,front]){
      return [[rear,foot+.006],[rear,z-.006],[rear+.006,z],[front-.006,z],
        [front,z-.006],[front,foot+.006],[front-.006,foot],[rear+.006,foot]]
        .map(([x,h])=>site(x,y,h))
    }
    const lo=end(a),hi=end(b)
    c.face([...lo].reverse(),'satin')
    c.face(hi,'satin')
    for(let i=0;i<8;i++){
      const j=(i+1)%8
      c.face([lo[i],lo[j],hi[j],hi[i]],i===3||i===5?'bronze':'iron')
    }
    const [y0,z0,x0]=a,[y1,z1,x1]=b
    const top=(t,drop)=>site(x0+t*(x1-x0),y0+t*(y1-y0),z0+t*(z1-z0)-drop)
    c.tube([top(0,.014),top(1,.014)],.006,'bronze',6)
    if(z0>1.96)c.tube([site(x0,y0,1.924),site(x1,y1,1.924)],.007,'ink',6)
    for(const t of [.17,.79]){
      const h=.5*(z0+t*(z1-z0)-foot)
      const r=Math.min(.016,h*.45)
      c.turn(top(t,h),X,[[-.007,r],[.005,r,'brass'],[.009,.77*r]],'bronze',6)
    }
  }
  shoe([45.527,1.941,-9.033],[45.854,1.994,-8.917],-9.135)
  shoe([45.856,1.994,-8.917],[46.252,2.06,-8.802],-9.135)
  shoe([46.254,2.06,-8.802],[46.347,2.077,-8.779],-8.869)
}

// A short, strapped tenon where the ramp's diagonal brace beds into the
// stone. It spans only the first opening and leaves the triangle below
// the strut open. The cheeks and shoes wrap both sides of the real beam.
function tieBeam(world,root){
  const c=cast(world,root,'星门 · 柞木承榫与铜角码',p(-9.035,44.758,1.603),true,9,8)
  // The strut's surveyed shoulder is at z=1.748. A 6 mm head at
  // this shoulder keeps the oak inside the seat on extra-wide displays.
  c.block(p(0,.658,.027),X,Y,.234,1.459,.248,'oak',.022)
  c.block(p(0,.658,-.101),X,Y,.252,1.45,.049,'iron',.011)
  for(const side of [-1,1]){
    const out=X.clone().multiplyScalar(side)
    for(const z of [-.054,.108]){
      c.block(p(.117*side,.658,z),Y,Z,1.407,.021,.014,'satin',.005)
    }
    for(const y of [.046,.461,1.281]){
      c.block(p(.119*side,y,.007),Y,Z,.102,.252,.027,'bronze',.009)
      for(const z of [-.032,.077]){
        c.turn(p(.128*side,y,z),out,[[0,.025],[.012,.024,'brass'],[.016,.019]],'iron',6)
      }
    }
  }
  for(const y of [.046,.461,1.281]){
    c.block(p(0,y,-.123),X,Y,.265,.104,.034,'bronze',.007)
    for(const x of [-.076,.076]){
      c.turn(p(x,y,-.132),Z.clone().negate(),[[0,.024],[.018,.025,'brass'],[.024,.017]],'iron',6)
    }
  }
  c.emit()
}

// A single stanchion for the two original hawsers in wall 33754. The
// mortise plate follows the oak, while the post and the pier are plumb.
// Coordinates and cable radii come from the scene authoring tools.
export function cablePost(world,root){
  const o=p(-13.6261,46.3218,2.24209)
  const c=cast(world,root,'落星巷 · 双索护桩',o,true,10,9)
  const rise=p(0,1,.175872).normalize(),up=X.clone().cross(rise)
  const line=p(-.7449,.3602,.0458).normalize()
  c.block(at(p(),up,.010),X,rise,.162,.158,.026,'iron',.0035)
  for(const x of [-.057,.057])for(const y of [-.055,.055]){
    const q=at(p(x),rise,y)
    c.turn(q,up,[[.021,.013],[.027,.013,'brass'],[.031,.009]],'bronze',8)
  }
  // A flared socket bridges the two different heights of the foot.
  c.turn(p(),Z,[[.006,.051],[.042,.060],[.049,.060,'brass'],[.055,.054],
    [.072,.050],[.105,.036,'iron'],[.132,.034,'bronze'],[.143,.038],
    [.154,.038,'iron'],[.179,.028,'iron'],[.697,.030,'iron'],[.748,.034],
    [.781,.034],[.795,.045,'brass'],[.806,.046],[.818,.041,'ink'],
    [.833,.036,'ink'],[.845,.022,'brass'],[.848,.012]],'bronze',14)
  for(const end of [2.6112,2.9762]){
    const q=p(0,0,end-o.z)
    c.turn(q,Z,[[-.051,.030],[-.036,.042,'brass'],[-.031,.043],
      [.032,.043,'brass'],[.037,.042],[.050,.031]],'bronze',12)
    // Both 30 mm cable ends are swallowed by the bushing. The lip
    // remains outside the shaft when viewed along the line of pull.
    c.turn(q,line,[[.022,.031],[.046,.038],[.057,.036,'brass'],[.062,.031],
      [.079,.025,'iron'],[.099,.022],[.104,.025],[.111,.024],[.117,.018]],'bronze',12)
  }
  return c.emit()
}
