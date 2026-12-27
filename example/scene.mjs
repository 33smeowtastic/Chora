import * as T from 'three'
import {dock, edge, door, centre, rise} from './ride.mjs'

const pi = Math.PI, sides = [-1, 1]
const group = (parent, x=0, y=0, z=0) => {
  const g = new T.Group()
  g.position.set(x,y,z)
  parent.add(g)
  return g
}

// A small mechanical model, built entirely from solids. Batch repeated
// pieces in each moving assembly so the rivets don't cost a draw each.
export function model() {
  const scene = new T.Scene()
  const finish = (color, metalness=0, roughness=.54) =>
    new T.MeshStandardMaterial({color, metalness, roughness})
  const iron = finish(0x404044,.36), black = finish(0x211f20,.28)
  const trim = finish(0xe6b572,.5,.32), copper = finish(0xb45d39,.32)
  const stone = finish(0xd7c8af), chalk = finish(0xfff4dd,.06,.31)
  const lamp = new T.MeshBasicMaterial({color:0xffdc95})
  const signal = new T.MeshBasicMaterial({color:0xbff55c})
  const cube = new T.BoxGeometry(), drum = new T.CylinderGeometry(1,1,1,32)
  const globe = new T.SphereGeometry(1,24,16)
  const batches = new Map()
  function solid(parent, shape, material, x,y,z, w,h,d, rz=0,rx=0) {
    const key = [parent.id,shape.id,material.id].join('/')
    if (!batches.has(key)) batches.set(key,{parent,shape,material,parts:[]})
    const piece = new T.Object3D()
    piece.position.set(x,y,z)
    piece.scale.set(w,h,d)
    piece.rotation.set(rx,0,rz)
    piece.updateMatrix()
    batches.get(key).parts.push(piece.matrix)
  }
  const box = (g,m,...args) => solid(g,cube,m,...args)
  const post = (g,m,x,y,z,r,h) => solid(g,drum,m,x,y,z,r,h,r)
  const disk = (g,m,x,y,z,r,s) => solid(g,drum,m,x,y,z,r,s,r,0,pi/2)
  const oval = (g,m,...args) => solid(g,globe,m,...args)
  const beam = (g,m,x,y,a,b,z,w) =>
    box(g,m,(x+a)/2,(y+b)/2,z,Math.hypot(a-x,b-y)+.01,w,w,Math.atan2(b-y,a-x))

  // Dock stones sit flush against the two ends of the shuttle.
  for (const side of sides) {
    const x = side * (edge+1.58)
    box(scene,iron,x,-.49,0,3.15,.84,2.16)
    box(scene,black,x,-1.18,0,2.84,.62,1.89)
    for (const y of [-.19,-.83,-1.45]) box(scene,trim,x,y,0,3.19,.062,2.21)
    for (let n=0; n<6; n++) {
      const at=x+(n-2.5)*.526
      box(scene,n%2 ? stone : chalk,at,-.079,0,.514,.158,2.25)
      for (const face of sides) {
        box(scene,black,at,-.49,face*1.083,.36,.42,.048)
        for (const dy of [-.125,0,.125]) box(scene,copper,at,-.49+dy,face*1.11,.29,.034,.024)
      }
    }
    box(scene,signal,side*(edge+.08),.004,0,.07,.009,1.66)
  }
  for (const x of [-6.59,-4.21,4.23]) {
    const z=-.88
    post(scene,iron,x,.59,z,.054,1.18)
    for (const y of [.08,.94,1.46]) post(scene,trim,x,y,z,.15,.093)
    post(scene,black,x,1.01,z,.205,.084)
    post(scene,lamp,x,1.22,z,.145,.36)
    for (const sign of sides) box(scene,iron,x+.144*sign,1.22,z,.033,.38,.115)
    oval(scene,copper,x,1.43,z,.228,.14,.228)
    post(scene,trim,x,1.57,z,.035,.12)
  }

  // Mirrored arches and sleepers, with two real wheel tracks.
  for (let i=-14; i<=14; i++) box(scene,iron,i*.26,-.52,0,.12,.11,1.58)
  for (const side of sides) {
    const z=side*.61
    box(scene,black,0,-.51,z,2*edge,.25,.15)
    box(scene,trim,0,-.38,z,2*edge,.05,.13)
    const arch = x => -.65 - .69*(x/edge)**2
    for (let i=-12; i<=12; i++) {
      const x=i*edge/12, y=arch(x)
      if (i<12) {
        const end=x+edge/12
        beam(scene,copper,x,y,end,arch(end),z,.144)
        beam(scene,trim,x,y-.1,end,arch(end)-.1,z,.044)
      }
      if (i%2===0) {
        box(scene,iron,x,(y-.5)/2,z,.084,-.5-y,.1)
        disk(scene,trim,x,y,z,.049,.174)
      }
    }
  }
  const car=group(scene)
  const wheels=[]
  box(car,black,0,-.13,0,2.03,.2,1.22)
  box(car,copper,0,-.065,0,2*(edge-dock)-.012,.1,1.54)
  for (let i=-5; i<=5; i++) box(car,trim,i*.183,-.012,0,.171,.024,1.48)
  for (const side of sides) {
    const z=side*.725
    for (const x of [-.91,0,.91]) {
      post(car,iron,x,.217,z,.048,.434)
      oval(car,trim,x,.435,z,.072,.072,.072)
    }
    for (const y of [.21,.412]) box(car,trim,0,y,z,1.87,.034,.038)
    for (const dir of sides) {
      const wheel=group(car,dir*.673,-.205,side*.61)
      wheels.push(wheel)
      disk(wheel,iron,0,0,0,.15,.145)
      disk(wheel,trim,0,0,side*.083,.109,.03)
      disk(wheel,black,0,0,side*.098,.064,.029)
      box(wheel,copper,0,0,side*.119,.182,.025,.015)
    }
  }

  // A sheave, counterweight and two sliding leaves share the lift clock.
  const cabin=group(scene,centre), panels=[]
  const roof=rise+1.91
  for (const x of [door,centre+.8]) for (const side of sides) {
    const z=side*.962
    post(scene,iron,x,roof/2,z,.087,roof)
    for (const y of [.13,rise,roof-.16]) post(scene,trim,x,y,z,.124,.124)
  }
  for (const y of [0,rise,roof]) {
    box(scene,iron,centre,y,-.97,1.89,.14,.17)
    box(scene,trim,centre,y+.081,-.97,1.91,.033,.21)
  }
  box(scene,copper,centre,roof,0,2.08,.143,2.13)
  box(scene,trim,centre,roof+.086,0,1.95,.045,2)
  const pulley=group(scene,centre+.415,roof+.41,0)
  disk(pulley,iron,0,0,0,.422,.18)
  disk(pulley,trim,0,0,0,.371,.202)
  disk(pulley,black,0,0,0,.308,.216)
  for (let i=0;i<4;i++) box(pulley,copper,0,0,0,.643,.046,.226,i*pi/4)
  disk(pulley,trim,0,0,0,.086,.262)
  const weight=group(scene,centre+.83)
  post(weight,iron,0,0,0,.112,.49)
  for (const y of [-.225,.225]) post(weight,trim,0,y,0,.132,.067)
  const cords=[group(scene,centre),group(scene,centre+.83)]
  for (const cord of cords) post(cord,black,0,0,0,.021,1)
  box(cabin,iron,0,-.053,0,1.58,.104,1.68)
  box(cabin,copper,0,1.604,0,1.61,.107,1.74)
  box(cabin,lamp,0,1.548,0,1.27,.026,.14)
  for (const side of sides) {
    box(cabin,trim,.732,.8,side*.76,.055,1.61,.056)
    box(cabin,copper,0,.22,side*.78,1.48,.054,.062)
    const panel=group(cabin,door-centre+.039)
    panels.push(panel)
    for (const s of sides) box(panel,iron,0,.77,s*.376,.074,1.54,.046)
    for (const y of [.12,1.404]) box(panel,trim,0,y,0,.08,.192,.79)
    for (let i=-2;i<=2;i++) box(panel,copper,0,.77,i*.13,.04,1.13,.027)
  }

  // Enamel courier with an articulated pair of boots and a brass eyepiece.
  const visitor=group(scene), shell=group(visitor)
  const feet=sides.map(z=>group(visitor,0,0,z*.108))
  for (const foot of feet) {
    oval(foot,black,.042,.076,0,.139,.076,.091)
    post(foot,copper,0,.17,0,.058,.193)
  }
  oval(shell,iron,0,.391,0,.21,.224,.216)
  post(shell,trim,0,.505,0,.226,.067)
  oval(shell,chalk,0,.719,0,.282,.265,.274)
  post(shell,copper,0,.705,0,.285,.064)
  for (const s of sides) {
    disk(shell,trim,0,.711,s*.268,.116,.059)
    disk(shell,black,0,.711,s*.3,.071,.026)
    oval(shell,trim,.018,.363,s*.233,.066,.129,.064)
  }
  oval(shell,black,.228,.75,0,.113,.15,.218)
  for (const s of sides) oval(shell,signal,.328,.767,s*.07,.018,.053,.022)
  post(shell,trim,0,1.015,0,.021,.158)
  oval(shell,signal,0,1.121,0,.055,.055,.055)
  for (const {parent,shape,material,parts} of batches.values()) {
    const batch=new T.InstancedMesh(shape,material,parts.length)
    parts.forEach((matrix,i)=>batch.setMatrixAt(i,matrix))
    batch.castShadow=batch.receiveShadow=true
    parent.add(batch)
  }
  const key=new T.DirectionalLight(0xffedcf,3.1)
  key.position.set(-6,11,5)
  key.castShadow=true
  key.shadow.mapSize.set(1024,1024)
  Object.assign(key.shadow.camera,{left:-9,right:9,top:8,bottom:-8,near:.5,far:28})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias=.014
  const rim=new T.DirectionalLight(0xffdfb1,2.3)
  rim.position.set(4,6,-6)
  scene.add(key,rim,new T.HemisphereLight(0xfff7ed,0xc6bcb8,1.42))

  function pose({x,car:position,height,open,facing,walk},quiet) {
    car.position.x=position
    for (const w of wheels) w.rotation.z=-position/.15
    cabin.position.y=height
    pulley.rotation.z=-height/.415
    weight.position.y=roof-.43-height
    cords.forEach((c,i)=>{
      const start=i?weight.position.y:height+1.60
      c.position.y=(start+pulley.position.y)/2
      c.scale.y=pulley.position.y-start
      panels[i].position.z=sides[i]*(.4+.65*open)
    })
    visitor.position.set(x,height,0)
    visitor.rotation.y=-facing*pi
    const motion=quiet?0:walk
    const stride=motion*Math.sin((x-position)*10)
    feet.forEach((foot,i)=>{
      foot.position.x=sides[i]*stride*.117
      foot.position.y=motion*Math.max(0,sides[i]*Math.cos((x-position)*10))*.08
    })
    shell.position.y=.028*stride*stride
  }
  return {scene,pose}
}
