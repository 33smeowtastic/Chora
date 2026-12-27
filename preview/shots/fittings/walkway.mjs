// South walk. All dimensions are metres in the source city's Z-up space.
// Mount into the existing street group. Only the two close-side lamp
// standards use the alternate seats shared with the city packet decoder.
import {signalAt} from './signals.mjs'
import {at,cast,frame,group,on,p,tau,Y,Z} from '../street/metal.mjs'
import {bend,pin,sides} from './lathe.mjs'
import {boards,lamps,spindles,timbers,toes,west0,west0Bulbs,west1,west1Bulbs,
        south0,south0Bulbs,south1,south1Bulbs} from './walkway-sockets.mjs'

const datum=p(16,40,7)
const local=(v,j=0)=>p(v[j],v[j+1],v[j+2]).sub(datum)
const unit=(v,j)=>p(v[j],v[j+1],v[j+2]).normalize()

// The unexposed back of the tenon is flat. Both end planes are closed.
function cap(h,edge,n,u,half,stock){
  const v=n.clone().cross(u)
  const profile=(d,w,r)=>{
    const x=half-w,y=.075-w
    return [[r-x,-y],[x-r,-y],[x,r-y],[x,y-r],[x-r,y],[r-x,y],[-x,y-r],[-x,r-y]]
      .map(([a,b])=>at(at(edge,n,d),u,a).addScaledVector(v,b))
  }
  const a=profile(-.012,0,.017),b=profile(.021,.012,.013)
  h.face([...a].reverse(),stock)
  h.face(b,stock)
  for(let j=0;j<8;j++)h.face([a[j],a[(j+1)%8],b[(j+1)%8],b[j]],stock,.91)
}
function rivet(h,q,n,r,m){
  h.turn(q,n,[[-.22*r,r],[.42*r,.69*r]],m,6)
}

function sleepers(h){
  for(const tie of timbers){
    const [i]=tie,c=local(tie,1),along=unit(tie,7)
    const up=unit(tie,4).cross(along).normalize(),r=along.clone().cross(up)
    const width=tie[10],depth=tie[11]
    for(const s of sides){
      const outward=r.clone().multiplyScalar(s)
      // Each end is sawn on a slightly different angle. Leave the original
      // split edge visible between its inset cheek and the running surface.
      const edge=at(at(c,outward,width*.5),up,-.089)
      const stock=i%4===1?'satin':'oak'
      cap(h,edge,outward,along,depth*.5-.023,stock)
      rivet(h,at(edge,outward,.021),outward,.026,i%4===1?'brass':'iron')
      // The flat tie plates stop before the turnout and never cover the
      // central timber where the feet land.
      if(i%3===0&&i<328){
        const q=at(at(edge,outward,-.059),up,.087)
        h.block(q,r,along,.128,depth-.083,.028,'iron',.008)
        rivet(h,at(q,up,.013),up,.024,'bronze')
      }
    }
  }
}

function collars(h){
  for(const [x,z]of spindles){
    for(const s of sides){
      const v=p(0,s),q=p(x,42.5+s*1.524,z).sub(datum)
      // Recess the existing nut into a cast seat. The middle is open.
      h.turn(q,v,[[.183,.251,'satin'],[.199,.274,'bronze'],[.22,.275,'brass'],
        [.229,.25,'satin'],[.226,.178,'iron'],[.235,.142,'bronze'],
        [.227,.126,'iron'],[.191,.126]],'iron',12,true)
    }
  }
}

