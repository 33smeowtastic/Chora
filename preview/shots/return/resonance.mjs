// Local acoustics of the chamber beneath the waterline. The dry voice is
// never time-stretched. An early, directional return and a diffuse late tail
// remain distinct from the foreshortened sound of the city below.
import {signal} from './alarm.mjs'
function random(seed){
  return ()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return seed/2147483648}
}
function roomResponse(c){
  const sr=c.sampleRate,ir=c.createBuffer(2,Math.ceil(sr*.96),sr)
  // The first arrival is always the unfiltered voice. Lateral galleries,
  // the underside of the water and the far wall have unequal path lengths.
  const paths=[[[.017,.19],[.039,-.118],[.068,.092],[.097,.068]],
               [[.026,.16],[.043,.134],[.059,-.107],[.086,.083]]]
  for(let side=0;side<2;side++){
    const a=ir.getChannelData(side),noise=random(78231+side*1103)
    let z=0,last=0
    const rate=1-Math.exp(-2*Math.PI*5660/sr),hp=1-Math.exp(-2*Math.PI*220/sr)
    for(let i=Math.ceil(.034*sr);i<a.length;i++){
      const t=i/sr-.034
      z+=(noise()-z)*rate
      last+=(z-last)*hp
      a[i]=(z-last)*(.0092*Math.min(1,t*45)*Math.exp(-7.23*t))*Math.sqrt(48000/sr)
    }
    for(const [time,amplitude] of paths[side]){
      const k=Math.round(time*sr)
      a[k]+=amplitude*.73;a[k+1]+=amplitude*.27
    }
  }
  return ir
}
// Seamless stereo turbulence. Filter identical samples from before the wrap,
// so even an indefinitely held view has no reset or loop click.
function washBuffer(c){
  const sr=c.sampleRate,b=c.createBuffer(2,Math.round(sr*3.617),sr)
  for(let side=0;side<2;side++){
    const a=b.getChannelData(side),noise=random(7031251+side*7103)
    let high=0,low=0,bass=0
    const f=hz=>1-Math.exp(-2*Math.PI*hz/sr)
    const air=f(1980),body=f(256),ground=f(53)
    for(let i=0;i<a.length;i++)a[i]=noise()
    for(let i=-Math.floor(sr*.16);i<a.length;i++){
      const x=a[i<0?i+a.length:i]
      high+=air*(x-high);low+=body*(x-low);bass+=ground*(x-bass)
      if(i>=0)a[i]=((low-bass)*1.8+(high-low)*.195)*Math.sqrt(sr/48000)
    }
  }
  return b
}
function filter(c,type,f,q=-2.5){
  const n=c.createBiquadFilter()
  n.type=type;n.frequency.value=f;n.Q.value=q
  return n
}
function tune(param,value,now,tau){
  param.setTargetAtTime(value,now,tau)
}
export class Sounding{
  constructor(c,out){
    this.c=c;this.out=out
    this.feed=filter(c,'lowpass',15300)
    this.near=c.createGain()
    this.wet=c.createGain()
    this.space=c.createConvolver()
    this.space.normalize=false
    this.space.buffer=roomResponse(c)
    this.feed.connect(this.near).connect(out)
    this.feed.connect(this.space).connect(this.wet).connect(out)
    this.wet.gain.value=.88
    // The voice and pressure use separate paths. Dropping a level never
    // makes an earlier line audible, even during a fast reversal.
    this.wash=c.createGain();this.wash.gain.value=0
    this.swirl=c.createStereoPanner()
    this.bell=filter(c,'peaking',338,2.35)
    this.low=filter(c,'lowpass',1000)
    this.low.connect(this.bell).connect(this.swirl).connect(this.wash).connect(out)
    this.noise=washBuffer(c)
  }
  place(rank){
    this.rank=rank
    this.travelled=0
    const t=this.c.currentTime
    tune(this.feed.frequency,15700,t,.016)
    tune(this.near.gain,.934,t,.019)
    tune(this.wet.gain,[0,.91,1.09,1.23][rank],t,.031)
  }
  distance(d){
    if(!this.rank||d<=this.travelled+.009)return
    this.travelled=d
    const t=this.c.currentTime
    const r=Math.max(0,d-.08),m=Math.max(0,1-r/4.62)
    tune(this.feed.frequency,870+14830/(1+1.83*r*r),t,.069)
    tune(this.near.gain,.934*m*m/(1+.8*r),t,.097)
    tune(this.wet.gain,[0,.91,1.09,1.23][this.rank]*m/(1+.49*r),t,.144)
  }
  silence(fast=false){
    this.rank=0
    const t=this.c.currentTime
    tune(this.near.gain,0,t,fast?.012:.087)
    tune(this.wet.gain,0,t,fast?.025:.175)
  }
  pressure(w,beat,tide,talking){
    if(!w){this.release(.19);return}
    const c=this.c,t=c.currentTime
    if(!this.source){
      const src=this.source=c.createBufferSource()
      src.buffer=this.noise;src.loop=true
      const inlet=this.inlet=c.createGain()
      inlet.gain.value=0
      tune(inlet.gain,1,t,.035)
      src.connect(inlet).connect(this.low)
      src.onended=()=>{src.disconnect();inlet.disconnect()}
      src.start(t)
    }
    this.talking=talking
    const high=w*w
    const ripple=Math.sin(tide*Math.PI+.66)
    tune(this.wash.gain,w*(talking?.73:1)*(.084+.048*high+beat*(.065+.102*high)),t,.063)
    tune(this.low.frequency,489+high*1183+beat*506,t,.081)
    tune(this.bell.frequency,206+high*195+beat*145,t,.084)
    tune(this.bell.gain,3.4+w*2.5+beat*4.7,t,.076)
    tune(this.swirl.pan,ripple*(.18+.25*high),t,.089)
  }
  siren(depth,pulse,phase,ink){
    if(!this.source)return
    if(depth<.001){
      this.signal?.stop(.235);this.signal=null;return
    }
    this.signal??=signal(this.c,this.out)
    this.signal.sound(depth,pulse,phase,ink,this.talking)
  }
  release(tau=.12){
    this.signal?.stop(tau);this.signal=null
    if(!this.source)return
    const t=this.c.currentTime
    tune(this.inlet.gain,0,t,tau)
    this.source.stop(t+tau*6)
    this.source=null
  }
}
