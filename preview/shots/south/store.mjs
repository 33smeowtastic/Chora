import {at,cast,group,on,p,ring,X,Y,Z} from '../street/metal.mjs'
import {leaf,verge} from './herbs.mjs'

// Upper casement, ward 17. The origin is the rear left-right centre of
// the oak sill. +X crosses the bay and -Y faces the south return walk.
export const opening=p(24.5483,31.6907,.4024)
export const heading=Math.atan2(-2.6484,-.5194)
const front=p(0,-1)
const crock=p(-.842,-.217,.405)
function pickle(c){
  // Reusable lidded jar. The bands and rolled rim share the turned body.
  c.turn(crock,Z,[[0,.113,'ink'],[.027,.122,'milk'],[.048,.125,'glaze'],
    [.079,.139],[.16,.157],[.257,.164,'milk'],[.344,.16,'brass'],[.363,.159,'glaze'],
    [.452,.146],[.489,.116,'ink'],[.503,.105,'milk'],[.538,.111]],'glaze',20)
  c.turn(at(crock,Z,.529),Z,[[0,.096,'marine'],[.018,.132,'brass'],[.03,.134,'milk'],
    [.041,.119],[.068,.058,'glaze'],[.08,.037],[.092,.058,'brass'],[.114,.048]],'milk',18)
  for(const sign of [-1,1]){
    const path=[]
    for(let i=0;i<=10;i++){
      const a=i*Math.PI/10
      path.push(at(crock,Z,.331+.087*Math.cos(a)).addScaledVector(X,sign*(.13+.102*Math.sin(a))))
    }
    c.tube(path,.019,'glaze',8)
  }
  // Four impressed brass lozenges face into the room and the street.
  ring(4,t=>{
    const n=on(X,Y,t),o=at(crock,n,.152).addScaledVector(Z,.303)
    c.turn(o,n,[[0,.034],[.014,.031,'brass'],[.021,.017]],'bronze',6)
  })
}
function store(world,bank){
  const c=cast(world,bank,'南岸 · 香草晾架与存样瓷缸',p(),true)
  // A shallow wall-mounted shelf. The two straps, diagonal returns and
  // upper pin ends are attached to the existing backing, not to the glass.
  c.block(p(-.454,-.188,.383),X,Y,1.608,.384,.044,'oak',.009)
  c.block(p(-.454,-.376,.384),X,Y,1.62,.026,.034,'brass',.006)
  for(const x of [-1.172,.261]){
    c.block(p(x,-.019,.234),X,Y,.047,.042,.335,'iron',.008)
    c.tube([p(x,-.012,.119),p(x,-.074,.16),p(x,-.298,.329),p(x,-.33,.374)],.018,'bronze',7)
    c.turn(p(x,-.037,.096),front,[[0,.019],[.019,.011]],'brass',7)
  }
  pickle(c)
  for(const [i,[x,h,label]] of [[-.216,.463,'ochre'],[-.061,.546,'marine'],[.118,.364,'ochre']].entries()){
    const base=p(x,-.222+.038*Math.sin(7*i),.405)
    c.turn(base,Z,[[0,.041],[.017,.057],[.044,.059],[.125,.061,'milk'],
      [.218,.061,label],[h-.126,.058,'bronze'],[h-.088,.031,label],
      [h-.053,.03,'brass'],[h-.032,.039],[h-.026,.031,'oak'],[h,.029]],label,12)
  }
  const rod=p(.873,-.193,1.302)
  c.tube([at(rod,X,-.368),at(rod,X,.372)],.016,'bronze',9)
  for(const sign of [-1,1]){
    const q=at(rod,X,.329*sign)
    c.turn(q,Z,[[-.021,.024],[.071,.021,'brass'],[.082,.038],[.108,.043]],'bronze',9)
  }
  // Rear plate and sloped drainer below the bundles stay clear of the herbs.
  c.block(p(.869,-.174,.267),X,Y,.722,.353,.044,'ink',.012)
  c.block(p(.869,-.341,.296),X,Y,.725,.042,.045,'glaze',.01)
  for(const x of [.58,1.161])
    c.tube([p(x,0,.097),p(x,-.12,.161),p(x,-.282,.252)],.014,'bronze',6)
  c.emit()
}

function drier(world,bank,move){
  const dried=['fern','vein','sage','primrose','laurel','fern']
  for(const [i,[x,h]] of [[.703,.312],[1.025,.216]].entries()){
    const c=cast(world,bank,'南岸 · 倒挂香草束 '+(i+1),p(x,-.193,1.302))
    c.bow(p(),X,.024,.006,'brass',10)
    const knot=at(p(),Z,-h)
    c.tube([p(0,0,-.018),knot],.006,'cream',6)
    c.turn(knot,Z,[[-.021,.031,'ochre'],[-.012,.036,'cream'],[.015,.041],[.022,.035]],'brass',8)
    ring(6,(t,j)=>{
      const d=on(X,Y,t+.63*i),f=at(knot,d,.019)
      const q=at(f,d,.053+.016*Math.cos(t)).addScaledVector(Z,-.271-.067*Math.sin(3.13*j+.87))
      c.tube([at(f,Z,.027),q],[.006,.0035],'laurel',5)
      leaf(c,f.clone().lerp(q,.36),at(d.clone().multiplyScalar(.056),Z,-.131),.031,dried[(j+i)%6],t)
      leaf(c,f.clone().lerp(q,.79),at(d.clone().multiplyScalar(.037),Z,-.091),.027,dried[(j+2)%6],t+2.22)
    })
    move(c.emit(),'rotation','z',0,0,[.036,1.452,i+1.71],[.011,2.073,i+.317])
  }
}

export function bay(world,root,move){
  const bank=group(root,'南岸 · 西向晾晒窗',opening)
  bank.rotation.y=heading
  store(world,bank)
  drier(world,bank,move)
  verge(world,bank,move)
}
