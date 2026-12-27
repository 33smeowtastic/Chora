/** Dispatch winch, clock, and bridge. Every pivot comes from the surveyed
 * mesh in the scene authoring tools. Keep the original bearings and the fixed
 * bracket in the static wall bank. Only moving parts are registered here. */
const {cos,sin,PI,max,min}=Math
const smooth=t=>t*t*(3-2*t)

// Metres at the travelling block. The drum pays out twice this length.
export function descent(t){
  const a=.844*t
  return .198*(1-cos(a))+.083*sin(a)
}

function rig({obj,m,start,axis}){
  switch(m.works){
    case 'crank':
      return (t,d)=>{
        if(m.ratio)obj.quaternion.setFromAxisAngle(axis,m.ratio*d)
        if(m.travel)obj.position.y=start.y-d
        if(m.stretch)obj.scale.y=1+d/m.stretch
      }
    case 'chain':
      return (t,d)=>{
        // Two straight drops and the lower semicircle in arc-length
        // coordinates. The brass ferules turn tangent to the chain.
        const s=m.d+m.rate*d-m.length
        const a=min(PI,max(0,s/m.r))
        obj.position.x=start.x+m.r*(cos(a)-1)
        obj.position.y=start.y+(m.d-m.length)+max(0,-s)+max(0,s-PI*m.r)-m.r*sin(a)
        obj.quaternion.setFromAxisAngle(axis,a)
      }
    case 'hook':
      return (t,d)=>{
        obj.position.y=start.y-d
        obj.rotation.set(m.amplitude*(sin(1.94*t+m.phase)*.62+.33*cos(.971*t)),
                         0,-m.amplitude*.31*cos(1.33*t+2*m.phase),'XYZ')
      }
    case 'dray':
      return (t,d,x)=>{
        obj.position.x=start.x+x
        if(m.radius)obj.quaternion.setFromAxisAngle(axis,x/m.radius)
      }
  }
}

export function installOverture(city){
  const drives=[]
  const seconds=[]
  for(const part of city.moving){
    const {obj,m}=part
    if(m.works){
      const tick=rig(part)
      if(tick)drives.push(tick)
    }else if(m.kind==='gear'){
      // Preserve exactly one moving wheel and one seconds hand per shaft.
      // Accept earlier district streaming data during an incremental update.
      if(obj.name.startsWith('渡桥 · 调压轮 ')&&Math.abs(m.speed)<.16)
        m.speed*=.598/.161
      if(obj.name.includes('报时塔 · 秒针'))seconds.push(part)
    }
  }
  return function update(shot,now){
    const d=descent(now)
    const x=8.14*(sin(.249*now-.72)+sin(.72))
    for(const apply of drives)apply(now,d,x)
    // The vane and seconds hand share one escapement. The long hands
    // advance at their real rates. The separate tide satellite traverses
    // the lunar face without accelerating the 24-hour moon indication.
    const s=Math.floor(now)
    const tick=s+smooth(min(1,(now-s)*4.8))
    for(const {obj,m,axis} of seconds)obj.quaternion.setFromAxisAngle(axis,m.speed*tick)
  }
}
