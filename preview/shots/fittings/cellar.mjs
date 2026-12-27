// X,Y,Z are the native workshop coordinates (metres, Z up). Each entrance
// starts at the door sill, not the centre of its parent cylindrical pier.
// The original trestle, floor, ladder uprights and upper deck remain in place.
import {p,Z,at,cast,group} from '../street/metal.mjs'
import {sides,pin} from './lathe.mjs'

// Surveyed from neighborhood/works.py::undercroft in Chora-B3-Window.
// House, radial bearing, sill, upper landing height, number of rises.
const landings=[
  [18,144,[26.48473085,20.29849782,-8.08569929],-2.46,19],
  [20,147,[22.16111489,7.64758646,-3.20957298], 2.04,18],
  [21,134,[19.55004928,-9.79549417,-8.30619232],-2.41,20]
]
const half=5.28*.382, reach=.878, heel=5.28*.731

function datum([house,angle,sill,quay,n]){
  const a=angle*Math.PI/180
  const v=p(Math.cos(a),Math.sin(a)),t=Z.clone().cross(v)
  const q=(x,d,h)=>at(at(p(0,0,h),t,x),v,d)
  return {house,v,t,q,origin:p(...sill),rise:quay-sill[2],n}
}

function plank(h,o,t,v,w,d,z,kind,edge=.006){
  h.block(o,t,v,w,d,z,kind,edge)
}

// Complete the native proxy omissions. These elements already exist in the
// full-detail scene and are kept separate from the new editable fittings.
function restore(h,{house,q,t,v,rise,n}){
  for(let i=0;i<=n;i++){
    const r=q(0,1.148,rise*i/n)
    h.tube([at(r,t,-.307),at(r,t,.307)],.023,'iron',8)
  }
  if(house!==20)return
  const boards=Math.ceil(half*2/.246),step=2*half/boards
  for(let j=0;j<boards;j++){
    const x=step*(j+.5)-half
    plank(h,q(x,reach/2,-.042),t,v,step-.008,reach+.177,.119,
      ['soil','oak','oak','oak'][j%4],.008)
  }
  for(const s of sides){
    const toe=q(s*half,.837,0)
    h.turn(toe,Z,[[.845,.093,'bronze'],[.997,.093,'iron'],[1.011,.052,'iron'],
      [1.076,.127,'bronze'],[1.129,.144,'iron'],[1.13,.112,'lamp',.73],
      [1.321,.149,'bronze',.73],[1.327,.181],[1.439,.091]],'bronze',9)
    h.tube([q(s*.396,.841,.331),q(s*half,.841,.331)],.012,'iron',7)
  }
  for(const x of [0,half-.081,.081-half]){
    const tip=q(x,reach-.573,-.633),back=q(x,-heel,-1.353)
    const dir=back.clone().sub(tip)
    h.block(tip.clone().lerp(back,.5),t,dir.clone().normalize(),.104,dir.length(),.135,'satin',.009)
    pin(h,q(x,reach+.174,-.377),v,.062)
    pin(h,q(x,reach+.174,-.246),v,.048,'iron')
  }
}

