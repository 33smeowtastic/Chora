/** Broaden the drape only when he folds down to take her hand.
 * The original clips, joint pivots and weight sums survive untouched. Each
 * split weight has an independent inverse bind, attached to its old joint.
 * At rest all four auxiliary entries are identical to their originals.
 */
import {Skeleton,MathUtils} from 'three'
import {walkingCoat} from './weave.mjs'
const {smoothstep:s}=MathUtils
const overrides=new WeakMap(),offsets=new WeakMap()
export const inset=(o,i)=>offsets.get(o)?.get(i)
export const mantleBindings=o=>overrides.get(o.skeleton)
const links=[
  ['fall','chest','pelvis'],
  ['rise','pelvis','chest'],
  ['cuff','chest','arm_-1'],
  ['link','chest','forearm_-1']
]
const joint=(sk,k)=>sk.bones.findIndex(b=>b.name==='M_·_'+k)

function palette(original,drape){
  const bones=original.bones.slice(),inverse=original.boneInverses.slice()
  const entries=links.map(([name,source,target])=>{
    const a=joint(original,source),b=joint(original,target)
    const neutral=original.boneInverses[a],current=neutral.clone()
    const bind=(target==='pelvis'?drape:original).boneInverses[b]
    inverse.push(current)
    return {name,source,bone:bones[a],target:bones[b],neutral,bind,current,
      index:bones.push(bones[a])-1}
  })
  const assembled=new Skeleton(bones,inverse)
  const state={assembled,entries,amount:0}
  overrides.set(assembled,state)
  return state
}

export function mantle(root){
  const hem=walkingCoat(root)
  const drape=root.getObjectByName('布料_L2P').skeleton
  const sources=new Map()
  root.traverse(o=>{
    if(!o.isSkinnedMesh)return
    const cloth=/_L(?:3|4D|4S|4G)$/.test(o.name)
    const hardware=/^随身_(watch|onyx|brass|eye)$/.test(o.name)
    if(!cloth&&!hardware)return
    const rig=o.skeleton
    if(!sources.has(rig))sources.set(rig,palette(rig,drape))
    const {assembled,entries}=sources.get(rig)
    const [fall,rise,cuff,link]=entries.map(e=>e.index)
    const chest=joint(rig,'chest'),pelvis=joint(rig,'pelvis')
    const g=o.geometry,p=g.attributes.position
    const ix=g.attributes.skinIndex.clone(),wt=g.attributes.skinWeight.clone()
    let recessed
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      if(y>1.54)continue
      let c=0,h=0
      for(let j=0;j<4;j++){
        const k=ix.getComponent(i,j)
        if(k===chest)c+=wt.getComponent(i,j)
        if(k===pelvis)h+=wt.getComponent(i,j)
      }
      // Keep the armhole stitching, finger joints and trouser weights.
      if(c+h<.99999)continue
      if(hardware&&x<-.218&&y>1.03&&y<1.405&&z<.1&&c>.99999){
        // The dark links and hinge follow the centre of the sleeve.
        const upper=s(y,1.18,1.33)
        // Seat the inner links at the elbow centre even during the
        // last few frames of the release. The original hardware straddled
        // the outside of the white sleeve when the chest straightened.
        if(!recessed){recessed=p.clone();offsets.set(o,new Map())}
        const inset=[.021,0,-.042*upper]
        offsets.get(o).set(i,inset)
        recessed.setXYZ(i,x+inset[0],y,z+inset[2])
        ix.setXYZW(i,cuff,link,0,0)
        wt.setXYZW(i,upper,1-upper,0,0)
      }else if(cloth||(Math.abs(x)<.105&&z>.18&&c>.99999)){
        // Broaden the waist transition behind the upper back, across
        // shell, lining, ribbons and the small hanging centre ornaments.
        const side=s(z,-.08,.13)*(hardware?s(z,.17,.22):1)
        // Spread the lamp-side fold along the outer panel. Leave the
        // fastening, pressed centre and collar on their authored supports.
        const lap=cloth?(1-side)*.8*(1-s(x,.305,.39))*
          (o.name.endsWith('_L4D')?s(x,.08,.24):s(x,.13,.215)):0
        const delta=side*(s(y,.48,1.52)-c)+lap*(s(y,.59,1.2)-c)
        if(Math.abs(delta)<1e-6)continue
        ix.setXYZW(i,chest,pelvis,delta>0?rise:fall,0)
        wt.setXYZW(i,Math.max(0,c+Math.min(0,delta)),Math.max(0,h-Math.max(0,delta)),Math.abs(delta),0)
      }
    }
    if(recessed)g.setAttribute('position',recessed)
    g.setAttribute('skinIndex',ix)
    g.setAttribute('skinWeight',wt)
    o.skeleton=assembled
  })
  function settle(cue){
    hem.settle(cue?.bend??0)
    const amount=s(cue?.bend??0,.025,.71)
    for(const state of sources.values()){
      // The garment's pelvis palette can keep changing during release.
      // Copy it even after the upper-body response has reached zero.
      state.amount=amount
      for(const {bone,target,neutral,bind,current} of state.entries){
        if(!amount){current.copy(neutral);continue}
        current.copy(bone.matrixWorld).invert().multiply(target.matrixWorld).multiply(bind)
        if(amount<1)for(let i=0;i<16;i++){
          current.elements[i]=neutral.elements[i]*(1-amount)+current.elements[i]*amount
        }
      }
    }
  }
  settle.restore=hem.restore
  return settle
}
