// A spun glass jacket is seated inside the original four cage stays.
// Work in the mount's Z-up frame. The two upper and lower castings have
// the same service parts and no camera, clock, or point light of their own.
import {X,Y,Z,p,cast,at,on,tau,finish} from '../street/metal.mjs'
import {bend,pin,sides} from './lathe.mjs'

Object.assign(finish,{
  wickGlass:[0xffc376,4,61,0,214,76],
  wickSilk:[0xffdda0,3,54,0,228,75],
  wickFoot:[0xf4a150,8,72,0,192,60],
  wickCopper:[0xd09859,191,86,10,206,24],
  wickHeel:[0x885331,151,97,10,167,10],
  wickRoof:[0x32737b,128,107,11,207,11],
})

// Orange at the socket, pale toward the centre, dark at the return.
// Each interval has smooth azimuth normals and actual ledges in profile.
function chimney(c,o){
  c.turn(o,Z,[
    [-.126,.145,'wickFoot',.66],[-.116,.151,'wickFoot',.75],
    [-.109,.155,'wickGlass',.93],[-.104,.152,'wickGlass',.77],
    [-.092,.153,'wickGlass',.98],[-.082,.151,'wickSilk',.90],
    [-.052,.153,'wickSilk',.95],[-.012,.154, 'wickSilk',1.05],
    [ .036,.154,'wickSilk',1.02],[ .071,.153,'wickGlass',.94],
    [ .083,.151,'wickGlass',.89],[ .091,.154,'wickGlass',1.00],
    [ .099,.151,'wickFoot',.90],[ .111,.150,'wickFoot',.82],
    [ .126,.147,'rim',.72],[ .126,.138,'rim'],[-.126,.135,'rim']
  ],'wickGlass',36,true)
  // Two unequal press lines hold the diffuser inside the hooked stays.
  // Leave the central fan open so light can pass through the cage.
  c.turn(o,Z,[[-.067,.151,'wickHeel'],[-.063,.161,'wickCopper'],
     [-.058,.162,'wickHeel'],[-.051,.16,'wickCopper'],[-.047,.155,'wickHeel'],
     [-.049,.149],[-.065,.149]],'wickHeel',32,true)
  c.turn(o,Z,[[.069,.151,'wickHeel'],[.073,.158,'wickCopper'],
     [.078,.158,'wickHeel'],[.079,.151],[.078,.149]],'wickHeel',32,true)
  for(const s of sides){
    const a=Z.clone().multiplyScalar(s)
    c.turn(o,a,[[.103,.15],[.106,.157,'wickCopper'],[.112,.157],
      [.116,.152,'wickHeel'],[.117,.146],[.104,.146]],'wickHeel',32,true)
  }
}

// Folded copper strips grow around the glass like the fan on the lintel.
// Connect every foot to the lower collar, every tip to the two adjoining
// ribs. There are no floating motifs or decals on the lamp.
function fans(c,o){
  for(let i=0;i<4;i++){
    const a=.46+tau*(i+.5)/4
    const tip=(u,z,r=.162)=>at(at(o,on(X,Y,a+u),r),Z,z)
    const join=tip(0,-.068,.163)
    c.tube([tip(0,-.130,.156),tip(0,-.104,.160),join],.0062,'wickHeel',7)
    for(const s of sides){
      c.tube(bend(join,tip(.14*s,-.052,.168),tip(.175*s,-.006,.168),
                  tip(.454*s,.034,.164),6),[.006,.005,.0044,.0044,.0044,.0044,.005],
                  'wickHeel',6)
      c.tube(bend(tip(.454*s,.034,.164),tip(.357*s,.073,.162),
                  tip(.120*s,.070,.164),tip(0,.032),6),.0044,'wickHeel',6)
      c.tube(bend(join,tip(.021*s,-.021,.161),tip(.079*s,.012,.161),
                  tip(.176*s,.056,.161),5),.00265,'wickCopper',5)
      c.tube(bend(tip(.454*s,.034,.164),tip(.627*s,.034,.163),
                  tip(.668*s,.059,.163),tip(.781*s,.063,.17),4),.0039,'wickHeel',6)
    }
    pin(c,at(join,on(X,Y,a),.002),on(X,Y,a),.0104,'wickCopper',8)
  }
}

