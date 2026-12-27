// Same pair of lamps above and below the water. The post, the light source
// and the original opal lens remain where they are on each landing.
import {p,X,Y,Z,at,tau,on,cast} from '../street/metal.mjs'
import {bend,bolt,pin,sides} from './lathe.mjs'
import {lampShades} from './lantern.mjs'

function guard(h,lamp){
  for(const s of sides){
    const z=Z.clone().multiplyScalar(s)
    // The rolled rim turns back under itself. No disc across the glass.
    h.turn(lamp,z,[[.118,.151,'satin'],[.126,.16,'brass'],[.14,.161,'bronze'],
      [.146,.155,'iron'],[.157,.144,'satin'],[.17,.139,'brass'],[.174,.132,'rim'],
      [.168,.11],[.119,.131]],'iron',22,true)
  }
  for(let i=0;i<4;i++){
    // Cover each of the four original straight lens stays, retaining
    // the broad illuminated panels between them.
    const angle=.46+i*tau/4,n=on(X,Y,angle),u=on(Y,X,-angle)
    const c=(a,b,d=0)=>at(lamp,Z,b).addScaledVector(n,a).addScaledVector(u,d)
    h.tube(bend(c(.156,-.129),c(.183,-.061),c(.174,.074),c(.157,.126),8),
           [.013,.011,.009,.009,.009,.009,.009,.011,.013],'bronze',8)
    for(const s of sides){
      const shoulder=c(.15,s*.129)
      h.tube(bend(c(.17,s*.074),c(.169,s*.108,s*.013),
                  c(.157,s*.123,s*.033),c(.139,s*.129,s*.063),5),.0052,'brass',6)
      pin(h,at(shoulder,n,.009),n,.012,'brass')
    }
  }
  h.turn(lamp,Z,[[-.31,.015,'brass'],[-.296,.03,'bronze'],[-.274,.04,'brass'],
    [-.26,.029,'iron'],[-.243,.037,'brass'],[-.23,.077,'satin'],
    [-.205,.106,'iron'],[-.177,.135,'bronze'],[-.168,.13]],'iron',16)
  h.turn(lamp,Z,[[.273,.047],[.291,.043],[.302,.029],[.316,.022],[.324,.009]],'brass',12)
}

function gate(h,s){
  const post=(dx,y,z)=>p(2.172+dx,s*(1.267+y),z)
  const inside=p(0,-s),lamp=post(.255,0,1.982)
  guard(h,lamp)
  // Carved central wood channel and inside mounting bars. Hold the outer
  // corners behind the original opening, so no new trim intrudes on the path.
  h.block(post(0,-.075,1.133),X,Z,.093,1.522,.026,'oak',.008)
  h.block(post(0,-.089,1.132),X,Z,.032,1.453,.011,'soil',.003)
  h.tube([post(0,-.095,.417),post(0,-.095,1.854)],.006,'satin',7)
  for(const side of sides){
    for(const z of [.437,1.083,1.827,2.003]){
      h.turn(post(.077*side,-.071,z),Z,[[-.044,.03],[-.029,.042],[.024,.042],[.045,.032]],'satin',10)
    }
  }
  for(const z of [.497,1.155,1.76]){
    h.block(post(0,-.087,z),X,Z,.199,.06,.036,'iron',.009)
    for(const dx of [-.072,.072])pin(h,post(dx,-.105,z),inside,.013)
  }
  h.block(post(.094,0,1.55),Y,Z,.122,.472,.029,'oak',.009)
  h.block(post(.111,0,1.55),Y,Z,.087,.427,.019,'satin',.006)
  for(const z of [1.394,1.721])bolt(h,post(.12,0,z),X,.021)
  // Bent lower arm carries a detachable lamp bowl. The arm runs round
  // the back of the bowl and terminates in the small bottom bearing.
  h.tube(bend(post(.099,0,1.55),post(.234,0,1.54),post(.254,0,1.586),
              post(.255,0,1.703),9),.022,'iron',8)
  h.tube(bend(post(.086,0,1.403),post(.127,0,1.528),post(.224,0,1.443),
              post(.23,0,1.592),8),.011,'bronze',7)
  h.turn(post(.255,0,1.678),Z,[[-.046,.023],[-.019,.036],[.009,.037],[.029,.027]],'brass',10)
  h.turn(post(.107,0,1.549),X,[[0,.054],[.036,.047],[.051,.031],[.065,.027]],'bronze',12)
  h.turn(post(.095,0,2.141),X,[[-.015,.059],[.014,.061],[.03,.048],[.042,.039]],'bronze',12)
}

function rail(h,s,end){
  const pt=(x,z,shift=0)=>p(x,s*(1.39+shift),z)
  for(const x of [1.714,2.064,end-.099]){
    const q=pt(x,.979)
    h.turn(q,Z,[[-.177,.05,'bronze'],[-.142,.062,'satin'],[-.118,.056,'oak'],
      [-.079,.065,'bronze'],[-.074,.081,'brass'],[-.061,.084,'satin'],
      [-.046,.073,'iron'],[-.018,.079,'iron'],[.006,.081,'bronze'],
      [.017,.08,'satin'],[.043,.071,'bronze'],[.067,.048,'brass'],
      [.076,.029],[.082,.018]],'satin',16)
    const n=p(0,-s)
    pin(h,pt(x,.942,-.072),n,.018,'brass')
    h.turn(pt(x,.472),Z,[[-.059,.046],[-.035,.067],[.034,.067],[.055,.047]],'iron',10)
    bolt(h,pt(x,.472,-.065),n,.023,'bronze')
    h.turn(pt(x,.655),Z,[[-.13,.046,'bronze'],[-.117,.055,'oak'],
      [.119,.055,'satin'],[.134,.048]],'satin',12)
  }
  // A continuous turned oak grip conceals the polygonal ends at the
  // closest approach. The original top brass bead stays proud of the wood.
  for(const [a,b] of [[1.714,2.064],[2.064,end-.099]]){
    const span=b-a
    h.turn(pt(a,.915),X,[[.045,.049,'iron'],[.074,.059,'brass'],
      [.092,.059,'bronze'],[.103,.052,'oak'],[span-.103,.052,'bronze'],
      [span-.092,.059,'brass'],[span-.074,.059,'iron'],[span-.045,.049]],'satin',14)
  }
  // An ogee rising from the middle rail braces the longer timber run.
  const c=(end-.099+2.064)*.5
  for(const a of [2.064,end-.099]){
    h.tube(bend(pt(a,.481),pt(a,.762),pt(.57*a+.43*c,.814),pt(c+Math.sign(a-c)*.016,.85),10),.018,'satin',8)
  }
  h.turn(pt(c,.844),Z,[[-.025,.025],[-.009,.035],[.026,.053],[.041,.049]],'iron',12)
  pin(h,pt(c,.84,-.034),p(0,-s),.019,'brass')
}

export function installApron(world,parent,above){
  const name=above?'上站 · 陶光灯笼与曲臂木栏':'下站 · 陶光灯笼与曲臂木栏'
  const h=cast(world,parent,name,p(),false,above?16:10,16)
  for(const s of sides){
    gate(h,s)
    rail(h,s,above?3.56:3.20)
  }
  const frame=h.emit()
  frame.rotation.y=-Math.atan(.65)
  lampShades(world,frame,above)
  return frame
}
