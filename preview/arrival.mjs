// One visit, one street worker. Changing quality never restarts the walk.
import {reserveStreet,stopStreet} from './district-load.mjs'
import {preferredQuality,rememberQuality,onQuality} from './quality.mjs'
const el=id=>document.getElementById(id)
const load=el('load')
const {grade,finish}=load.connectArrival(rememberQuality,onQuality)
if(preferredQuality()!==grade)rememberQuality(grade)
el('city').hidden=false
performance.mark('chora:loading')
try{reserveStreet(grade)}catch{ /* boot() reports any unsupported browser */ }
import('./journey.mjs').then(finish,error=>{
  finish()
  stopStreet()
  console.error(error)
  el('issue').textContent=document.documentElement.lang==='en'
    ?'Could not open the walk. Please retry or open the guide.':'三维漫游未能打开，可重试或打开图文。'
  el('reload').hidden=false
})
