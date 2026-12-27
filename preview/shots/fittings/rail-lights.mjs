// Mounted over the existing staggered guide lamps, tied to the same static
// quay assembly as the nearby repair room. No extra runtime draw or light.
import {X,Y,Z,p,on,at,ring} from '../street/metal.mjs'
import './lantern.mjs'
import {beacons} from './markers.mjs'

export function guideLights(c,datum){
  for(const xyz of beacons){
    const o=p(...xyz).sub(datum)
    // A flared shoe astride the handrail and a shaded lower glass lip.
    c.turn(o,Z,[[-.046,.053,'bronze'],[-.034,.057,'satin'],[-.029,.086,'bronze'],
      [-.013,.126,'quill'],[-.009,.132,'graphite'],[.003,.133,'satin'],
      [.011,.141,'quill'],[.016,.139,'bronze'],[.029,.137,'satin'],[.044,.136,'quill'],
      [.052,.129,'satin'],[.053,.108,'wickFoot'],[.073,.108,'wickGlass'],
      [.102,.111,'wickSilk'],[.159,.112,'wickGlass'],[.199,.111,'wickFoot'],
      [.214,.11,'wickHeel'],[.227,.114,'bronze'],[.237,.140,'quill'],
      [.243,.147,'satin'],[.248,.164,'wickCopper'],[.253,.169,'graphite'],
      [.26,.168,'rim'],[.255,.095,'rim'],[.0,.094,'rim']],'satin',20,true)
    // Press the roof over the twelve-sided old cone. Each cap has a
    // rebated brass drip, a blue rain guard and a vented finial.
    c.turn(o,Z,[[.251,.16,'wickCopper'],[.256,.172,'satin'],[.267,.172,'wickRoof'],
      [.284,.155,'wickRoof'],[.344,.077,'bronze'],[.353,.052,'quill'],
      [.364,.054,'wickHeel'],[.379,.038,'tinShade'],[.406,.029,'quill'],
      [.417,.019,'wickHeel'],[.42,.007,'rim'],[.35,.011,'rim'],[.249,.147,'rim']],
      'bronze',20,true)
    ring(5,a=>{
      const n=on(X,Y,a)
      const pt=(r,z)=>at(at(o,n,r),Z,z)
      c.tube([pt(.139,.019),pt(.136,.047),pt(.125,.077),pt(.124,.204),
              pt(.134,.238),pt(.152,.25)],.009,'satin',6)
      c.tube([pt(.165,.264),pt(.155,.282),pt(.075,.344),pt(.044,.354)],.0063,'quill',5)
    })
    // There is clear glass between the two old iron rims. In silhouette
    // at the bend of the bridge, the narrow bands still enclose the light.
    for(const h of [.071,.199]){
      c.turn(at(o,Z,h),Z,[[-.005,.111],[-.004,.125,'bronze'],[.004,.125],
        [.006,.111],[.0,.108]],'wickHeel',16,true)
    }
  }
}
