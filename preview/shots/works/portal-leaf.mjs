import {Matrix4} from 'three'
import {bench,p,at,X,Y,Z,sides,screw,bead} from './portal-foundry.mjs'
import {group} from '../street/metal.mjs'

const top=3.177
const sill=37.49560
const key=side=>side<0?'Door.L':'Door.R'

// Dressing is built on the actual GLB hinge, so neither the overlay nor
// the ironwork stays behind if the hinges are edited in the room assembly.
export function leaves(world,parent){
  const items=[]
  for(const side of sides){
    const atRest=p(-15.939,sill+.655*side,top)
    const mount=group(parent,side<0?'左扇 · 铰心':'右扇 · 铰心',atRest)
    mount.userData.portalLeaf=key(side)
    const c=bench(world,mount,side<0?'左扇 · 活页与压芯':'右扇 · 活页与压芯',p(),false,8)
    const loc=(x,y,z)=>p(x,y,z-top)
    // Three original 72 mm pin halves. Rounded knuckles, not cylinders
    // over the door gap. Retain a clear gap at the hinge's bearing height.
    for(const z of [2.6093,3.4622,4.1296]){
      const pin=loc(-.002,0,z)
      c.turn(pin,Z,[[-.083,.029,'satin'],[-.081,.044,'bronze'],[-.076,.046],
        [-.067,.046],[-.062,.042],[-.052,.038],[.052,.038],
        [.062,.042,'bronze'],[.067,.046],[.076,.046],[.081,.044],[.083,.029]],'satin',14)
      for(const k of sides){
        c.turn(at(pin,Z,k*.038),Z,[[-.008,.037],[-.005,.041],[.005,.041],[.008,.037]],'bronze',12)
      }
      // Both original straps face local +Y, even on the right leaf.
      const y=.077,d=Y
      for(const x of [-.054,-.158])
        screw(c,loc(x,y,z),d,.0132,z+x,.003,5)
    }
    // The paired vertical edges meet the kickplate and the top rail.
    // Plane mouldings on both faces; the centre field remains the original wood.
    for(const face of sides){
      const n=Y.clone().multiplyScalar(face)
      const pt=(x,y,z)=>loc(x,y*face,z)
      for(const x of [-.066,-.561]){
        bead(c,pt(x,.052,2.425),pt(x,.052,4.188),n,.0075,.0065)
        bead(c,pt(x,.037,3.103),pt(x,.037,4.19),n,.011,.008,'satin')
      }
      for(const x of [-.106,-.522]){
        bead(c,pt(x,.065,2.477),pt(x,.065,2.936),n,.017,.011)
        bead(c,pt(x+(x<-.30?.027:-.027),.041,2.498),
          pt(x+(x<-.30?.027:-.027),.041,2.905),n,.009,.01,'satin')
      }
      for(const z of [2.458,2.952,3.022,3.091,4.199])
        bead(c,pt(z<3?-.531:-.548,z<3?.064:.054,z),
          pt(z<3?-.095:-.079,z<3?.064:.054,z),n,z<3?.015:.008,.011)
      for(const z of [3.471,3.855]){
        bead(c,pt(-.545,.024,z),pt(-.08,.024,z),n,.007,.004,'bronze')
      }
      // Cap the old polygonal knob using the existing square lock escutcheon.
      c.turn(pt(-.587,.143,3.2075),n,[[-.026,.022],[-.021,.035,'satin'],
        [-.014,.042,'bronze'],[-.006,.045],[.005,.045],[.012,.044,'satin'],
        [.021,.041],[.029,.032,'bronze'],[.032,.028,'satin'],
        [.034,.021],[.034,.016,'rim'],[.036,.012]],'bronze',18)
      c.turn(pt(-.579,.071,3.208),n,[[-.009,.041,'satin'],[-.003,.045],
        [.004,.045],[.011,.037],[.014,.028]],'bronze',14)
    }
    const mesh=c.emit()
    mesh.userData.portalLeaf=key(side)
    items.push({side,mount,leaf:null})
  }
  let count=-1
  const local=new Matrix4(),rest=new Matrix4().makeRotationY(-Math.PI/2)
  return function syncLeaves(){
    const root=world.lower
    if(!root)return
    if(count!==root.children.length){
      count=root.children.length
      if(items.some(it=>!it.leaf))root.traverse(o=>{
        if(o.userData.leaf!==1&&o.userData.leaf!==-1)return
        const it=items.find(it=>it.side===o.userData.leaf)
        if(o.name.replace('.','')===key(it.side).replace('.',''))it.leaf=o
      })
    }
    if(!items[0].leaf||!items[1].leaf)return
    parent.updateWorldMatrix(true,false)
    for(const it of items){
      const {leaf,mount}=it
      leaf.updateWorldMatrix(true,false)
      local.copy(parent.matrixWorld).invert().multiply(leaf.matrixWorld).multiply(rest)
      local.decompose(mount.position,mount.quaternion,mount.scale)
    }
  }
}

export function jamb(world,parent){
  const origin=p(-15.46,sill,0)
  const c=bench(world,parent,'门脚 · 叠涩、榫肩与锁钉',origin,true,12)
  for(const side of sides){
    const y=side*.751
    const t=(x,u,z)=>p(x,y+side*u,z)
    // The centre washer is recessed below the bead. The old fasteners stay
    // under the cap and bear on the existing 254 mm lower cast shoe.
    c.turn(t(.163,0,2.438),X,[[-.008,.05,'rim'],[.003,.051,'satin'],
      [.012,.047,'bronze'],[.016,.044,'satin'],[.017,.035,'bronze'],
      [.021,.031,'rim'],[.021,.023]],'satin',28)
    screw(c,t(.186,0,2.438),X,.023,.42*side,.006,10)
    for(const k of sides){
      screw(c,t(.176,k*.071,2.438),X,.024,.55*k+.24*side,.018,9)
    }
    // The 2.3 m doorstep remains fully clear; brass returns lie over the
    // original cast footprint and round back into the entry beam.
    for(const z of [2.342,2.537]){
      c.block(t(0,0,z),X,Y,.348,.273,.023,'satin',.005)
      c.block(t(0,0,z+.009),X,Y,.339,.258,.009,'bronze',.0024)
    }
    c.block(t(.019,0,2.565),X,Y,.214,.184,.055,'satin',.011)
    c.block(t(.012,0,2.594),X,Y,.195,.166,.014,'bronze',.003)
    // Two full-depth, warm shadow lines flank the wood on each upright.
    for(const u of [-.061,.055]){
      bead(c,t(.09,u,2.599),t(.09,u,4.234),X,.0082,.009)
      for(const z of [2.625,4.201]){
        c.block(t(.091,u,z),X,Y,.028,.028,.043,'bronze',.004)
      }
    }
    const inward=Y.clone().multiplyScalar(-side)
    for(const x of [-.173,-.036])
      bead(c,t(x,-.087,2.553),t(x,-.087,4.278),inward,.011,.013,'satin')
    for(const z of [2.566,2.9573,3.3485,3.7397,4.131]){
      const pin=t(.073,.0884,z)
      screw(c,pin,X,.0176,side*z,.013,5)
    }
  }
  c.emit()
}
