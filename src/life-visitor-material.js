import * as T from 'three';
import {common,cutoutMaterial} from './light.js';
import {physicallyBased} from './surface.js';
import {heroPalette} from './hero-avatars.js';

// Original Microsoft Rocketbox adults, redistributed under the MIT
// license with the game. Positions, pivots and expression displacements
// are in metres in the common bind space of the exported meshes.
const vertex=`
attribute vec4 jointIds,weights,mimic;
attribute float region;
uniform mat4 skin[15];
#ifdef COCKPIT_VISITOR
  uniform mat4 cockpit;
#endif
uniform vec2 expression;
uniform vec4 focus,motion;
uniform vec3 eye,knuckle,cup,sun;
uniform vec2 gear;
varying vec2 contact;
uniform vec2 grasp;
uniform float hipY,seatedScale,seatHeight;
#ifdef SPORT
  uniform vec4 sport;
  uniform vec3 knee,ankle;
#endif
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
  #elif defined(HERO_VISITOR)
    float closeDetail=1.-smoothstep(13.5,19.5,range);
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
      #ifdef SPORT
        // No scarf in the gym.
        if(piece>-1.5&&p.y<1.53){gl_Position=vec4(0.,0.,2.,1.);return;}
      #endif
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
      #ifdef HERO_VISITOR
        st=uv;
      #else
        st=vec2(uv.x,(1.+2.*uv.y)/3.);
      #endif
      #ifdef LEGACY_VISITOR
        float hem=p.x<0.?cuff.x:cuff.y;
        float arm=smoothstep(.273,.342,abs(p.x))*(1.-smoothstep(hem-.012,hem+.012,p.y));
        float neck=smoothstep(eye.y-.246,eye.y-.19,p.y)*(1.-smoothstep(.092,.117,abs(p.x)));
        exposed=max(exposed,max(arm,neck));
        trim.a=1.-exposed;
      #else
        trim.a=mimic.x;
        exposed=min(1.,mimic.w*2.65625);
        #ifdef HERO_VISITOR
          // Preserve body sub-material class cleanly in trim.gb for Cinema GLSL fallback:
          // trim.g = Charlie cloth microfiber sheen, trim.b = athletic sneaker/leather flag.
          trim.g=mimic.y*(1.-exposed);
          trim.b=mimic.z*(1.-exposed);
        #endif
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
    #ifdef HERO_VISITOR
      st=uv;
    #else
      vec2 tile=clamp(uv,.001,.999);
      st=vec2((region-1.+tile.x)*.5,tile.y/3.);
    #endif

    if(closeDetail>0.&&region<1.5){
      float irisSign=sign(p.x);
      vec3 center=vec3(irisSign*eye.x,eye.yz),delta=p-center;
      // Let the upper lid follow the glance. Unlike the skin around the
      // eye, the entire corneal island is rigid and rotates as one piece.
      #ifdef HERO_VISITOR
        float restLid=clamp(.015-.09*focus.y+.02*expression.y,0.,.06);
      #else
        float restLid=clamp(.122-.315*focus.y+.047*expression.y+.017*motion.z,.052,.253);
      #endif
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
    #ifndef HERO_VISITOR
    if(region>1.5){
      vec3 crown=eye*vec3(0.,1.,1.)+vec3(0.,.022,-.068);
      vec3 mass=normalize((p-crown)*vec3(1.,.776,1.));
      // Blending toward the underlying volume avoids hard rectangular
      // glints without completely flattening a strand at the silhouette.
      float cardKeep=.163;
      nn=normalize(mass+normal*(dot(normal,mass)<0.?-cardKeep:cardKeep));
      float tip=smoothstep(.064,.142,length((p-crown)*vec3(.44,1.,.47)));
      p.x+=tip*closeDetail*(motion.y*.00107+motion.z*.00079);
    }
    #endif
  }
  #ifdef SPORT
    // Shorts end above the knee. The trouser leg below them closes in on the
    // shin, down to the sock.
    if(region<.5&&mimic.w<.5&&p.y<sport.w&&p.y>.06&&abs(p.x)<.3){
      float k=(p.y-ankle.y)/(knee.y-ankle.y),w=smoothstep(ankle.y+.005,ankle.y+.075,p.y);
      vec2 d=p.xz-mix(ankle.xz,knee.xz,k)*vec2(sign(p.x),1.);
      float l=max(.001,length(d)),r=.041+.017*smoothstep(0.,.6,k)-.003*smoothstep(.7,1.,k);
      p.xz-=d*(1.-min(1.,r/l))*w;
      nn=normalize(mix(nn,vec3(d.x/l,.1*nn.y,d.y/l),.75*w));
    }
  #endif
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
  #ifdef COCKPIT_VISITOR
    world=(cockpit*vec4(world,1.)).xyz;
    normalAt=mat3(cockpit)*normalAt;
  #endif
}`;