// A return on a spun eave and a separate glass guard. The mantle,
// glass and metalwork share the same centre line and outside scale.
function shade(h,b,n,r,large){
  const turn=(profile,m,k,closed=false)=>h.turn(b,n,
    profile.map(([z,d,key])=>[z*r,d*r,key]),m,k,closed)
  const seg=large?16:12
  turn([[.557,1.21,'satin'],[.592,1.469,'brass'],[.674,1.472,'satin'],
        [.742,1.271,large?'marine':'bronze'],[.875,.991,large?'marine':'satin'],
        [1.12,.778,'bronze'],[1.448,.548,'brass'],[1.523,.471,'satin'],
        [1.583,.28,'iron'],[1.551,.168],[.53,.625]],'iron',seg,true)
  turn([[-1.21,.436,'satin'],[-1.036,.79,'bronze'],[-.932,.902,'brass'],
        [-.749,.917,'iron'],[-.701,.825],[-.667,.677]],'satin',seg)
  turn([[1.471,.249,'iron'],[1.594,.283,'brass'],[1.723,.218],[1.744,.092]],'satin',9)
  const [x,y]=frame(n)
  for(let j=0;j<4;j++){
    const d=on(x,y,j*tau/4)
    const q=(a,z)=>at(at(b,d,r*a),n,r*z)
    h.tube(bend(q(.81,-.816),q(.858,-.574),
                q(.849,.324),q(.812,.625),4),
           r*.06,'bronze',5)
    if(large){
      // Rolled ribs follow the line of the old green sheet over the crown.
      h.tube(bend(q(1.426,.657),q(.833,.817),
                  q(.763,1.232),q(.48,1.507),4),r*.047,'satin',5)
    }
  }
}

function waymarks(h){
  for(const [i,original]of lamps.entries()){
    const seat=signalAt(i),row=seat?.row||original
    const base=local(row),n=unit(row,3)
    if(seat){
      // On the short standard the flared shoe meets the hinge just below the
      // glass. Keep its central opening on the surveyed bronze wheel axle.
      const plate=(q,d,r)=>at(at(base,n,q),d,r)
      const d=n.clone().cross(Y).normalize()
      h.turn(base,n,[[.213,.134,'satin'],[.249,.14,'brass'],[.282,.134,'iron'],
        [.309,.115,'bronze'],[.35,.085,'iron'],[.373,.069,'satin'],
        [.407,.067,'iron'],[.423,.076,'satin'],[.446,.072,'brass'],
        [.467,.059,'iron'],[.542,.057],[.581,.068]],'iron',14)
      for(const sign of sides){
        const edge=(q,t)=>plate(q,d,t*sign)
        h.tube(bend(edge(.417,.063),edge(.468,.123),
          edge(.530,.124),edge(.591,.072),6),.011,'bronze',7)
        rivet(h,edge(.432,.071),d.clone().multiplyScalar(sign),.021,'brass')
      }
      shade(h,at(base,n,seat.centre),n,.147*seat.scale,true)
      continue
    }
    h.turn(base,n,[[.219,.137,'satin'],[.264,.144,'brass'],[.291,.134,'iron'],
      [.327,.114,'bronze'],[.36,.093,'iron'],[.433,.079,'satin'],[.466,.063],
      [.513,.054]],'iron',13)
    h.turn(base,n,[[.917,.053,'satin'],[.951,.066,'iron'],[1.245,.074,'satin'],
      [1.268,.085,'brass'],[1.301,.084,'iron'],[1.369,.061],
      [1.457,.08]],'iron',12)
    // A short hooked return from the shaft to the bowl seat.
    const t=n.clone().cross(Y).normalize()
    const bracket=(r,z)=>at(at(base,t,r),n,z)
    for(const s of sides){
      h.tube(bend(bracket(.055*s,1.278),bracket(.162*s,1.34),
                  bracket(.13*s,1.385),bracket(.088*s,1.448),6),.013,'bronze',7)
    }
    shade(h,at(base,n,1.587),n,.147,true)
  }
  for(const row of toes){
    const base=local(row),n=unit(row,3)
    h.turn(base,n,[[.022,.083,'satin'],[.047,.088,'bronze'],[.068,.078,'iron'],
      [.111,.066,'satin'],[.153,.057,'brass'],[.177,.055,'iron'],[.263,.041]],'iron',12)
    h.turn(base,n,[[.615,.03,'iron'],[.701,.047,'satin'],[.739,.051,'bronze'],
      [.768,.046,'iron'],[.816,.04]],'bronze',10)
    h.turn(base,n,[[1.164,.112,'bronze'],[1.181,.132,'brass'],[1.194,.132,'satin'],
      [1.219,.094,'iron'],[1.243,.069],[1.257,.055]],'satin',16)
  }
}

