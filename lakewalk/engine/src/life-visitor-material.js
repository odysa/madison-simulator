import * as T from 'three';
import {common,cutoutMaterial} from './light.js';
import {physicallyBased} from './surface.js';

// Original Microsoft Rocketbox adults, redistributed under the MIT
// license with the game. Positions, pivots and expression displacements
// are in metres in the common bind space of the exported meshes.
const vertex=`
attribute vec4 jointIds,weights,mimic;
attribute float region;
uniform mat4 skin[15];
uniform vec2 expression;
uniform vec4 focus,motion;
uniform vec3 eye,knuckle,cup,sun;
uniform vec2 gear;
varying vec2 contact;
uniform vec2 grasp;
uniform float hipY,seatedScale,seatHeight;
#ifdef LEGACY_VISITOR
  uniform vec2 cuff;
#endif
#ifdef INDOOR_VISITOR
  uniform float apron;
#endif
varying float cornea,exposed;
vec3 turn(vec3 p,vec3 axis,float a){
  float c=cos(a);
  return c*p+sin(a)*cross(axis,p)+(1.-c)*dot(axis,p)*axis;
}
varying vec2 st;
varying vec3 world,normalAt,rest;
varying float piece;
uniform float range;
varying vec4 trim;
void main(){
  ivec4 j=ivec4(jointIds+.5);
  mat4 bones=skin[j.x]*weights.x;
  if(weights.y>0.)bones+=skin[j.y]*weights.y;
  if(weights.z>0.)bones+=skin[j.z]*weights.z;
  if(weights.w>0.)bones+=skin[j.w]*weights.w;
  #ifdef FAR_VISITOR
    const float closeDetail=0.;
  #else
    float closeDetail=1.-smoothstep(5.81,10.84,range);
  #endif
  vec3 p=position,nn=normal;
  piece=region;
  trim=vec4(0.);
  cornea=0.;exposed=0.;contact=vec2(1.);
  if(j.x==13||j.x==14){
    exposed=1.;
    // A hand on a cup, pack strap or handlebar stays closed while the
    // camera moves away. Resting fingers still relax in the coarse mesh.
    float curl=j.x==13?grasp.x:grasp.y;
    float bend=curl*max(closeDetail,smoothstep(.42,.78,curl));
    if(bend>.0){
      vec3 mirror=vec3(-sign(p.x),1.,1.);
      vec3 q=p*mirror-knuckle;
      vec3 hinge=normalize(vec3(.068,.175,.982));
      vec3 along=normalize(vec3(-.511,-.827,.224));
      float reach=dot(q,along);
      float a=smoothstep(-.004,.019,reach)*bend;
      float b=smoothstep(.031,.051,reach)*bend*.62;
      q=turn(q-along*.033,hinge,b)+along*.033;
      p=(knuckle+turn(q,hinge,a))*mirror;
      nn=turn(normal*mirror,hinge,a+b)*mirror;
    }
  }

  if(region<.5){
    // Body vertices reuse the otherwise empty expression bytes. Original
    // fabric gets a dye and exposure mask, extra layers a colour and weave.
    if(mimic.w>.5){
      piece=-floor(mimic.w*255.-127.5);
      trim.rgb=mimic.rgb;
      st=uv;
      #ifdef INDOOR_VISITOR
        // The bar attendant wears a rib-knit cowl over a lighter top.
        // Do not draw the outdoor parka zipper across the canvas apron.
        if(apron>1.5){
          if(piece< -4.5){gl_Position=vec4(0.,0.,2.,1.);return;}
          p.x*=.846;
          p.z=.848*p.z-.006;
          p.y-=.006;
          trim.rgb=vec3(.662,.609,.526)*(.361+2.26*mimic.g);
          piece=-1.;
        }
      #endif
    }else{
      st=vec2(uv.x,(1.+2.*uv.y)/3.);
      #ifdef LEGACY_VISITOR
        float hem=p.x<0.?cuff.x:cuff.y;
        float arm=smoothstep(.273,.342,abs(p.x))*(1.-smoothstep(hem-.012,hem+.012,p.y));
        float neck=smoothstep(eye.y-.246,eye.y-.19,p.y)*(1.-smoothstep(.092,.117,abs(p.x)));
        exposed=max(exposed,max(arm,neck));
        trim.a=1.-exposed;
      #else
        trim.a=mimic.x;
        exposed=min(1.,mimic.w*2.65625);
      #endif
    }
    if(closeDetail>0.&&p.y>hipY+.113&&abs(p.x)<.28&&j.x!=2){
      if(gear.y>0.){
        float y=p.y-hipY;
        float strap=gear.y+.029*(1.-smoothstep(.26,.401,y));
        float fit=1.-smoothstep(.013,.057,abs(abs(p.x)-strap));
        contact.y-=.219*fit*smoothstep(.22,.302,y)*closeDetail;
      }
    }
  }else{
    if(gear.x>0.&&p.y>eye.y-.098){
      // Project towards the underside of the helmet lip, in the moving
      // head frame. Low afternoon sun still reaches the eyes and chin.
      vec3 lightDir=normalize(transpose(mat3(modelMatrix)*mat3(bones))*sun);
      float rise=max(0.,eye.y+gear.x-p.y);
      vec2 lip=vec2(p.x,p.z-eye.z+.067)+lightDir.xz*rise/max(.057,lightDir.y);
      contact.x=.108+.892*smoothstep(.846,1.136,length(lip/vec2(.107,.143)));
      contact.y-=.181*(1.-smoothstep(.003,.082,rise));
    }
    vec2 tile=clamp(uv,.001,.999);
    st=vec2((region-1.+tile.x)*.5,tile.y/3.);

    if(closeDetail>0.&&region<1.5){
      float irisSign=sign(p.x);
      vec3 center=vec3(irisSign*eye.x,eye.yz),delta=p-center;
      // Let the upper lid follow the glance. Unlike the skin around the
      // eye, the entire corneal island is rigid and rotates as one piece.
      float restLid=clamp(.122-.315*focus.y+.047*expression.y+.017*motion.z,.052,.253);
      float blink=mix(restLid,1.,expression.x)*closeDetail;
      #ifdef LEGACY_VISITOR
        // Earlier archives have no cornea flag. In their atlas both eye
        // islands are below V=.36, within 22 mm of the matching pivot.
        bool eyePart=uv.y<.36&&dot(delta,delta)<.022*.022;
      #else
        bool eyePart=mimic.z>.99&&mimic.w>.99;
      #endif
      if(eyePart){
        cornea=1.;
        vec2 angle=focus.xy*vec2(.737,.827);
        angle.x-=irisSign*(.012+.012*expression.y);
        angle.y+=.023;
        angle*=closeDetail;
        vec3 axis=normalize(vec3(-angle.y,angle.x,.00001));
        p=center+turn(delta,axis,length(angle));
        p.z-=.000169+.00117*blink;
        nn=turn(normal,axis,length(angle));
      }else if(delta.y>=-.022){
        p.y+=blink*dot(mimic.xy,vec2(-.0145,.0052));
        p.z+=blink*.00161*mimic.x;
        p.y+=mimic.w*(.00186*focus.z+.00137*motion.z*irisSign)*closeDetail;
      }else{
        // Below the orbit the FBX mouth-corner, upper-lip, lower-jaw and
        // cheek weights occupy those four channels. Lift a corner on the
        // stressed syllable without pulling the teeth through either lip.
        float smile=expression.y*closeDetail,talk=focus.z*closeDetail;
        float wide=mimic.x*(1.+.102*motion.z*irisSign)*smile;
        p.x+=irisSign*(.00458*wide+.00152*mimic.w*smile-.00112*mimic.x*talk);
        p.y+=.00814*wide+.00351*mimic.w*smile+(.00117*mimic.y-.00393*mimic.z)*talk;
        p.z+=-.00163*wide+.00254*mimic.w*smile+(.00183*mimic.y-.00114*mimic.z)*talk;
      }
    }
    if(region>1.5){
      vec3 crown=eye*vec3(0.,1.,1.)+vec3(0.,.022,-.068);
      vec3 mass=normalize((p-crown)*vec3(1.,.776,1.));
      // Blending toward the underlying volume avoids hard rectangular
      // glints without completely flattening a strand at the silhouette.
      nn=normalize(mass+normal*(dot(normal,mass)<0.?-.163:.163));
      float tip=smoothstep(.064,.142,length((p-crown)*vec3(.44,1.,.47)));
      p.x+=tip*closeDetail*(motion.y*.00107+motion.z*.00079);
    }
  }
  // The open neckline has both head and shirt UVs on the same torso
  // bone. Displace them together so an inhale cannot open the seam.
  if(closeDetail>0.&&p.y>hipY+.113&&abs(p.x)<.28&&j.x==1){
    float breath=smoothstep(.118,.422,p.y-hipY)*(1.-smoothstep(.177,.29,abs(p.x)))*motion.y*closeDetail;
    p.y+=.0031*breath;p.z+=.0051*breath*smoothstep(-.061,.082,p.z);
    p.x*=1.+.009*breath;
  }
  rest=position;
  vec3 posed=(bones*vec4(p,1.)).xyz;
  if(cup.y>0.&&j.x==13){
    // Conform the finger pads to the taper of the cardboard sleeve.
    vec2 radial=posed.xz-cup.xz;
    float r=.039+.087*(posed.y-cup.y);
    posed.xz=cup.xz+radial*max(1.,r/max(.001,length(radial)));
  }
  if(seatedScale>0.&&position.y>hipY-.402&&position.y<hipY+.112){
    // Let fabric compress against the curved metal chair without letting
    // the trouser hem poke through the underside of the seat.
    float r=length(posed.xz)*seatedScale;
    posed.y+=max(0.,(seatHeight-.002)/seatedScale-posed.y)*(1.-smoothstep(.183,.266,r));
  }
  world=(modelMatrix*vec4(posed,1.)).xyz;
  normalAt=normalize(mat3(modelMatrix)*mat3(bones)*nn);
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`;


