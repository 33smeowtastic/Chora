// Both bridge heads come from the scene authoring tools. All local axes
// are Z up. Only the two rough proxy slabs are removed from the packed city.
import {p,Z,at,group,cast,finish} from '../street/metal.mjs'
import {pin,beam} from '../works/bench.mjs'
import {stock} from './passage-stock.mjs'

const signs=[-1,1]
const dir=p(-4.6,-12.1).normalize()
const foot=at(p(31.3,16.8,-2.46),dir,5.82-.135)
const plinth=at(foot,dir,.556)
const floor=at(at(plinth,dir,.08),Z,.063)
const stair=p(2.8,19).normalize()
const lower=at(p(23.9,-14.3,-2.41),stair,6.13-.135)
const upper=at(p(26.7,4.7,2.04),stair,-(5.28-.135))

// The missing parts are the original solid castings. Match their finish
// keys to the same metals and woods used on the two adjoining landings.
const pigment={
  Oak:[0x956039,0,129,1,190],Sleeper:[0x825839,0,150,1,181],
  Steel:[0x837973,207,89,6,183],Iron:[0x493c36,201,107,6,178],
  Wire:[0x46372d,171,145,6,176],Hinge:[0xaf7848,158,92,10,193],
  Bronze:[0x8b593a,184,99,10,195],Brass:[0xbc8e59,222,74,10,203]
}
for(const [key,value]of Object.entries(pigment))finish['pass'+key]=value

// The existing native car is keyed from a 425-frame cycle at 24 fps, with
// the original 37-frame phase. Leave its pause at both loading bays intact.
export function hoistLevel(seconds){
  const phase=((seconds*24+37)%425+425)%425/425
  const u=Math.min(1,Math.max(0,(Math.min(phase,1-phase)-.064)/.377))
  return floor.z+4.432*u*u*(3-2*u)
}
function restore(world,parent,move,data,car){
  const read=s=>Uint8Array.from(atob(s),ch=>ch.charCodeAt(0)).buffer
  const raw=new Int16Array(read(data.v)),faces=new Uint16Array(read(data.f))
  const points=Array.from({length:raw.length/3},(_,i)=>p(raw[3*i],raw[3*i+1],raw[3*i+2]).multiplyScalar(1/6400))
  const c=cast(world,parent,data.source,car?floor:p(...data.origin),!car,16,9)
  const key=data.swatches.map(s=>'pass'+s)
  for(let i=0;i<faces.length;i+=4)c.face([points[faces[i]],points[faces[i+1]],points[faces[i+2]]],key[faces[i+3]])
  const o=c.emit()
  o.userData.nativeSource=true
  if(car){
    // The street clock supplies elapsed time and its accessibility pause.
    // The Blender counterpart already has its native curve, so do not add
    // another transform or tempo track when taking the street back to it.
    Object.defineProperty(o.userData,'hoistClock',{set(seconds){
      const y=hoistLevel(seconds)
      if(y!==o.position.y){o.position.y=y;o.userData.travelHull?.(y)}
    }})
    o.position.y=hoistLevel(0)
    move(o,'userData','hoistClock',0,1)
  }
  return o
}

