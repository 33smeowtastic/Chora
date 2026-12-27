// The meridian branch has two real doorways. This instrument occupies
// only the face of the existing stone infill at the back of the first one.
import {at,cast,group,p,ring,on,X,Y,Z,tau} from './metal.mjs'

export const seat=[-17.9719,48.465,2.754]
const module=.0169,swing=1.053,omega=Math.sqrt(9.81/swing)

function cog(world,bay,point,count,finish){
  const c=cast(world,bay,count===20?'擒纵 · 大轮':'擒纵 · 从轮',point,false,8,16)
  const r=module*count/2,step=tau/count,root=r-.015
  c.turn(p(),X,[[-.019,root-.008],[-.012,root],[.012,root],
    [.019,root-.008,'brass'],[.019,.69*r,'bronze'],[-.019,.69*r]],finish,count*2,true)
  c.turn(p(),X,[[-.031,.042],[-.02,.052],[.019,.052,'brass'],[.038,.044,'ink'],
    [.046,.026],[.051,.016,'brass']],'bronze')
  ring(count,a=>{
    const row=x=>[[-.252,root-.004],[-.162,r+.011],[.162,r+.011],[.252,root-.004]]
      .map(([da,d])=>at(p(x),on(Y,Z,a+da*step),d))
    const back=row(-.0115),front=row(.0115)
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      c.face([back[i],back[j],front[j],front[i]],i===1?'brass':finish)
    }
    c.face(back.reverse(),'bronze')
    c.face(front,finish)
  })
  ring(count===20?6:4,a=>{
    const v=on(Y,Z,a)
    c.tube([v.clone().multiplyScalar(.037),v.clone().multiplyScalar(.71*r)],.012,finish,6)
  })
  return c.emit()
}

export function regulator(world,root,move,pulse){
  const bay=group(root,'弦廊 · 悬锤校时机',p(...seat))
  // The service face never projects past x=-17.64. The two old floor
  // strips are east of the case and continue under the clock keeper's feet.
  const c=cast(world,bay,'校时机 · 铸铁外壳与透光井',p(),true,7,15)
  c.block(p(.04,0,1.195),Y,Z,1.122,2.374,.095,'ink',.031)
  c.block(p(.132,0,.107),Y,Z,1.169,.234,.279,'iron',.039)
  c.block(p(.132,0,.161),Y,Z,1.176,.037,.269,'brass',.011)
  c.block(p(.132,0,2.255),Y,Z,1.158,.231,.249,'marine',.038)
  c.block(p(.254,0,2.272),Y,Z,.826,.026,.019,'bronze',.005)
  c.block(p(.132,0,2.189),Y,Z,1.172,.039,.26,'brass',.012)
  // The light wells sit in deep ferrules. Their copper reveals catch
  // the warm fill behind the moving rod without growing the wall mount.
  c.block(p(.113,0,1.16),Y,Z,.606,1.932,.068,'satin',.026)
  c.block(p(.128,0,.931),Y,Z,.468,1.414,.053,'marine',.019)
  const well=cast(world,bay,'校时机 · 乳青玻璃',p(),false,9,10)
  for(const side of [-1,1]){
    const y=.407*side
    well.block(p(.119,y,1.183),Y,Z,.141,1.94,.067,'opal',.021)
    for(const d of [.319,.495]){
      // Recess the inner column so the escape teeth pass in front of it.
      const o=p(d < .4 ? .139 : .16,d*side,.216)
      c.turn(o,Z,[[-.043,.06],[.042,.071,'brass'],[.083,.066],[.101,.053,'bronze'],
        [1.758,.053,'brass'],[1.792,.062],[1.837,.065,'iron'],[1.956,.054]],'iron',12)
    }
    for(const z of [.338,.949,1.558,2.002]){
      c.block(p(.177,y,z),Y,Z,.222,.034,.043,'brass',.009)
    }
    for(const z of [.076,2.271]){
      c.turn(p(.237,side*.449,z),X,[[0,.04],[.022,.046],[.041,.029]],'brass',7)
    }
    c.turn(p(.158,.256*side,1.484),X,[[0,.057],[.052,.062,'lamp'],[.079,.042],
      [.09,.022]],'brass',10)
  }
  // Backplate and two bearings meet the driven wheels.
  c.block(p(.134,0,1.805),Y,Z,.641,.422,.092,'marine',.038)
  const slow=p(.228,-.117,1.812),fast=at(slow,Y,16*module)
  for(const axle of [slow,fast]){
    c.turn(axle,X,[[-.093,.063],[-.049,.065,'iron'],[-.04,.033],[0,.026]],'brass',10)
  }
  const pivot=p(.255,0,1.511)
  c.turn(pivot,X,[[-.135,.067],[-.082,.081],[-.051,.037,'brass'],[.016,.035]],'bronze')
  // Fine, curved calibration marks sit on a sector, out of the bob's path.
  const arc=[]
  for(let i=-7;i<=7;i++){
    const dir=on(Z.clone().negate(),Y,i*.038)
    const o=at(p(.163,0,1.511),dir,swing)
    arc.push(o)
    c.tube([at(o,dir,-.023),at(o,dir,i%3?.021:.052)],.008,'milk',5)
  }
  c.tube(arc,.012,'brass',6)
  c.emit()
  pulse(well.emit(),39,[7,.25*omega,0],[2,.5*omega,0])

  // One tooth per swing cycle. Mesh the two pinions at the same pitch,
  // with the small pinion half a tooth ahead and the inverse speed ratio.
  const wheel=cog(world,bay,slow,20,'brass'),small=cog(world,bay,fast,12,'bronze')
  move(wheel,'rotation','x',0,omega/20,[.36/20,2*omega,0])
  move(small,'rotation','x',Math.PI/12,-omega/12,[-.36/12,2*omega,0])
  const pendulum=cast(world,bay,'校时机 · 黄铜摆锤',pivot,false,8,13)
  pendulum.tube([p(),p(0,0,-swing-.111)],.017,'brass')
  pendulum.turn(p(),X,[[-.023,.057],[.029,.054,'brass'],[.051,.034]],'clinker')
  pendulum.turn(p(0,0,-swing),X,[[-.038,.087],[-.013,.124,'brass'],[.015,.132],
    [.042,.12,'glaze'],[.053,.092,'brass'],[.061,.042],[.066,.029]],'bronze',16)
  move(pendulum.emit(),'rotation','x',0,0,[.126,omega,0])
}
