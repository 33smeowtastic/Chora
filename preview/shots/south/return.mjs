import {at,cast,p,X,Y,Z} from '../street/metal.mjs'

// Shoe coordinates from the exposed ends of three separate sleepers.
// The main brass-and-ceramic run reuses the real 172 mm collector pipe.
// Only the end union and its return brackets add geometry to the deck.
const tangent=54+5*Math.PI/2
export const sockets=[[12.734,-8.73604],[13.510,-8.78153],[14.286,-8.76668]]
export const seat=(s,x,d)=>p(x,tangent-s,16.25+d)
export function turnback(world,root){
  const origin=p(-8.592,tangent-13.51,16.49)
  const c=cast(world,root,'倒悬 · 珐琅管末端与回折套箍',origin,true)
  for(const [s,x] of sockets){
    const y=13.51-s,bolt=seat(s,x-.012,.069).sub(origin)
    const elbow=p(0,y,-.171)
    c.turn(bolt,X,[[0,.037],[.032,.037,'bronze'],[.043,.049],[.079,.049],
      [-8.56-x,.043]],'iron',8)
    c.turn(elbow,X,[[-.021,.057],[.036,.057,'brass'],[.048,.045,'ink'],
      [.052,.027,'brass'],[.056,.019]],'bronze',10)
    c.block(at(elbow,Z,.05),X,Y,.061,.049,.096,'marine',.009)
    c.turn(p(0,y),Y,[[-.052,.091],[-.039,.099,'brass'],[-.021,.099,'marine'],
      [.022,.099,'brass'],[.039,.099,'bronze'],[.052,.091,'iron'],
      [.05,.082],[-.05,.082]],'bronze',12,true)
  }
  c.turn(p(0,-1.198),Y,[[-.062,.021],[-.057,.052,'brass'],[-.04,.071],
    [-.026,.094,'ink'],[.008,.097,'brass'],[.063,.097],[.077,.087]],'bronze',12)
  c.emit()
}
