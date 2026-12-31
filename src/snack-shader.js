import {common,relief} from './light.js';
import {sleeveTransform} from './kayak-arms.js';
import {textiles} from './cockpit-fabric.js';

const varyings=`
varying vec3 vPosition,vNormal,vLocal,vAxis,vTint;
varying vec2 vUv;
varying float vId,vCut,vEnclosure;
`;

// A single opaque draw contains the portion, serving dish, gloves and
// sleeves. The close directional shadow follows exactly the same pose.
export const vertex=`
${varyings}
${sleeveTransform}
attribute float tile,enclosure;
attribute vec3 tint;
uniform mat4 poses[4],snackVP;
uniform float portions,drained,loaded;
uniform vec4 liquid,notch;
uniform vec2 wave;
uniform vec3 floating;
void main(){
  float gate=floor(tile/512.);
  if((gate>6.5&&abs(gate-6.-portions)>.5)||
     (gate<6.5&&gate>portions)){
    gl_Position=vec4(2.,2.,2.,1.);return;
  }
  float id=mod(tile,64.);
  if(dressed>.5&&id==10.){gl_Position=vec4(2.,2.,2.,1.);return;}
  int part=int(mod(floor(tile/64.),8.));
  vec3 p=position,n=normal;
  if(part==5){
    if(loaded<.5){gl_Position=vec4(2.,2.,2.,1.);return;}
    part=0;
  }else if(part==6){
    p.y-=.0398*drained;
    p.xz*=1.-.226*drained;
    part=3;
  }
  if(id==10.||id==11.)fitSleeve(p,n);
  vCut=0.;
  // Compress the bitten end in the direction of the mouth. Retaining the
  // interior of every layer closes the crumb and exposes the filling.
  if(part==0&&notch.w<.5&&id!=1.&&id!=3.){
    float lateral=notch.y>.5?p.x:dot(p.xz,vec2(notch.z,-notch.x));
    float taper=(notch.y>.5?6.:14.)*lateral*lateral;
    float ripple=.00156*sin(533.*lateral)+.00081*cos(841.*lateral+1.21);
    float distanceIn=dot(notch.xyz,p)-notch.w-taper-ripple;
    if(distanceIn>0.){
      vCut=distanceIn;
      p-=notch.xyz*(distanceIn*.969);
      vec3 tangent=notch.y>.5?vec3(1.,0.,0.):vec3(notch.z,0.,-notch.x);
      vec3 face=normalize(notch.xyz-tangent*(lateral*(notch.y>.5?12.:28.)+.231*cos(533.*lateral)));
      n=normalize(mix(n,face,smoothstep(.0,.0034,distanceIn)));
    }
  }
  if(part==4||id==12.||id==14.){
    float lift=part==4?1.:clamp((p.y-liquid.x)/(liquid.y-liquid.x),0.,1.);
    vec3 shift=part==4?floating:vec3(wave,-(liquid.y-liquid.x)*drained);
    float change=lift*(dot(p.xz,shift.xy)+shift.z);
    float r=liquid.z+liquid.w*(p.y-liquid.y);
    p.xz*=1.+liquid.w*change/max(.009,r);
    p.y+=change;
    n.xz-=shift.xy*n.y*lift;
    part=0;
  }
  mat4 pose=poses[part];
  vPosition=(pose*vec4(p,1.)).xyz;
  vNormal=normalize(mat3(pose)*n);
  vEnclosure=enclosure;
  vAxis=normal;vLocal=position;vTint=tint;vId=id;vUv=uv;
  if((id==12.||id==14.)&&abs(normal.y)<.67)vUv.y=p.y*1000.;
  #ifdef PORTION_SHADOW
    gl_Position=snackVP*vec4(vPosition,1.);
  #else
    gl_Position=projectionMatrix*vec4(vPosition,1.);
  #endif
}`;

