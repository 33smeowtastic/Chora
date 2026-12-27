// Crossing the western ravine. Locations are in metres in the city frame.
// Coordinate the changes across the separately packed faces and their UV cuts.
const {abs,cos,max,min,round,sin}=Math
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
export const bridgeBanks=new Set([
  'wall 33624','wall 33560','wall 31576','wall -46', // behind the kiln
  'wall -32',                                     // return gallery
  'wall 33688','wall 33690','wall 31640','wall 31642' // market foundations
])

// Three non-overlapping volumes. Keep the kiln recess, track pocket, upper
// crossing and gallery sockets, and the cap under the market entirely still.
export function bankWeight(x,y,z){
  if(x>=-22.8||x<=-55.2||y>=15.55||y<=-22.4||z>-.91||z<-43.48)return 0
  if(z> -11.11){
    const face=min((x+33.3)/1.6,(-27.88-x)/.71,(y+16.7)/6,(15.55-y)/2.6,
      (-z-.91)/1.09,(z+11.11)/1.67)
    const kiln=max((-z-1.83)/1.5,(x+30.44)/1.23,(y-10.2)/2.48)
    const track=max((z+8.13)/1.31,(y-1.16)/2.53,(-y-3.4)/1.77)
    return ease(min(face,kiln,track))
  }
  if(z< -30.72){
    const face=min((x+55.2)/3.8,(-41.47-x)/3,(y+22.4)/6,(12.61-y)/3.38,
      (-z-30.72)/3.41,(z+43.48)/3.45)
    const gallery=max((x+49.11)/1.2,(y+3.63)/2.08,(-y-6.87)/1.81,(-z-37.94)/1.84)
    return ease(min(face,gallery))
  }
  return ease(min((x+28.36)/1.87,(-22.8-x)/1.73,(-.086-y)/1.32,
    (y+12.2)/3.64,(-z-17.74)/1.73,(z+23.57)/2.15))
}

export function bankPitch(x,y,z){
  if(z< -30.72)return y< -13?1.09:x< -50?.794:.704
  if(z< -11.11)return y< -7?.566:.374
  if(y< -5.5)return .674
  return y<11.7&&x> -31.72?.292:.447
}

// The dark leaf axils, blades and stems belong to the same outcrop.
// Carry them with the stone, without remeshing or recolouring the plants.
export function outcropPlant(q,b){
  const k=q[b+7],r=q[b],g=q[b+1]
  return k===5&&r===93&&g===76 || k===0&&(r===78&&g===99||r===140&&g===139)
    || k===18&&(r===146&&g===81||r===186&&g===162)
}

// The kiln wall's old survey has a 56 mm/m rake. The other two banks
// turn across it. Use a transverse chart on each, so an overhang and
// its underside share the very same shear without opening the shell.
const joints=[-8.6,-6.1,-5.47,-4.31,-2.63,-1.89,-.41,.55,1.78,2.47,
  3.19,4.82,5.39,6.62,7.54,8.83,10.52,11.23,12.67,14.98,17.24]
const beds=[-20.9,-16.7,-15.42,-13.38,-10.69,-9.72,-8.36,-6.14,-5.48,
  -3.93,-1.39,-.45,.61,2.68,3.49,5.52,6.78,7.32,9.93,11.43,12.18,13.56,15.94,18.41,21.67]
