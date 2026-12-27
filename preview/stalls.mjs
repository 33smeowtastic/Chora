import {installDial} from './stalls-dial.mjs'
import * as T from 'three'
import {atelier,arcades,orderedStalls,dialStop,nearestDoor} from './stalls-catalog.mjs'
import {installCases,bases} from './stalls-case.mjs'
import {installCurios} from './curios.mjs'

const v=(x,y,z)=>new T.Vector3(x,y,z)
const box=(a,b)=>new T.Box3(v(...a),v(...b))
const dial=box([-14.952,8.411,-58.886],[-13.46,9.908,-57.801])
const targets=[]
for(const store of orderedStalls){
  const [x,y,z,u,h]=bases[store.id]
  if(store===atelier){
    targets.push([store,box([x-.14,y-u,z-h],[x+.06,y+u,z+h]),
      box([-13.29,8.29,-58.87],[-13.01,9.76,-56.41]),
      box([-13.52,9.76,-58.82],[-12.57,10.72,-56.51])])
    continue
  }
  const window=store.start+.5*store.width-.193*store.width-(store.id==='tiles'?.034:0)
  const span=Math.min(1.123,.209*store.width)
  targets.push([store,box([x-.15,y-h,z-u],[x+.052,y+h,z+u]),
    box([-15.71,2.056,-store.door-.829],[-15.282,5.084,-store.door+.829]),
    box([-15.62,2.412,-window-span],[-14.391,5.20,-window+span])])
}

export function shopAt(shot){
  if(!shot||shot.flying||shot.onLift)return
  if(shot.room==='folio')return shot.roomAt>=dialStop?atelier:null
  if(shot.room&&shot.room!=='street'&&shot.room!=='main')return
  let d=shot.d
  if(!Number.isFinite(d)){
    const p=shot.woman?.p
    if(!p)return
    if(p.z< -56.1&&p.y>6.51&&p.y<12.23)d=p.y+54.54
    else if(p.x< -8.8&&p.x> -16.8&&p.y<3.6)d=-p.z+.38
  }
  return nearestDoor(d)
}
export function installStalls(city){
  const get=name=>city.lower.getObjectByName(name)
  const ring=get('03 赤经 · 黄道环')
  if(ring){ring.position.z+=30.12315-19.6545;ring.updateMatrix()}
  const banners=['01','02','03'].map(n=>get(n+' 招幡 · 风摆'))
  if(banners.every(Boolean)){
    const seats=banners.map(o=>o.position.clone())
    for(const [i,o] of banners.entries()){
      o.position.copy(seats[(i+1)%3])
      o.updateMatrix()
    }
  }
  const group=new T.Group(),probe=new T.Raycaster(),at=new T.Vector3()
  group.name='发条市集 · Type and instruments'
  city.lower.add(group)
  const light=new T.Vector4(0,0,0,0), display=light.clone()
  city.u.stallGlow.value=light
  let wall=0
  const viewer=installDial(city,group)
  let face=null,room=false,depth=0,updateCases,updateCurios
  let last=-1,oldLamps,brightness
  const displayReady=installCurios(city,group,arcades).then(fn=>{updateCurios=fn}).catch(error=>{
    console.warn('橱窗展品未到，店面仍可打开。',error.message)
  })
  const casesReady=installCases(city,group).then(fn=>{updateCases=fn;return true}).catch(error=>{
    // A slow or missing case must not take the street, directory or E offline.
    console.warn('门牌未到，店面仍可打开。',error.message)
    return false
  })
  const ready=Promise.all([casesReady,displayReady]).then(([ok])=>ok)
  const focus=shot=>(shot?shopAt(shot):face)??null
  function update(shot,now){
    room=shot.room==='folio'&&!shot.flying&&!shot.onLift
    depth=room?(shot.roomAt??0):0
    face=focus(shot)
    const i=arcades.indexOf(room?atelier:face)
    // Workshop occupants stay in the same bay throughout the walk indoors.
    // Deliberately independent of the travelling camera. A camera circling
    // the party must not switch a lantern on in an unrelated building.
    const dt=last<0||now<last?1:now-last
    last=now
    const alpha=last===0||!dt&&shot.calm?1:1-Math.exp(-6.4*dt)
    const lamps=city.u.hearth?.value
    if(lamps!==oldLamps&&lamps?.length>=9){
      oldLamps=lamps
      brightness=[0,1,2,3,8].map(k=>lamps[k].w)
    }
    for(let j=0;j<4;j++){
      const x=light.getComponent(j)
      const value=x+(Number(i===j)-x)*alpha
      light.setComponent(j,value)
      if(oldLamps)oldLamps[j].w=brightness[j]*(.81+value*[.83,.83,.58,.34][j])
    }
    wall+=(Number(i===4)-wall)*alpha
    city.u.galleryGlow.value=wall
    if(oldLamps)oldLamps[8].w=brightness[4]*(1+wall*.37)
    display.copy(light);display.w=wall
    updateCases?.(display,city.camera)
    updateCurios?.(light,city.camera,now)
    viewer.update(room,depth,now,null,shot)
  }
  function pick(x,y){
    const el=city.renderer.domElement,rect=el.getBoundingClientRect()
    if(!rect.width||!rect.height||room&&!face)return
    const nx=2*(x-rect.left)/rect.width-1,ny=1-2*(y-rect.top)/rect.height
    if(Math.abs(nx)>1||Math.abs(ny)>1)return
    probe.setFromCamera({x:nx,y:ny},city.camera)
    const ray=probe.ray
    if(room)return face===atelier&&ray.intersectBox(dial,at)?atelier:undefined
    if(ray.direction.x>=-.015)return
    let hit,gap=Infinity
    for(const [store,...bounds] of targets){
      for(const target of bounds){
        if(!ray.intersectBox(target,at))continue
        const delta=ray.origin.distanceTo(at)
        const reach=store===atelier&&!room?Math.max(38.2,city.camera.near+14.28):Math.max(15.62,city.camera.near+8.8)
        if(delta<gap&&delta<reach&&delta>city.camera.near){hit=store;gap=delta}
      }
    }
    return hit
  }
  async function resume(inside){
    await Promise.all([ready,inside&&viewer.prepare()])
  }
  return {ready,resume,prepareFolio:viewer.prepare,focus,pick,update,light,state:()=>[0,0],restore(){},
    get display(){return viewer.stage}}
}