const light=`uniform mat4 eyePose;
#define VIEW_EYE eyePose[3].xyz
`+common+relief+varyings+`
uniform mat4 snackVP;
uniform sampler2D pantry;
uniform sampler2DShadow snackMap;
uniform vec3 lamp;
uniform vec4 liquid,fridge;
uniform float served,inside,late,drained,variant,cuisine,shadeStep,shadePitch,meter;
uniform vec4 holdPoints[2];

vec3 windowLight(vec3 ray,float rough){
  vec3 r=mat3(eyePose)*ray;
  float grain=texture2D(pantry,.461*r.xy+.619*r.yz).r-.49;
  float blur=rough*.092;
  if(inside>.5){
    float pane=smoothstep(.35-blur,.46+blur,r.y+.107*r.x);
    vec3 room=mix(vec3(.221,.102,.044),vec3(.884,.667,.401),pane);
    float row=abs(fract(.034+1.427*r.x+.377*r.z)-.5);
    return room*(.83+.167*grain)+vec3(.453,.415,.307)*
      smoothstep(.26-blur,.36+blur,row)*smoothstep(-.16,.025,r.y);
  }
  float h=r.y+grain*.096;
  vec3 ground=mix(vec3(.163,.141,.094),vec3(.633,.454,.23),sat(h+1.+grain));
  vec3 treeline=mix(vec3(.086,.137,.095),vec3(.548,.226,.041),sat(.41+1.284*grain));
  vec3 horizon=mix(ground,treeline,smoothstep(-.064-blur,.015+blur,h));
  return mix(horizon,skybox(r),smoothstep(.031-blur,.226+blur,h));
}

// Specular traces of the openings behind the camera. Align these to
// world directions so they travel across glass and glaze while turning.
// Two panes, a narrow mullion, and a softer patch of reflected sky.
float windows(vec3 ray,float blur){
  vec3 r=mat3(eyePose)*ray;
  float side=abs(dot(r.xz,vec2(.762,.647)));
  float edge=abs(dot(r.xz,vec2(.511,-.86)));
  float broad=1.-smoothstep(.018,.129+.31*blur,side);
  float rim=1.-smoothstep(.009,.024+.13*blur,abs(side-.087));
  float lintel=smoothstep(-.878,-.291,r.y)*(1.-smoothstep(.218,.627,r.y));
  float sky=1.-smoothstep(.023,.21+.21*blur,edge);
  return lintel*(broad+.616*rim+.431*sky)*(.863+.137*inside);
}

float castShadow(){
  if(shadeStep<=0.)return 1.;
  // Scale the receiving bias with the shadow texel in metres. A wide
  // two-handed tray has coarser texels than a single cup. Use the smooth
  // surface, so crumbs and fabric normals cannot carve stripes into it.
  vec3 face=normalize(vNormal);
  if(dot(face,vPosition)>0.)face=-face;
  float cosine=sat(dot(face,lamp));
  float reach=(highQuality<.5?1.107:1.591)*shadePitch;
  float offset=.000151+reach*sqrt(max(0.,1.-cosine*cosine));
  vec3 p=(snackVP*vec4(vPosition+offset*face,1.)).xyz*.5+.5;
  if(max(abs(p.x-.5),abs(p.y-.5))>.496||p.z<0.||p.z>1.)return 1.;
  p.z-=.000149+.000451*(1.-cosine);
  vec2 a=vec2(.519,.313)*shadeStep;
  if(highQuality<.5)return texture(snackMap,p);
  return .25*(texture(snackMap,p+vec3(a,0.))+texture(snackMap,p-vec3(a,0.))+
    texture(snackMap,p+vec3(a.y,-a.x,0.))+texture(snackMap,p-vec3(a.y,-a.x,0.)));
}

float handAO(vec4 point){
  if(point.w<=.0)return 1.;
  float q=length(vPosition-point.xyz)-point.w;
  return .674+.326*smoothstep(-.022,.043,q);
}

// The world meter and shadow cascades are shared with the scene. The
// small local shadow resolves material contact at millimetre distances.
vec3 illuminate(vec3 base,vec3 n,float ao,float rough,float spec,float metal,float scatter){
  vec3 v=normalize(-vPosition),r=reflect(-v,n);
  vec3 world=(eyePose*vec4(vPosition,1.)).xyz,N=mat3(eyePose)*n;
  float edge=sat(1.-dot(n,v)),f=edge*edge*edge*edge;
  float contact=castShadow();
  float sunlight=inside>.5?1.:visibility(world,N);
  float incident=dot(n,lamp);
  float diffuse=pow(sat((incident+scatter)/(1.+scatter)),.81);
  float up=inside>.5?n.y:N.y;
  vec3 bounce=inside>.5?vec3(1.):sqrt(max(vec3(.1),indirectLight(world,N)));
  vec3 ambient=mix(vec3(.612,.654,.719),vec3(.608,.627,.673),late)*(.901+.119*up);
  vec3 key=mix(vec3(.631,.549,.433),vec3(.753,.539,.318),late);
  if(inside>.5){
    ambient=vec3(.618,.583,.55)*(.951+.12*up);
    key=vec3(.621,.538,.449);
  }
  // Warm bounce from the food, wood table or ground below the hand.
  ambient+=vec3(.134,.082,.038)*sat(.42-up);
  ambient*=1.-.439*vEnclosure;
  float source=sunlight*mix(contact,1.,scatter*.26)*(1.-.157*vEnclosure);
  float crease=.767+.233*contact;
  if(vId>11.5&&vId<14.5){
    // Subsurface transmission softens the hard outline of a shadow in
    // liquid. The fingers still occlude the glass in the near field.
    float through=abs(vId-13.)<.5?.271:.769;
    crease=mix(crease,1.,through);
    source=mix(source,sunlight*(.774+.184*contact),through);
  }
  vec3 color=base*(ambient*mix(vec3(1.),bounce,.586)*crease+key*source*diffuse);
  color+=base*vec3(.141,.072,.024)*scatter*max(0.,-incident)*source;
  float smoothness=1.-rough;
  float sharp=pow(sat(dot(r,lamp)),mix(5.,234.,smoothness*smoothness));
  float gleam=spec*(.19+.79*smoothness)*sharp*source;
  color+=gleam*mix(vec3(1.,.941,.872),vec3(1.,.816,.62),late);
  if(spec>.141||metal>.1){
    vec3 reflectance=windowLight(r,rough);
    float F=spec*mix(.022,.251,smoothness)+f*.37*smoothness;
    color=mix(color,reflectance,clamp(F+.53*metal,.0,.92));
    if(abs(vId-4.)<.5){
      float opening=windows(r,rough)*(.57+.43*sunlight);
      color=mix(color,vec3(.949,.922,.895),sat(.427*opening));
    }
  }else{
    color+=f*spec*mix(vec3(.187,.191,.221),vec3(.727,.584,.439),sunlight);
  }
  color*=ao*mix(1.,meter,.519);
  vec3 over=max(vec3(0.),color-.854);
  return min(vec3(1.),min(color,vec3(.854))+over/(1.+6.31*over));
}
`;

