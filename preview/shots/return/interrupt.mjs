import {waking} from './reprise.mjs'

// Tear the current live image only. A stored second costume would expose
// the wrong hand and weapon on one side of the lettering change.
const torn=[.89,.61,.27,.57,.36,.21,.42,.31,.12,.04]
export function interruption(stage){
 if(!stage?.flash)return null
 const t=Math.floor(stage.n-waking+1e-8)-stage.onset
 if(t<0||t>=torn.length)return null
 return {t,level:Math.max(stage.fault,torn[t]),
  red:stage.flash===1?.72*Math.sin(Math.PI*(t+1)/9):0}
}
export const interferenceGLSL=`
 uniform vec4 tear;
 float dropout(float row,float salt){
   vec2 q=fract(vec2(row,salt)*vec2(.1031,.11369));
   q+=dot(q,q.yx+19.19);
   return fract((q.x+q.y)*q.x);
 }
 vec3 interference(vec3 exposed){
   float level=tear.x;
   if(level<.001)return exposed;
   float seed=tear.y;
   float line=floor(coord.y*720.);
   float band=floor((line+mod(7.*seed,17.))/17.);
   float r=dropout(band,seed);
   float stripe=dropout(floor(line*.494),seed+.7);
   float skip=step(.62,r);
   float seam=step(.89,stripe)*step(.36,dropout(floor(coord.x*7.),seed+band));
   float roll=1.-smoothstep(1.,4.,abs(line-95.-mod(seed*43.,572.)));
   float torn=clamp(skip+seam+roll,0.,1.);
   float slide=((r-.47)*.141*skip+(stripe-.54)*.066*seam+.021*roll)*level;
   vec2 off=vec2(clamp(coord.x+slide,.002,.998),coord.y);
   if(torn>.0){
     vec2 shift=vec2(stride.x*(.41+4.1*level),.0);
     vec3 c=texture2D(plate,off).rgb;
     c.r=texture2D(plate,off+shift).r;
     c.b=texture2D(plate,off-shift).b;
     exposed=mix(exposed,c,min(.94,level*torn*1.16));
   }
   if(tear.w>.0){
     float l=dot(exposed,vec3(.299,.587,.114));
     vec3 stain=vec3(1.46*l+.06,.115*l,.078*l);
     exposed=mix(exposed,stain,tear.w*(.85+.15*stripe));
   }
   float scan=mod(line,4.)<1.?1.:0.;
   float response=(.89+.24*stripe)-.146*scan-.13*skip;
   float tick=(dropout(floor(coord.x*84.),line-seed)-.53)*seam*.33;
   return clamp(exposed*mix(1.,response,level)+level*(tick+roll*.068),0.,1.);
 }`
