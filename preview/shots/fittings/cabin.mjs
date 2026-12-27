// Extra cabinet work sits below the live signal rail. Every moving part
// rides on the same floor as the dial, including on return and takeover.
import {p,X,Y,Z,at,tau,on,cast} from '../street/metal.mjs'
import {bend,bolt,pin,sides} from './lathe.mjs'

function register(h){
  const back=p(-.5,-Math.sqrt(.75)),right=back.clone().cross(Z),out=back.clone().negate()
  const pt=(x,y,z)=>p(0,0,z).addScaledVector(back,y).addScaledVector(right,x)
  const lid=(x,y,z,w,d,t,m,b)=>h.block(pt(x,y,z),right,Z,w,t,d,m,b)
  // A quarter-turn drop handle between a pair of dark, stepped grilles.
  lid(0,1.391,.352,.578,.016,.298,'soil',.004)
  lid(0,1.384,.352,.551,.014,.276,'oak',.005)
  for(const s of sides){
    const x=s*.163
    lid(x,1.377,.352,.178,.011,.212,'satin',.004)
    lid(x,1.372,.352,.161,.009,.196,'rim',.003)
    const lean=on(Z,out,.47)
    for(let i=-2;i<=2;i++){
      const w=.148-.013*Math.abs(i)
      h.block(pt(x,1.364,.352+.036*i),right,lean,w,.026,.01,
              i===2?'bronze':'iron',.003)
    }
    for(const z of [.226,.478])pin(h,pt(.264*s,1.376,z),out,.009)
    // Wrapped stile, capped at both sides of the palm rail.
    for(const z of [.143,.554]){
      h.turn(pt(.337*s,1.401,z),Z,[[-.023,.024],[-.015,.031],[.014,.031],[.022,.024]],'satin',10)
      h.turn(pt(.337*s,1.401,z),Z,[[-.004,.032],[.004,.032]],'brass',10)
    }
    const n=right.clone().multiplyScalar(s)
    h.block(pt(.362*s,1.552,.354),back,Z,.223,.432,.014,'satin',.004)
    h.block(pt(.369*s,1.552,.354),back,Z,.201,.409,.012,'soil',.004)
    h.block(pt(.375*s,1.552,.354),back,Z,.18,.385,.01,'oak',.003)
    for(const y of [1.499,1.552,1.605]){
      const ht=y===1.552?.241:.186
      h.block(pt(.38*s,y,.354),back,Z,.026,ht,.008,'ink',.003)
      for(const z of [.354-ht/2,.354+ht/2])pin(h,pt(.382*s,y,z),n,.013,'bronze')
    }
    for(const z of [.18,.526])for(const y of [1.473,1.631])pin(h,pt(.38*s,y,z),n,.0085)
    // Fastened sloping side cheeks. Stay within the actual 30 degree face.
    const hinge=(y,z)=>pt(s>0?.37:-.352,y,z)
    h.tube([hinge(1.417,.623),hinge(1.573,.894),hinge(1.667,.894)],.009,'bronze',8)
    for(const [y,z] of [[1.456,.646],[1.645,.66],[1.624,.86]])
      bolt(h,pt(s>0?.37:-.352,y,z),n,.013,'bronze')
  }
  for(const z of [.263,.441]){
    lid(-.29,1.376,z,.06,.014,.038,'satin',.004)
    h.turn(pt(-.293,1.366,z),Z,[[-.031,.009],[-.022,.012],[.022,.012],[.031,.009]],'brass',8)
  }
  lid(.289,1.375,.352,.059,.014,.06,'bronze',.005)
  bolt(h,pt(.283,1.368,.352),out,.015)
  const pivot=pt(0,1.381,.368)
  h.turn(pivot,out,[[0,.061,'satin'],[.01,.061,'brass'],[.015,.055,'iron'],
    [.016,.047,'ink'],[.022,.043,'satin'],[.022,.031,'bronze'],
    [.037,.028,'brass'],[.04,.022]],'brass',20)
  const lug=at(pivot,out,.036)
  h.turn(lug,right,[[-.044,.009],[-.038,.015],[-.026,.01],[.026,.01],[.038,.015],[.044,.009]],'bronze',10)
  h.tube(bend(at(lug,right,-.034),pt(-.064,1.328,.263),pt(.064,1.328,.263),at(lug,right,.034),12),.008,'brass',8)
  pin(h,at(pivot,out,.04),out,.013,'iron')
  lid(0,1.382,.084,.598,.014,.049,'iron',.005)
  for(let i=-2;i<=2;i++)pin(h,pt(.139*i,1.375,.084),out,.009,'bronze')
}

