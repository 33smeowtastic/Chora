// The red gambrel in front of no. 20 and the pale gable in the adjacent
// block frame the furnace from the vat. Distances fit the retained solid
// houses, including the 73 mm upper-storey cantilever. No billboard layer.
import {Z,p,at,on,cast,group} from '../street/metal.mjs'
import {pin,beam,rosette} from '../works/bench.mjs'
import {panel} from './joinery.mjs'

const sirocco=[35.134198,-.149739,-.875863,.482560,1.747221,1.178339]
const rows=[
 // shell, base and storey height, then [wall, centre, sill, half-width,
 // opening height, reveal, colour cycle]. Offsets measured from that wall.
 [0,2.040,2.900864,[
    [0,0,5.82186,.5755,1.4885,.388,0],
    [1,0,5.82186,.4213,1.3931,.250,2],
    [2,0,5.82186,.5756,1.4024,.250,3],
    [3,0,5.71064,.4934,1.7511,.250,1],
 ]],
 [2,2.040,2.907959,[
    [0,0,5.66763,.689,1.8083,.250,0],
    [1,0,5.74798,.4455,1.7279,.182,1],
    [2,0,5.82896,.689,1.4085,.182,2],
    [3,0,5.69054,.4893,1.7854,.182,0],
 ]],
 [19,3.450,2.786216,[
    [0,-.87361,7.11722,.4912,1.4726,.388,1],
    [0, .87361,7.10127,.4912,1.5410,.388,0],
    [1,0,7.11722,.689,1.3567,.250,3],
    [2,-.87361,7.01362,.4547,1.6288,.250,2],
    [2, .87361,7.04921,.4547,1.5932,.250,3],
    [3,0,7.11722,.6313,1.5183,.250,0],
 ]],
]

function rebate(c,o,u,r,h,depth,colour,arch){
  const t=Z.clone().cross(u)
  const {q,arc,slab}=panel(c,o,t,Z)
  const spring=arch?h-r:h
  // Keep the pre-existing window glass, sash and the active rooms of
  // the eastern wing. Frosted glass belongs behind the room's glazing.
  if(!arch){
    const source=['amberFlint','teaLight','saltGlass','reflectedSky'][colour]
    const half=depth-.059
    const columns=r<=.425?2:3,step=2*r/columns
    slab(0,h*.5,-depth+.01,r*2,h,.025,'umber')
    for(let j=0;j<columns;j++){
      // Individual infills behind the original clear panes. The setback
      // allows shelves and bottles to cast their silhouettes on the light.
      const a=step*(j-(columns-1)/2)
      slab(a,h*.472,-half,step-.011,h*.94,.039,source)
      slab(a,h*.944,-half+.031,step-.018,h*.107,.036,colour===2?'wellGlass':'parchment')
      if(j)slab(a-step*.5,h*.5,-half+.041,.023,h,.059,'umber')
    }
    const radius=.5*r,centre=h-.013
    slab(0,centre+.13,.016,r*2+.254,.172,.069,'petrol',.011)
    slab(0,centre+.202,.091,r*2+.313,.048,.185,'satin',.008)
    for(const s of [-1,1])slab(s*radius,centre+.119,.062,r*.842,.021,.023,'beatenGold')
    if(colour<3){
      const shelf=depth*.54
      slab(0,h*.263,-shelf,2*r,.036,Math.min(.115,depth*.43),'oak')
      for(const [j,x] of [-.706,-.344,.572].entries()){
        const rad=Math.min(.054,r*.12)
        c.turn(q(x*r,h*.263+.018,-shelf),Z,[[0,rad],[.088+.046*j,rad],
          [.116+.046*j,.022,'satin'],[.167+.046*j,.022]],j===0?'umber':'petrol',7)
      }
    }
  }else{
    arc(0,spring,.074,r+.025,r+.094,.108,0,Math.PI,15,'beatenGold')
    arc(0,spring,.115,r-.002,r+.024,.048,0,Math.PI,15,'petrol')
    slab(0,spring,.087,r*2+.153,.056,.079,'rimGold')
    pin(c,q(0,h+.056,.14),u,.066,'teaLight')
  }
  // Rebated stone heads, narrow strip in polished brass, and turned feet.
  for(const s of [-1,1]){
    const x=s*(r+.061)
    slab(x,spring*.5,.073,.062,spring+.04,.089,'umber')
    slab(x,spring*.5,.121,.027,spring,.019,'beatenGold')
    slab(x,.084,.104,.104,.154,.118,'satin',.005)
    pin(c,q(x,.084,.169),u,.022)
  }
  slab(0,-.067,.216,2*r+.271,.071,.063,'beatenGold')
  slab(0,-.137,.087,2*r+.184,.093,.193,'petrol')
}

