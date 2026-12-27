import {eggshell} from './wash.mjs'
import {retireSeats} from '../folio/seats.mjs'
// Refinish the fixed joinery in the old dispatch bay. The complete Folio
// instrument, orbit, books, sign and actors lie outside this packet section.
export const finishes={
  '593327':[0x302427,22,154], '813926':[0x25303a,40,148],
  '94603c':[0x533832,16,146], '9e3527':[0x172c42,42,147],
  '4a736e':[0x193543,91,126], '387473':[0x1b3042,23,163],
  '8a593d':[0x624632,152,128], 'ae774a':[0x9b7347,157,129],
  'bb8d59':[0xb68957,174,114], 'd4ac74':[0xb28a56,176,117],
  'ffc474':[0xc59858,175,111], '4a3629':[0x283239,106,131],
  'e3c18a':[0xbc9f74,9,164], 'debe8a':[0xae8c65,8,172],
  'efd9bf':[0x9d8561,7,162]
}
const pigment=new Map(Object.entries(finishes).map(([k,v])=>[parseInt(k,16),v]))
export function relacquer(t){
 eggshell(t)
 if(t.desc.name!=='wall 33818')return
 retireSeats(t)
 const p=t.position,m=t.properties
 for(let j=0,i=0;j<p.length;j+=3,i+=8){
   // Metres in the local, vertical-gravity room. Include both faces of
   // the door leaves, the full depth of the back bench and the floor.
   const right=p[j+1]-8.998,front=p[j]+13.361,up=58.883+p[j+2]
   if(right< -1.63||right>1.877||front< -2.632||front>.781||up<-.097||up>2.644)continue
   const code=(m[i]<<16)|(m[i+1]<<8)|m[i+2],finish=pigment.get(code)
   if(!finish)continue
   const [hex,metal,rough]=finish
   m[i]=hex>>16;m[i+1]=(hex>>8)&255;m[i+2]=hex&255
   m[i+4]=metal;m[i+5]=rough
 }
}
