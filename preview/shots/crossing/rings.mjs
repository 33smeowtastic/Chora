/** The guideway for the glazed observation lift. Metres in Web world axes.
 * Everything is fixed to the two rear flanges. No camera-dependent geometry.
 * Every sweep is closed and has its own name for the Blender edit collection.
 */
const pi=Math.PI,rad=pi/180,A=Math.atan(.65),X=-45.2,Z=-23.63
const{cos,sin,sqrt,hypot}=Math
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
const world=(x,y,z)=>[X+x*cos(A)-z*sin(A),y,Z+x*sin(A)+z*cos(A)]
const polar=(a,h,r)=>world(r*cos(a),h,r*sin(a))
const samples=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i))
// Window III sits above the cabin handrail. Its housing, pivots and
// cast shadows all share this fixed height on the shaft.
export const readerHeight=29.324
const mix=(a,b,u)=>a+(b-a)*u
const smooth=x=>x*x*(3-2*x)
const material=(color,metalness,roughness,emission=0)=>({color,metalness,roughness,emission})
export const finishes={
  iron:material('#373e40',.71,.42),
  bronze:material('#935535',.79,.31),
  brass:material('#c68a4b',.81,.30),
  gold:material('#edbf79',.78,.245),
  plate:material('#164746',.54,.335),
  glass:material('#388484',.21,.265,.13),
  enamel:material('#183c45',.49,.30),
  lamp:material('#ffcb7b',.16,.27,1.54)
}
function solid(rings){
  const K=rings[0].length,N=rings.length
  const xyz=rings.flat(2),tri=[]
  if(!rings.every(r=>r.length===K)||xyz.length!==N*K*3||!xyz.every(Number.isFinite))throw Error('Loft profile')
  for(let i=1;i<N;i++)for(let j=0;j<K;j++){
    const a=(i-1)*K+j,b=(i-1)*K+(j+1)%K
    tri.push(a,a+K,b+K,a,b+K,b)
  }
  for(const end of [0,(N-1)*K]){
    const mid=xyz.length/3
    for(let t=0;t<3;t++){
      let total=0
      for(let j=0;j<K;j++)total+=xyz[3*(end+j)+t]
      xyz.push(total/K)
    }
    for(let j=0;j<K;j++){
      const a=end+j,b=end+(j+1)%K
      if(end===0)tri.push(mid,a,b)
      else tri.push(mid,b,a)
    }
  }
  let volume=0
  for(let i=0;i<tri.length;i+=3){
    const j=3*tri[i],k=3*tri[i+1],l=3*tri[i+2]
    const ax=xyz[j]-X,ay=xyz[j+1]-27,az=xyz[j+2]-Z
    const bx=xyz[k]-X,by=xyz[k+1]-27,bz=xyz[k+2]-Z
    const cx=xyz[l]-X,cy=xyz[l+1]-27,cz=xyz[l+2]-Z
    volume+=(by*cz-bz*cy)*ax+(bz*cx-bx*cz)*ay+(bx*cy-by*cx)*az
  }
  if(!Number.isFinite(volume)||Math.abs(volume)<1e-10)throw Error('Collapsed sweep')
  if(volume<0)for(let i=0;i<tri.length;i+=3)[tri[i],tri[i+1]]=[tri[i+1],tri[i]]
  return {xyz,tri}
}
// Rounded rectangle in the local normal plane. Extra bevel cuts retain
// the silhouette of bearing surfaces, even under an oblique view.
function rim(front,back,low,high,b){
  b=Math.min(b,(back-front)*.42,(high-low)*.42)
  const c=b*.293
  return [[front,low+b],[front,high-b],[front+c,high-c],[front+b,high],
    [back-b,high],[back-c,high-c],[back,high-b],[back,low+b],
    [back-c,low+c],[back-b,low],[front+b,low],[front+c,low+c]]
}
const value=(v,u)=>typeof v==='number'?v:v(u)
export function build({reader=true}={}){
  const edition='h'
  const parts=[]
  let group='Casing'
  const put=(name,finish,loops)=>{
    if(!finishes[finish])throw Error(finish)
    if(parts.some(p=>p.name===name&&p.group===group))throw Error(group+' / '+name)
    parts.push({name,finish,group,...solid(loops)})
  }
  const full=144*rad
  const arc=(name,finish,a,b,front,back,bottom,top,bevel=.012,n=Math.ceil(Math.abs(b-a)*32))=>
    put(name,finish,samples(Math.max(2,n),u=>rim(value(front,u),value(back,u),value(bottom,u),value(top,u),bevel).map(([r,h])=>polar(mix(a,b,u),h,r))))
  const band=(name,finish,r,R,y,Y,e)=>arc(name,finish,-full,full,r,R,y,Y,e)
  // A round casting follows a centreline drawn on the cylindrical jacket.
  // The local profile stays perpendicular to the path in the unrolled sheet.
  const draw=(name,finish,path,width,depth=width,K=8)=>{
    put(name,finish,path.map(([a,h,r],i)=>{
      const prev=path[Math.max(i-1,0)],next=path[Math.min(i+1,path.length-1)]
      const dx=(next[0]-prev[0])*r,dy=next[1]-prev[1],mag=hypot(dx,dy)
      const w=value(width,i/(path.length-1)),d=value(depth,i/(path.length-1))
      return Array.from({length:K},(_,j)=>{
        const b=2*pi*j/K
        return polar(a-sin(b)*w*dy/mag/r,h+sin(b)*w*dx/mag,r+cos(b)*d)
      })
    }))
  }
  const rail=(name,finish,Y,r,w,n=180)=>draw(name,finish,samples(n,u=>[mix(-full,full,u),Y,r]),w)
  const stud=(name,finish,a,h,r,w,d)=>{
    const lens=w>=.086
    const edge=lens&&finish==='lamp'?[[.94,.012],[1,.185],[.955,.382],[.825,.61],[.638,.804],[.424,.931],[.26,.976],[.09,1]]:
      lens?[[.856,.025],[.983,.19],[1,.30],[1,.64],[.97,.756],[.917,.84],[.81,.94],[.72,1]]:[[.81,.025],[1,.32],[.95,.76],[.69,1]]
    const cuts=lens?36:9
    put(name,finish,edge.map(([k,t])=>
      samples(cuts,u=>polar(a+k*cos(2*pi*u)*w/r,h+k*sin(2*pi*u)*w,r-t*d)).slice(0,cuts)))
  }
  const beam=(name,finish,x0,x1,z,y,w,h)=>put(name,finish,[x0,x1].map(x=>rim(z-w,z+w,y-h,y+h,.006).map(([l,H])=>world(x,H,l))))
  // Low pressure ring. The round lenses, rolled lips and rail shoes
  // keep their actual dimensions. The copperwork runs around the shaft.
  {
    const lo=27.90,hi=30.66
    const cy=(lo+hi)/2,step=2*full/5,hh=(hi-lo)*.5
    const top=hi-.041,bottom=lo+.041
    const riser=hh-.2
    group='Casing'
    band('Lock drum','iron',2.25,2.422,lo+.096,hi-.096,.025)
    band('Liner','plate',2.219,2.263,lo+.104,hi-.104,.009)
    for(const direction of [-1,1]){
      const y=cy+direction*riser,side=direction<0?'Lower':'Upper'
      band(side+' collar','iron',2.173,2.595,y-.143,y+.143,.025)
      band(side+' bronze','bronze',2.157,2.626,y-.082,y+.082,.018)
      band(side+' skirt','bronze',2.21,2.532,y+direction*.13-.07,y+direction*.13+.07,.016)
      for(const sign of [-1,1]){
        rail(side+' bead '+sign,'brass',y+.071*sign,2.163,.0135)
        rail(side+' outside hem '+sign,'brass',y+.087*sign,2.615,.016)
      }
      rail(side+' rail','gold',y-direction*.16,2.211,.0095)
      rail(side+' groove','bronze',y-direction*.188,2.425,.022)
    }
    for(const side of [-1,1]){
      group=side<0?'Rear port':'Rear starboard'
      const edge=side*(full-.044)
      arc('Cheek','iron',edge-.044,edge+.044,2.211,2.711,lo+.11,hi-.11,.025)
      for(const [i,y]of [bottom+.145,cy,top-.145].entries()){
        beam('Seat '+i,'iron',-2.4425,-2.06,side*1.65,y,.031,.084)
        beam('Gusset '+i,'bronze',-2.314,-2.036,side*1.65,y,.065,.043)
        beam('Bearing '+i,'iron',-2.235,-1.803,side*1.567,y,.12,.113)
      }
    }
    for(let i=0;i<=5;i++){
      group='Pier '+(i+1)
      const a=mix(-full+.038,full-.038,i/5)
      arc('Tie','iron',a-.035,a+.035,2.195,2.538,lo+.122,hi-.122,.018,5)
      arc('Brass rub','bronze',a-.018,a+.018,2.176,2.208,lo+.17,hi-.17,.011,4)
      arc('Batten','bronze',a-.022,a+.022,2.514,2.581,lo+.196,hi-.196,.017,4)
      for(let j=-1;j<=1;j++){
        const h=cy+j*(hh-.458)
        stud('Inside pin '+j,'brass',a,h,2.189,.032,.028)
        stud('Back brace '+j,'brass',a,h,2.565,.038,-.038)
      }
    }
    const V=.679,U=.391
    for(let i=0;i<5;i++){
      group='Basin '+(i+1)
      const a=-full+i*step,b=a+step,c=(a+b)*.5
      const instrument=reader&&i===2
      const bulge=u=>Math.max(.004,Math.sqrt(Math.max(0,1-(2*u-1)**2)))
      const centre=instrument?readerHeight:cy
      // A round-backed oval, rolled from copper sheet and crimped at
      // its two joints. The glass sits inside an opaque enamel backing.
      for(const [j,fin,R,F,w,h,off] of [[0,'enamel',2.205,2.24,U+.022,V+.044,.036],
                                           [1,'glass',2.19,2.225,U,V,.015]]){
        arc('Recess '+j,fin,c-w,c+w,R,F,u=>centre-h*bulge(u)-off,u=>centre+h*bulge(u)+off,.006,66)
      }
      for(const dir of [-1,1]){
        const arcHalf=(angle,height,r)=>samples(64,t=>[c+angle*cos(t*pi),centre+dir*height*sin(t*pi),r])
        draw('Ovolo '+dir,'bronze',arcHalf(U+.017,V+.042,2.195),.036,.033)
        draw('Inner roll '+dir,'gold',arcHalf(U,V+.001,2.184),.011)
        draw('Outer return '+dir,'brass',arcHalf(U+.034,V+.107,2.21),.009,.014)
        const end=c+dir*.401
        arc('Splice '+dir,'bronze',end-.039,end+.039,2.158,2.246,centre-.116,centre+.116,.016,6)
        stud('Key '+dir,'brass',end,centre,2.177,.058,.027)
        stud('Peg '+dir,'iron',end,centre,2.164,.027,.02)
        if(instrument){
          // Seat each terminal inside the rear bronze shoulder, clear of
          // the illuminated channel. Keep the original cast shadow path.
          for(const k of [-1,1]){
            draw('Bridge '+dir+' '+k,'bronze',samples(26,t=>[
              c+dir*(.389-.208*t*.88),centre+k*(.036+.223*smooth(t*.88)),2.182-.026*smooth(t)
            ]),t=>.014+.008*sin(pi*t),.014,10)
            draw('Bridge wire '+dir+' '+k,'gold',samples(26,t=>[
              c+dir*(.379-.173*t*.88),centre+k*(.018+.149*smooth(t*.88)),2.179-.024*smooth(t)
            ]),.0065,.0075)
          }
          draw('Flute '+dir,'brass',samples(12,t=>[c+dir*(.379-.14*t),centre,2.18-.014*t]),.012)
        }else for(const k of [-1,1]){
          const curl=samples(29,t=>[c+dir*(.028+.351*t),centre+k*V*.652*Math.pow(Math.max(0,sin(pi*t)),1.27),2.185])
          draw('Vane '+dir+' '+k,'bronze',curl,.017,.017)
          draw('Ray '+dir+' '+k,'brass',samples(24,t=>[c+dir*(.04+.296*t),centre+k*V*(.224+.04*sin(pi*t))*(1.-t),2.19]),.008)
        }
        if(!instrument)draw('Stamen '+dir,'gold',[[c+dir*.054,centre,2.185],[c+dir*.374,centre,2.185]],.011)
        for(const j of [-1,1]){
          const y=cy+j*riser
          for(let k=1;k<5;k++){
            stud('Nail '+dir+' '+j+' '+k,'brass',c+dir*.109*k,y,2.171,.0195,.022)
            stud('Nut '+dir+' '+j+' '+k,'brass',c+dir*.109*k,y,2.611,.032,-.042)
          }
        }
        draw('Back gusset '+dir,'bronze',samples(28,t=>[c+dir*(.095+.233*sin(pi*t)),mix(lo+.23,hi-.23,t),2.455]),.042,.062)
        for(const j of [-1,1])stud('Bolt '+dir+' '+j,'brass',c+dir*.335,cy+j*.085,2.477,.042,-.054)
      }
      if(!instrument){
        stud('Locket','iron',c,cy,2.206,.173,.037)
        stud('Throat','gold',c,cy,2.181,.143,.024)
        stud('Glow','lamp',c,cy,2.166,.094,.024)
      }
      arc('Spine','bronze',c-.03,c+.03,2.407,2.484,lo+.228,hi-.228,.018,6)
      stud('Cup','bronze',c,cy,2.398,.364,-.141)
      stud('Cap plate','plate',c,cy,2.487,.312,-.099)
      stud('Keyway','brass',c,cy,2.568,.099,-.068)
      for(let k=0;k<8;k++){
        const t=2*pi*k/8
        stud('Cover nut '+k,'brass',c+.091*cos(t),cy+.227*sin(t),2.55,.033,-.057)
      }
    }
    return {edition,origin:[X,0,Z],rotation:A,finishes,parts}
  }
}