const fragment=common+physicallyBased+`
uniform sampler2D wardrobe,detailMap;
uniform vec3 eye;
uniform mat3 coat;
varying vec2 contact;
uniform vec2 expression;
uniform vec4 focus;
uniform float alpha,coatY,apron;
varying float cornea,exposed;
varying vec2 st;
varying vec3 world,normalAt,rest;
varying float piece;
uniform float range;
varying vec4 trim;

#ifndef INDOOR_VISITOR
float walkingShadow(vec3 p,vec3 n){return visibility(p,n);}
#endif

// Signed redistribution of diffuse energy. Each wrapped cosine integrates
// to pi over the sphere. Red penetrates farther than blue. Only a small
// fraction reaches the far side of thin tissue under backlighting.
vec3 skinShift(float facing,float through,float thin){
  vec3 width=vec3(.41,.23,.135);
  vec3 norm=1.+width;
  vec3 wrap=max(vec3(0.),facing+width)/(norm*norm);
  vec3 passWeight=vec3(.16,.054,.022)*thin;
  float back=max(0.,-facing)*through*through;
  return .54*(mix(wrap,vec3(back),passWeight)-max(0.,facing));
}
#if !defined(INDOOR_VISITOR) && !defined(FAR_VISITOR)
// Only correct diffuse from the two closest lamps. Specular and indirect
// light remain in lampSurface, with no additional material samplers.
vec3 skinLampShift(vec3 n,vec3 v,float thin){
  vec3 shift=vec3(0.);
  for(int i=0;i<2;i++){
    if(i>=lampCount)break;
    vec3 delta=pathLights[i].xyz-world;
    float d2=dot(delta,delta);
    if(d2>=144.)continue;
    vec3 l=delta*inversesqrt(max(.0001,d2));
    float nl=dot(n,l),fall=1.-d2/144.;
    float power=pathLights[i].w*localVisibility(i,delta,nl)*fall*fall*
      min(1.,32./(d2+6.))*smoothstep(-.3,1.2,delta.y);
    shift+=power*skinShift(nl,sat(-dot(l,v)),thin);
  }
  return twilight*vec3(1.45,.78,.29)*shift;
}
#endif

#ifdef INDOOR_VISITOR
// A canvas bib, stitched leather loop and a small pencil pocket. This
// follows the actual chest in bind space and leaves moving forearms free.
float service(inout vec3 color,vec3 original){
  float x=abs(rest.x),y=eye.y-rest.y;
  float front=smoothstep(.011,.046,rest.z-eye.z+.053)*(1.-smoothstep(.175,.192,x));
  float top=.314+.011*cos(17.*x);
  float edge=.123+.048*smoothstep(.34,.506,y);
  float panel=smoothstep(top-.002,top+.002,y)*(1.-smoothstep(edge-.002,edge+.002,x));
  float strap=abs(x-(.084+.021*smoothstep(.079,.31,y)));
  float loop=(1.-smoothstep(.009,.011,strap))*smoothstep(.095,.147,y)*(1.-smoothstep(.332,.344,y));
  vec3 stock=mix(vec3(.162,.195,.206),vec3(.252,.148,.132),step(1.5,apron));
  stock*=1.+.093*dot(original-vec3(.32),vec3(.31,.67,.02));
  float seam=min(abs(y-top-.009),abs(edge-x-.008));
  float pocket=max(abs(rest.x-.027)-.073,abs(y-.432)-.062);
  float cord=max(1.-smoothstep(.0012,.0027,seam),1.-smoothstep(.001,.002,abs(pocket)));
  float rivet=1.-smoothstep(.004,.0056,length(vec2(x-.105,y-.339)));
  float grain=.012*sin(rest.y*1142.)*sin(973.*rest.x+2.);
  stock+=vec3(.089,.073,.064)*cord+grain;
  stock*=1.-.147*step(pocket,0.);
  vec3 cloth=mix(stock,vec3(.381,.241,.146),loop);
  cloth=mix(cloth,vec3(.713,.519,.248),rivet);
  float coverage=front*max(panel,loop);
  color=mix(color,cloth,coverage);
  return coverage;
}
#endif

// The same UV stream carries the physical size of a rib,
// zip or cord. Filter the weave before it starts to shimmer in motion.
void layer(inout vec3 color,inout vec3 surface,inout float gloss,float fade){
  float kind=-piece;
  bool knit=kind<1.5,metal=kind>5.5;
  if(kind>3.5&&kind<4.5&&rest.y>eye.y-.032){
    // Polished temples and upper rims. Leave each aperture clear.
    surface=vec3(.5,.5,.408);gloss=.446;return;
  }
  if(metal){
    surface=vec3(.5,.5,.284);gloss=.857;return;
  }
  vec2 p=st*1000.;
  float textile=knit?.714:kind<2.5?1.731:1.16;
  float tooth=kind>4.5?1.:0.;
  float line=mix(p.x,p.y,tooth)*textile;
  float resolve=fade*(1.-smoothstep(1.782,4.661,fwidth(line)));
  float loop=cos(line+.283*sin(p.y*.755));
  float pull=sin(line*.50+.263);
  float fleck=cos(line*1.89+p.y*1.08);
  float ridge=loop*(knit?.093:.026)+.033*pull+.043*fleck;
  color*=1.+resolve*(ridge+.221*tooth*loop);
  surface=vec3(.5+vec2(sin(line),pull)*resolve*(knit?.211:.063),mix(.846,.362,tooth));
  gloss=.052+.671*tooth;
}

void main(){
  vec4 albedo=texture2D(wardrobe,st);
  vec3 n=normalize(normalAt);
  float head=step(.5,piece),cutout=step(1.5,piece);
  float coverage=mix(1.,maskEdge(albedo.a,.426),cutout);
  if(coverage<.012)discard;
  if(alpha<.998&&hash12(gl_FragCoord.xy)>alpha)discard;
  float face=head-cutout;
  float eyeWet=face*cornea*(1.-expression.x);
  float coatWeight=trim.a*smoothstep(-.08,.022,rest.y-coatY);
  vec3 base=piece<-.5?trim.rgb:mix(albedo.rgb,coat*albedo.rgb,coatWeight);
  float sole=smoothstep(-.012,.057,rest.y);
  float shadow=(.755+.245*sole)*contact.y;
  #ifdef INDOOR_VISITOR
    float apronCover=0.;
    if(apron>.5&&abs(piece)<.5){
      if(apron>1.5){
        float thread=.977+.023*cos(935.*rest.x);
        vec3 fleece=vec3(.581,.561,.532)*(.651+.874*albedo.g)*thread;
        base=mix(base,fleece,trim.a);
      }
      apronCover=service(base,albedo.rgb);
    }
  #endif

  float pigment=smoothstep(.024,.124,base.r-base.b)*smoothstep(-.014,.032,base.g-base.b);
  float cheek=face*(1.-cornea)*smoothstep(eye.z-.108,eye.z-.042,rest.z);
  float fringe=smoothstep(eye.y+.047,eye.y+.084,rest.y);
  float hair=max(cutout,face*max(fringe,(1.-pigment)*(1.-cheek)*(1.-cornea)));
  float skin=max(cheek,exposed)*pigment*(1.-hair)*(1.-cornea)*step(-.5,piece);
  #ifdef INDOOR_VISITOR
    skin*=1.-apronCover;
  #endif
  #ifdef FAR_VISITOR
    #ifdef INDOOR_VISITOR
      float light=dot(n,normalize(vec3(.47,.83,.32)));
      float reflected=dot(n,normalize(vec3(-.22,.31,-1.)));
      vec3 color=base*(vec3(.713,.621,.529)*(.917+.141*n.y)+
        vec3(.433,.344,.284)*(max(0.,light)+skin*skinShift(light,0.,0.))+
        vec3(.258,.283,.315)*(max(0.,reflected)+skin*skinShift(reflected,0.,0.)));
      gl_FragColor=vec4(color*shadow,coverage);
    #else
      float sunlit=walkingShadow(world,n)*contact.x;
      // Match the diffuse part of daylight(), retaining the same sky
      // irradiance and sun colour while omitting its small glossy lobe.
      float late=lowSun(),up=.5+.5*n.y;
      float facing=dot(n,sun),nl=max(0.,facing);
      vec3 key=mix(vec3(1.47,1.274,.989),vec3(1.887,1.143,.54),late)*keyStrength();
      vec3 fill=mix(vec3(.102,.105,.115),vec3(.346,.407,.513),up*up);
      fill*=mix(vec3(1.),vec3(.809,.818,.879),late)*indirectLight(world,n);
      fill+=vec3(.073,.047,.024)*(1.-up)*(.48+.52*sunlit);
      vec3 color=base*sqrt(.962*fill+(nl+skin*skinShift(facing,0.,0.))*sunlit*key+
        nl*vec3(.056,.039,.023)*keyStrength())*shadow;
      // Keep the same light falloff and orientation on both sides of the
      // mesh transition. The distant mesh uses its vertex normal.
      vec3 litFar=lampSurface(color,base*shadow,n,world,.79,.08);
      gl_FragColor=vec4(distanceFog(litFar,world),coverage);
    #endif
  #else
  float fade=1.-smoothstep(1.73,10.813,range);
  float gloss=mix(.062+.064*face,.274,skin);
  vec3 info=texture2D(detailMap,st).rgb;
  if(piece<-.5)layer(base,info,gloss,fade);
  #ifdef INDOOR_VISITOR
    info=mix(info,vec3(.5,.5,.837),apronCover*.814);
  #endif
  n=texturedNormal(world,n,st,info.rg,mix(.241,.839,fade)*(1.-.91*cutout)*(1.-cornea));
  vec3 view=normalize(cameraPosition-world);
  float rim=1.-max(.0,dot(n,view));
  rim*=rim*rim;
  vec3 reflection=reflect(-view,n);
  float neckline=(1.-smoothstep(.092,.178,abs(rest.x)))*
      (1.-smoothstep(.001,.048,abs(rest.y-eye.y+.164)));
  shadow*=1.-.081*neckline;
  float skylight=smoothstep(.016,.94,reflection.y);
  // Use the silhouette and bind pose as a low-cost thickness proxy.
  float thin=fade*max(face*smoothstep(.055,.084,abs(rest.x)),.58*exposed)*(.28+.72*rim);
  info.b=mix(info.b,clamp(info.b,.39,.68),skin);
  float irisShade=smoothstep(-.004,.006,rest.y-eye.y+focus.y*.012);
  float window=max(0.,dot(reflection,normalize(vec3(-.28,.317,.793))));

  #ifdef INDOOR_VISITOR
    // Keep a soft key from above and a broad, cool fill from the windows.
    // The room can be the very first frame. Do not reference outdoor
    // shadow or irradiance samplers inside this program.
    vec3 key=normalize(vec3(.47,.83,.32));
    vec3 fill=normalize(vec3(-.22,.31,-1.));
    float diffuse=dot(n,key),reflected=dot(n,fill);
    float under=.724+.276*smoothstep(-.817,.361,n.y);
    vec3 light=vec3(.687,.601,.527)*under+vec3(.427,.344,.266)*(max(0.,diffuse)+skin*skinShift(diffuse,sat(-dot(view,key)),thin))+
      vec3(.273,.311,.357)*(max(0.,reflected)+skin*skinShift(reflected,sat(-dot(view,fill)),thin));
    float highlight=pow(max(0.,dot(n,normalize(view+fill))),mix(61.,17.,info.b));
    float sheen=pow(max(0.,dot(n,normalize(view+key))),36.);
    vec3 color=base*light;
    color+=gloss*(.34*highlight+.16*sheen);
    color+=vec3(.066,.043,.03)*rim*hair;
    color*=shadow*(1.-.213*eyeWet*irisShade);
    color+=eyeWet*(vec3(.43,.394,.326)*pow(window,38.)+.219*highlight+
      vec3(.077,.096,.108)*skylight);
    gl_FragColor=vec4(color,coverage);
  #else
    float sh=walkingShadow(world,n)*contact.x;
    float roughness=max(.316,info.b);
    vec3 color=daylight(base,n,world,sh,roughness,.962,gloss)*shadow;
    float facing=dot(n,sun);
    float soft=1.-sh*smoothstep(-.203,.597,facing);
    vec3 skinAlbedo=skin*sceneLinear(base*shadow);
    if(skin>.001){
      vec3 beam=mix(vec3(1.47,1.274,.989),vec3(1.887,1.143,.54),lowSun())*keyStrength();
      vec3 shift=skinShift(facing,sat(-dot(view,sun)),thin);
      color=displayRGB(sceneLinear(color)+skinAlbedo*beam*sh*shift);
    }
    // Cloth fibres and hair catch the grazing light more strongly than
    // leather and skin. The overlaid hair cards share a single soft sheen.
    float edge=(.017*coatWeight+.068*hair)*rim;
    color+=vec3(1.,.817,.61)*edge*(.44+.51*sh);
    if(head>.5){
      float sheen=pow(max(0.,dot(reflection,sun)),13.);
      color+=base*hair*(.131*sheen*sh+.053*skylight);
      if(eyeWet>.0){
        float horizon=max(0.,dot(reflection,normalize(vec3(-.26,.69,-.54))));
        color*=1.-.251*eyeWet*irisShade;
        color+=eyeWet*(vec3(.597,.539,.467)*pow(sheen,4.)*sh+
          vec3(.124,.153,.186)*pow(horizon,36.)+vec3(.082,.103,.12)*skylight+
          vec3(.223,.236,.239)*pow(window,44.)*soft);
      }
    }
    // Use the same garment relief, facial normals and roughness for
    // street lights as for the sun. Apply aerial perspective only once.
    vec3 litNear=lampSurface(color,base*shadow,n,world,roughness,gloss);
    if(skin>.001&&twilight>0.&&highQuality>.5&&lampCount>0){
      litNear=displayRGB(sceneLinear(litNear)+skinAlbedo*skinLampShift(n,view,thin));
    }
    gl_FragColor=vec4(distanceFog(litNear,world),coverage);
  #endif
  #endif
}`;
// Bind-space sleeve ends, in metres from the ground. One sleeve of the
// red henley is rolled up, while the other still reaches the wrist.
const cuffs={m06:[1.167,0],m20:[1.18,1.18],m09:[1.364,1.364],
  m11:[1.378,1.378],m16:[1.364,1.364]};