function sill(c,o,u,width,level,teal){
  const t=Z.clone().cross(u),{q,slab}=panel(c,o,t,Z)
  // Boxed return around the floor structure with a projecting copper drip.
  slab(0,level-.016,.083,width+.019,.213,.139,'umber',.009)
  slab(0,level+.009,.163,width+.023,.189,.041,teal?'reflectedSky':'claret')
  for(const s of [-1,1]){
    slab(0,level+.125*s,.132,width+.092,.037,.223,'beatenGold')
    const x=s*(width*.5-.157)
    slab(x,level-.119,.142,.118,.419,.146,'blackwood',.01)
    slab(x,level-.226,.197,.156,.047,.075,'beatenGold')
    pin(c,q(x,level,.225),u,.049,'rimGold')
    beam(c,q(x,level-.447,0),q(x,level-.096,.18),t,.082,.079,'satin',.009)
  }
  for(const x of [-.22,.22])pin(c,q(x*width,level,.19),u,.033,'beatenGold')
}

function roofDial(c,o,u,r,bright){
  // The pierced, original timber roundel stays in place. This brass
  // inner collar seats just ahead of it and forms a small night-light.
  const light=bright?'amberFlint':'teaLight'
  c.turn(o,u,[[.222,r*.89,'satin'],[.24,r*.993,'beatenGold'],[.271,r*.993,'brass'],
    [.278,r*.839,'petrol'],[.271,r*.78,light],[.276,r*.724]],light,24)
  const centre=at(o,u,.286)
  rosette(c,centre,u,r*.66,'wenge',8,Math.PI/4)
  pin(c,at(centre,u,.012),u,.031,'sunline')
  const t=Z.clone().cross(u)
  for(const s of [-1,1]){
    const a=at(o,t,s*r*1.11),b=at(a,t,s*r*1.627)
    const q=at(at(b,Z,-r*.937),u,.031)
    c.tube([at(a,u,.093),at(at(a,t,s*r*.726),u,.071),q],.019,'beatenGold',7)
    pin(c,q,u,.045,'satin')
  }
}

function shades(c,o,u,w,colour){
  // The northern side of the larger house has an independent, folded
  // canopy. Its rolls and tie arms meet the old sill, above the doorway.
  const t=Z.clone().cross(u)
  const {slab,q}=panel(c,o,t,Z)
  const tilt=.31,axis=on(u,Z,-tilt)
  const width=w*2
  slab(0,0,.079,width,.114,.165,'wenge',.011)
  for(let i=0;i<7;i++){
    const x=(i-3)*width/7
    const tone=i%2?colour:'vellum'
    // A shallow stitched lap between each enamelled strip. No shared
    // faces, coincident folds or open light seams along the scallops.
    const lap=i%2?.003:0
    c.block(q(x,-.092+lap,.303),t,axis,width/7+.006,.592,.064,tone,.008)
    c.block(q(x,-.22,.572+lap),t,Z,width/7+.006,.144,.034,tone,.008)
  }
  for(const s of [-1,1]){
    const x=w*.861*s
    beam(c,q(x,-.418,0),q(x,-.182,.522),t,.057,.047,'bronze')
    pin(c,q(x,-.356,.114),t,.043,'rimGold')
  }
  c.tube([q(-w-.03,-.154,.593),q(w+.03,-.154,.593)],.025,'beatenGold',8)
}

export function fitWard(world,parent,sites){
  const root=group(parent,'炉区 · 望火街窗')
  for(const [id,base,h,bays] of rows){
    const [x,y,a,b,w,d]=id===19?sirocco:sites[id]
    const title=id===19?'十九号 · 过街山墙':id===2?'二十号 · 东檐拱窗':'二十号 · 西檐灯室'
    const c=cast(world,root,title,p(x,y,base),true,21,21)
    const v=p(a,b).normalize(),t=Z.clone().cross(v)
    const normals=[v,t,v.clone().negate(),t.clone().negate()]
    const wall=(face,z,side=0)=>{
      const u=normals[face]
      return at(at(p(0,0,z),u,face%2?w:d+.073),Z.clone().cross(u),side)
    }
    for(const [f,l,s,r,H,depth,key] of bays)
      rebate(c,wall(f,s-base,l),normals[f],r,H,depth,key,id===2)
    for(let f=0;f<4;f++)
      sill(c,wall(f,0),normals[f],2*(f%2?d+.073:w),h,id!==2)
    if(id!==2){
      roofDial(c,wall(0,2*h+(id===19?1.082:.68)),v,id===19?.263:.226,id===0)
      if(id===19){
        shades(c,wall(3,h-.13),normals[3],.947,'claret')
        shades(c,wall(0,h-.16,-.822),v,.779,'petrol')
      }
    }
    c.emit()
  }
  // A separate editable casting, never fold it into close/works.json.gz.
  root.traverse(o=>{o.userData.nativeSource=true})
  return root
}