function distance(chart,t){
  let j=1
  while(j<chart.length-1&&t>chart[j])j++
  const left=t-chart[j-1],right=t-chart[j]
  return left< -right?left:right
}
export function outcrop(p,q,s,a,i,w,plant=false){
  const j=3*i,b=8*i,x=p[j],y=p[j+1],z=p[j+2]
  const west=z< -30.72,base=!west&&z< -11.11
  const u=west?.59*(.6*(x+49)-.8*(z+35))+4:base?-x-21.1:-z-.056*y
  const v=west?.568*y+.83:base?y*.851+.47:y
  // Steep cooling fractures cut across several flows before petering out.
  // Break the lip on one side only, so there are broad undisturbed faces.
  const sweep=sin(.936*u+.317*v)+.54*sin(.521*u-.631*v)
  const rake=u-.163*v+.093*sweep+.031*cos(1.68*v+.688*u)
  const seam=distance(joints,rake)
  const trace=sin(.615*v-.923*u+.832*sweep)
  const pressure=.31+.69*ease(.56+trace*.67)
  const cleft=max(0,1-abs(seam)/(.144+.169*pressure))*pressure
  const step=max(0,1-abs(seam+.306)/.25)
  const h=v+.224*u+.079*sweep+.041*sin(1.84*u-.571*v)
    +.26*ease((rake-4.82)*3.11)+.137*ease((rake-7.54)*3.7)
  const bed=distance(beds,h)
  const spring=.47+.53*ease(.53+.58*cos(.972*u+.748*h))
  const throat=max(0,1-abs(bed)/.164)*spring
  const ledge=max(0,1-abs(bed+.255)/.281)*spring
  const split=u+.435*v+.117*sin(1.53*u-.42*v)
  const diagonal=abs(distance(joints,split*.747+.936))
  const vein=max(0,1-diagonal/.135)*ease(.44-.62*trace)
  const flake=max(0,1-abs(seam+.182)*2.68-abs(bed+.121)*1.94)
  const toe=sin(1.47*rake-.134*h)
  const grain=.53*sin(4.87*u+1.25*v)+.32*cos(3.18*v-2.36*u)+.15*sin(8.09*u-4.18*v)
  const slate=.097*sweep+.058*toe+.018*grain+.087*step*pressure
  // A cross fault traverses several narrow pillars. Its upper edge has
  // failed in two places, leaving a dry wedge and a deep shadow below.
  const rake2=u+.437*v+.092*sweep
  const reach=ease((u-.33)/1.67)*ease((10.1-u)/1.73)
  const gap=rake2-5.67-.219*ease((h-4.11)*5.2)
  const reef=max(0,1-abs(gap-.63)/1.36)
  const rift=max(0,1-abs(gap)/.29)
  const seamLip=max(0,1-abs(.84*v-.37*u+1.03)/.77)
  const face=reach*(.28*reef-.343*rift+.147*seamLip-.11*ease((gap-.54)*2.3))
  const fault=face+slate-.319*cleft-.164*throat+.113*ledge-.166*flake-.127*vein
  const strike=west?.6*(x+41)-.8*(z+28):base?x+21:-z
  const lipCut=brokenLips(west?scars.gallery:base?scars.market:scars.kiln,strike,y)
  const depth=(west?2.01:base?1.146:1)*fault+lipCut
  const limit=west?1.07:base?.583:.68
  const amount=w*limit*Math.tanh(depth/limit)
  if(west){p[j]+=.8*amount;p[j+2]+=.6*amount}
  else if(base)p[j+2]+=amount
  else p[j]+=amount
  if(plant)return

  // Weather the existing stone atlas, keeping grain, relief and baked light.
  // Water runs in shaded joints. Pale fresh fractures dry on the outer lip.
  const shade=min(1,cleft+.74*throat+.61*vein+.37*flake+.489*rift*reach)
  const wet=ease(.4+.41*trace+.24*grain+.31*throat+.24*cleft)
  const lip=max(0,a[j+1]/127)
  const moss=wet*ease(.052+lip*.91+ledge*.69+shade*.41)
  const light=1+w*(.086*toe+.073*grain+.134*ledge-.442*shade-.036*wet+.118*lipCut)
  const dust=w*moss*(q[b+7]===5?.19:.286)
  q[b]=round(q[b]*light*(1-.093*dust))
  q[b+1]=round(q[b+1]*light*(1+.196*dust+.024*w))
  q[b+2]=round(q[b+2]*light*(1-.62*dust+.046*w))
  q[b+5]=round(min(249,q[b+5]+w*(16+9*grain-39*wet-13*shade)))
  s[4*i]=round(s[4*i]*(1-.226*w*shade))
}

// Strike, elevation, half-width, depth along the face, projection, inclination.
// The lips grow from the existing triangles at measured heights. Each fin
// has a blunt shoulder, one chipped side and a toe that fades into the bank.
const scars={
  kiln:[
    [2.52,2.46,.48,.96,.26,-.26],[3.27,2.34,.32,.71,.24,-.31],
    [3.93,1.92,.58,1.54,.37,-.3],[4.62,1.76,.21,.76,.27,-.28],
    [5.16,3.58,.37,1.47,.32,.21],[5.64,4.05,.21,.73,.22,.13],
    [6.96,4.67,.49,2.39,.43,-.36],[7.71,4.36,.31,1.41,.29,-.42],
    [8.44,3.91,.28,1.77,.29,-.38],[6.84,2.46,.42,.65,.38,.13],
    [2.83,7.63,.74,.41,.36,-.19],[3.84,7.38,.31,.84,.26,-.27],
    [4.54,6.94,.41,.59,.21,-.37],[4.13,9.51,.35,1.59,.29,.11],
    [6.02,8.58,.29,2.01,.33,.18],[6.53,8.75,.55,1.07,.44,.17]
  ],
  gallery:[
    [.71,-8.59,.44,2.8,.36,-.07],[1.38,-8.63,.73,4.91,.67,-.36],
    [2.12,-9.18,.45,3.56,.71,-.39],[1.51,-11.35,.55,1.07,.75,-.31],
    [4.69,-3.36,.47,3.26,.59,.23],[5.49,-2.92,.53,4.06,.72,.28],
    [6.48,-2.69,.86,2.39,.82,.25],[7.8,-2.24,.64,3.69,.56,.31],
    [8.72,-1.61,.49,1.93,.52,.28],[7.54,2.78,.71,3.87,.69,-.31],
    [6.23,4.21,.42,1.74,.55,-.46],[8.53,2.12,.46,2.14,.83,-.38]
  ],
  market:[
    [-5.48,-1.54,.45,1.68,.44,.26],[-4.85,-1.37,.36,1.04,.33,.22],
    [-4.34,-1.15,.28,1.23,.24,.37],[-4.12,-3.67,.56,1.34,.47,-.31],
    [-3.36,-3.95,.32,1.82,.34,-.25],[-5.97,-3.92,.29,.47,.17,-.27]
  ]
}

function brokenLips(chart,u,y){
  let ridge=0
  for(const scarp of chart){
    const delta=u-scarp[0]
    if(abs(delta)>scarp[2]*2.4)continue
    const dh=(y-scarp[1]-delta*scarp[5])/scarp[3]
    if(dh< -1.52||dh>.72)continue
    const side=abs(delta-dh*scarp[3]*.11)/scarp[2]
    const width=min(1.42-.273*dh,2.03+dh*.66)
    const cut=min(width-side,(.37-dh)*4.73,1.46+dh*1.67)
    const bluff=ease(cut*1.087)*(.909+.63*dh+.148*delta)
    const edge=max(0,1-abs(cut+.15)*2.44)
    ridge+=scarp[4]*(1.016*bluff-.302*edge)
  }
  return min(ridge,.94)
}
