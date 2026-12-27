import {Vector4} from 'three'

// Soft light through the side windows and a narrow bronze rail reflected
// in the polished parts. Evaluate the cards in the travelling camera frame
// so that the opposite practical stays off the lens during the wall roll.
// Unlike a global exposure change, their width responds to roughness and
// their colour is carried by the stamped metal / dyed fibre underneath.
const cards = /* glsl */`
  {
    vec3 eyeRay=normalize(vViewPosition);
    vec3 bounced=reflect(-eyeRay,normal);
    float grazing=1.-clamp(dot(normal,eyeRay),0.,1.);
    float fur=choraResponse.x;
    float garment=choraResponse.y;
    float faceWeight=choraResponse.z;
    float polish=clamp(1.-roughnessFactor,0.,1.);
    float metalMask=clamp(metalnessFactor,0.,1.);
    float reverseLight=smoothstep(.12,.92,gravity);
    float lantern=clamp(.4*hearthLight+.35*fire+.47*room+.41*dome,0.,1.);
    vec3 windowLight=mix(vec3(1.,.618,.318),vec3(.67,.835,1.),reverseLight);
    vec3 stripLight=mix(vec3(.56,.787,1.),vec3(1.,.173,.077),reverseLight);
    windowLight=mix(windowLight,vec3(1.,.493,.221),lantern*.36);
    float value=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b));
    float shadowCloth=1.-smoothstep(.098,.56,value);
    vec3 pigment=sqrt(max(diffuseColor.rgb,vec3(.0001)));
    // At the ramp the wide view and the overhead slot coincide. Preserve
    // the actual dye in the broad bounce and reserve white for the rim.
    // World position is shared by free look, the rail and the wall roll.
    float arcade=smoothstep(38.8,44.26,-coatP.z)*(1.-smoothstep(59.48,61.3,-coatP.z))
                 *(1.-smoothstep(1.57,4.11,abs(coatP.x+10.)))
                 *(1.-smoothstep(13.32,16.52,coatP.y));
    float dye=arcade*(1.-.88*metalMask)*(1.-.71*faceWeight);
    float occlude=.66+.34*self;
    float key=clamp(dot(normal,vec3(-.803,.547,-.234)),0.,1.);
    float edge=clamp(dot(normal,vec3(.951,.288,-.111)),0.,1.);
    float skylight=clamp(.37+.57*normal.y-.25*normal.x,.0,1.);
    // The dark local colour stays intact in the recesses of the fur
    // and between the overlapping panels of the coat.
    vec3 side=mix(vec3(.546,.655,.798),vec3(.412,.516,.676),reverseLight);
    vec3 scatter=side*(.029+.084*skylight)+windowLight*(.094*key+.117*key*key)
                  +stripLight*(.061*edge*edge);
    outgoingLight+=pigment*scatter*occlude*(.53+.47*shadowCloth)
                  *(.67+.31*metalMask+.27*fur+.095*garment);
    outgoingLight+=diffuseColor.rgb*(.056+.109*faceWeight+.118*garment)
                  *(.6+.4*skylight)*mix(vec3(1.,.824,.703),side,reverseLight*.78);
    float feather=.042+.18*(1.-polish);
    float glass=smoothstep(.88-feather,.995,dot(bounced,vec3(-.859,.443,-.253)));
    float glint=smoothstep(.935-feather,.999,dot(bounced,vec3(.932,.232,.278)));
    float lintel=smoothstep(.933-feather,1.,dot(bounced,vec3(.068,.891,-.449)));
    vec3 highlights=windowLight*(glass+.42*lintel)+stripLight*(glint*.56);
    vec3 conductor=mix(vec3(.046),pigment,metalMask);
    outgoingLight+=highlights*conductor*occlude*(.136+.925*polish*polish+.326*metalMask);
    float nap=grazing*(.46+.54*grazing);
    float fuzz=.13+.107*fur+.039*garment+.143*metalMask;
    vec3 rim=windowLight*key*key+stripLight*edge*edge*.58;
    outgoingLight+=rim*nap*fuzz*(.62+.38*shadowCloth)*occlude*(1.-.53*dye*(1.-nap*nap));
    // Narrow reflected edge on unlit pile and the dark fold of the coat.
    // Do not wash a face, a hard fitting or the white front with a fill.
    float yarn=max(fur,garment*.74)*(1.-faceWeight)*(1.-metalMask);
    float lowLight=1.-smoothstep(.096,.34,dot(outgoingLight,vec3(.237,.682,.081)));
    float catchLight=yarn*lowLight*nap*nap*occlude*shadowCloth;
    outgoingLight+=catchLight*(.013+.033*lantern+.024*reverseLight)*rim;
    // The short silhouette disappears into the dark sleepers during the
    // roll. Pick up the underside of the water along fur and velvet only.
    float lining=reverseLight*(fur+.69*garment)*shadowCloth;
    outgoingLight+=lining*occlude*(windowLight*key*(.034+.121*nap)
                  +stripLight*edge*(.016+.054*nap)+pigment*.043*skylight);
    // The soffit is backlit in a long shot. Keep the light narrow at
    // street height and let the bright window read along the seam of the
    // cloak even when a character is down to a handful of pixels.
    float spanLight=smoothstep(6.7,14.92,length(vViewPosition));
    float shafts=smoothstep(42.,55.,-coatP.z);
    // Catch a sliver of the lake through the first gap in the shaft.
    // Concentrate it on the outside of the ears, or the bevel of a plate.
    float underArc=smoothstep(51.6,54.9,-coatP.z)*(1.-smoothstep(6.5,10.8,coatP.y))
                  *smoothstep(7.45,9.1,-coatP.x)*(1.-smoothstep(11.2,12.5,-coatP.x));
    float graze=fur*(.007+.039*nap+.168*nap*nap)+choraResponse.w*(.228+.129*metalMask)*nap*nap;
    outgoingLight+=underArc*occlude*graze*vec3(.359,.761,1.)*(.48+.52*skylight)*(1.-.71*dye);
    float crossing=smoothstep(9.26,13.5,coatP.y)*smoothstep(31.,43.,-coatP.z);
    float quay=smoothstep(18.2,22.5,coatP.x)*(1.-smoothstep(1.27,4.8,coatP.y));
    float rimMask=max(shafts,max(crossing,quay*.793));
    float deep=max(spanLight*.61,rimMask)*(.464+.536*shadowCloth)*occlude;
    deep*=1.-(.172*reverseLight+.332*shafts)*(1.-spanLight);
    // The final span faces open water. Separate the soft rim of each
    // ear and the tail from the second, polished handrail behind them.
    float sluice=smoothstep(7.,10.1,length(vViewPosition))*smoothstep(9.,12.,coatP.x)
                   *(1.-smoothstep(15.,18.1,coatP.x))
                   *smoothstep(6.,11.,-coatP.z)*(1.-smoothstep(17.,22.,-coatP.z));
    vec3 blueEdge=vec3(.603,.874,1.)*(.024+.134*nap)*(.53+.47*skylight);
    outgoingLight+=sluice*fur*occlude*blueEdge;
    vec3 hem=mix(vec3(.879,.895,1.),vec3(.542,.786,.994),reverseLight);
    vec3 warm=mix(vec3(1.,.495,.193),vec3(1.,.278,.169),reverseLight);
    vec3 spill=hem*key+warm*edge*.811;
    // Let the graphite plates read as one dark shape against the silver
    // water. Preserve the glancing edge and the close-range material.
    float openSpan=smoothstep(5.8,10.6,coatP.x)*smoothstep(37.,41.,-coatP.z);
    float broad=1.-(.533+.247*openSpan)*choraResponse.w*spanLight;
    deep*=1.-.588*spanLight*choraResponse.w;
    float wallWash=(1.-smoothstep(-57.,-52.,coatP.z))*smoothstep(-14.,-10.82,coatP.x);
    // Side windows diffuse the skylight at the lip of the orrery room.
    // In a two-shot the whole plate catches it. Conserve the dyed colour
    // between flutes, with the narrow edges picked out by the room light.
    float sill=smoothstep(-61.,-58.41,coatP.z)*(1.-smoothstep(7.1,11.92,coatP.y));
    float vault=smoothstep(9.1,12.85,coatP.y)*smoothstep(-61.12,-58.94,coatP.z);
    float trimLight=wallWash*max(sill,vault);
    float cut=trimLight*(.53+.47*shadowCloth);
    deep*=1.-.65*cut;
    wallWash*=1.-(.78+.11*vault)*cut;
    wallWash*=1.-dye*(.905-.31*nap*nap);
    deep*=1.-dye*(.884-.24*nap*nap);
    outgoingLight*=1.-.288*cut;
    outgoingLight+=diffuseColor.rgb*cut*vec3(.192,.141,.111)*(.27+.73*skylight);
    outgoingLight+=diffuseColor.rgb*vec3(1.,.773,.512)*dye*occlude*
                   (.146+.342*room)*(.47+.47*skylight+.28*key);
    float gild=smoothstep(-8.53,-4.24,coatP.z)*(1.-smoothstep(8.,13.,length(coatP.xz)));
    float latern=smoothstep(-14.,-7.,coatP.z)*(1.-smoothstep(-6.,-3.,coatP.z));
    vec3 shaft=mix(vec3(1.,.663,.314),vec3(.757,.897,.987),reverseLight);
    outgoingLight+=wallWash*occlude*(shaft*(.038+.436*nap)*(.223+.633*skylight+.796*edge)+
                    vec3(.481,.168,.046)*(.081+key*.22)*(.44+pigment));
    // Beyond the portico the awning no longer throws a red reflection
    // over the whole coat. Only a fine glazing edge survives on hard trim.
    float approach=1.-smoothstep(-3.44,1.46,coatP.x);
    float hush=choraResponse.w*approach;
    float varnish=smoothstep(.32,.873,metalMask)*smoothstep(.392,.873,polish);
    float trim=mix(.034+.191*varnish,.31+.198*varnish,1.-approach);
    float clothEdge=(.007+.082*edge*edge*edge+.244*nap*nap*nap)*(.69+.31*skylight);
    vec3 amber=mix(vec3(.96,.519,.214),vec3(.762,.821,1.),approach*.704);
    outgoingLight+=(gild+.246*latern)*occlude*amber*mix(vec3(.037+.277*edge*edge+.413*nap*nap),
                      vec3(clothEdge*trim),max(choraResponse.w,.562*approach));
    outgoingLight+=deep*spill*((.076+.074*metalMask)*broad+.234*nap)*(.689+.311*skylight);
    outgoingLight+=deep*broad*(.123*spanLight+.021)*(.73+.27*skylight)*mix(pigment,hem,.54);
    outgoingLight+=pigment*deep*broad*(.176*warm+.112*hem)*(.233+.767*skylight);
    float pierShade=hush*(1.-smoothstep(1.8,5.,coatP.y))*(1.-smoothstep(6.5,14.,-coatP.z));
    outgoingLight*=1.-pierShade*shadowCloth*(.295-.089*varnish);
    outgoingLight+=pierShade*occlude*shadowCloth*pigment*vec3(.024,.043,.078)*(.4+.6*key);
  }
  #include <opaque_fragment>
`

export function relight(scene,id) {
  const updated = new Set()
  scene.traverse(o=>{
    if (!o.isMesh || updated.has(o.material)) return
    const m = o.material
    updated.add(m)
    const fibre = ['cashmere','pinna','hide','down','braid'].includes(m.name)
    const cloth = ['velvet','silk','enamel'].includes(m.name)
    const face = ['complexion','peach','eye','porcelain'].includes(m.name)
    const response = new Vector4(+fibre,+cloth,+face,+(id==='bone'))
    const city = m.onBeforeCompile
    m.onBeforeCompile=(shader,renderer)=>{
      city(shader,renderer)
      shader.uniforms.choraResponse={value:response}
      shader.fragmentShader='uniform vec4 choraResponse;\n'+
        shader.fragmentShader.replace('#include <opaque_fragment>',cards)
    }
    m.customProgramCacheKey=()=> 'chora-passengers-v2-arcade'
  })
}
