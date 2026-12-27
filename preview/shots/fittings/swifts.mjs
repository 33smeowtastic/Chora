// A matched pair of winding swifts on the thermal between the headframe
// and the western quay. Body x is forward, the brass axle runs through
// both shoulders. Rendered with the street's own light, focus and fog.
import * as T from 'three'
import {windlass,linkage,parcel,swing} from './mail-harness.mjs'
import {p,X,Y,cast,group,tau} from '../street/metal.mjs'
const sides=[-1,1],{sin,cos}=Math
function lamina(h,knots,side,finish){
  // Nonzero thickness even at the last return. Chord, span, crown,
  // leading and trailing setbacks follow the moving wrist.
  const rows=knots.map(([x,y,z,w,b])=>{
    const a=p(x+w,y*side,z),c=p(x-w,y*side,z)
    return [a,p(x+.18*w,y*side,z+b),c,p(x-.13*w,y*side,z-b*.71)]
  })
  const plate=(v,k)=>h.face(side<0?v.reverse():v,k)
  for(let j=1;j<rows.length;j++){
    const l=rows[j-1],r=rows[j]
    for(let i=0;i<4;i++){
      const m=(i+1)%4,ink=i===0?'brass':i===1?finish:i===2?'cream':'bronze'
      plate([l[i],r[i],r[m]],ink)
      plate([l[i],r[m],l[m]],ink)
    }
  }
  plate(rows[0].slice(),'bronze')
  plate(rows.at(-1).slice().reverse(),'brass')
}
function build(world,root,number){
  const body=group(root,'驿燕 · '+(number?'伴飞':'领飞'))
  const carrier=cast(world,body,'珐琅机身与叉尾',p(),false,46,23)
  carrier.turn(p(),X,[[-.234,.016,'brass'],[-.19,.027,'ink'],[-.12,.051,'brass'],
    [-.105,.054,'ink'],[-.025,.076,'marine'],[.054,.074,'ochre'],[.089,.065,'milk'],
    [.151,.050,'ink'],[.176,.029]],'brass',18)
  carrier.turn(p(.138,0,.038),X,[[-.08,.033,'ink'],[-.043,.059,'marine'],
    [-.008,.064,'ink'],[.044,.045,'ochre'],[.06,.023,'brass'],[.105,.002]],'brass',18)
  carrier.turn(p(.023,0,.017),Y,[[-.09,.023],[.09,.023]],'satin',14)
  for(const s of sides){
    const axis=Y.clone().multiplyScalar(s)
    carrier.turn(p(.158,0,.05),axis,[[.043,.02,'brass'],[.054,.019,'rim'],[.062,.014,'lamp'],[.064,.009]],'lamp',14)
    carrier.turn(p(.023,0,.017),axis,[[.058,.032,'satin'],[.071,.034,'brass'],[.094,.031,'ink'],[.099,.013]],'bronze',16)
    lamina(carrier,[[-.177,.012,0,.033,.009],[-.233,.035,.004,.079,.011],
      [-.349,.078,.017,.046,.008],[-.437,.118,.044,.012,.004]],s,'ink')
  }
  windlass(carrier)
  parcel(world,body,carrier.emit(),number)
  const joints=[]
  for(const s of sides){
    const pin=group(body,s>0?'左肩':'右肩',p(.023,s*.077,.017))
    const upper=cast(world,pin,'覆羽与连杆',p(),false,49,22)
    lamina(upper,[[0,0,0,.059,.011],[-.025,.081,.009,.101,.023],
      [-.012,.193,.023,.092,.018],[.002,.258,.027,.055,.009]],s,number?'marine':'ink')
    upper.turn(p(0,s*.252,.027),X,[[-.056,.011,'bronze'],[-.023,.016,'brass'],[.05,.012]],'brass',10)
    linkage(upper,s)
    upper.emit()
    const wrist=group(pin,'腕销',p(0,s*.252,.027))
    const hand=cast(world,wrist,'折扇飞羽',p(),false,54,24)
    // Interleaved primaries with small slots at the trailing edge.
    for(let j=0;j<5;j++){
      const f=j/4,u=.342-.147*f,x=.02-.026*j,z=-j*.005
      lamina(hand,[[x,0,z,.025,.009],[x-.017,.067,z+.017,.035,.011],
        [x-.063-.064*f,.7*u,z+.014,.029,.007],[x-.129-.111*f,u,z-.055-.016*f,.005,.003]],s,
        j===1?'ochre':j===4?'ink':'milk')
    }
    hand.emit()
    joints.push({s,pin,wrist})
  }
  body.scale.setScalar(number?.81:1)
  return {body,joints}
}
const up=p(0,1),rotation=new T.Matrix4(),roll=new T.Quaternion()
export function orbit(t,i){
  const a=t*.77-i*.34,r=1+i*.065
  const l=r*8.82*sin(a)
  const d=10.2+1.16*i-2.62*(1-cos(a))
  // The outer bird rides a slightly higher thermal around the tight turn.
  // Both paths rejoin their original height and tangent on the long reach.
  const rise=i*.49*Math.max(0,(-sin(a)-.36)/.64)**5
  const y=12.54+.92*i+r*3.81*sin(a)+.57*(1-cos(a))-.56*sin(2*a+.46)+rise
  return p(-46+.679*d+.734*l,y,-24.77+.734*d-.679*l)
}
function pose(t,i,position,quaternion){
  const ahead=orbit(t+.005,i).sub(orbit(t-.005,i)).normalize()
  const right=ahead.clone().cross(up).normalize()
  rotation.makeBasis(ahead,right.clone().cross(ahead),right)
  position.copy(orbit(t,i))
  const a=t*.77-i*.34
  // Local +Z is starboard. The projected orbit bends to port throughout.
  quaternion.setFromRotationMatrix(rotation)
    .multiply(roll.setFromAxisAngle(X,-.255+.176*cos(2*a)-.071*sin(a+i)))
}
export function flight(pair,t){
  pair.forEach(({body,joints},i)=>{
    pose(t,i,body.position,body.quaternion)
    swing(body,t,i,pose)
    const a=t*.77-i*.34
    const gust=.5-.5*cos(3*a+i*.65)
    const phase=t*tau*(2.81+i*.21)+.44*sin(2.31*t)+2.13*i
    const flex=.555+.337*gust
    for(const {s,pin,wrist} of joints){
      pin.rotation.x=s*(.119+flex*.81*sin(phase))
      wrist.rotation.x=s*(-.163+flex*.525*sin(phase-.92))
      wrist.rotation.y=s*(.029+.208*flex*(.5+.5*cos(phase-.873)))
    }
  })
}
export function installSwifts(world){
  const root=group(world.lower,'风井 · 驿燕')
  const pair=[build(world,root,0),build(world,root,1)]
  let time=0,last,passage
  return (shot,now)=>{
    const delta=last==null?0:Math.max(0,Math.min(.2,now-last))
    last=now
    if(shot.calm){flight(pair,time);return}
    const at=shot.liftTime
    // The moving car entrains the pair before it rises; neither heading
    // nor visibility of the camera drives their course. In free flight
    // and on return they stay aloft and keep their own angular velocity.
    if(shot.onLift&&!shot.down&&at<72.38){
      const target=at-68.35,step=passage==null?0:at-passage
      // A restored high landing or a discontinuous seek has no preceding
      // flight. A real stop or a reversal keeps the unwrapped wing clock.
      // Resetting a whole orbit preserves position, but jumps both wrists.
      if(passage==null?at>=64:Math.abs(step)>1)time=target
      else{
        const stride=step>0?Math.min(.2,step):delta
        const phase=(target-time-stride)*.77
        const error=Math.atan2(sin(phase),cos(phase))/.77
        time+=stride+T.MathUtils.clamp(error,-.52*stride,.56*stride)
      }
    }else time+=delta
    passage=shot.onLift?at:null
    flight(pair,time)
  }
}
