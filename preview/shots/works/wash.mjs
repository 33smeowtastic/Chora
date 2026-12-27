// Actual masonry pieces only. These vertex intervals are taken from the
// intact city packet, before quartering. Window glass, keys, clocks, doors,
// shelves, the desk, suspension and the signs stay in their original slots.
// A single span starts in district 07 and finishes in district 08.
export const batches={
  'wall 33690':[616667,[
    [52797,52869,'lime'],[52893,53029,'lime'],
    [274470,274540,'lime'],[274564,274705,'lime'],
    [437623,437671,'shell'],[437695,437817,'shell']]],
  'wall 33754':[621226,[
    [50875,50919,'shell'],
    [90990,91062,'cream'],[91086,91224,'cream'],
    [261463,261535,'sand'],[261559,261698,'sand']]],
  'wall 33818':[269855,[
    [58558,58582,'pier'],[58606,58630,'pier'],[212545,212569,'pier'],
    [215759,215783,'sill'],[216517,216541,'sill'],
    [218271,218407,'sill'],[223510,223534,'sill']]]
}
// Existing pigment, fired slip, roughness. Warm mineral colours go with the
// market timbers. Pale shell at the observatory meets the blue inlaid desk.
export const slip={
  lime:[0xe6d8ba,0xe1d5bf,163],
  shell:[0xceb187,0xd9c4a8,161],
  cream:[0xd4a573,0xdbc3a2,159],
  sand:[0xccb398,0xd2bfa6,162],
  pier:[0xefd9bf,0xb8b2a3,144],
  sill:[0xefd9bf,0xc2b9a8,149]
}
export function eggshell(tile){
  const batch=batches[tile.desc.name]
  if(!batch)return
  const m=tile.properties
  if(m.length<batch[0]*8)return
  for(const [lo,hi,key] of batch[1]){
    const [ink,hex,rough]=slip[key]
    for(let i=lo*8;i<hi*8;i+=8){
      if(m[i+7]!==7||((m[i]<<16)|(m[i+1]<<8)|m[i+2])!==ink)
        continue
      m[i]=hex>>16;m[i+1]=(hex>>8)&255;m[i+2]=hex&255
      m[i+4]=5;m[i+5]=rough;m[i+7]=41
    }
  }
}
