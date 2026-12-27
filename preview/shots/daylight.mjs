/** One taking lens, for both the rail and the visitor. The scene supplies
 * all light, pigment, exposure and fog. These four controls describe a
 * neutral graduated flag and the range of the shot in camera metres. */
import {dialCentre} from '../stalls-catalog.mjs'
export const opticsGLSL=`
  uniform vec4 irisAxis,irisShade,irisEdge,irisAir;
  vec3 throughLens(vec3 c,float radius,float coverage){
    if(irisShade.w<=.0)return c;
    float z=unprojectZ(coord);
    vec2 at=(coord-irisAxis.xy)/max(irisAxis.zw,vec2(.24));
    float centre=exp(-1.45*dot(at,at));
    float onPlane=1.-smoothstep(.06,.47,abs(z-circle.x)/max(.35,circle.x));
    // Keep the authored off-axis falloff. No positive exposure correction.
    float weight=rearField.w;
    float flag=mix(irisShade.y,-irisShade.z,centre);
    float loss=max(.0,flag)*smoothstep(-.003,.049,flag)*(1.+.83*weight);
    // Optical shading belongs to the picture even when the HUD is hidden.
    // The pupil is stable on the film gate as gravity turns. Protect the
    // projected, in-focus subject independently, including off-centre faces.
    float edgeWeight=smoothstep(.06,.51,radius);
    float rim=irisShade.x*edgeWeight;
    float guard=onPlane*smoothstep(.115,.78,centre);
    float hood=.142*smoothstep(.047,.416,radius)
              +.103*smoothstep(.282,.545,abs(coord.y-.5));
    rim+=weight*(1.-rim)*hood*(1.-.88*guard);
    loss*=1.-(.55-.17*weight)*edgeWeight;
    float nearFlag=(1.-smoothstep(irisEdge.x,irisEdge.y,z))*irisEdge.z;
    // A shallow lift shot can put the nearest flag beyond the lamp itself.
    nearFlag*=1.-smoothstep(.64,1.01,z/max(.035,circle.x));
    nearFlag*=1.-.70*centre*onPlane;
    // A near flag must soften with the object that cast it. Re-applying
    // a binary centre-ray depth test here would draw an ink outline.
    nearFlag=mix(nearFlag,irisEdge.z*coverage,max(smoothstep(.14,.53,coverage),
                  smoothstep(1.2,2.1,-coc(z))));
    nearFlag*=1.-.26*edgeWeight;
    // Compress the remaining contrast in distant, already fogged structures
    // without changing the tint of either the skylight or the materials.
    float gap=max(.0,z-irisAir.x);
    float haze=irisAir.z*(1.-exp(-gap/max(.5,irisAir.y)));
    float luma=dot(c,vec3(.263,.652,.085));
    float air=clamp((luma-.34)*1.57,-.175,.74)*haze*(1.-coverage);
    // Soften specular bars and windows behind the subject. A bright lamp
    // on the focus plane keeps its original luminance and hue.
    float recess=rearWeight(z)*(1.-coverage)*weight;
    float veil=(.04+.115*smoothstep(.25,.86,luma))*(1.-.47*centre);
    float dim=(1.-loss)*(1.-rim)*(1.-nearFlag)*(1.-air)*(1.-recess*veil);
    // One chromaticity-preserving shoulder, mostly for window reflections.
    float peak=max(max(c.r,c.g),c.b);
    float over=max(.0,peak-.831);
    float shoulder=1.-over*over/(max(.831,peak)*(.42+over));
    return c*mix(1.,dim*shoulder,mixing*irisShade.w);
  }
`
const fields=['axis','shade','edge','air','circle','stop','rack']
const neutral=[.5,.476,.556,.608]
const round=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
const amount=x=>round(x,0,1)
const ramp=(t,l,r)=>{const v=amount((t-l)/(r-l));return v*v*(3-2*v)}
const blend=(a,b,x)=>a+(b-a)*x
const pull=(a,b,k)=>k>=1?b:k<=0||Math.abs(a-b)<1e-9?a:1/blend(1/Math.max(.03,a),1/Math.max(.03,b),k)