// A poured rosetta. The feather widths and joined stem live in the
// liquid surface, so perspective foreshortens the foam correctly.
const beverages=`
float rosetta(vec2 q,float pixel,float curl){
  float x=q.x-.034*sin(q.y*5.+.32)+.014*curl;
  float y=q.y+.013*curl;
  float milk=0.;
  float span=variant==2.?.134:.101;
  for(int j=0;j<10;j++){
    float k=float(j);
    float reach=variant==2.?6.:9.;
    if(k>reach)break;
    float f=k/reach;
    float w=.281+.371*pow(max(.0,sin(3.14159*(.129+.826*f))),.751);
    float t=abs(x)/w;
    float bow=.348+.098*cos(2.511*f);
    float line=-.622+f*.845+bow*pow(t,1.467)-.031*sin(6.*t+f*7.);
    float width=span*(1.-smoothstep(.521,1.,t))*(.41+.164*cos(f*4.121));
    float ribbon=1.-smoothstep(width,width+pixel,abs(y-line));
    milk=max(milk,ribbon*(1.-smoothstep(.81,1.017,t)));
  }
  float stem=.023+.022*(.68-y);
  milk=max(milk,(1.-smoothstep(stem,stem+pixel,abs(x)))*smoothstep(-.774,-.647,y)*
    (1.-smoothstep(.221,.428,y)));
  vec2 p=vec2(x,(y-.469)*.961);
  p.y-=.237*sqrt(abs(x));
  float heart=length(p*vec2(.836,1.));
  return max(milk,1.-smoothstep(.172,.172+pixel,heart));
}

vec3 brew(vec3 base,vec4 grain,float id,inout float height){
  vec2 uv=mat2(.949,.316,-.316,.949)*vec2(vUv.x,-vUv.y);
  float radius=length(uv);
  float swirl=texture2D(pantry,uv*.662+vec2(.317,-.21)).r-.5;
  float peel=grain.b-.514;
  float spice=grain.r-.487;
  float crown=smoothstep(.71,.966,radius+.084*swirl+.037*peel);
  float iris=sin(64.*radius+swirl*12.6+spice);
  height=.191*swirl+peel*.171+.091*crown;
  if(id==19.){
    float precisionPixel=clamp(.642*length(fwidth(uv)),.004,.057);
    // Each sip draws the fine foam toward the lip and breaks the
    // rosetta into the coffee. A light halo remains on the crema.
    vec2 pull=uv+drained*vec2(.31*swirl+.079*uv.y,.383-.21*uv.y+.658*swirl);
    float cream=variant==1.?0.:rosetta(pull*.911,precisionPixel*(1.+drained*3.1),swirl);
    cream*=1.-smoothstep(.021,.914,drained+.227*drained*peel);
    if(variant==3.||variant==4.)cream*=.617;
    float edge=.476*crown+.143*iris+.187*peel;
    float white=sat(.637+swirl*1.148+.137*spice+.277*edge);
    vec3 nectar=mix(base*vec3(.681,.516,.38),base*vec3(1.179,1.283,1.341),white);
    nectar=mix(nectar,vec3(.939,.716,.476),sat(.17+.16*iris+.24*crown+.14*edge));
    nectar*=1.-.219*smoothstep(.841,.991,radius+.061*swirl);
    vec3 froth=vec3(1.,.951,.839)*(1.+.137*peel+.123*swirl);
    float bubble=1.-smoothstep(.031,.143,grain.b);
    nectar=mix(nectar,froth,sat(cream*.934+.059*swirl));
    nectar*=1.-bubble*(.26+.31*crown);
    if(variant==3.||variant==4.){
      float dust=smoothstep(.674,.867,grain.g)*smoothstep(.521,.782,grain.r);
      nectar=mix(nectar,vec3(.338,.124,.043),dust*.693);
    }
    height+=peel*.392+.184*cream+.011*iris;
    return nectar;
  }
  vec3 dark=base*(.821+.268*swirl+.081*spice);
  vec3 crema=mix(vec3(.339,.182,.063),vec3(.839,.579,.281),sat(.541+.732*peel));
  float gas=.321+.312*swirl+.177*iris+.167*peel;
  return mix(dark,crema,sat(crown*gas));
}

float fizz(vec2 uv,float pitch,float velocity){
  vec2 grid=uv*vec2(.187,.113)*pitch;
  grid.y-=served*velocity;
  float random=hash12(floor(grid)+3.711);
  float travel=hash12(floor(grid)+7.841);
  vec2 delta=fract(grid)-.18-.64*vec2(random,travel);
  delta.y*=1.64;
  float d=length(delta),r=.044+.112*travel*travel;
  float pixel=clamp(length(fwidth(grid))*.383,.016,.167);
  float ring=1.-smoothstep(.016,.016+pixel,abs(d-r));
  return ring*smoothstep(.583,.947,random)*min(1.,r/pixel);
}
vec3 amber(vec3 base,vec3 n,float id,vec4 grain,inout float height){
  vec3 v=normalize(-vPosition);
  float thickness=sat(dot(v,n));
  float h=sat((vLocal.y-liquid.x)/(liquid.y-liquid.x));
  float dark=.618+.382*pow(thickness,.698);
  float contour=sin(h*3.18);
  float field=texture2D(pantry,vUv*.0121).r-.491;
  float bubbles=fizz(vUv,1.,.873)+.731*fizz(vUv+5.81,1.814,1.773);
  // Small groups nucleate on the bottom of the glass and stream upward.
  float column=.5+.5*cos(vUv.x*.244+1.17*sin(.174*vUv.x)+.081*sin(vUv.y*.174));
  float ascent=fizz(vUv*vec2(.73,1.42)+4.814,1.13,3.017);
  bubbles+=ascent*smoothstep(.649,.971,column)*1.291;
  height=.109*grain.r+.299*bubbles;
  if(id==14.&&variant==1.)return base*(.914+.162*grain.r+.064*field);
  vec3 interior=base*(.736+.266*contour+.083*h+.194*field);
  vec3 edge=base*vec3(.801,.617,.329);
  vec3 rim=vec3(1.,.722,.323)*pow(1.-thickness,3.)*.29;
  vec3 glass=mix(edge,interior,dark)+rim;
  glass+=vec3(.29,.238,.187)*bubbles;
  if(id==12.){
    float lightThrough=pow(sat(dot(-lamp,v)),.76);
    float clearBand=exp(-12.81*(thickness-.82)*(thickness-.82));
    // Deeper amber along longer paths, golden at the foot and near
    // the thin edges. Keep a narrow shaft of transmitted daylight.
    float shaft=exp(-52.11*(thickness-.722)*(thickness-.722));
    float caustic=exp(-14.37*(h-.367)*(h-.367));
    float lumen=smoothstep(.38,.857,thickness);
    vec3 through=mix(vec3(.646,.447,.373),vec3(.811,.713,.599),1.-h);
    glass*=through;
    glass+=base*(.427+.573*lightThrough)*vec3(.091,.252,.113)*clearBand;
    glass+=base*vec3(.181,.358,.233)*(.711*caustic+.419*shaft);
    glass*=mix(vec3(.218,.193,.279),vec3(.986,.948,.872),lumen);
    glass*=.791+.209*smoothstep(.031,.226,h);
    glass*=1.-.21*smoothstep(.883,1.,h);
  }
  glass*=.773+.227*smoothstep(.018,.089,h);
  return glass;
}
`;