// Stepped shoes take the two stile loads through the landing boards. The
// eaves below the copper shop sit higher than the other two flat roofs.
function ladders(h,{house,q,t,v,rise,n}){
  const near=house===20
  const eave=near?2.745:2.614
  for(const s of sides){
    const x=s*.296,c=(d,z)=>q(x,d,z)
    const out=t.clone().multiplyScalar(s)
    h.turn(c(1.148,0),Z,[[-.012,.068,'iron'],[.034,.067,'bronze'],
      [.055,.048,'satin'],[.123,.046,'brass'],[.131,.036]],'bronze',10)
    for(const [height,depth]of [[eave,near?.755:.643],[rise-.079,.908]]){
      const centre=c(1.148,height)
      h.block(c((1.15+depth)*.5,height),t,v,.074,1.15-depth,.064,'iron',.008)
      h.turn(centre,Z,[[-.061,.044,'bronze'],[-.042,.054,'satin'],
          [.042,.054,'bronze'],[.061,.044]],'iron',9)
      pin(h,at(centre,v,.051),v,.021,'brass',6)
    }
    // A solid button on the handrail return, clear of the ladder throat.
    const top=c(1.148,rise+.981)
    h.turn(top,Z,[[-.131,.037,'satin'],[-.053,.043,'brass'],
      [-.034,.049,'bronze'],[.026,.049,'satin'],[.051,.027]],'bronze',10)
    pin(h,at(top,out,.042),out,.022,'brass',7)
  }
  for(let j=1;j<n;j++){
    const z=rise*j/n
    // The full-width rod takes the load. Its jacket ends inside the
    // uprights; the small lip prevents the tread from looking painted on.
    if(near)h.turn(q(0,1.148,z),t,[[-.245,.025,'bronze'],[-.226,.029,'satin'],
      [.226,.029,'bronze'],[.245,.025]],'iron',8)
    if(near||(j%4===1&&Math.abs(z-eave)>.114)){
      for(const s of sides){
        const joint=q(s*.296,1.148,z)
        h.turn(joint,Z,[[-.044,.036,'satin'],[-.03,.045,'bronze'],
          [.03,.045,'satin'],[.044,.036]],'iron',7)
      }
    }
  }
}

// A shipyard handrail. Each join sits on one of the old square posts,
// including the shared bottom corner where the chain lamps are mounted.
function rail(h,{q,t,v,rise}){
  function joint(x,d,height,axis,top,lit=false){
    const foot=q(x,d,height)
    const cap=at(foot,Z,top)
    h.block(at(foot,Z,.052),t,v,.126,.126,.117,'iron',.012)
    h.turn(at(foot,Z,.11),Z,[[-.014,.062,'satin'],[.012,.062,'bronze'],
      [.044,.043]],'satin',8)
    h.turn(at(foot,Z,.331),Z,[[-.049,.043,'bronze'],[-.033,.054,'satin'],
      [.033,.054,'bronze'],[.049,.043]],'bronze',8)
    h.block(cap,t,v,.115,.115,.106,'bronze',.012)
    pin(h,at(cap,axis,.056),axis,.021,'brass',7)
    if(!lit)h.turn(cap,Z,[[.035,.056,'satin'],[.059,.061,'brass'],
      [.074,.052,'bronze'],[.086,.036]],'bronze',9)
  }
  for(const s of sides){
    const x=s*half,out=t.clone().multiplyScalar(s)
    for(const d of [.396,(half+.396)*.5,half]){
      joint(s*d,.841,.0,v,.894,d===half)
    }
    joint(x,.2675,0,out,.894)
    h.tube([q(x,.838,.331),q(x,-.091,.331)],.014,'satin',6)
    const stop=q(s*.396,.841,.894),grip=q(s*.296,1.148,.926)
    h.tube([at(stop,Z,.032),grip],.039,'bronze',9)
    h.turn(grip,Z,[[-.059,.042,'satin'],[-.042,.051,'bronze'],[.042,.051],
      [.061,.041]],'bronze',9)
    // Upper landing extends from d=-.28 to d=1.027. There are two posts
    // and a separate return, and the old gallery gate runs up to the toe.
    for(const d of [-.28,.3735,1.027])joint(s*.744,d,rise,out,.894)
    h.tube([q(s*.744,-.28,rise+.331),q(s*.744,1.027,rise+.331)],.015,'satin',7)
    h.turn(q(s*.744,1.027,rise+.974),Z,[[-.052,.048,'bronze'],[-.02,.055,'satin'],
      [.025,.055,'brass'],[.052,.041]],'bronze',9)
  }
  // Recessed toe strip and cross-grain boards above the continuous oak sill.
  const depth=(1.027+.237)/7
  for(let j=0;j<7;j++){
    const d=1.027-depth*(j+.5)
    plank(h,q(0,d,rise+.013),t,v,1.407,depth-.005,.034,'oak',.004)
    for(const s of sides)pin(h,q(s*.617,d,rise+.029),Z,.014,'satin',6)
  }
  h.block(q(0,1.024,rise-.073),t,Z,1.382,.18,.036,'satin',.006)
  h.block(q(0,1.032,rise-.001),t,Z,1.386,.048,.042,'bronze',.005)
}