export function visitorMaterial(asset,rig,actor,coat,{cup,helmet,fit,bind}){
  const [x,y,z]=asset.joints.REye;
  const grip=side=>{
    if(actor.ride)return 1;
    if(cup&&side<0)return .968;
    if(actor.seated||actor.counter)return .084;
    return actor.walk?.grip===side ? .831 : .307+.041*Math.sin(2.18*actor.style+side)
  };
  const range={value:0};
  const shader=cutoutMaterial({...actor.u,skin:{value:rig},range,
    wardrobe:{value:asset.map},detailMap:{value:asset.detail},
    gear:{value:new T.Vector2(helmet ? .95*.174+helmet.height+asset.joints.Head[1]-y : 0,
      fit?fit.path[6][0]/bind[1].elements[0]:0)},
    cup:{value:cup||new T.Vector3()},
    seatedScale:{value:actor.seated?actor.scale:0},seatHeight:{value:actor.seatHeight??.463},
    apron:{value:actor.counter?(asset.id==='f09'?2:1):0},
    hipY:{value:asset.joints.Pelvis[1]},eye:{value:new T.Vector3(Math.abs(x),y,z)},
    // The masks follow each cuff and hem. Keep the legacy dye fade
    // underneath them, including the split hem of the long shell.
    coatY:{value:asset.id==='f09'?.682:.815},
    coat:{value:coat},
    knuckle:{value:new T.Vector3(...asset.joints['R Finger2'])},
    grasp:{value:new T.Vector2(grip(-1),grip(1))}
  },vertex,fragment);
  // Both exporters write the body first. In the older archive the
  // upper garment has no fabric mask. Select that fallback once so
  // current meshes avoid a per-vertex cuff test and extra uniform.
  const attrs=asset.geometry?.attributes;
  if(attrs?.region?.getX(0)===0&&attrs.mimic?.getZ(0)===0){
    shader.defines.LEGACY_VISITOR=1;
    shader.uniforms.cuff={value:new T.Vector2(...(cuffs[asset.id]||[0,0]))}
  }
  // Projected size controls the detail level, including in photo mode.
  // Keep both linked programs in the same Three material, which owns
  // their lifetime along with the shared coverage and pose uniforms.
  const coverage=shader.onBeforeRender;
  shader.onBeforeRender=(renderer,scene,camera,geometry,object)=>{
    coverage(renderer);
    const m=object.matrixWorld.elements,c=camera.matrixWorld.elements;
    const x=m[12]-c[12],y=m[13]-c[13],z=m[14]-c[14];
    const lens=T.MathUtils.clamp(1.52/camera.projectionMatrix.elements[5],.113,1.24);
    range.value=Math.sqrt(x*x+y*y+z*z)*lens;
    const distant=range.value>10.84;
    if(distant!==!!shader.defines.FAR_VISITOR){
      if(distant)shader.defines.FAR_VISITOR=1;
      else delete shader.defines.FAR_VISITOR;
      shader.needsUpdate=true
    }
  };
  return shader
}