const fragment=`
#ifdef COCKPIT_VISITOR
  uniform mat4 cockpit;
  #define VIEW_EYE cockpit[3].xyz
  #define EYE cockpit[3].xyz
#else
  #define EYE cameraPosition
#endif
`+common+physicallyBased+`
uniform sampler2D wardrobe,detailMap;
#ifdef HERO_VISITOR
  uniform vec3 heroUpper,heroLower,heroHair,heroSkin;
#endif
#ifdef SPORT
  uniform vec4 sport;
  uniform vec3 calf,ankle;
#endif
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
// Keep both shadow cascades for walkers. A distant figure only needs
// one hardware-filtered sample per cascade.
float unshadedWalk(vec3 p,vec3 n){
  if(shadeOn<.5)return 1.;
  float slope=1.-max(0.,dot(n,sun));
  vec3 q=(sunVP*vec4(p+n*.028,1.)).xyz*.5+.5;
  float fade=smoothstep(.337,.486,max(abs(q.x-.5),abs(q.y-.5)));
  q.z-=.00018+.00023*slope;
  float nearLight=1.;
  if(fade<1.){
    nearLight=texture(shadows,q);
    #ifndef FAR_VISITOR
      // Filter the light over a small patch of fabric or skin. A
      // nearest-blocker search can switch penumbra width in the middle
      // of a cheek when a twig crosses a shadow-map texel.
      if(highQuality>.5){
        float wide=1.-smoothstep(6.39,10.84,range);
        vec2 v=vec2(.854,.522)*(texel*.72+.000372*wide);
        vec3 a=vec3(v,0.),b=vec3(-v.y,v.x,0.);
        float sides=texture(shadows,q+a)+texture(shadows,q-a)
          +texture(shadows,q+b)+texture(shadows,q-b);
        nearLight=mix(nearLight,sides*.25,.785*wide);
      }
    #endif
  }
  if(fade<.001)return nearLight;
  vec3 v=(outsideVP*vec4(p+n*.168,1.)).xyz*.5+.5;
  float edge=smoothstep(.379,.497,max(abs(v.x-.5),abs(v.y-.5)));
  v.z-=.00031+.00051*slope;
  float farLight=edge>=1.?1.:mix(.131+.869*texture(outsideMap,v),1.,edge);
  return mix(nearLight,farLight,fade);
}
float walkingShadow(vec3 p,vec3 n){return unshadedWalk(p,n)*directPower();}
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

#ifdef RACER
uniform vec3 jacket[3]; // cloth, band and line
#ifdef HERO_VISITOR
  uniform vec4 sleeve; // shoulder, then the way down the arm
  uniform float hipY;
#endif
// A motorcycle rider's jacket: dark, with a colored and a light band round the
// upper arm. The arms are spread in bind space, so one slanted axis finds them.
// Short sleeves grow down to the wrist, which lies further out on tall figures.
// Whatever skin is left beyond it wears a black glove, as in the view from the seat.
vec3 racer(vec3 cloth,float cover,float body,float bare){
  vec2 q=vec2(abs(rest.x),eye.y-rest.y);
  #ifdef HERO_VISITOR
    // These arms hang beside the hips, each figure's at its own slant. Below
    // the wrist only bare skin and what is close to the arm wears the glove.
    // The jacket covers all they wear from the neck down over the hips.
    q-=sleeve.xy;
    float along=.30+dot(q,sleeve.zw),across=dot(q,normalize(vec2(sleeve.w,-sleeve.z)))-.057,arm=step(-.16,across),wrist=.737,side=-.098;
    float hand=arm*max(step(.5,bare),step(-.11,across));
    cover=max(cover,body*step(bare,.5)*step(hipY-.15,rest.y));
  #else
    float along=dot(q,vec2(.74,.67)),across=dot(q,vec2(.67,-.74)),arm=step(-.16,across),wrist=1.47*eye.y-1.637,side=-.135,hand=arm;
  #endif
  cloth=mix(cloth,vec3(.030,.030,.033)+.07*dot(cloth,vec3(.30,.55,.15)),body*hand*step(wrist,along));
  cover=max(cover,body*arm*step(.36,along)*step(along,wrist));
  vec4 e=clamp((along-vec4(.405,.450,.458,.468))/max(fwidth(along),.001)+.5,0.,1.);
  // The bands stop short of the folds in the armpit.
  arm=clamp((across-side)/max(fwidth(across),.001)+.5,0.,1.);
  vec3 dyed=jacket[0]+.10*dot(cloth,vec3(.30,.55,.15));
  dyed=mix(dyed,jacket[1],arm*(e.x-e.y));
  dyed=mix(dyed,jacket[2],arm*(e.z-e.w));
  return mix(cloth,dyed,cover);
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
  exposedSurface=0.;
  vec2 sheetUV=st;
  #ifdef HERO_VISITOR
    sheetUV.y=1.-st.y;
  #endif
  vec4 albedo=texture2D(wardrobe,sheetUV);
  vec3 n=normalize(normalAt);
  float head=step(.5,piece),cutout=step(1.5,piece);
  #ifdef HERO_VISITOR
    float coverage=mix(1.,maskEdge(albedo.a,.38),cutout);
  #else
    float coverage=mix(1.,maskEdge(albedo.a,.426),cutout);
  #endif
  if(coverage<.012)discard;
  if(alpha<.998&&hash12(gl_FragCoord.xy)>alpha)discard;
  float face=head-cutout;
  float eyeWet=face*cornea*(1.-expression.x);
  float coatWeight=trim.a*smoothstep(-.08,.022,rest.y-coatY);
  #ifdef HERO_VISITOR
    vec3 base=albedo.rgb;
    float heroSkinMask=max(face*(1.-cornea),exposed);
    float heroBody=step(abs(piece),.5);
    if(heroBody>.5&&exposed<.5){
      if(trim.a>.5&&(heroUpper.x+heroUpper.y+heroUpper.z)>.001){
        float minC=min(base.r,min(base.g,base.b));
        float maxC=max(base.r,max(base.g,base.b));
        float logo=smoothstep(.46,.68,minC)*(1.-smoothstep(.14,.28,maxC-minC));
        float lum=dot(base,vec3(.299,.587,.114));
        vec3 dyed=clamp(heroUpper*clamp(lum/.25,.25,1.85),vec3(0.),vec3(.96));
        base=mix(base,mix(dyed,base,logo),trim.a);
      }else if(trim.b<.5&&trim.a<.5&&trim.g>.02&&trim.g<.66){
        base=clamp(base*heroLower,vec3(0.),vec3(.96));
      }
    }else if(cutout>.5){
      base=clamp(base*heroHair,vec3(0.),vec3(.94));
    }else if(heroSkinMask>.5){
      base=clamp(base*heroSkin,vec3(0.),vec3(.96));
    }
  #else
    vec3 base=piece<-.5?trim.rgb:mix(albedo.rgb,coat*albedo.rgb,coatWeight);
  #endif
  #ifdef RACER
    base=racer(base,piece<-.5?step(-3.5,piece):coatWeight,step(abs(piece),.5),exposed);
  #endif
  float bare=0.;
  #ifdef SPORT
    // Gym pants in one color, with a stripe, or shorts over a bare calf.
    float legs=(1.-trim.a)*(1.-exposed)*step(abs(piece),.5)*step(abs(rest.x),.3)*smoothstep(.088,.108,rest.y)*(1.-smoothstep(1.02,1.07,rest.y));
    vec3 cloth=sport.rgb*clamp(.62+3.8*dot(albedo.rgb,vec3(.3,.55,.15)),.62,1.45);
    if(sport.w>.1){
      float hem=rest.y-sport.w,sock=1.-smoothstep(.172,.176,rest.y);
      bare=legs*(1.-smoothstep(-.001,.001,hem));
      cloth=mix(cloth*(1.-.3*(1.-smoothstep(.012,.015,hem))),mix(calf,vec3(.66),sock),step(hem,0.));
    }else cloth=mix(cloth,calf,step(.001,dot(calf,calf))*step(abs(rest.z-ankle.z-.03*smoothstep(.3,.8,rest.y)),.011)*step(ankle.x,abs(rest.x)));
    // Plain sneakers instead of leather.
    base=mix(base,vec3(.05+1.5*dot(albedo.rgb,vec3(.3,.55,.15))),.85*step(abs(piece),.5)*(1.-smoothstep(.088,.108,rest.y)));
    base=mix(base,cloth,legs);
  #endif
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

  #ifdef FAR_VISITOR
    #ifdef INDOOR_VISITOR
      float light=max(0.,dot(n,normalize(vec3(.47,.83,.32))));
      float reflected=max(0.,dot(n,normalize(vec3(-.22,.31,-1.))));
      vec3 color=base*(vec3(.713,.621,.529)*(.917+.141*n.y)+
        vec3(.433,.344,.284)*light+vec3(.258,.283,.315)*reflected);
      gl_FragColor=vec4(color*shadow,coverage);
    #else
      float sunlit=walkingShadow(world,n)*contact.x;
      // Match the diffuse part of daylight(), retaining the same sky
      // irradiance and sun colour while omitting its small glossy lobe.
      float late=lowSun(),up=.5+.5*n.y;
      float nl=max(0.,dot(n,sun));
      vec3 key=mix(vec3(1.47,1.274,.989),vec3(1.887,1.143,.54),late);
      vec3 fill=mix(vec3(.207,.211,.224),vec3(.347,.416,.539),up);
      fill*=mix(vec3(1.),vec3(.809,.818,.879),late)*indirectLight(world,n);
      fill+=vec3(.073,.047,.024)*(1.-up)*(.48+.52*sunlit);
      vec3 color=base*sqrt(.962*fill+nl*(sunlit*key+vec3(.056,.039,.023)))*shadow;
      color+=head*base*vec3(.107,.084,.068)*(1.-nl*sunlit);
      #ifdef COCKPIT_VISITOR
        gl_FragColor=vec4(climateLit(color,world),coverage);
      #else
        gl_FragColor=vec4(fogged(color,world),coverage);
      #endif
    #endif
  #else
  #ifdef HERO_VISITOR
    float fade=1.-smoothstep(4.5,19.5,range);
    float skin=max(face*(1.-cornea),exposed);
    float hair=cutout;
    vec4 info4=texture2D(detailMap,sheetUV);
    vec3 info=info4.rgb;
    float bakedAO=mix(1.,info4.a,fade);
    vec3 geoN=n;
    float nStr=mix(.24,.88,fade)*(1.-.62*cutout)*(1.-cornea)*(1.-.38*face*(1.-cornea));
    n=texturedNormal(world,n,st,info.rg,nStr);
    float gloss=mix(.062+.064*face,.154,skin);
  #else
    float fade=1.-smoothstep(1.73,10.813,range);
    float pigment=smoothstep(.024,.124,base.r-base.b)*smoothstep(-.014,.032,base.g-base.b);
    float cheek=face*(1.-cornea)*smoothstep(eye.z-.108,eye.z-.042,rest.z);
    float skin=max(cheek,exposed)*pigment*smoothstep(.124,.291,base.r);
    float fringe=smoothstep(eye.y+.047,eye.y+.084,rest.y);
    float hair=max(cutout,face*max(fringe,(1.-pigment)*(1.-cheek)*(1.-cornea)));
    float gloss=mix(.062+.064*face,.154,skin);
    vec3 info=texture2D(detailMap,sheetUV).rgb;
    if(piece<-.5)layer(base,info,gloss,fade);
    #ifdef INDOOR_VISITOR
      info=mix(info,vec3(.5,.5,.837),apronCover*.814);
    #endif
    n=texturedNormal(world,n,st,info.rg,mix(.241,.839,fade)*(1.-.91*cutout)*(1.-cornea)*(1.-.8*bare));
  #endif
  vec3 view=normalize(EYE-world);
  float rim=1.-max(.0,dot(n,view));
  rim*=rim*rim;
  vec3 reflection=reflect(-view,n);
  float neckline=(1.-smoothstep(.092,.178,abs(rest.x)))*
      (1.-smoothstep(.001,.048,abs(rest.y-eye.y+.164)));
  shadow*=1.-.081*neckline;
  float skylight=smoothstep(.016,.94,reflection.y);
  float faceLight=face*(1.-hair);
  float irisShade=smoothstep(-.004,.006,rest.y-eye.y+focus.y*.012);
  float window=max(0.,dot(reflection,normalize(vec3(-.28,.317,.793))));

  #ifdef INDOOR_VISITOR
    // Keep a soft key from above and a broad, cool fill from the windows.
    // The room can be the very first frame. Do not reference outdoor
    // shadow or irradiance samplers inside this program.
    vec3 key=normalize(vec3(.47,.83,.32));
    vec3 fill=normalize(vec3(-.22,.31,-1.));
    float diffuse=max(0.,dot(n,key)),reflected=max(0.,dot(n,fill));
    float under=.724+.276*smoothstep(-.817,.361,n.y);
    vec3 light=vec3(.687,.601,.527)*under+vec3(.427,.344,.266)*diffuse+
      vec3(.273,.311,.357)*reflected;
    float highlight=pow(max(0.,dot(n,normalize(view+fill))),mix(61.,17.,info.b));
    float sheen=pow(max(0.,dot(n,normalize(view+key))),36.);
    vec3 color=base*(light+vec3(.064,.036,.018)*skin);
    color+=gloss*(.34*highlight+.16*sheen);
    color+=vec3(.066,.043,.03)*rim*hair;
    color*=shadow*(1.-.213*eyeWet*irisShade);
    color+=eyeWet*(vec3(.43,.394,.326)*pow(window,38.)+.219*highlight+
      vec3(.077,.096,.108)*skylight);
    gl_FragColor=vec4(color,coverage);
  #else
    float sh=walkingShadow(world,n)*contact.x;
    #ifdef HERO_VISITOR
      // Unified Cinema Human PBR Shader — 1:1 mathematical parity with WebGPU visitorCinemaShade():
      // Evaluated in linear radiance using identical sunLux/skyIrr/groundLight/diffuseProbe,
      // then converted to display space with sqrt() before fogged()/climateLit().
      float totalAO=bakedAO*shadow;
      vec3 lin=base*base;
      float lateDay=lowSun();
      vec3 sunLux=mix(vec3(1.47,1.274,.989),vec3(1.887,1.143,.54),lateDay);
      float skyUp=sat(n.y*.5+.5);
      vec3 skyIrr=mix(vec3(.207,.211,.224),vec3(.347,.416,.539),skyUp)*mix(vec3(1.),vec3(.809,.818,.879),lateDay);
      vec3 groundLight=mix(vec3(.069,.046,.026),vec3(.084,.048,.023),lateDay)*(1.-skyUp)*(.48+.52*sh);
      vec3 diffProbe=indirectLight(world,n);
      vec3 envFill=skyIrr*diffProbe+groundLight;
      vec3 hVec=normalize(view+sun);
      float nvH=max(.033,dot(n,view));
      float ndlH=dot(n,sun);
      float nlH=max(0.,ndlH);
      float ndhH=max(0.,dot(n,hVec));
      float vdhH=max(0.,dot(view,hVec));
      float skyAmt=.23+.77*smoothstep(-.34,.81,reflection.y);
      vec3 envHorizon=mix(vec3(.122,.087,.055),vec3(.457,.538,.633),skyAmt)*mix(vec3(1.),vec3(1.064,.943,.886),lateDay)*mix(vec3(1.),diffProbe,.55);
      vec3 lit;
      if(skin>.5){
        vec3 nSoft=normalize(mix(geoN,n,.38));
        float ndlS=dot(nSoft,sun);
        vec3 wrapRgb=vec3(sat((ndlS+.34)/1.34),sat((ndlS+.16)/1.16),sat((ndlS+.06)/1.06));
        vec3 sssDiff=mix(vec3(nlH),wrapRgb,.70);
        float termBell=exp(-pow((ndlS-.02)/.28,2.))*sh;
        vec3 sssTerm=vec3(.20,.048,.018)*termBell;
        float backLobe=pow(sat(dot(view,-sun+geoN*.35)),3.5)*sh;
        vec3 sssBack=vec3(.26,.065,.022)*backLobe*(.30+.70*rim);
        vec3 skinAmb=envFill*totalAO*vec3(1.02,.99,.97)+vec3(.012,.005,.003)*(1.-sh)*totalAO;
        lit=lin*(skinAmb+sunLux*(sssDiff*sh*(.86+.14*totalAO)+sssTerm*totalAO+sssBack));
        float r1=clamp(info.b,.22,.56);
        float r2=max(.14,r1*.42);
        float f0=mix(.028,.038,1.-smoothstep(.24,.34,r1));
        float fres=f0+(1.-f0)*pow5(1.-vdhH);
        float sp1=distribution(ndhH,r1*r1)*smith(nvH,nlH,r1*r1)*.78;
        float sp2=distribution(ndhH,r2*r2)*smith(nvH,nlH,r2*r2)*.22;
        lit+=min(vec3(.65),sunLux*(sp1+sp2)*fres*nlH*sh);
        lit+=envHorizon*fres*(.18+.22*(1.-r1))*totalAO;
        lit+=pow(1.-nvH,4.2)*.032*(envFill+sunLux*.30)*vec3(1.04,.96,.90)*totalAO;
      }else if(cornea>.5){
        float wet=1.-expression.x;
        float lidAO=smoothstep(-.005,.007,rest.y-eye.y+focus.y*.012);
        float eyeAO=totalAO*(1.-.26*wet*lidAO);
        float lumE=dot(base,vec3(.299,.587,.114));
        float isIris=1.-smoothstep(.42,.66,lumE);
        vec3 eC=vec3(sign(rest.x)*eye.x,eye.yz);
        vec3 lDir=normalize(rest-eC);
        vec3 cN=normalize(mix(geoN,normalize(vec3(-lDir.x,-lDir.y,max(.25,lDir.z))),.55*isIris));
        float irisNL=max(0.,dot(cN,sun));
        float scleraNL=sat((dot(geoN,sun)+.18)/1.18);
        float eyeDiff=mix(scleraNL,irisNL*1.18+.10,isIris);
        lit=lin*(envFill*1.04+sunLux*(eyeDiff*sh))*eyeAO;
        lit+=lin*isIris*sunLux*sh*vec3(.36,.24,.12)*irisNL*eyeAO;
        float ndhE=max(0.,dot(geoN,hVec));
        float nvE=max(.033,dot(geoN,view));
        float nlE=max(0.,dot(geoN,sun));
        float fEye=.025+.975*pow5(1.-nvE);
        float catchG=distribution(ndhE,.032*.032)*smith(nvE,nlE,.032*.032);
        lit+=min(vec3(2.8),sunLux*catchG*fEye*nlE*sh*wet);
        vec3 rEye=reflect(-view,geoN);
        float skyE=.25+.75*smoothstep(-.25,.85,rEye.y);
        vec3 envE=mix(vec3(.14,.11,.08),vec3(.52,.60,.70),skyE)*mix(vec3(1.),vec3(1.06,.94,.88),lateDay);
        float hDot=max(0.,dot(rEye,normalize(vec3(-.28,.64,.71))));
        lit+=(envE*(.14+.52*fEye)+vec3(.24,.26,.29)*pow(hDot,52.))*wet*eyeAO;
      }else if(hair>.5){
        vec3 dp1=dFdx(world),dp2=dFdy(world);
        vec2 duv1=dFdx(st),duv2=dFdy(st);
        float det=duv1.x*duv2.y-duv1.y*duv2.x;
        vec3 rawT=abs(det)>1e-10?(dp2*duv1.x-dp1*duv2.x)*sign(det):vec3(0.,-1.,0.);
        vec3 baseT=length(rawT)>1e-5?normalize(rawT):vec3(0.,-1.,0.);
        vec3 T=normalize(baseT-n*dot(baseT,n));
        float shf=(info.g-.5)*.24;
        vec3 T1=normalize(T+n*(-.08+shf));
        vec3 T2=normalize(T+n*(.14+shf*1.2));
        float s1=sqrt(max(0.,1.-pow(dot(T1,hVec),2.)));
        float s2=sqrt(max(0.,1.-pow(dot(T2,hVec),2.)));
        float wrapH=sat((ndlH+.32)/1.32);
        float hAtt=smoothstep(-.15,.26,ndlH)*sh;
        vec3 lobeR=vec3(1.,.97,.93)*pow(s1,96.)*.16*hAtt;
        vec3 lobeTRT=(lin*2.4+vec3(.04,.022,.012))*pow(s2,22.)*.42*hAtt;
        float bHair=pow(1.-nvH,3.)*(.20+.80*pow(sat(dot(view,-sun)*.5+.5),2.))*sh;
        vec3 rimH=(lin*1.5+vec3(.045,.028,.016))*sunLux*bHair*.38;
        lit=lin*(envFill*totalAO+sunLux*(wrapH*sh*(.82+.18*totalAO)));
        lit+=sunLux*(lobeR+lobeTRT)*totalAO+rimH+envHorizon*(.025+.065*rim)*(lin*3.+vec3(.04))*totalAO;
      }else{
        float directC=pow(nlH,.82)*sh;
        lit=lin*(envFill*totalAO+sunLux*directC*(.85+.15*totalAO));
        if(trim.g>.02&&trim.b<.5){
          float invR=1./mix(.82,.56,trim.g);
          float sin2h=max(1.-ndhH*ndhH,.0078125);
          float charlieD=(2.+invR)*pow(sin2h,invR*.5)*.15915494;
          float vis=1./max(.15,4.*(nlH+nvH-nlH*nvH));
          vec3 sTint=mix(vec3(.74),base*1.12,.68);
          lit+=min(vec3(.45),sunLux*charlieD*vis*nlH*sh*sTint*(.18*trim.g));
          lit+=pow(1.-nvH,3.2)*sTint*envFill*(.12*trim.g)*totalAO;
        }else{
          float rS=clamp(info.b,.28,.72);
          float fS=.04+.96*pow5(1.-vdhH);
          float spS=distribution(ndhH,rS*rS)*smith(nvH,nlH,rS*rS);
          lit+=min(vec3(1.2),sunLux*spS*fS*nlH*sh)+envHorizon*fS*(.22*(1.-rS))*totalAO;
        }
      }
      vec3 color=sqrt(max(vec3(0.),lit));
    #else
      vec3 color=daylight(base,n,world,sh,max(.316,info.b),.962,gloss)*shadow;
      float facing=dot(n,sun);
      float front=max(0.,facing);
      float opposite=max(0.,-facing);
      float soft=1.-sh*smoothstep(-.203,.597,facing);
      // Preserve the hue of irradiance under the trees while warming the
      // thin parts of the skin and softening the hard light boundary.
      vec3 bounce=mix(vec3(.159,.139,.121),vec3(.09,.074,.063),head);
      color+=skin*soft*(base*bounce*(.928-.122*n.y)+vec3(.005+.011*skylight));
      color+=base*vec3(.161,.136,.111)*faceLight*(1.-sh)*(.46+.54*rim);
      color+=base*vec3(.159,.091,.061)*faceLight*sh*(1.-front)*(.526+.474*rim);
      color+=vec3(.061,.023,.012)*skin*opposite*sh*rim;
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
    #endif
    #ifdef COCKPIT_VISITOR
      gl_FragColor=vec4(climateLit(color,world),coverage);
    #else
      gl_FragColor=vec4(fogged(color,world),coverage);
    #endif
  #endif
  #endif
}`;
// Bind-space sleeve ends, in metres from the ground. One sleeve of the
// red henley is rolled up, while the other still reaches the wrist.
const cuffs={m06:[1.167,0],m20:[1.18,1.18],m09:[1.364,1.364],
  m11:[1.378,1.378],m16:[1.364,1.364]};

