// The two side openings are now working, non-interactive windows.
// Keep the folding shutters and a clear view into the mechanism. Close the
// traversable floor with real joinery behind the existing jambs, not a decal.
import {p,X,Y,Z,cast,group} from './metal.mjs'
export function bays(world,root){
  const row=group(root,'弦廊 · 临轨双窗')
  for(const [y,span] of [[48.44,1.766],[52.41,1.896]]){
    const at=p(-14.924,y,2.75)
    const c=cast(world,row,'弦廊 · '+(y<50?'南窗':'北窗')+' · 低墙、隔栅、铜包沿',at,true,8,11)
    const low=(x,s,z,w,h,r,key,b=.006)=>c.block(p(x,s,z),Y,Z,w,h,r,key,b)
    low(0,0,.408,span,.797,.086,'oak',.009)
    low(.014,0,.079,span+.036,.118,.143,'rim',.012)
    low(.026,0,.841,span+.055,.098,.192,'oak',.017)
    low(.033,0,.887,span+.063,.037,.2,'satin',.007)
    for(const hand of [-1,1]){
      const m=hand*(span/4)
      for(const face of [-1,1]){
        low(face*.047,m,.455,span*.5-.153,.524,.024,'rim',.004)
        low(face*.062,m,.455,span*.5-.201,.473,.021,'marine',.005)
        for(let i=-3;i<=3;i++)low(face*.076,m,.45+i*.048,span*.5-.293,.018,.028,'iron',.004)
        for(const u of [-1,1])for(const h of [.229,.684])
          c.turn(p(face*.065,m+u*(span*.25-.119),h),X.clone().multiplyScalar(face),[[0,.014],[.012,.013],[.017,.007]],'bronze',7)
      }
      low(0,hand*(span*.5-.028),.456,.081,.757,.141,'oak')
    }
    low(0,0,.455,.062,.747,.139,'oak')
    // The upper light is a separate, narrow transom. Its uprights keep the
    // centre clear of the real pendulum seen through the south window.
    low(-.016,0,2.18,span+.056,.068,.113,'oak')
    for(const h of [-1,1]){
      const u=h*(span/2-.205)
      low(-.016,u,1.541,.03,1.298,.034,'bronze')
      c.tube([p(-.016,u,.891),p(-.016,u,.982),p(-.016,h*(span*.5-.03),1.121)],.015,'satin',7)
    }
    c.emit()
  }
}
