import {bench,p,at,X,Y,Z,on,sides,screw,bead} from './portal-foundry.mjs'

const pi=Math.PI
const direction=a=>on(X,Y,a)
const arc=(r,z,n=52)=>Array.from({length:n+1},(_,j)=>at(p(0,0,z),direction(pi*(j/n-.5)),r))

// The inner and outer frames use different divisions. Keep the glass untouched.
// The two central uprights were moved apart by the original arch carve.
// Preserve that wider view of the exhibit and the different stud pitches.
export function bay(world,parent){
  const origin=p(-15.46,35.45035,0)
  const c=bench(world,parent,'弧窗 · 轧边、铜楔与压条',origin)
  for(let j=0;j<=7;j++){
    const offset=j===3?-.20:j===4 ? .20 : 0
    const a=pi*(j/7-.5)+offset,r=direction(a),u=Z.clone().cross(r)
    const point=(h,d,s=0)=>r.clone().multiplyScalar(d).addScaledVector(u,s).setZ(h)
    for(const side of sides){
      // The corner mullions are deeper than those in the open glazing.
      const half=j===0||j===7 ? .042 : .017
      bead(c,point(2.848,1.036,half*side),point(4.398,1.036,half*side),r,.004,.007)
    }
    for(const [mid,start,end]of [[3.27,2.841,3.217],[4.024,3.323,3.971],[0,4.076,4.398]]){
      // A fine amber catch from the rolled nose, with a non-luminous land.
      bead(c,point(start,1.045),point(end,1.045),r,.0072,.0065,'bronze')
      if(!mid)continue
      c.block(point(mid,1.056),u,Z,.066,.099,.018,'satin',.005)
      c.turn(point(mid,1.063),r,[[-.004,.027,'rim'],[.003,.025,'bronze'],[.006,.021]],'satin',12)
      screw(c,point(mid,1.069),r,.0175,.71*j+mid,.002,5)
    }
    // The end tenons terminate above the sill, with a bevel at both ends.
    for(const h of [2.824,4.455]){
      const y=h<3?1:-1
      c.block(point(h,1.043),u,Z,.068,.052,.018,'satin',.005)
      c.block(point(h+y*.016,1.049),u,Z,.063,.009,.014,'bronze',.002)
    }
  }
  for(const z of [3.27,4.024]){
    c.tube(arc(1.051,z-.014),.0063,'satin',6)
    c.tube(arc(1.051,z+.013),.0046,'bronze',6)
  }
  // The inset strip seals the previously open four-millimetre gap behind
  // every head on the lower iron band. Fit both straps, up to both returns.
  for(const [N,R,h,bottom] of [[12,1.086,2.651,1.066],[13,1.063,2.744,1.049]]){
    const mask=bottom+.002
    c.tube(arc(mask,h-.029),.0054,'satin',6)
    c.tube(arc(mask,h+.029),.0054,'bronze',6)
    for(let i=0;i<N;i++){
      const a=pi*((i+.5)/N-.5),r=direction(a)
      const pin=r.clone().multiplyScalar(R).setZ(h)
      if(N===12)screw(c,pin,r,.0238,.25+Math.PI*i*.381966,R-bottom,7)
      else c.turn(pin,r,[[bottom-R-.004,.022,'satin'],[-.003,.022,'bronze'],
        [.001,.019,'brass'],[.004,.013]],'bronze',12)
    }
  }
  c.emit()
}

// The two round ends visible THROUGH the glass are not rivets in the glass.
// Fit the existing winding frame and leave both display axes free.
export function bearings(world,parent){
  const c=bench(world,parent,'双轴 · 两侧油杯与青铜轴衬',p(-15.368,35.45035,3.636),true,9)
  for(const side of sides){
    const y=Y.clone().multiplyScalar(side),cap=at(p(),y,.4822)
    c.turn(cap,y,[[-.031,.043,'rim'],[-.024,.075,'satin'],[-.019,.083,'bronze'],
      [-.003,.083,'satin'],[.001,.079,'bronze'],[.003,.074,'rim'],
      [.003,.067,'satin'],[.008,.062,'bronze'],[.009,.052,'rim'],
      [.003,.049],[.002,.043],[-.027,.043]],'rim',26,true)
    c.turn(cap,y,[[.004,.046,'rim'],[.013,.046,'satin'],
      [.016,.039,'brass'],[.017,.033]],'satin',24)
    screw(c,at(cap,y,.018),y,.027,side*.43,.003)
    for(const z of [-.041,.05]){
      c.turn(p(.006,side*.359,z),Z,[[-.012,.062,'satin'],[-.009,.073,'bronze'],
        [-.005,.074,'satin'],[.005,.074,'bronze'],[.009,.069],[.01,.061]],'satin',16)
    }
  }
  c.emit()
}