// Keep focal length, blocking and camera motion independent of focus.
// Store lens readings at 1080 lines so resolution changes do not change them.
export function setOptics(T,w){
  const {lens}=w
  const base=lens.setFocus.bind(lens)
  const uniforms=lens.end.material.uniforms
  const plate=()=>Object.fromEntries(fields.map(k=>[k,new T.Vector4()]))
  const frame=plate(),last=plate(),anchor=plate()
  const copy=(a,b)=>{for(const k of fields)a[k].copy(b[k]);return a}
  const record=s=>Object.fromEntries(fields.map(k=>[k,s[k].toArray()]))
  const notes=['irisAxis','irisShade','irisEdge','irisAir']
  for(const [i,id] of notes.entries())uniforms[id]={value:frame[fields[i]]}
  // Both optical passes share the same uniform object. Include the rear
  // setting in held, outgoing and incoming views, just like the focus plane.
  uniforms.rearField.value=frame.rack
  const v=new T.Vector3(),axis=new T.Vector3(),hit=new T.Vector3(),vec=new T.Vector4()
  const table=new T.Vector3(...dialCentre)
  const eye=new T.Vector3(),reference=new T.Quaternion()
  const source={p:new T.Vector3(),q:new T.Quaternion(),fov:0}
  const locked=new WeakMap()
  let active=false,arc=null,airborne=false,launch=1,dioptres=0,elapsed=1,object=0,seat=0
  const guidePoint=new T.Vector3()
  let clearGuide=false,guideProbe=1
  // Both sides of a blocked flight return are rendered at once. Inherit
  // the glass of the view being left, never the incoming camera's reading.
  lens.retain=air=>{
    if(!active)return null
    if(!locked.has(air))locked.set(air,copy(plate(),last))
    return locked.get(air)
  }
  function toward(k){
    const z=pull(anchor.circle.x,frame.circle.x,k)
    for(const id of fields)if(id!=='stop')frame[id].lerp(anchor[id],1-k)
    frame.circle.x=z
    frame.stop.z=blend(anchor.stop.z,frame.stop.z,k)
  }
  function publish(scale){
    uniforms.circle.value.copy(frame.circle)
    const c=uniforms.circle.value
    c.y*=scale;c.z*=scale;c.w*=scale
    const stop=uniforms.stop.value
    stop.z=frame.stop.z*scale
    stop.w=frame.stop.w
    lens.reading=[c.x,frame.circle.y,scale]
    lens.field=record(frame)
    lens.field.circle=c.toArray()
    lens.field.stop=stop.toArray()
  }
  function project(point,camera){
    v.copy(point).applyMatrix4(camera.matrixWorldInverse)
    const d=-v.z
    if(d<Math.max(camera.near,.19))return 0
    v.applyMatrix4(camera.projectionMatrix)
    v.x=.5+.5*v.x;v.y=.5+.5*v.y
    return d
  }
  function explore(shot,world,dt,k){
    const {camera}=world
    const first=ramp(shot.person||0,0,.96)
    const fly=shot.flying
    const glass=shot.room==='folio'?ramp(shot.roomAt||0,.65,2.9):0
    const pupil=frame.circle
    let x=.5,y=.484,strength=0,subject=pupil.x
    if(!fly&&shot.woman&&!shot.woman.hide){
      const w=shot.woman
      eye.copy(w.p).addScaledVector(w.u||camera.up,.811)
      const range=project(eye,camera)
      if(range>0){
        const u=1-ramp(Math.max(Math.abs(v.x-.5),Math.abs(v.y-.5)),.39,.565)
        strength=u*(1-first)*ramp(range,.63,1.05)
        x+=round(v.x-.5,-.235,.235)*strength*.74
        y+=round(v.y-.484,-.23,.23)*strength*.68
        if(!shot.onLift)subject=blend(range,pupil.x,.38)
      }
    }
    if(glass){
      const measured=project(table,camera)
      if(measured){
        x=blend(x,round(v.x,.29,.71),glass)
        y=blend(y,round(v.y,.29,.71),glass)
        subject=blend(subject,measured,glass)
        strength=Math.max(strength,glass)
      }
    }
    if(!shot.onLift){
      // In first person or free flight the visible street, not an actor
      // left behind, supplies the focus. Query the original static meshes
      // on a short central ray; ease changes in dioptres to ignore rail gaps.
      const look=fly?1:amount(first*(1-glass)/Math.max(1e-8,1-k))
      // Retain the depth at take-over. The ears approaching the pupil as
      // we enter first person are not a new focus target.
      let third=pull(pupil.x,subject,strength)
      if(!fly&&(first>0||seat)){
        if(!seat)seat=active?last.circle.x:third
        const waiting=shot.eyeRecovery||0
        // Keep both the emerging shoulder and the far eye soft during
        // the last portion of the travel. No second rack onto the sleeve.
        third=pull(third,seat,Math.max(.78*waiting,ramp(shot.person||0,0,.42)))
        pupil.y*=1.-.34*waiting*(1.-first)
      }
      if(look>.000001){
        elapsed+=dt
        if(elapsed>=.123||!dioptres){
          elapsed=0
          camera.getWorldDirection(axis)
          const start=v.copy(camera.position).addScaledVector(axis,camera.near+.012)
          hit.copy(start).addScaledVector(axis,18)
          const depth=world.sectors?.test(start,hit)??18
          const visible=fly&&world.engineDepth?world.engineDepth(start,axis,Math.min(18,depth)):depth
          object=round(visible+camera.near,1.7,18)
        }
        // Pass a nearby face as a continuous rack in optical power. Without
        // this, the 18 m collision ray sees the open street behind the coat.
        let aim=1/object
        if(fly){
          let weighted=0,mass=0
          for(const body of [shot.woman,...(shot.party||[shot.man])]){
            if(!body?.p||body.hide)continue
            const height=body===shot.man?1.59:.752
            eye.copy(body.p).addScaledVector(body.u||camera.up,height)
            const range=project(eye,camera)
            if(range<.2||range>9.12)continue
            const margin=round(.42/range,.03,.41)
            const screen=Math.max(Math.abs(v.x-.5),Math.abs(v.y-.5)*.74)
            const area=1-ramp(screen,.235+margin*.5,.59+margin)
            const power=area*ramp(range,.63,1.75)*(1-ramp(range,6.72,9.12))
            weighted+=power/Math.max(1.94,range)
            mass+=power
          }
          if(mass>.0001)aim=blend(aim,weighted/mass,Math.min(.9,.63*mass))
        }
        // The centre ray only measures the static street. Measure the
        // travelling screen on the right rail as well. Read its optical
        // depth in the same camera, with one line of sight through the
        // scenery. No stencil or sharpened outline on the machine.
        let attention=0
        const car=shot.courier
        if(!fly&&car?.p&&car.q&&!shot.onLift&&!car.hide&&!glass){
          guidePoint.set(0,.52,0).applyQuaternion(car.q).add(car.p)
          const depth=project(guidePoint,camera)
          if(depth>.27&&depth<9.2){
            const offset=Math.max(Math.abs(v.x-.5),Math.abs(v.y-.5))
            const border=round(.20/depth,.025,.12)
            const visible=1-ramp(offset,.43,.51+border)
            if(visible>0){
              if((guideProbe+=dt)>.14){
                const nearest=world.sectors?.test(camera.position,guidePoint)??1e5
                clearGuide=nearest>camera.position.distanceTo(guidePoint)-.22
                guideProbe=0
              }
              if(clearGuide){
                attention=visible*ramp(depth,.32,.71)*(1-ramp(depth,6.1,9.2))
                // A little behind the face keeps both windows, the brass
                // handles and the tiny moving character inside the stop.
                aim=blend(aim,1/Math.max(.42,depth-.084),attention)
              }
            }else guideProbe=1
          }else guideProbe=1
        }else guideProbe=1
        if(!dioptres)dioptres=aim
        const ease=1-Math.exp(-dt*(shot.calm?3.4:5.3+attention*3.7))
        dioptres=blend(dioptres,aim,ease)
        pupil.x=pull(third,1/dioptres,look)
      }else{
        guideProbe=1
        dioptres=0
        pupil.x=third
      }
    }
    const d=pupil.x
    frame.axis.set(x,y,neutral[2],neutral[3])
    frame.shade.set(blend(.28,.14,ramp(camera.position.y,29.45,34.06)),.114,.052,1)
    frame.edge.set(d*.30,d*.76,.069,0)
    frame.air.set(d+Math.max(1.,d*.23),round(d*2.46,12,42),.081,0)
  }
  function score(shot,cue,k,camera){
    const s=cue.glass
    // Keep the seed and the near arc of film in the same field of focus.
    // Roll off the shelves only during the final approach to this table.
    const table=shot.room==='folio'?ramp(shot.roomAt||0,3.18,4.27):0
    const focus=shot.focalPlane??cue.focus,blur=(cue.blur??3.8)*(1-.16*table)
    const depth=pull(frame.circle.x,focus,k)
    frame.circle.lerp(vec.set(focus,blur,cue.bokeh??11,(cue.farBlur??7.5)*(1+.46*table)),k)
    frame.circle.x=depth
    frame.stop.z*=1-k
    if(!blur&&k===1)frame.stop.w=0
    if(!s)return
    vec.fromArray(s.axis)
    // A small drag or a zoom changes the image while the rail is at rest.
    // Reproject the same pool on the actual camera, not a fixed screen mask.
    if(s.ray&&k>.001){
      const span=12/s.ray.mm
      eye.set((vec.x-.5)*2*span*camera.aspect,(vec.y-.5)*2*span,-1)
      eye.applyQuaternion(reference.fromArray(s.ray.q)).multiplyScalar(focus)
      eye.add(axis.fromArray(s.ray.p))
      if(project(eye,camera)){
        vec.x+=round(v.x-vec.x,-.205,.205)
        vec.y+=round(v.y-vec.y,-.176,.176)
      }
    }
    frame.axis.lerp(vec,k)
    frame.shade.lerp(vec.fromArray(s.shade),k)
    frame.edge.lerp(vec.fromArray(s.edge),k)
    frame.air.lerp(vec.fromArray(s.air),k)
  }
  function rack(shot,camera){
    const {x:focus,y:aperture}=frame.circle
    // Long, narrow views compress the relative depth of the shopfronts.
    // Preserve the whole party and rail before the falloff reaches the wall.
    const water=1-ramp(camera.position.y,23,29.1)
    const nearWall=ramp(camera.near,6,15)
    const tight=Math.max(nearWall,1-ramp(camera.fov,30,40))
    const tele=ramp(focus,10,21)*tight
    const far=round(.56*(focus+5)/Math.max(.5,aperture)-1,0,4.3)
    const normal=.39*(1-ramp(aperture,4.35,8.1))
    // Only the space behind the moving reels opens up at the desk. The
    // nearest sleeve and the boss on the front ring keep the same disk.
    const dial=shot.room==='folio'?ramp(shot.roomAt||0,2.92,4.26)*(1-ramp(focus,2.45,4.34)):0
    // An open landscape includes the crown and the trunk in the same
    // subject. Extend the clear zone through the trunk, leaving the
    // buildings further back soft. This follows the actual field of view.
    const vista=ramp(camera.fov,38,50)*ramp(focus,9.6,15.6)*(1-nearWall)
    const gain=blend(blend(normal,far,tele),2.56,dial)
    frame.rack.set(water*gain*ramp(aperture,1.3,2.65),
      blend(blend(.97,1.9,tele),.337,dial)+.185*focus*vista,
      blend(blend(3.62,4.7,tele),.73,dial)+.396*focus*vista,water*(1-.47*vista))
  }
  lens.setFocus=(shot,world)=>{
    base(shot,world)
    const {circle,stop}=uniforms
    const scale=lens.reading[2]
    const light=world.quality==='light'
    if(shot.heldOptics){
      copy(frame,shot.heldOptics)
      frame.stop.x=stop.value.x;frame.stop.y=stop.value.y
      frame.stop.w=stop.value.w
      publish(scale)
      return
    }
    const cue=shot.cue
    const k=cue&&!shot.flying?amount(cue.mix??1):0
    const dt=round(shot.delta??1/60,0,.08)
    frame.circle.set(circle.value.x,circle.value.y/scale,circle.value.z/scale,circle.value.w/scale)
    frame.stop.copy(stop.value);frame.stop.z/=scale
    frame.axis.fromArray(neutral)
    if((!shot.person&&!shot.eyeRecovery)||shot.onLift||shot.flying)seat=0
    if(k<1||!cue?.glass)explore(shot,world,dt,k)
    else dioptres=0
    if(k)score(shot,cue,k,world.camera)
    rack(shot,world.camera)
    if(shot.opticalChange&&active){
      if(arc!==shot.opticalChange){arc=shot.opticalChange;copy(anchor,last)}
      toward(shot.opticalProgress)
    }else arc=null
    const c=world.camera
    if(shot.flying&&!airborne&&active){launch=0;copy(anchor,last)}
    if(shot.handoff||!shot.flying)launch=1
    if(launch<1){
      const advance=c.position.distanceTo(source.p)/round(anchor.circle.x*.355,.93,2.85)
      const turn=c.quaternion.angleTo(source.q)/Math.max(.186,.011*source.fov)
      const zoom=Math.abs(Math.log(c.fov/source.fov))/.294
      // The mode switch alone never pulls focus off a stationary party.
      const progress=ramp(Math.max(advance,turn,zoom),.008,1)
      launch=Math.max(launch,Math.min(progress,launch+dt*2.69))
      toward(launch)
    }
    airborne=!!shot.flying
    if(!airborne){
      source.p.copy(c.position);source.q.copy(c.quaternion);source.fov=c.fov
    }
    if(world.noLens){frame.shade.w=0;frame.stop.w=0}
    if(light){
      frame.circle.z=Math.min(frame.circle.z,4.31)
      frame.circle.w=Math.min(frame.circle.w,3.1)
    }
    copy(last,frame);active=true
    publish(scale)
  }
}