function cradles(h){
  for(const [a,b] of [[.683,tau-2.365],[tau-1.827,tau-.683]]){
    const count=Math.ceil((b-a)*1.65/.787)
    for(let i=0;i<=count;i++){
      const t=a+(b-a)*i/count,n=on(X,Y,t),u=on(Y,X,-t)
      const r=(rho,z,k=0)=>at(p(0,0,z),n,rho).addScaledVector(u,k)
      const grip=r(1.632,.929),knot=r(1.698,.752),inward=n.clone().negate()
      // A ferrule bridges each spigot to its wooden run. End stops have
      // a closed nose so the original cap never reads as a faceted ball.
      const end=i===0||i===count
      const axis=i===count?u.clone().negate():u
      const profile=end?
        [[-.064,.018,'brass'],[-.058,.039,'bronze'],[-.042,.053,'satin'],
         [-.024,.057,'bronze'],[.018,.057,'brass'],[.025,.055,'iron'],[.061,.05],[.069,.045]]:
        [[-.047,.044,'satin'],[-.039,.052,'brass'],[-.032,.056,'bronze'],
         [.031,.056,'brass'],[.038,.053,'satin'],[.047,.045]]
      h.turn(grip,axis,profile,'satin',14)
      h.turn(at(grip,Z,-.063),Z,[[-.031,.019],[-.012,.029],[.006,.032],[.019,.04]],'iron',10)
      // Trace the main fork down the inside. The cross-rail now sits in
      // a socket instead of passing across the outside of an empty span.
      h.tube(bend(at(grip,Z,-.074),r(1.635,.768),r(1.706,.746),r(1.713,.574),7),
             [.021,.018,.015,.013,.014,.015,.017,.022],'satin',8)
      h.turn(knot,u,[[-.047,.021],[-.024,.031],[.024,.031],[.047,.021]],'iron',9)
      h.turn(r(1.668,.752),inward,[[-.032,.022],[.015,.03],[.026,.024]],'bronze',10)
      pin(h,r(1.642,.752),inward,.013)
      if(!end){
        // A short S brace towards the adjacent span, clear of the glazing.
        h.tube(bend(r(1.701,.707),r(1.66,.873,.019),
                    r(1.623,.786,.147),r(1.622,.902,.178),8),.0105,'bronze',7)
        h.turn(r(1.62,.929,.178),u,[[-.016,.044],[-.011,.05],[.011,.05],[.016,.044]],'iron',10)
      }
    }
  }
}

function pillars(h){
  const posts=[.612,1.365,2.593,Math.PI,tau-2.593,tau-1.365,tau-.612]
  for(const [i,t] of posts.entries()){
    const n=on(X,Y,t),u=on(Y,X,-t),inside=n.clone().negate()
    const jamb=i===0||i===posts.length-1
    const width=jamb?.091:i===3?.103:.066
    const foot=(r,z,k=0)=>at(p(0,0,z),n,r).addScaledVector(u,k)
    for(const z of [.554,.857]){
      h.block(foot(1.77,z),n,u,.104,width+.027,.054,'iron',.009)
      h.block(foot(1.748,z+.014),n,u,.075,width+.033,.011,'bronze',.003)
      pin(h,foot(1.717,z),inside,.014,'brass')
    }
    // Routed edges leave the centre bead and glass returns in place.
    for(const s of sides){
      const v=s*(width*.5-.006)
      h.tube([foot(1.76,.87,v),foot(1.76,2.27,v)],jamb?.015:.009,'oak',8)
      if(jamb)h.tube([foot(1.745,.87,v),foot(1.745,2.27,v)],.005,'satin',6)
    }
    if(jamb){
      for(const z of [1.013,2.139]){
        h.block(foot(1.765,z),n,u,.086,.105,.064,'satin',.012)
        bolt(h,foot(1.722,z),inside,.018)
      }
      h.block(foot(1.774,.695),n,u,.086,.097,.166,'oak',.012)
      h.turn(foot(1.731,.695),inside,[[-.007,.038],[.009,.039],[.014,.032]],'satin',14)
      pin(h,foot(1.717,.695),inside,.019)
    }
  }
}

export function installCabin(world,parent){
  const h=cast(world,parent,'水镜 · 百叶柜、双联扶手与柱脚',p(),false,8,22)
  register(h)
  cradles(h)
  pillars(h)
  const cabin=h.emit()
  cabin.rotation.y=-Math.atan(.65)
  return cabin
}