function headgear(world,root){
  const c=cast(world,root,'渡廊 21 · 轧边与双绳轴承',plinth,true,19,9)
  const side=Z.clone().cross(dir)
  const seat=(t,v,h)=>at(at(at(p(),side,t),dir,v),Z,h)
  const axle=6.981
  for(const s of signs){
    const normal=side.clone().multiplyScalar(s)
    // Fold the fascia back onto the 1.962 m roof. End plates and bearing
    // pedestals fasten into the two side standards below the through shaft.
    c.block(seat(.979*s,0,6.851),dir,Z,1.693,.122,.043,'graphite',.009)
    c.block(seat(.966*s,0,6.814),dir,Z,1.685,.037,.086,'copperleaf',.007)
    c.block(seat(.809*s,0,6.943),dir,side,.351,.183,.097,'graphite',.012)
    c.turn(seat(.809*s,0,axle),normal,[[-.089,.092,'iron'],[-.073,.124,'bronze'],
      [-.046,.125],[-.037,.11,'graphite'],[.044,.11,'bronze'],[.064,.127],
      [.093,.123,'satin'],[.112,.087],[.114,.064],[-.089,.064]],'satin',16,true)
    c.turn(seat(.963*s,0,axle),normal,[[-.012,.074],[.017,.078,'brass'],
      [.042,.071],[.048,.041]],'satin',12)
    pin(c,seat(1.015*s,0,axle),normal,.043,'graphite')
    for(const i of signs){
      // Existing sheaves are 142 mm wide, their rims extend above the roof.
      // A recessed bronze ring at each cheek leaves the central rope groove.
      const n=side.clone().multiplyScalar(i)
      c.turn(seat(.542*s+.071*i,0,axle),n,[[-.016,.183],[-.012,.233,'bronze'],
        [.004,.239],[.016,.223,'satin'],[.019,.192],[.011,.183]],'satin',18,true)
      pin(c,seat(1.004*s,.642*i,6.858),normal,.037,'brass')
    }
    // Through guides, stop shoes and fitted straps, entirely outside the
    // swept volume of the car. No crossbar across either loading opening.
    for(const d of signs){
      const v=.659*d
      for(const h of [1.3422,2.6844,4.0266,5.3688]){
        const o=seat(.786*s,v,h)
        c.block(o,dir,side,.169,.144,.187,'satin',.012)
        pin(c,seat(.865*s,v,h),normal,.034,'graphite')
      }
      c.block(seat(.786*s,v,6.596),dir,side,.218,.204,.22,'bronze',.015)
      beam(c,seat(.786*s,v,6.273),seat(.786*s,v*.41,6.681),side,.118,.105,'graphite')
      pin(c,seat(.891*s,v,6.61),normal,.048,'satin')
    }
    for(const z of [.529,4.899]){
      c.block(seat(.716*s,0,z),dir,side,.176,.098,.246,'iron',.01)
      c.block(seat(.675*s,0,z),dir,Z,.138,.193,.041,'satin',.006)
    }
    c.block(seat(.919*s,0,-.137),dir,Z,1.518,.131,.064,'graphite',.01)
    for(const z of [-.62,0,.62])pin(c,seat(.957*s,z,-.137),normal,.031,'bronze')
    // Tie off the two deck cheeks where the car hands over to the short
    // four-board span. The relief is on the outer face, below the deck.
    c.block(seat(.879*s,1.067,4.237),dir,Z,.933,.189,.059,'satin',.008)
    for(const v of [.674,1.46])pin(c,seat(.913*s,v,4.244),normal,.047,'brass')
  }
  for(const d of signs){
    c.block(seat(0,.854*d,6.846),side,Z,1.963,.137,.039,'satin',.007)
    c.block(seat(0,.87*d,6.879),side,Z,1.97,.036,.02,'bronze',.004)
  }
  return c.emit()
}

function stairiron(world,root){
  const c=cast(world,root,'渡廊 23 · 阶沿钉与斜梁榫靴',lower,true,14,11)
  const side=Z.clone().cross(stair)
  const delta=upper.clone().sub(lower)
  const slope=delta.clone().normalize()
  const span=delta.dot(stair),count=Math.ceil(span/1.238)
  for(const s of signs){
    const normal=side.clone().multiplyScalar(s)
    for(let i=0;i<=count;i++){
      const o=at(delta.clone().multiplyScalar(i/count),normal,.761)
      const shoe=at(at(o,Z,-.236),normal,.128)
      c.block(shoe,stair,Z,.222,.249,.049,'satin',.008)
      pin(c,at(shoe,normal,.03),normal,.049,'graphite')
      // Lower strap and tapered lantern-like socket underneath the rail.
      c.turn(at(o,Z,.139),Z,[[-.089,.062],[-.072,.079,'bronze'],
        [-.033,.084],[.024,.075,'satin'],[.082,.048]],'satin',9)
      if(i<count){
        const anchor=at(at(o,Z,-.877),normal,.054)
        c.block(anchor,slope,normal,.269,.084,.144,'graphite',.013)
        pin(c,at(anchor,normal,.046),normal,.04,'bronze')
      }
      if(i===0||i===count){
        // Thick cheeks only at the two abutments. Smaller intermediate
        // shoes distinguish the gradient from the gravity-vertical posts.
        const corner=at(o,Z,1.036)
        c.turn(corner,Z,[[-.09,.079],[-.04,.094,'bronze'],[.03,.093],
          [.063,.061,'satin'],[.081,.038]],'satin',12)
        const axis=slope.clone().multiplyScalar(i?-1:1)
        c.turn(at(at(o,Z,1.021),axis,.152),axis,[[-.062,.059],[-.044,.074,'bronze'],
          [.017,.073],[.064,.057]],'satin',10)
      }
    }
    for(let j=0;j<26;j++){
      // Inlaid nails in each existing iron nosing, not a second tread.
      const heel=at(at(at(p(),stair,span*(j+.032)/26),normal,.584),Z,delta.z*(j+1)/26+.009)
      pin(c,heel,Z,.015,j%3?'satin':'bronze')
    }
  }
  return c.emit()
}

export function passages(world,parent,move,pulse){
  const root=group(parent,'动力炉 · 两侧渡廊',p())
  stock.forEach((o,i)=>restore(world,root,move,o,i===2))
  headgear(world,root)
  stairiron(world,root)
  return root
}