function keeper(c,o){
  // The glass seam is pressed against a dark split ferrule. The neck
  // and drip lip cover the thin polygonal brim of the original cowl.
  c.turn(o,Z,[[.168,.129,'rim'],[.173,.155,'bronze'],[.176,.163,'wickCopper'],
    [.182,.167,'wickRoof'],[.191,.164,'wickRoof'],[.202,.155,'wickHeel'],
    [.207,.15,'wickRoof'],[.227,.138,'wickRoof'],[.247,.113,'wickRoof'],
    [.26,.084,'wickHeel'],[.266,.074,'wickCopper'],[.269,.066,'rim'],
    [.257,.058,'rim'],[.175,.112,'rim']],'wickRoof',32,true)
  c.turn(o,Z,[[.260,.061,'rim'],[.282,.055,'bronze'],[.285,.066,'wickCopper'],
    [.292,.066,'wickRoof'],[.300,.047,'wickRoof'],[.309,.035,'wickHeel'],
    [.311,.021,'rim'],[.260,.034,'rim']],'wickRoof',24,true)
  c.turn(o,Z,[[-.246,.038,'rim'],[-.231,.083,'wickHeel'],[-.224,.105,'wickCopper'],
    [-.220,.107,'rim'],[-.197,.129,'bronze'],[-.193,.135,'wickCopper'],
    [-.188,.137,'wickHeel'],[-.181,.141,'rim'],[-.171,.138,'rim'],
    [-.165,.111,'rim'],[-.235,.032,'rim']],'wickHeel',28,true)
  for(let i=0;i<12;i++){
    const a=tau*i/12+.066,n=on(X,Y,a)
    const port=(r,z)=>at(at(o,n,r),Z,z)
    if(i%2===0)c.tube(bend(port(.074,.262),port(.109,.251),port(.149,.219),
                            port(.161,.19),6),.0041,'wickCopper',6)
    // Open divisions between the neck straps, facing the air slot.
    c.tube([port(.071,.265),port(.061,.273),port(.060,.286)],.0058,'wickHeel',6)
    c.tube([port(.101,-.223),port(.123,-.209),port(.132,-.195)],.0061,'wickCopper',6)
    if(i%3===0){
      const t=on(Y,X,-a)
      c.block(port(.147,-.172),t,Z,.033,.040,.021,'bronze',.004)
      pin(c,port(.157,-.172),n,.0103,'wickCopper')
    }
  }
}

export function lampShades(world,parent,upper){
  const c=cast(world,parent,(upper?'上站':'下站')+' · 扇叶护网与束腰灯胆',p(),false,upper?16:10,16)
  for(const s of sides){
    const o=p(2.427,1.267*s,1.982)
    chimney(c,o)
    fans(c,o)
    keeper(c,o)
  }
  const lamp=c.emit()
  // The globe is milk glass in a four-sided cage. Roll its tint towards
  // amber behind each metal stay, with distinct warm and cool shoulders.
  // Use local coordinates, so the glass still reads from the reverse side.
  const {position,physical,albedo}=lamp.geometry.attributes
  for(let i=0;i<position.count;i++){
    if(physical.array[4*i+2]<57)continue
    const z=position.getY(i)-1.982
    const side=position.getZ(i)<0?1:-1
    const a=Math.atan2(-position.getZ(i)-1.267*side,position.getX(i)-2.427)-.46
    const cover=Math.cos(2*a)**4
    const band=Math.min(1,Math.abs((z-.019)/.131))
    const flute=Math.cos(12*a+.13*Math.cos(4*a))
    const k=(1-.46*cover)*(1-.36*band*band)*(.974+.041*flute)
    for(let j=0;j<3;j++){
      const n=4*i+j
      albedo.array[n]=Math.round(albedo.array[n]*k*(1-j*.077*(cover+band)))
    }
  }
  return lamp
}