const pantry=`
// Unwrap fine relief from real distances, with continuous blends between
// the three projections across curved fruit, folded dough and toasted bread.
vec4 pantryGrain(float period){
  vec3 p=vLocal/period;
  vec3 n=vAxis*vAxis;n=n*n;
  n/=max(.000001,n.x+n.y+n.z);
  return texture2D(pantry,p.xy)*n.z+texture2D(pantry,p.xz)*n.y+
    texture2D(pantry,p.yz)*n.x;
}
float checks(vec2 p){
  vec2 f=p*.042;
  vec2 w=clamp(fwidth(f),vec2(.001),vec2(.482));
  vec2 stripe=smoothstep(-w,w,abs(fract(f)-.5)-.25);
  return abs(stripe.x-stripe.y);
}
float pressed(vec2 p,float spacing){
  vec2 q=abs(fract(vec2(p.x+p.y,p.x-p.y)/spacing+.5)-.5)*spacing;
  float px=clamp(length(fwidth(p))*.584,.093,2.);
  return 1.-smoothstep(.363,.872+px,min(q.x,q.y));
}
`;

export const solid=light+textiles+pantry+beverages+`
void main(){
  float id=floor(vId+.5);
  vec3 n=normalize(vNormal);
  vec3 view=normalize(-vPosition);
  if(dot(n,view)<0.)n=-n;
  vec3 base=vTint;
  float ao=1.,rough=.623,spec=.113,metal=.0,scatter=.127;
  bool cloth=(id>=9.&&id<=11.)||(id>=15.&&id<=17.);
  // The performance setting shares a draw for closed solids and open
  // paper, leaves and garnishes. Skip relief work on the hidden insides
  // of solids. Retain a shaded colour at the pinholes of the stitching.
  if(highQuality<.5&&!gl_FrontFacing&&
    (cloth||(id>=12.&&id<23.)||(id>=32.&&id<36.))){
    float fill=.653+.104*n.y+.419*sat(dot(n,lamp));
    vec3 c=base*((1.-.47*vEnclosure)*fill);
    if(inside<.5){
      lampSide=mat3(eyePose)*n;
      c=climateLit(c,(eyePose*vec4(vPosition,1.)).xyz);
    }
    gl_FragColor=vec4(c,1.);
    return;
  }
  if(cloth){
    float wear=0.;
    clothSurface(id,n,base,ao,wear);
    rough=.822;spec=.036+wear*.116;scatter=.057;
  }else{
    vec4 g=pantryGrain(.0711);
    vec3 p=vLocal*1000.;
    float broad=texture2D(pantry,vec2(p.x+p.z*.83,p.y-.661*p.z)*.0064).r-.502;
    float fibre=g.r-.491;
    float shell=g.g-.512;
    float pores=g.b-.518;
    float height=fibre,depth=.00032;
    ao=handAO(holdPoints[0])*handAO(holdPoints[1]);
    if(id==1.||id==2.||id==3.||id==49.){
      // Fibres, raised crimping on sleeves, and unprinted checks in the
      // greaseproof lining. Color stays attached to each folded corner.
      rough=.872;spec=.038;scatter=.179;
      height+=.16*pores;base*=.984+.109*fibre+.103*broad;
      depth=.000261;
      if(id==2.){
        float ribs=cos(3.711*vUv.x+.037*vUv.y+.369*fibre);
        ribs*=1.-smoothstep(.73,1.939,fwidth(vUv.x));
        base*=.986+.061*ribs+.137*shell;
        height+=.39*ribs;depth=.000353;
      }
      if(id==3.){
        vec2 paper=vUv+vec2(fibre,pores)*.189;
        float pattern=checks(paper);
        float crease=sin(.293*p.x+.616*p.y-.14*p.z+4.827*broad);
        vec3 stock=vec3(.978,.921,.831)*(.973+.173*broad);
        base=mix(stock,base,.092+.837*pattern);
        float stain=texture2D(pantry,vUv*.0083+vec2(.186,-.391)).r;
        float oil=smoothstep(.513,.643,stain+.042*fibre+.027*shell);
        base*=mix(vec3(1.),vec3(.941,.866,.787),oil);
        base*=.991+.059*crease+.107*fibre;
        spec+=.077*oil;rough-=.174*oil;
        height+=.381*crease;depth=.000459;
      }
    }else if(id==4.||id==5.||id==6.){
      if(id==6.){
        float streak=texture2D(pantry,p.xy*vec2(.0201,.0021)).r-.491;
        height=streak+.217*fibre;
        base*=.832+.481*streak+.136*fibre;
        rough=.588;spec=.137;depth=.000211;
      }else{
        metal=id==5.?.961:0.;
        rough=id==5.?.127:.123;
        spec=id==5.?.876:.614;
        height=.271*fibre;depth=.000061;
        base*=.997+.031*broad;
      }
    }else if(id==12.||id==14.){
      base=amber(base,n,id,g,height);
      rough=.224;spec=id==12.?.229:.263;depth=.00066;
      scatter=.511;
    }else if(id==13.||id==43.){
      // Lacy bubbles are bright on their lips, slightly translucent and
      // amber at the narrow border where foam and liquid meet.
      float rim=smoothstep(.13,.34,g.b);
      float body=smoothstep(liquid.y-.004,liquid.y+.003,vLocal.y+.002*fibre);
      base=mix(base*vec3(.751,.562,.374),base,body);
      float hollows=1.-smoothstep(.026,.381,g.b);
      base*=.804+.126*rim+.214*pores+.184*fibre+.151*broad-.187*hollows;
      height=pores+.429*fibre;depth=.001122;
      rough=.494;spec=.157;scatter=.39;
    }else if(id==18.||id==19.){
      base=brew(base,g,id,height);
      rough=id==18.?.146:.293;spec=id==18.?.421:.233;
      depth=.000384;scatter=.133;
    }else if(id==20.||id==41.){
      depth=.000283;height=pores*.831+fibre;
      rough=.124;spec=.788;scatter=.72;
      base*=.908+.133*shell+.136*fibre;
      if(id==20.){
        // Visible ice picks up color from the drink just below the surface.
        float wet=1.-smoothstep(-.004,.011,vLocal.y-liquid.y);
        vec3 transmitted=mix(fridge.rgb,vec3(.996,.974,.853),.392+.34*fibre);
        base=mix(base,transmitted,.473+.415*wet);
        height+=.717*shell+.521*pores;
        depth=.000594;
      }
    }else if(id==21.||id==22.){
      bool fried=id==21.;
      float ridges=smoothstep(.142,.811,g.g);
      float pepper=(1.-smoothstep(.032,.141,g.b))*smoothstep(.295,.7,g.r);
      float toasted=sat(.147+fibre*1.237-.371*shell);
      vec3 crust=mix(vec3(.528,.379,.262),vec3(1.195,1.147,1.103),ridges);
      crust*=1.031+.308*broad+.237*fibre-.119*toasted;
      base*=mix(vec3(1.),crust,fried?.911:.49);
      base*=1.-pepper*(fried?.593:.321);
      ao*=.791+.209*ridges;
      height=.792*shell+.616*fibre+.213*pores;
      depth=fried?.002271:.000941;
      scatter=fried?.164:.31;rough=fried?.483:.529;
      spec=.142+.099*ridges;
    }else if(id==23.||id==24.||id==34.||id==42.||id==47.){
      float flour=texture2D(pantry,vLocal.xz/.0241).r-.49;
      float bake=.719*broad+.541*fibre+.094*pores;
      vec3 crumb=mix(vec3(.586,.435,.327),vec3(1.157,1.169,1.192),sat(.731+bake));
      bool outside=id==23.||id==24.;
      base*=mix(vec3(1.),crumb,outside?.876:.392);
      height=.741*fibre+.526*pores+.413*flour;
      depth=id==23.?.001087:.000573;
      scatter=.287;spec=id==24.?.287:.099;rough=id==24.?.417:.679;
      if(id==34.){
        float lattice=pressed(vUv,9.43);
        height=.951*lattice+.411*height;
        base*=mix(vec3(.727,.648,.59),vec3(1.119,1.097,1.124),lattice);
        depth=.001441;
      }else if(id==47.){
        float holes=1.-smoothstep(.057,.227,g.b);
        base*=1.-holes*.337;height+=.615*pores;depth=.001393;
      }
    }else if(id==25.||id==26.||id==27.||id==36.){
      bool steak=id==36.;
      float scorch=.629*fibre+.617*broad+.137*pores;
      float ridges=0.;
      if(id==25.&&cuisine==1.){
        float stripe=abs(fract((p.y+.37*p.x+1.576*broad)*.053)-.5);
        ridges=(1.-smoothstep(.051,.133,stripe))*(.79+.471*broad);
        scorch-=.731*ridges;
      }
      base*=vec3(1.,.961,.898)*(1.+.539*scorch+.214*shell);
      height=.682*shell+.726*fibre+.311*pores-.264*ridges;
      depth=steak?.001996:id==25.?.000314:.000916;
      rough=steak?.541:id==25.?.241:.371;
      spec=steak?.177:.411;
      scatter=.117;
    }else if(id==29.||id==32.){
      float oil=sat(.427+fibre*.746+shell*.36);
      float toasted=cuisine==2.?smoothstep(.063,.369,-.873*broad-.74*fibre):0.;
      base*=1.+.09*shell+.073*broad;
      base=mix(base,base*vec3(.676,.427,.29),toasted);
      if(cuisine==2.&&id==29.){
        float baked=texture2D(pantry,p.xy*vec2(.0191,.0138)+.017*broad).r;
        float blister=smoothstep(.603,.817,baked+.061*pores+.077*shell);
        float mozzarella=smoothstep(.041,.287,broad-.433*fibre);
        base=mix(base,vec3(1.,.891,.643),mozzarella*.67);
        base=mix(base,base*vec3(.61,.341,.186),blister*.913);
        oil=sat(oil+.211*baked-.47*blister);
      }
      height=.649*fibre+.146*pores+.271*shell;
      depth=id==32.?.000351:.000797;
      spec=.261+.18*oil;rough=.319-.103*oil;scatter=.371;
    }else if(id==33.){
      float frost=sin(3.781*p.y+.341*p.x+.384*p.z+7.371*broad+1.77*fibre);
      float scoop=.617*shell+.61*fibre+.216*pores+.217*frost;
      base*=.984+.112*scoop+.146*broad;
      height=scoop;depth=.001237;rough=.517;spec=.162;scatter=.45;
    }else if(id==31.||id==37.||id==46.){
      float vein=cos(vUv.y*27.716-4.237*abs(vUv.x));
      base*=.961+.234*broad+.137*fibre+.062*vein;
      height=.173*vein+fibre;depth=.000847;
      scatter=.471;rough=.377;spec=.214;
    }else{
      base*=.961+.139*fibre+.124*broad;
      height=fibre+.346*shell;depth=.000621;
      rough=.419;spec=.149;scatter=.29;
      if(id==30.||id==35.||id==39.||id==40.||id==45.||id==48.){
        rough=.211;spec=.373;depth=.000314;scatter=.348;
      }
    }
    if(vCut>.00001){
      float exposed=smoothstep(.00011,.00381,vCut);
      vec3 flesh=base;
      if(id==23.||id==24.||id==38.)flesh=vec3(.93,.81,.587);
      if(id==21.)flesh=vec3(.863,.681,.348);
      if(id==25.)flesh=vec3(.742,.403,.303);
      if(id==36.)flesh=vec3(.561,.317,.182);
      float air=.861+.263*pores+.297*shell+.187*fibre;
      base=mix(base,flesh*air,exposed);
      height+=exposed*(.49*shell+.731*pores);
      depth+=exposed*.000962;spec*=1.-.463*exposed;
    }
    if((id==1.||id==4.)&&drained>.01&&liquid.w>.0&&fridge.w==.0&&
       dot(vLocal.xz,vAxis.xz)<-.001){
      float line=(vLocal.y-liquid.y)+.00133*fibre+.00271*broad;
      float wet=smoothstep(-.003,.0,line+drained*(liquid.y-liquid.x))*(1.-smoothstep(-.001,.0,line));
      float stain=1.-smoothstep(.00027,.00232,abs(line+.00093));
      base=mix(base,vec3(.511,.213,.053),sat(wet*(.117+.386*stain+.116*fibre)));
    }
    // The food fills the frame at 30 cm. Measure gradients in a
    // tighter coordinate system than the campus material pass.
    n=surfaceNormal(vPosition*2.37,n,height,depth*2.37);
  }
  vec3 color=illuminate(base,n,ao,rough,spec,metal,scatter);
  if(id==12.||id==14.){
    float h=sat((vLocal.y-liquid.x)/(liquid.y-liquid.x));
    float glow=sin(3.14159*h)*sat(dot(n,view))*.097;
    color+=base*(.053+glow);
  }
  if(cloth){
    float rim=pow(sat(1.-dot(n,view)),2.717);
    color+=mix(vec3(.036,.031,.026),vec3(.071,.086,.103),sat(.491+n.y))*
      rim*(1.-vEnclosure*.67);
  }
  if(inside<.5){
    lampSide=mat3(eyePose)*n;
    color=climateLit(color,(eyePose*vec4(vPosition,1.)).xyz);
  }
  gl_FragColor=vec4(color,1.);
}`;