// Ship's knees tie the projecting tread to the existing load-bearing
// timber. Use the real depth of the diagonal, not an arbitrary wall plane.
function braces(h,{q,t,v}){
  const jointZ=d=>-.361+(d-reach)*(3.913-.361)/(heel+reach)
  const face=reach+.1465
  const beam=(a,b,w,k,kind)=>{
    const ab=b.clone().sub(a)
    h.block(a.clone().lerp(b,.5),t,ab.clone().normalize(),w,ab.length(),k,kind,.009)
  }
  for(const x of [0,half-.081,.081-half]){
    // Shoulders carry the heads of the two existing through-bolts.
    h.block(q(x,face,-.311),t,Z,.23,.289,.048,'iron',.009)
    for(const [z,r] of [[-.377,.065],[-.246,.051]]){
      h.turn(q(x,face,z),v,[[.015,r,'satin'],[.026,r,'bronze'],[.031,r*.83]],'satin',9)
    }
    for(const d of [-.218,.246]){
      const z=jointZ(d)
      const side=x<0?-1:1
      h.block(q(x,d,z),t,Z,.246,.31,.167,'iron',.017)
      pin(h,q(x+side*.121,d,z),t.clone().multiplyScalar(side),.041,'bronze',8)
    }
  }
  for(const s of sides){
    const x=s*(half-.081),out=t.clone().multiplyScalar(s)
    // Tie the lower end of the long bronze hanger back to a timber shoe.
    const end=q(s*half,.837,-1.312)
    h.turn(end,Z,[[-.062,.053,'bronze'],[-.04,.08,'satin'],
      [.039,.08,'bronze'],[.091,.054]],'iron',10)
    h.tube([q(x,-.414,jointZ(-.414)),end],.048,'iron',8)
    pin(h,at(end,out,.073),out,.037,'brass',8)
    h.block(q(x,-.414,jointZ(-.414)),t,Z,.242,.226,.162,'satin',.009)
    // Two sockets under the lower step feed the load back to the broad
    // bronze lintel. Clear the centre knee and the old outer rail shoes.
    const u=s*.291
    beam(q(u,.642,-.224),q(u,1.216,-.224),.101,.122,'iron')
    beam(q(u,.863,-.416),q(u,1.196,-.243),.095,.091,'satin')
    h.block(q(u,.891,-.315),t,Z,.131,.247,.185,'iron',.011)
    pin(h,q(u,1.212,-.218),v,.033,'brass',7)
  }
  h.block(q(0,1.235,-.091),t,Z,.892,.158,.039,'satin',.009)
  for(const s of sides){
    pin(h,q(s*.311,1.254,-.095),v,.022,'brass',6)
  }
}

export function cellars(world,parent,move,pulse){
  const node=group(parent,'百井栈城 · 沿崖检修梯与悬台')
  for(const row of landings){
    const site=datum(row)
    const add=(name,part,native=false)=>{
      const h=cast(world,node,'洞窖 '+site.house+' · '+name,site.origin,true,7,9)
      part(h,site)
      const mesh=h.emit()
      if(native)mesh.userData.nativeSource=true
    }
    add('梯档与原有托架',restore,true)
    add('梯脚、扣箍与檐下拉结',ladders)
    if(site.house===20){
      add('接岸短栈与栏杆榫头',rail)
      add('悬台牛腿与吊杆锚座',braces)
    }
  }
  return node
}
