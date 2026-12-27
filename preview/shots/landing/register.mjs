import {at,cast,group,p,X,Y,Z} from '../street/metal.mjs'
import {stops} from './rail.mjs'

// Indicating cable above the owl's original bench, on the lintel behind
// the gallery. It is a repeater of the haul line, not a second winch.
export function register(world,parent,drive){
  const nest=group(parent,'西驿 · 引渡台行程表',p(-37.93,10.631,.771))
  const c=cast(world,nest,'西驿 · 两端轴承和行程尺',p(),true,9,13)
  for(const side of [-1,1]){
    const x=side*1.029
    c.block(p(x,.048,.029),X,Y,.14,.114,1.136,'oak',.014)
    for(const h of [-.469,.52]){
      c.block(p(x,.102,h),X,Y,.197,.072,.105,'satin',.012)
      c.turn(p(x,.141,h),Y,[[-.009,.03],[.012,.027],[.021,.019]],'brass',6)
    }
    c.tube([p(side*1.284,.027,.5),p(side*1.285,.099,.427),
      p(x,.147,.198),p(x,.151,.071)],.024,'iron',7)
    c.tube([p(x,.128,-.069),p(side*.905,.131,-.276),
      p(side*.773,.126,-.33),p(side*.4,.099,-.33)],.016,'bronze',7)
    c.turn(p(x,.095),Y,[[-.031,.186],[.026,.218,'bronze'],[.063,.218],[.075,.201]],'iron',16)
    c.turn(p(x,.161),Y,[[.004,.11],[.088,.108,'satin'],[.106,.055]],'marine',14)
    c.bow(p(x,.181),Y,.158,.012,'brass',18)
    c.turn(p(x,.246),Y,[[0,.043],[.031,.036]],'brass',6)
  }
  // Narrow index incisions are real alternating height strips.
  c.block(p(0,.091,-.25),X,Y,1.77,.089,.176,'ink',.016)
  for(let i=-12;i<=12;i++){
    const h=i%6===0?.116:i%3===0?.084:.047
    c.block(p(.067*i,.138,-.169-.5*h),X,Y,.013,.014,h,'milk',.002)
  }
  for(const z of [-.12,.121]){
    c.tube([p(-1.048,.212,z),p(1.048,.212,z)],.018,'brass',8)
    c.tube([p(-1.074,.126,z),p(1.074,.126,z)],.027,'iron',8)
  }
  c.emit()
  const carriage=cast(world,nest,'西驿 · 游标',p(),false,10,16)
  carriage.block(p(0,.204),X,Y,.158,.09,.295,'bronze',.019)
  for(const z of [-.12,.121])
    carriage.turn(p(0,.212,z),X,[[-.133,.048],[-.106,.057],[.106,.057],[.133,.048]],'iron',10)
  carriage.turn(p(0,.238),Y,[[.004,.117],[.04,.116,'brass'],[.058,.089],
    [.069,.075,'opal'],[.08,.065]],'marine',15)
  carriage.turn(p(0,.208),Z,[[-.254,.006],[-.142,.054],[-.117,.046]],'brass',9)
  const slider=carriage.emit()
  const update=s=>{slider.position.x=.804-1.608*(s-stops.first)/(stops.last-stops.first)}
  drive(slider,'register',update)
  update(stops.first)
}