// Where an arm starts and which way it hangs in bind space, seen from the
// front as [out, down from the eyes]. The slope runs .46 from shoulder to wrist.
export function sleeveAxis(joints){
  const [[a,b],[c,d]]=['R UpperArm','R Hand'].map(k=>[Math.abs(joints[k][0]),joints.REye[1]-joints[k][1]]);
  const x=c-a,y=d-b,k=.46/(x*x+y*y);
  return new T.Vector4(a,b,x*k,y*k)
}

// Puts one figure into the jacket of a motorcycle rider.
export function race(shader,jacket){
  if(!shader||shader.jacket===jacket)return;
  const {uniforms,defines}=shader,dyes=['cloth','band','line'].map(part=>new T.Vector3(...jacket[part]));
  shader.jacket=jacket;
  if(uniforms.jacket)uniforms.jacket.value=dyes;else uniforms.jacket={value:dyes};
  if(!defines.RACER){defines.RACER=1;shader.needsUpdate=true}
}

// Gym clothes: {pants,hem,calf}. Colors are linear. With a hem the pants are
// shorts and calf is the skin below them, without one it is the side stripe.
export function dressForGym(shader,asset,{pants,hem=0,calf=[0,0,0]}){
  if(!shader)return;
  const at=name=>({value:new T.Vector3(...asset.joints[name])});
  Object.assign(shader.uniforms,{sport:{value:new T.Vector4(...pants,hem)},calf:{value:new T.Vector3(...calf)},knee:at('L Calf'),ankle:at('L Foot')});
  shader.defines.SPORT=1;shader.needsUpdate=true
}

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
  if(asset.hero){
    const charId=actor.character||actor.crowdSource?.id||(asset.id==='hero-m'?'m04':'f14');
    const pal=heroPalette(charId);
    shader.defines.HERO_VISITOR=1;
    shader.uniforms.heroUpper={value:new T.Vector3(...pal.upper)};
    shader.uniforms.heroLower={value:new T.Vector3(...pal.lower)};
    shader.uniforms.heroHair={value:new T.Vector3(...pal.hair)};
    shader.uniforms.heroSkin={value:new T.Vector3(...pal.skin)};
    shader.uniforms.sleeve={value:sleeveAxis(asset.joints)};
  }else if(attrs?.region?.getX(0)===0&&attrs.mimic?.getZ(0)===0){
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
    const distant=!asset.hero&&range.value>10.84;
    if(distant!==!!shader.defines.FAR_VISITOR){
      if(distant)shader.defines.FAR_VISITOR=1;
      else delete shader.defines.FAR_VISITOR;
      shader.needsUpdate=true
    }
  };
  return shader
}
