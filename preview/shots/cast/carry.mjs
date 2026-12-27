/** A forward hold on the open shop pavement. Angles are in the native
 * character frame. Preserve hand-to-staff binding, all link lengths and
 * the small sway of the original authored clip. */
import {Quaternion,Vector3,MathUtils} from 'three'

const X=new Vector3(1,0,0),Y=new Vector3(0,1,0),Z=new Vector3(0,0,1)
const axis=(v,a)=>new Quaternion().setFromAxisAngle(v,a)
const {smoothstep:s}=MathUtils

export function lanternJoints(find){
  const parts={rightArm:find('arm_1'),rightElbow:find('forearm_1'),rightPalm:find('hand_1')}
  for(let i=1;i<=6;i++)parts['bell'+i]=find('bell'+i)
  return parts
}

export function carry(body,v,shot,{rot,put}){
  if(v.at==null||v.hide||shot.onLift)return
  const stage=s(v.at,14.55,18.94)-s(v.at,53.2,59.4)
  if(!stage)return
  const cue=shot.prelude
  const greet=cue?cue.w*(s(cue.t,0,.62)-s(cue.t,6.1,6.78)):0
  const a=stage*(1-greet)
  if(!a)return
  // Lead with the shoulder. Turn the forearm inward, dropping the elbow's
  // forward end enough to clear the loose cuff. The staff stays a child of
  // the palm. Its lower tip passes outside the walking coat and both boots.
  // Beyond the workshop sill his companion moves away from the curb.
  // Carry the light a little farther ahead along the outward bend.
  const reach=a*(s(v.at,36.49,37.85)-s(v.at,48.54,52.16))
  const upper=axis(Y,.12*reach).multiply(axis(X,.59*a+.21*reach)).multiply(rot(body.rightArm))
  const lower=axis(X,-.24*a-.15*reach).multiply(axis(Y,.32*a+.32*reach)).multiply(rot(body.rightElbow))
  const wrist=axis(X,-.309*a-.171*reach).multiply(axis(Y,.236*a+.214*reach)).multiply(axis(Z,.158*a+.182*reach))
  const hand=wrist.clone().multiply(rot(body.rightPalm))
  put(body.rightArm,null,upper)
  put(body.rightElbow,null,lower)
  put(body.rightPalm,null,hand)
}