// Draw the transparent shell just once over the opaque drink and hands.
// The last channel in the surface atlas describes a convex water bead.
export const clear=light+`
uniform mat4 poses[4];
void main(){
  vec3 view=normalize(-vPosition),n=normalize(vNormal);
  if(dot(view,n)<0.)n=-n;
  vec4 g=texture2D(pantry,vUv*.0123);
  float wet=smoothstep(.289,.546,g.a);
  float cap=smoothstep(.0,.003,vLocal.y-liquid.y-.016);
  float dry=smoothstep(.001,.012,vLocal.y-liquid.x);
  float beads=wet*(1.-cap)*dry;
  bool drop=vId>7.5;
  float rib=pow(abs(vAxis.y),2.);
  vec3 face=n;
  float softness=drop?.067:.116;
  if(!drop)n=surfaceNormal(vPosition*2.37,n,g.a*beads,.002732);
  vec3 r=reflect(-view,n);
  float rim=pow(sat(1.-dot(n,view)),3.1);
  float sheen=pow(sat(dot(r,lamp)),191.);
  vec3 readback=windowLight(r,softness);
  float panel=smoothstep(.722,.933,readback.r);
  vec3 gloss=readback*(1.06+.41*panel)+vec3(.91,.822,.716)*sheen;
  float lightStrip=pow(sat(1.-abs(dot(n,normalize(vec3(.472,.066,-.183))))),24.);
  float band=lightStrip*(.15+.397*panel);
  float opening=windows(r,softness);
  float line=smoothstep(.16,.867,rib);
  float shine=sat(.307*opening+.31*line+.217*rim);
  gloss=mix(gloss,vec3(.991,.986,.973),shine);
  float alpha=.055+.484*rim+.177*rib+.269*beads+.211*panel+band+.514*sheen;
  alpha+=.296*opening+.16*line;
  // A narrow reflected opening wraps around a cylinder, and bends
  // around water beads. Use the glass axis, so it rolls with the hand.
  if(!drop){
    vec3 axis=mat3(poses[0])*vec3(0.,1.,0.);
    float viewHeight=dot(view,axis);
    float span=sqrt(max(0.,1.-viewHeight*viewHeight));
    float azimuth=dot(cross(mix(face,n,.124),view),axis)/max(span,.43);
    float shift=azimuth-(.693+.098*lamp.x+.027*lamp.y)+.0087*(g.r-.5);
    float frost=1.-smoothstep(.003,.103,abs(shift));
    float strip=1.-smoothstep(.009,.047,abs(shift));
    float second=1.-smoothstep(.014,.077,abs(shift+1.473));
    float highlight=(.79*strip+.18*frost+.273*second)*(1.-rib)*smoothstep(.39,.847,span);
    float factor=smoothstep(liquid.x-.006,liquid.x+.056,vLocal.y);
    highlight*=.317+.683*factor;
    float dark=beads*(1.-smoothstep(.472,.782,g.a));
    gloss=mix(gloss,vec3(.127,.074,.033),.61*dark);
    gloss=mix(gloss,vec3(.978,.972,.961),highlight);
    alpha+=.661*highlight+.069*dark;
  }
  if(drop){
    alpha=.262+.291*rim+.181*panel+.376*sheen+.173*opening;
    gloss+=mix(vec3(.213,.191,.128),vec3(.72,.77,.79),sat(-n.y))*.296;
  }
  if(!drop&&fridge.w>.0&&drained>.01){
    // Broken foam lacing clings to the initial pour and thins down the
    // exposed wall. Its position stays in glass space as the liquid moves.
    float full=liquid.y+fridge.w;
    float height=vLocal.y-full;
    float drainedHeight=(liquid.y-liquid.x)*drained;
    float edge=height+.0032*(g.g-.431)+.0017*(g.r-.5);
    float wall=smoothstep(.0,.007,height+drainedHeight)*(1.-smoothstep(-.001,.001,edge));
    float ring=1.-smoothstep(.00028,.00189,abs(edge+.00313));
    float trail=smoothstep(.491,.751,g.r+.164*g.g+.029*g.b);
    float lace=wall*sat(.361*ring+.239*trail+.139*g.b)*smoothstep(.0,.13,drained);
    gloss=mix(gloss,vec3(.971,.901,.719)*(.871+.17*g.b),lace*1.61);
    alpha+=lace*.741;
  }
  if(!gl_FrontFacing)alpha*=.41;
  gloss+=.094*beads+.121*rib+.123*band;
  gloss=min(gloss,vec3(1.));
  if(inside<.5){
    lampSide=mat3(eyePose)*n;
    gloss=climateLit(gloss,(eyePose*vec4(vPosition,1.)).xyz);
  }
  gl_FragColor=vec4(gloss,min(alpha,.883));
}`;