function stations(h,curve,bulbs,front){
  const run=curve.map(v=>local(v))
  // Follow the swept brass original, including the easing at both toes.
  // The rails of the second crossing have no fictitious intermediate posts.
  h.tube(run,.0525,'brass',front?12:10)
  for(let i=0;i<run.length;i+=6){
    const seat=run[i],id=i/6
    const lamp=bulbs.includes(id)
    const seg=front?11:8
    const r=(i===0?run[1]:run[i-1]).clone().sub(seat).normalize()
    // The old iron stanchion can be seen between the flared base, the
    // lower cable union and the upper junction. No jutting parts on the walk.
    h.turn(seat,Z,[[-.117,.047,'satin'],[-.081,.084,'bronze'],
      [-.046,.089,'iron'],[.028,.088,'satin'],[.074,.073,'brass'],
      [.091,.067],[.098,.047]],'iron',seg)
    if(lamp){
      h.turn(seat,Z,[[.082,.052],[.129,.057,'brass'],[.161,.045]],'satin',10)
      shade(h,at(seat,Z,.246),Z,.102,false)
    }else{
      h.turn(seat,Z,[[.055,.065,'iron'],[.089,.071,'satin'],
        [.119,.061,'bronze'],[.142,.042,'brass'],[.153,.018]],'bronze',seg)
    }
    if(front){
      h.turn(seat,Z,[[-.917,.086,'bronze'],[-.888,.098,'iron'],[-.847,.089,'satin'],
        [-.812,.066,'bronze'],[-.766,.059,'iron'],[-.737,.044]],'iron',11)
      h.turn(seat,Z,[[-.497,.042],[-.481,.061,'bronze'],[-.408,.061,'iron'],[-.388,.042]],'satin',10)
      const out=p(r.y,-r.x).normalize()
      for(const s of sides)pin(h,at(at(seat,Z,-.019),out,s*.085),out.clone().multiplyScalar(s),.017,'brass',7)
    }
    for(const j of [i-1,i+1]){
      if(!run[j])continue
      const dir=run[j].clone().sub(seat).normalize()
      // Short ferrules at the scarf: individual turned rings sit on the
      // incoming and outgoing axes and follow the slope through the bend.
      h.turn(seat,dir,[[.054,.059,'iron'],[.085,.068,'brass'],[.116,.058]],'bronze',front?10:8)
    }
  }
}

function decking(h){
  // Radial deck boards were cut separately. Their ends sit at unequal
  // intervals on the two sides of the turn. Take both from the real stock.
  for(const [i,row] of boards.entries()){
    const a=local(row),b=local(row,3)
    const r=b.clone().sub(a).normalize()
    for(const side of sides){
      const n=r.clone().multiplyScalar(side)
      const end=side===1?b:a
      const q=at(end,n,-.155)
      // Counterbore outside the walking strip. Original surface stays put.
      h.turn(q,Z,[[-.009,.034],[.004,.026]],'satin',7)
      if(i%3===1){
        const tangent=Z.clone().cross(n).normalize()
        const toe=at(at(end,n,.02),Z,-.096)
        h.block(toe,tangent,Z,.089,.159,.047,'iron',.009)
        rivet(h,at(toe,n,.024),n,.022,'bronze')
      }
    }
  }
}

export function walkway(world,parent,move,pulse){
  const root=group(parent,'南桥 · 近景五金',datum)
  const timber=cast(world,root,'南桥 · 滞潮木端榫与轮箍',p(),true)
  sleepers(timber)
  collars(timber)
  timber.emit()
  const standards=cast(world,root,'南桥 · 扶灯曲座与翻边灯盖',p(),true)
  waymarks(standards)
  standards.emit()
  const near=cast(world,root,'南桥 · 西堤弯栏和径向木栈板',p(),true)
  stations(near,west0,west0Bulbs,true)
  stations(near,west1,west1Bulbs,true)
  decking(near)
  near.emit()
  const far=cast(world,root,'南桥 · 南堤弯栏与端灯',p(),true)
  stations(far,south0,south0Bulbs,false)
  stations(far,south1,south1Bulbs,false)
  far.emit()
  return root
}
