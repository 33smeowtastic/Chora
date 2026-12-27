// One mechanical air siren. Its two outside returns take longer to reach
// the listener than the central horn. All paths run on the same audio
// device as the speech; the pilot can leave the field at any time.
const approach=(p,v,t,tau)=>p.setTargetAtTime(v,t,tau)
export function signal(c,out){
  const drive=c.createOscillator(),gate=c.createGain(),flue=c.createBiquadFilter()
  const spectrum=[0,1,.43,.184,.076,.038,.021,.012,.004]
  drive.setPeriodicWave(c.createPeriodicWave(new Float32Array(spectrum.length),Float32Array.from(spectrum)))
  drive.frequency.value=183
  flue.type='lowpass';flue.frequency.value=1030;flue.Q.value=-3
  gate.gain.value=0
  drive.connect(flue)
  gate.connect(out)
  const routes=[]
  for(const [seconds,side,strength,cut] of [[0,-.09,.84,2200],[.112,.78,.51,1330],[.247,-.88,.427,1080],[.421,.3,.192,843]]){
    const delay=c.createDelay(.65),wall=c.createBiquadFilter(),trim=c.createGain(),position=c.createStereoPanner()
    delay.delayTime.value=seconds
    wall.type='lowpass';wall.frequency.value=cut;wall.Q.value=-2
    trim.gain.value=strength;position.pan.value=side
    flue.connect(delay).connect(wall).connect(trim).connect(position).connect(gate)
    routes.push(delay,wall,trim,position)
  }
  drive.onended=()=>{
    for(const node of [drive,flue,gate,...routes])node.disconnect()
  }
  drive.start()
  return {gate,
    sound(depth,pulse,phase,ink,talking){
      const t=c.currentTime
      const arc=.5-.5*Math.cos((phase+.031)*6.283185307)
      const cone=Math.min(1,depth*1.17)
      // The rotor keeps its inertia between the red flashes. The vent
      // shuts as the listener enters the writing underneath the surface.
      const target=191+129*cone+arc*(89+57*cone)-113*ink
      const level=depth*(.027+.052*depth)*(.50+.50*pulse)*(1-.57*ink)
      approach(drive.frequency,target,t,.118)
      approach(flue.frequency,782+964*cone+602*pulse-1026*ink,t,.092)
      approach(gate.gain,level*(talking?.73:1.24),t,talking?.084:.114)
    },
    stop(tau){
      const t=c.currentTime
      approach(gate.gain,0,t,tau)
      approach(drive.frequency,153,t,.335)
      drive.stop(t+tau*7.5)
    }
  }
}
