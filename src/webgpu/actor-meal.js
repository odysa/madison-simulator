// First-person food and drink. Unlike the remote held object, one
// serving includes the hands, a liquid surface, bite cuts and a local
// shadow camera. Keep the same packed portion/pose IDs as snack-geometry.
import {Fn,If,attribute,cameraProjectionMatrix,float,frontFacing,mix,positionGeometry,
  sampler,samplerComparison,texture,uniformArray,uv,varying,vec3,vec4,wgslFn} from 'three/tsl';
import {actorSurface,atlas,live} from './actor-lighting.js';
import {actorNormal,reflectionHash} from './actor-reflections.js';
import {cloth} from './actor-fabric.js';
import {climateLit} from './campus-climate.js';
import {campusShadow,probe} from './campus-daylight.js';
import {environment,skyAt} from './game-lake.js';

const bite=wgslFn(`
fn portionPose(tile:f32,position:vec3f,normal:vec3f,st:vec2f,dressed:f32,
    portions:f32,loaded:f32,drained:f32,liquid:vec4f,notch:vec4f,wave:vec2f,floating:vec3f,
    dish:mat4x4f,right:mat4x4f,left:mat4x4f,side:mat4x4f,
    j0:mat4x4f,j1:mat4x4f,j2:mat4x4f,j3:mat4x4f)->mat4x4f{
  let gate=floor(tile/512.);
  let id=tile%64.;
  var part=i32(floor(tile/64.)%8.);
  if((gate>6.5&&abs(gate-6.-portions)>.5)||(gate<6.5&&gate>portions)||
     (dressed>.5&&id==10.)||(part==5&&loaded<.5)){
    return mat4x4f();
  }
  var p=position;
  var n=normal;
  if(part==5){part=0;}
  else if(part==6){
    p.y-=.0398*drained;
    p=vec3f(p.xz*(1.-.226*drained),p.y).xzy;
    part=3;
  }
  if(id==10.||id==11.){
    // Match kayak-arms.js: cuffs flex between the grip and forearm.
    var a=j0;
    var b=j1;
    if(p.x>=0.){a=j2;b=j3;}
    var rest=p-vec3f(sign(p.x)*.29,0.,0.);
    if(dressed>.5){rest.z+=.7*max(0.,rest.z-.008);}
    let t=smoothstep(.207,.348,rest.z);
    let elbow=a*(1.-t)+b*t;
    let f=smoothstep(.006,select(.104,.036,dressed>.5),rest.z);
    let cuff=mat3x3f(1.,0.,0.,0.,.913,.408,0.,-.408,.913);
    let seam=a[3].xyz+cuff*rest;
    p=mix(seam,(elbow*vec4f(rest,1.)).xyz,f);
    n=normalize(mix(cuff*n,(elbow*vec4f(n,0.)).xyz,f));
  }
  var cut=0.;
  if(part==0&&notch.w<.5&&id!=1.&&id!=3.){
    let lateral=select(dot(p.xz,vec2f(notch.z,-notch.x)),p.x,notch.y>.5);
    let taper=select(14.,6.,notch.y>.5)*lateral*lateral;
    let ripple=.00156*sin(533.*lateral)+.00081*cos(841.*lateral+1.21);
    let distanceIn=dot(notch.xyz,p)-notch.w-taper-ripple;
    if(distanceIn>0.){
      cut=distanceIn;
      p-=notch.xyz*(distanceIn*.969);
      let tangent=select(vec3f(notch.z,0.,-notch.x),vec3f(1.,0.,0.),notch.y>.5);
      let face=normalize(notch.xyz-tangent*(lateral*select(28.,12.,notch.y>.5)+.231*cos(533.*lateral)));
      n=normalize(mix(n,face,smoothstep(.0,.0034,distanceIn)));
    }
  }
  if(part==4||id==12.||id==14.){
    let lift=select(clamp((p.y-liquid.x)/(liquid.y-liquid.x),0.,1.),1.,part==4);
    let shift=select(vec3f(wave,-(liquid.y-liquid.x)*drained),floating,part==4);
    let change=lift*(dot(p.xz,shift.xy)+shift.z);
    let r=liquid.z+liquid.w*(p.y-liquid.y);
    p=vec3f(p.xz*(1.+liquid.w*change/max(.009,r)),p.y+change).xzy;
    n=vec3f(n.xz-shift.xy*n.y*lift,n.y).xzy;
    part=0;
  }
  var pose=dish;
  if(part==1){pose=right;}else if(part==2){pose=left;}else if(part==3){pose=side;}
  let point=pose*vec4f(p,1.);
  let axis=normalize((pose*vec4f(n,0.)).xyz);
  let v=select(st.y,p.y*1000.,(id==12.||id==14.)&&abs(normal.y)<.67);
  return mat4x4f(point,vec4f(axis,cut),vec4f(st.x,v,id,1.),vec4f(0.));
}`);

const localShade=wgslFn(`
fn mealContact(normal:vec3f,p:vec3f,lamp:vec3f,step:f32,pitch:f32,quality:f32,
    clip:mat4x4f,depth:texture_depth_2d,cmp:sampler_comparison)->f32{
  if(step<=0.){return 1.;}
  let face=normalize(select(normal,-normal,dot(normal,p)>0.));
  let cosine=saturate(dot(face,lamp));
  let reach=select(1.591,1.107,quality<.5)*pitch;
  let offset=.000151+reach*sqrt(max(0.,1.-cosine*cosine));
  let q=(clip*vec4f(p+offset*face,1.)).xyz*vec3f(.5,-.5,1.)+vec3f(.5,.5,0.);
  if(max(abs(q.x-.5),abs(q.y-.5))>.496||q.z<0.||q.z>1.){return 1.;}
  let z=q.z-.000149-.000451*(1.-cosine);
  let a=vec2f(.519,-.313)*step;
  let b=vec2f(-a.y,a.x);
  if(quality<.5){return textureSampleCompareLevel(depth,cmp,q.xy,z);}
  return .25*(textureSampleCompareLevel(depth,cmp,q.xy+a,z)+textureSampleCompareLevel(depth,cmp,q.xy-a,z)+
    textureSampleCompareLevel(depth,cmp,q.xy+b,z)+textureSampleCompareLevel(depth,cmp,q.xy-b,z));
}`);

// Material ID and flavor follow snack-shader.js. Grain stays attached to
// the model in millimetres even when the solid is bent or partially eaten.
const food=wgslFn(`
fn serving(vId:f32,vNormal:vec3f,vPosition:vec3f,vLocal:vec3f,vAxis:vec3f,vUv:vec2f,
    vCut:f32,vTint:vec3f,vEnclosure:f32,front:bool,highQuality:f32,lamp:vec3f,
    liquid:vec4f,fridge:vec4f,drained:f32,served:f32,variant:f32,cuisine:f32,handA:vec4f,handB:vec4f,
    pantry:texture_2d<f32>,pantryS:sampler,palette:texture_2d_array<f32>,tiles:sampler,
    swatch:texture_2d<f32>,clothS:sampler)->mat4x4f{
  var id=floor(vId+.5);
  var n=normalize(vNormal);
  let view=normalize(-vPosition);
  if(dot(n,view)<0.){n=-n;}
  var base=vTint;
  var ao=1.;var rough=.623;var spec=.113;var metal=.0;var scatter=.127;
  let cloth=(id>=9.&&id<=11.)||(id>=15.&&id<=17.);
  // The performance setting shares a draw for closed solids and open
  // paper, leaves and garnishes. Skip relief work on the hidden insides
  // of solids. Retain a shaded colour at the pinholes of the stitching.
  if(highQuality<.5&&!front&&
    (cloth||(id>=12.&&id<23.)||(id>=32.&&id<36.))){
    let fill=.653+.104*n.y+.419*saturate(dot(n,lamp));
    let c=base*((1.-.47*vEnclosure)*fill);
    return mat4x4f(vec4f(c,1.),vec4f(n,1.),vec4f(0.),vec4f(0.));
  }
  if(cloth){
    var wear=0.;
    let clothData=clothSurface(id,vPosition,vLocal,vUv,n,base,palette,tiles,swatch,clothS);
    base=clothData[0];n=clothData[1];ao=clothData[2].x;wear=clothData[2].y;
    rough=.822;spec=.036+wear*.116;scatter=.057;
  }else{
    let g=pantryGrain(.0711,vLocal,vAxis,pantry,pantryS);
    let p=vLocal*1000.;
    let broad=textureSample(pantry,pantryS,vec2f(p.x+p.z*.83,p.y-.661*p.z)*.0064).r-.502;
    let fibre=g.r-.491;
    let shell=g.g-.512;
    let pores=g.b-.518;
    var height=fibre;var depth=.00032;
    ao=handAO(handA,vPosition)*handAO(handB,vPosition);
    if(id==1.||id==2.||id==3.||id==49.){
      // Fibres, raised crimping on sleeves, and unprinted checks in the
      // greaseproof lining. Color stays attached to each folded corner.
      rough=.872;spec=.038;scatter=.179;
      height+=.16*pores;base*=.984+.109*fibre+.103*broad;
      depth=.000261;
      if(id==2.){
        var ribs=cos(3.711*vUv.x+.037*vUv.y+.369*fibre);
        ribs*=1.-smoothstep(.73,1.939,fwidth(vUv.x));
        base*=.986+.061*ribs+.137*shell;
        height+=.39*ribs;depth=.000353;
      }
      if(id==3.){
        let paper=vUv+vec2f(fibre,pores)*.189;
        let pattern=checks(paper);
        let crease=sin(.293*p.x+.616*p.y-.14*p.z+4.827*broad);
        let stock=vec3f(.978,.921,.831)*(.973+.173*broad);
        base=mix(stock,base,.092+.837*pattern);
        var stain=textureSample(pantry,pantryS,vUv*.0083+vec2f(.186,-.391)).r;
        var oil=smoothstep(.513,.643,stain+.042*fibre+.027*shell);
        base*=mix(vec3f(1.),vec3f(.941,.866,.787),oil);
        base*=.991+.059*crease+.107*fibre;
        spec+=.077*oil;rough-=.174*oil;
        height+=.381*crease;depth=.000459;
      }
    }else if(id==4.||id==5.||id==6.){
      if(id==6.){
        let streak=textureSample(pantry,pantryS,p.xy*vec2f(.0201,.0021)).r-.491;
        height=streak+.217*fibre;
        base*=.832+.481*streak+.136*fibre;
        rough=.588;spec=.137;depth=.000211;
      }else{
        metal=select(0.,.961,id==5.);
        rough=select(.123,.127,id==5.);
        spec=select(.614,.876,id==5.);
        height=.271*fibre;depth=.000061;
        base*=.997+.031*broad;
      }
    }else if(id==12.||id==14.){
      base=amber(base,n,id,g,&height,vPosition,vLocal,vUv,liquid,served,variant,lamp,pantry,pantryS);
      rough=.224;spec=select(.263,.229,id==12.);depth=.00066;
      scatter=.511;
    }else if(id==13.||id==43.){
      // Lacy bubbles are bright on their lips, slightly translucent and
      // amber at the narrow border where foam and liquid meet.
      let rim=smoothstep(.13,.34,g.b);
      let body=smoothstep(liquid.y-.004,liquid.y+.003,vLocal.y+.002*fibre);
      base=mix(base*vec3f(.751,.562,.374),base,body);
      let hollows=1.-smoothstep(.026,.381,g.b);
      base*=.804+.126*rim+.214*pores+.184*fibre+.151*broad-.187*hollows;
      height=pores+.429*fibre;depth=.001122;
      rough=.494;spec=.157;scatter=.39;
    }else if(id==18.||id==19.){
      base=brew(base,g,id,&height,vUv,drained,variant,pantry,pantryS);
      rough=select(.293,.146,id==18.);spec=select(.233,.421,id==18.);
      depth=.000384;scatter=.133;
    }else if(id==20.||id==41.){
      depth=.000283;height=pores*.831+fibre;
      rough=.124;spec=.788;scatter=.72;
      base*=.908+.133*shell+.136*fibre;
      if(id==20.){
        // Visible ice picks up color from the drink just below the surface.
        var wet=1.-smoothstep(-.004,.011,vLocal.y-liquid.y);
        let transmitted=mix(fridge.rgb,vec3f(.996,.974,.853),.392+.34*fibre);
        base=mix(base,transmitted,.473+.415*wet);
        height+=.717*shell+.521*pores;
        depth=.000594;
      }
    }else if(id==21.||id==22.){
      let fried=id==21.;
      var ridges=smoothstep(.142,.811,g.g);
      let pepper=(1.-smoothstep(.032,.141,g.b))*smoothstep(.295,.7,g.r);
      var toasted=saturate(.147+fibre*1.237-.371*shell);
      var crust=mix(vec3f(.528,.379,.262),vec3f(1.195,1.147,1.103),ridges);
      crust*=1.031+.308*broad+.237*fibre-.119*toasted;
      base*=mix(vec3f(1.),crust,select(.49,.911,fried));
      base*=1.-pepper*(select(.321,.593,fried));
      ao*=.791+.209*ridges;
      height=.792*shell+.616*fibre+.213*pores;
      depth=select(.000941,.002271,fried);
      scatter=select(.31,.164,fried);rough=select(.529,.483,fried);
      spec=.142+.099*ridges;
    }else if(id==23.||id==24.||id==34.||id==42.||id==47.){
      let flour=textureSample(pantry,pantryS,vLocal.xz/.0241).r-.49;
      let bake=.719*broad+.541*fibre+.094*pores;
      let crumb=mix(vec3f(.586,.435,.327),vec3f(1.157,1.169,1.192),saturate(.731+bake));
      let outside=id==23.||id==24.;
      base*=mix(vec3f(1.),crumb,select(.392,.876,outside));
      height=.741*fibre+.526*pores+.413*flour;
      depth=select(.000573,.001087,id==23.);
      scatter=.287;spec=select(.099,.287,id==24.);rough=select(.679,.417,id==24.);
      if(id==34.){
        let lattice=pressed(vUv,9.43);
        height=.951*lattice+.411*height;
        base*=mix(vec3f(.727,.648,.59),vec3f(1.119,1.097,1.124),lattice);
        depth=.001441;
      }else if(id==47.){
        let holes=1.-smoothstep(.057,.227,g.b);
        base*=1.-holes*.337;height+=.615*pores;depth=.001393;
      }
    }else if(id==25.||id==26.||id==27.||id==36.){
      let steak=id==36.;
      var scorch=.629*fibre+.617*broad+.137*pores;
      var ridges=0.;
      if(id==25.&&cuisine==1.){
        let stripe=abs(fract((p.y+.37*p.x+1.576*broad)*.053)-.5);
        ridges=(1.-smoothstep(.051,.133,stripe))*(.79+.471*broad);
        scorch-=.731*ridges;
      }
      base*=vec3f(1.,.961,.898)*(1.+.539*scorch+.214*shell);
      height=.682*shell+.726*fibre+.311*pores-.264*ridges;
      depth=select(select(.000916,.000314,id==25.),.001996,steak);
      rough=select(select(.371,.241,id==25.),.541,steak);
      spec=select(.411,.177,steak);
      scatter=.117;
    }else if(id==29.||id==32.){
      var oil=saturate(.427+fibre*.746+shell*.36);
      let toasted=select(0.,smoothstep(.063,.369,-.873*broad-.74*fibre),cuisine==2.);
      base*=1.+.09*shell+.073*broad;
      base=mix(base,base*vec3f(.676,.427,.29),toasted);
      if(cuisine==2.&&id==29.){
        let baked=textureSample(pantry,pantryS,p.xy*vec2f(.0191,.0138)+.017*broad).r;
        let blister=smoothstep(.603,.817,baked+.061*pores+.077*shell);
        let mozzarella=smoothstep(.041,.287,broad-.433*fibre);
        base=mix(base,vec3f(1.,.891,.643),mozzarella*.67);
        base=mix(base,base*vec3f(.61,.341,.186),blister*.913);
        oil=saturate(oil+.211*baked-.47*blister);
      }
      height=.649*fibre+.146*pores+.271*shell;
      depth=select(.000797,.000351,id==32.);
      spec=.261+.18*oil;rough=.319-.103*oil;scatter=.371;
    }else if(id==33.){
      let frost=sin(3.781*p.y+.341*p.x+.384*p.z+7.371*broad+1.77*fibre);
      let scoop=.617*shell+.61*fibre+.216*pores+.217*frost;
      base*=.984+.112*scoop+.146*broad;
      height=scoop;depth=.001237;rough=.517;spec=.162;scatter=.45;
    }else if(id==31.||id==37.||id==46.){
      let vein=cos(vUv.y*27.716-4.237*abs(vUv.x));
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
      let exposed=smoothstep(.00011,.00381,vCut);
      var flesh=base;
      if(id==23.||id==24.||id==38.){flesh=vec3f(.93,.81,.587);}
      if(id==21.){flesh=vec3f(.863,.681,.348);}
      if(id==25.){flesh=vec3f(.742,.403,.303);}
      if(id==36.){flesh=vec3f(.561,.317,.182);}
      let air=.861+.263*pores+.297*shell+.187*fibre;
      base=mix(base,flesh*air,exposed);
      height+=exposed*(.49*shell+.731*pores);
      depth+=exposed*.000962;spec*=1.-.463*exposed;
    }
    if((id==1.||id==4.)&&drained>.01&&liquid.w>.0&&fridge.w==.0&&
       dot(vLocal.xz,vAxis.xz)<-.001){
      let line=(vLocal.y-liquid.y)+.00133*fibre+.00271*broad;
      let wet=smoothstep(-.003,.0,line+drained*(liquid.y-liquid.x))*(1.-smoothstep(-.001,.0,line));
      let stain=1.-smoothstep(.00027,.00232,abs(line+.00093));
      base=mix(base,vec3f(.511,.213,.053),saturate(wet*(.117+.386*stain+.116*fibre)));
    }
    // The food fills the frame at 30 cm. Measure gradients in a
    // tighter coordinate system than the campus material pass.
    n=actorNormal(vPosition*2.37,n,height,depth*2.37);
  }
  return mat4x4f(vec4f(base,0.),vec4f(n,0.),vec4f(ao,rough,spec,metal),vec4f(scatter,select(0.,1.,cloth),0.,0.));
}
fn handAO(point:vec4f,vPosition:vec3f)->f32{
  if(point.w<=.0){return 1.;}
  let q=length(vPosition-point.xyz)-point.w;
  return .674+.326*smoothstep(-.022,.043,q);
}
fn rosetta(q:vec2f,pixel:f32,curl:f32,variant:f32)->f32{
  let x=q.x-.034*sin(q.y*5.+.32)+.014*curl;
  var y=q.y+.013*curl;
  var milk=0.;
  let span=select(.101,.134,variant==2.);
  for(var j=0;j<10;j++){
    let k=f32(j);
    let reach=select(9.,6.,variant==2.);
    if(k>reach){break;}
    let f=k/reach;
    let w=.281+.371*pow(max(.0,sin(3.14159*(.129+.826*f))),.751);
    let t=abs(x)/w;
    let bow=.348+.098*cos(2.511*f);
    let line=-.622+f*.845+bow*pow(t,1.467)-.031*sin(6.*t+f*7.);
    let width=span*(1.-smoothstep(.521,1.,t))*(.41+.164*cos(f*4.121));
    let ribbon=1.-smoothstep(width,width+pixel,abs(y-line));
    milk=max(milk,ribbon*(1.-smoothstep(.81,1.017,t)));
  }
  let stem=.023+.022*(.68-y);
  milk=max(milk,(1.-smoothstep(stem,stem+pixel,abs(x)))*smoothstep(-.774,-.647,y)*
    (1.-smoothstep(.221,.428,y)));
  var p=vec2f(x,(y-.469)*.961);
  p.y-=.237*sqrt(abs(x));
  let heart=length(p*vec2f(.836,1.));
  return max(milk,1.-smoothstep(.172,.172+pixel,heart));
}

fn brew(base:vec3f,grain:vec4f,id:f32,height:ptr<function,f32>,
    vUv:vec2f,drained:f32,variant:f32,pantry:texture_2d<f32>,pantryS:sampler)->vec3f{
  let uv=mat2x2f(.949,.316,-.316,.949)*vec2f(vUv.x,-vUv.y);
  let radius=length(uv);
  let swirl=textureSample(pantry,pantryS,uv*.662+vec2f(.317,-.21)).r-.5;
  let peel=grain.b-.514;
  let spice=grain.r-.487;
  let crown=smoothstep(.71,.966,radius+.084*swirl+.037*peel);
  let iris=sin(64.*radius+swirl*12.6+spice);
  (*height)=.191*swirl+peel*.171+.091*crown;
  if(id==19.){
    let precisionPixel=clamp(.642*length(fwidth(uv)),.004,.057);
    // Each sip draws the fine foam toward the lip and breaks the
    // rosetta into the coffee. A light halo remains on the crema.
    let pull=uv+drained*vec2f(.31*swirl+.079*uv.y,.383-.21*uv.y+.658*swirl);
    var cream=select(rosetta(pull*.911,precisionPixel*(1.+drained*3.1),swirl,variant),0.,variant==1.);
    cream*=1.-smoothstep(.021,.914,drained+.227*drained*peel);
    if(variant==3.||variant==4.){cream*=.617;}
    let edge=.476*crown+.143*iris+.187*peel;
    let white=saturate(.637+swirl*1.148+.137*spice+.277*edge);
    var nectar=mix(base*vec3f(.681,.516,.38),base*vec3f(1.179,1.283,1.341),white);
    nectar=mix(nectar,vec3f(.939,.716,.476),saturate(.17+.16*iris+.24*crown+.14*edge));
    nectar*=1.-.219*smoothstep(.841,.991,radius+.061*swirl);
    let froth=vec3f(1.,.951,.839)*(1.+.137*peel+.123*swirl);
    let bubble=1.-smoothstep(.031,.143,grain.b);
    nectar=mix(nectar,froth,saturate(cream*.934+.059*swirl));
    nectar*=1.-bubble*(.26+.31*crown);
    if(variant==3.||variant==4.){
      let dust=smoothstep(.674,.867,grain.g)*smoothstep(.521,.782,grain.r);
      nectar=mix(nectar,vec3f(.338,.124,.043),dust*.693);
    }
    (*height)+=peel*.392+.184*cream+.011*iris;
    return nectar;
  }
  let dark=base*(.821+.268*swirl+.081*spice);
  let crema=mix(vec3f(.339,.182,.063),vec3f(.839,.579,.281),saturate(.541+.732*peel));
  let gas=.321+.312*swirl+.177*iris+.167*peel;
  return mix(dark,crema,saturate(crown*gas));
}

fn fizz(uv:vec2f,pitch:f32,velocity:f32,served:f32)->f32{
  var grid=uv*vec2f(.187,.113)*pitch;
  grid.y-=served*velocity;
  let random=windowHash(floor(grid)+3.711);
  let travel=windowHash(floor(grid)+7.841);
  var delta=fract(grid)-.18-.64*vec2f(random,travel);
  delta.y*=1.64;
  let d=length(delta);let r=.044+.112*travel*travel;
  let pixel=clamp(length(fwidth(grid))*.383,.016,.167);
  let ring=1.-smoothstep(.016,.016+pixel,abs(d-r));
  return ring*smoothstep(.583,.947,random)*min(1.,r/pixel);
}
fn amber(base:vec3f,n:vec3f,id:f32,grain:vec4f,height:ptr<function,f32>,
    vPosition:vec3f,vLocal:vec3f,vUv:vec2f,liquid:vec4f,served:f32,variant:f32,lamp:vec3f,
    pantry:texture_2d<f32>,pantryS:sampler)->vec3f{
  let v=normalize(-vPosition);
  let thickness=saturate(dot(v,n));
  let h=saturate((vLocal.y-liquid.x)/(liquid.y-liquid.x));
  let dark=.618+.382*pow(thickness,.698);
  let contour=sin(h*3.18);
  let field=textureSample(pantry,pantryS,vUv*.0121).r-.491;
  var bubbles=fizz(vUv,1.,.873,served)+.731*fizz(vUv+5.81,1.814,1.773,served);
  // Small groups nucleate on the bottom of the glass and stream upward.
  let column=.5+.5*cos(vUv.x*.244+1.17*sin(.174*vUv.x)+.081*sin(vUv.y*.174));
  let ascent=fizz(vUv*vec2f(.73,1.42)+4.814,1.13,3.017,served);
  bubbles+=ascent*smoothstep(.649,.971,column)*1.291;
  (*height)=.109*grain.r+.299*bubbles;
  if(id==14.&&variant==1.){return base*(.914+.162*grain.r+.064*field);}
  let interior=base*(.736+.266*contour+.083*h+.194*field);
  let edge=base*vec3f(.801,.617,.329);
  let rim=vec3f(1.,.722,.323)*pow(1.-thickness,3.)*.29;
  var glass=mix(edge,interior,dark)+rim;
  glass+=vec3f(.29,.238,.187)*bubbles;
  if(id==12.){
    let lightThrough=pow(saturate(dot(-lamp,v)),.76);
    let clearBand=exp(-12.81*(thickness-.82)*(thickness-.82));
    // Deeper amber along longer paths, golden at the foot and near
    // the thin edges. Keep a narrow shaft of transmitted daylight.
    let shaft=exp(-52.11*(thickness-.722)*(thickness-.722));
    let caustic=exp(-14.37*(h-.367)*(h-.367));
    let lumen=smoothstep(.38,.857,thickness);
    let through=mix(vec3f(.646,.447,.373),vec3f(.811,.713,.599),1.-h);
    glass*=through;
    glass+=base*(.427+.573*lightThrough)*vec3f(.091,.252,.113)*clearBand;
    glass+=base*vec3f(.181,.358,.233)*(.711*caustic+.419*shaft);
    glass*=mix(vec3f(.218,.193,.279),vec3f(.986,.948,.872),lumen);
    glass*=.791+.209*smoothstep(.031,.226,h);
    glass*=1.-.21*smoothstep(.883,1.,h);
  }
  glass*=.773+.227*smoothstep(.018,.089,h);
  return glass;
}
// Unwrap fine relief from real distances, with continuous blends between
// the three projections across curved fruit, folded dough and toasted bread.
fn pantryGrain(period:f32,vLocal:vec3f,vAxis:vec3f,pantry:texture_2d<f32>,pantryS:sampler)->vec4f{
  let p=vLocal/period;
  var n=vAxis*vAxis;n=n*n;
  n/=max(.000001,n.x+n.y+n.z);
  return textureSample(pantry,pantryS,p.xy)*n.z+textureSample(pantry,pantryS,p.xz)*n.y+
    textureSample(pantry,pantryS,p.yz)*n.x;
}
fn checks(p:vec2f)->f32{
  let f=p*.042;
  let w=clamp(fwidth(f),vec2f(.001),vec2f(.482));
  let stripe=smoothstep(-w,w,abs(fract(f)-.5)-.25);
  return abs(stripe.x-stripe.y);
}
fn pressed(p:vec2f,spacing:f32)->f32{
  let q=abs(fract(vec2f(p.x+p.y,p.x-p.y)/spacing+.5)-.5)*spacing;
  let px=clamp(length(fwidth(p))*.584,.093,2.);
  return 1.-smoothstep(.363,.872+px,min(q.x,q.y));
}`,[cloth,reflectionHash]);

const opening=wgslFn(`
fn windowLight(ray:vec3f,rough:f32,eyePose:mat4x4f,inside:f32,pantry:texture_2d<f32>,pantryS:sampler,
    sun:vec3f,turn:vec2f,time:f32,weather:vec4f,keyLight:vec4f,dusk:vec4f,sky:texture_2d<f32>,skyS:sampler)->vec3f{
  let r=(eyePose*vec4f(ray,0.)).xyz;
  let grain=textureSample(pantry,pantryS,.461*r.xy+.619*r.yz).r-.49;
  let blur=rough*.092;
  if(inside>.5){
    let pane=smoothstep(.35-blur,.46+blur,r.y+.107*r.x);
    let room=mix(vec3f(.221,.102,.044),vec3f(.884,.667,.401),pane);
    let row=abs(fract(.034+1.427*r.x+.377*r.z)-.5);
    return room*(.83+.167*grain)+vec3f(.453,.415,.307)*
      smoothstep(.26-blur,.36+blur,row)*smoothstep(-.16,.025,r.y);
  }
  let h=r.y+grain*.096;
  let ground=mix(vec3f(.163,.141,.094),vec3f(.633,.454,.23),saturate(h+1.+grain));
  let treeline=mix(vec3f(.086,.137,.095),vec3f(.548,.226,.041),saturate(.41+1.284*grain));
  let horizon=mix(ground,treeline,smoothstep(-.064-blur,.015+blur,h));
  return mix(horizon,lakeSkybox(r,sun,turn,time,weather,keyLight,dusk,sky,skyS),smoothstep(.031-blur,.226+blur,h));
}

// Specular traces of the openings behind the camera. Align these to
// world directions so they travel across glass and glaze while turning.
// Two panes, a narrow mullion, and a softer patch of reflected sky.
fn windows(ray:vec3f,blur:f32,eyePose:mat4x4f,inside:f32)->f32{
  let r=(eyePose*vec4f(ray,0.)).xyz;
  let side=abs(dot(r.xz,vec2f(.762,.647)));
  let edge=abs(dot(r.xz,vec2f(.511,-.86)));
  let broad=1.-smoothstep(.018,.129+.31*blur,side);
  let rim=1.-smoothstep(.009,.024+.13*blur,abs(side-.087));
  let lintel=smoothstep(-.878,-.291,r.y)*(1.-smoothstep(.218,.627,r.y));
  let sky=1.-smoothstep(.023,.21+.21*blur,edge);
  return lintel*(broad+.616*rim+.431*sky)*(.863+.137*inside);
}`,[skyAt]);
const light=wgslFn(`
fn illuminate(base:vec3f,n:vec3f,ao:f32,rough:f32,spec:f32,metal:f32,scatter:f32,
    vPosition:vec3f,vId:f32,vEnclosure:f32,inside:f32,late:f32,lamp:vec3f,eyePose:mat4x4f,
    shadow:f32,contact:f32,probe:vec3f,meter:f32,pantry:texture_2d<f32>,pantryS:sampler,
    sun:vec3f,turn:vec2f,time:f32,weather:vec4f,keyLight:vec4f,dusk:vec4f,sky:texture_2d<f32>,skyS:sampler)->vec3f{
  let v=normalize(-vPosition);let r=reflect(-v,n);
  let N=(eyePose*vec4f(n,0.)).xyz;
  let edge=saturate(1.-dot(n,v));let f=edge*edge*edge*edge;

  let sunlight=select(shadow,1.,inside>.5);
  let incident=dot(n,lamp);
  let diffuse=pow(saturate((incident+scatter)/(1.+scatter)),.81);
  let up=select(N.y,n.y,inside>.5);
  let bounce=select(sqrt(max(vec3f(.1),probe)),vec3f(1.),inside>.5);
  var ambient=mix(vec3f(.612,.654,.719),vec3f(.608,.627,.673),late)*(.901+.119*up);
  var key=mix(vec3f(.631,.549,.433),vec3f(.753,.539,.318),late);
  if(inside>.5){
    ambient=vec3f(.618,.583,.55)*(.951+.12*up);
    key=vec3f(.621,.538,.449);
  }
  // Warm bounce from the food, wood table or ground below the hand.
  ambient+=vec3f(.134,.082,.038)*saturate(.42-up);
  ambient*=1.-.439*vEnclosure;
  var source=sunlight*mix(contact,1.,scatter*.26)*(1.-.157*vEnclosure);
  var crease=.767+.233*contact;
  if(vId>11.5&&vId<14.5){
    // Subsurface transmission softens the hard outline of a shadow in
    // liquid. The fingers still occlude the glass in the near field.
    let through=select(.769,.271,abs(vId-13.)<.5);
    crease=mix(crease,1.,through);
    source=mix(source,sunlight*(.774+.184*contact),through);
  }
  var color=base*(ambient*mix(vec3f(1.),bounce,.586)*crease+key*source*diffuse);
  color+=base*vec3f(.141,.072,.024)*scatter*max(0.,-incident)*source;
  let smoothness=1.-rough;
  let sharp=pow(saturate(dot(r,lamp)),mix(5.,234.,smoothness*smoothness));
  let gleam=spec*(.19+.79*smoothness)*sharp*source;
  color+=gleam*mix(vec3f(1.,.941,.872),vec3f(1.,.816,.62),late);
  if(spec>.141||metal>.1){
    let reflectance=windowLight(r,rough,eyePose,inside,pantry,pantryS,sun,turn,time,weather,keyLight,dusk,sky,skyS);
    let F=spec*mix(.022,.251,smoothness)+f*.37*smoothness;
    color=mix(color,reflectance,clamp(F+.53*metal,.0,.92));
    if(abs(vId-4.)<.5){
      let opening=windows(r,rough,eyePose,inside)*(.57+.43*sunlight);
      color=mix(color,vec3f(.949,.922,.895),saturate(.427*opening));
    }
  }else{
    color+=f*spec*mix(vec3f(.187,.191,.221),vec3f(.727,.584,.439),sunlight);
  }
  color*=ao*mix(1.,meter,.519);
  let over=max(vec3f(0.),color-.854);
  return min(vec3f(1.),min(color,vec3f(.854))+over/(1.+6.31*over));
}`,[opening]);
const drink=wgslFn(`
fn coldGlass(vPosition:vec3f,vNormal:vec3f,vLocal:vec3f,vAxis:vec3f,vUv:vec2f,vId:f32,
    front:bool,eyePose:mat4x4f,axisY:vec3f,inside:f32,lamp:vec3f,liquid:vec4f,fridge:vec4f,
    drained:f32,pantry:texture_2d<f32>,pantryS:sampler,
    sun:vec3f,turn:vec2f,time:f32,weather:vec4f,keyLight:vec4f,dusk:vec4f,sky:texture_2d<f32>,skyS:sampler)->mat4x4f{
  let view=normalize(-vPosition);var n=normalize(vNormal);
  if(dot(view,n)<0.){n=-n;}
  let g=textureSample(pantry,pantryS,vUv*.0123);
  let wet=smoothstep(.289,.546,g.a);
  let cap=smoothstep(.0,.003,vLocal.y-liquid.y-.016);
  let dry=smoothstep(.001,.012,vLocal.y-liquid.x);
  let beads=wet*(1.-cap)*dry;
  let drop=vId>7.5;
  let rib=pow(abs(vAxis.y),2.);
  let face=n;
  let softness=select(.116,.067,drop);
  if(!drop){n=actorNormal(vPosition*2.37,n,g.a*beads,.002732);}
  let r=reflect(-view,n);
  let rim=pow(saturate(1.-dot(n,view)),3.1);
  let sheen=pow(saturate(dot(r,lamp)),191.);
  let readback=windowLight(r,softness,eyePose,inside,pantry,pantryS,sun,turn,time,weather,keyLight,dusk,sky,skyS);
  let panel=smoothstep(.722,.933,readback.r);
  var gloss=readback*(1.06+.41*panel)+vec3f(.91,.822,.716)*sheen;
  let lightStrip=pow(saturate(1.-abs(dot(n,normalize(vec3f(.472,.066,-.183))))),24.);
  let band=lightStrip*(.15+.397*panel);
  let opening=windows(r,softness,eyePose,inside);
  let line=smoothstep(.16,.867,rib);
  let shine=saturate(.307*opening+.31*line+.217*rim);
  gloss=mix(gloss,vec3f(.991,.986,.973),shine);
  var alpha=.055+.484*rim+.177*rib+.269*beads+.211*panel+band+.514*sheen;
  alpha+=.296*opening+.16*line;
  // A narrow reflected opening wraps around a cylinder, and bends
  // around water beads. Use the glass axis, so it rolls with the hand.
  if(!drop){
    let axis=axisY;
    let viewHeight=dot(view,axis);
    let span=sqrt(max(0.,1.-viewHeight*viewHeight));
    let azimuth=dot(cross(mix(face,n,.124),view),axis)/max(span,.43);
    let shift=azimuth-(.693+.098*lamp.x+.027*lamp.y)+.0087*(g.r-.5);
    let frost=1.-smoothstep(.003,.103,abs(shift));
    let strip=1.-smoothstep(.009,.047,abs(shift));
    let second=1.-smoothstep(.014,.077,abs(shift+1.473));
    var highlight=(.79*strip+.18*frost+.273*second)*(1.-rib)*smoothstep(.39,.847,span);
    let factor=smoothstep(liquid.x-.006,liquid.x+.056,vLocal.y);
    highlight*=.317+.683*factor;
    let dark=beads*(1.-smoothstep(.472,.782,g.a));
    gloss=mix(gloss,vec3f(.127,.074,.033),.61*dark);
    gloss=mix(gloss,vec3f(.978,.972,.961),highlight);
    alpha+=.661*highlight+.069*dark;
  }
  if(drop){
    alpha=.262+.291*rim+.181*panel+.376*sheen+.173*opening;
    gloss+=mix(vec3f(.213,.191,.128),vec3f(.72,.77,.79),saturate(-n.y))*.296;
  }
  if(!drop&&fridge.w>.0&&drained>.01){
    // Broken foam lacing clings to the initial pour and thins down the
    // exposed wall. Its position stays in glass space as the liquid moves.
    let full=liquid.y+fridge.w;
    let height=vLocal.y-full;
    let drainedHeight=(liquid.y-liquid.x)*drained;
    let edge=height+.0032*(g.g-.431)+.0017*(g.r-.5);
    let wall=smoothstep(.0,.007,height+drainedHeight)*(1.-smoothstep(-.001,.001,edge));
    let ring=1.-smoothstep(.00028,.00189,abs(edge+.00313));
    let trail=smoothstep(.491,.751,g.r+.164*g.g+.029*g.b);
    let lace=wall*saturate(.361*ring+.239*trail+.139*g.b)*smoothstep(.0,.13,drained);
    gloss=mix(gloss,vec3f(.971,.901,.719)*(.871+.17*g.b),lace*1.61);
    alpha+=lace*.741;
  }
  if(!front){alpha*=.41;}
  gloss+=vec3f(.094*beads+.121*rib+.123*band);
  gloss=min(gloss,vec3f(1.));
  return mat4x4f(vec4f(gloss,min(alpha,.883)),vec4f(n,0.),vec4f(0.),vec4f(0.));
}`,[actorNormal,opening]);

const four=matrices=>[0,1,2,3].map(i=>matrices.element(i));
function contact(u,n,p,lamp,quality){
  if(!u.snackMap?.value)return float(1);
  const map=texture(u.snackMap.value).onRenderUpdate(()=>u.snackMap.value);
  map.mergeable=false;
  return localShade(n,p,lamp,live(u.shadeStep),live(u.shadePitch),quality,
    live(u.snackVP),map,samplerComparison(map))
}

export function mealMaterial(src){
  const u=src.uniforms,m=actorSurface(src),poses=uniformArray(u.poses.value,'mat4');
  const joints=uniformArray(u.joints.value,'mat4');
  const axis=attribute('normal','vec3'),tile=attribute('tile','float');
  const liquid=live(u.liquid),drained=live(u.drained);
  const geometry=bite(tile,positionGeometry,axis,uv(),live(u.dressed),live(u.portions),live(u.loaded),
    drained,liquid,live(u.notch),live(u.wave),live(u.floating),...four(poses),...four(joints)).toVar();
  const point=geometry.element(0);
  const depth=!!src.defines?.PORTION_SHADOW;
  const clip=depth?live(u.snackVP):cameraProjectionMatrix;
  m.vertexNode=point.w.equal(0).select(vec4(2,2,2,1),clip.mul(point));
  if(depth){
    m.colorWrite=false;
    m.colorNode=vec3(0);
    return m
  }
  const p=varying(point.xyz),frame=varying(geometry.element(1)),stamp=varying(geometry.element(2));
  const normal=frame.xyz,st=stamp.xy,id=stamp.z;
  const eye=live(u.eyePose),world=eye.mul(vec4(p,1)).xyz;
  const inside=live(u.inside),lamp=live(u.lamp),fridge=live(u.fridge),pantry=atlas(u,'pantry');
  const rotate=n=>eye.mul(vec4(n,0)).xyz;
  const weather=(color,n)=>inside.lessThan(.5).select(climateLit(u,color,n,vec3(0),world),color);
  if(src.transparent){
    const glass=drink(p,normal,positionGeometry,axis,st,id,frontFacing,eye,poses.element(0).element(1).xyz,
      inside,lamp,liquid,fridge,drained,pantry,sampler(pantry),...environment(u)).toVar();
    m.colorNode=weather(glass.element(0).rgb,rotate(glass.element(1).xyz));
    m.opacityNode=glass.element(0).a;
    return m
  }
  const palette=texture(u.palette.value),swatch=texture(u.swatch.value);
  const hands=uniformArray(u.holdPoints.value,'vec4'),enclosure=attribute('enclosure','float');
  const quality=live(u.highQuality);
  const course=food(id,normal,p,positionGeometry,axis,st,frame.w,attribute('tint','vec3'),enclosure,
    frontFacing,quality,lamp,liquid,fridge,drained,live(u.served),live(u.variant),live(u.cuisine),
    hands.element(0),hands.element(1),pantry,sampler(pantry),palette,sampler(palette),swatch,sampler(swatch)).toVar();
  const base=course.element(0),n=course.element(1).xyz,N=rotate(n);
  const spec=course.element(2),other=course.element(3);
  const hasSun=u.shadows?.value&&u.outsideMap?.value&&u.blockers?.value&&u.sunVP;
  m.colorNode=Fn(()=>{
    const c=base.rgb.toVar(),view=p.negate().normalize();
    If(base.a.lessThan(.5),()=>{
      const sunlight=float(1).toVar();
      if(hasSun)If(inside.lessThan(.5),()=>{
        const visibility=campusShadow(null,u,N,world,eye.element(3).xyz);
        sunlight.assign(visibility.mul(live(u.keyLight).x.oneMinus()))
      });
      const shade=contact(u,normal,p,lamp,quality);
      c.assign(light(base.rgb,n,spec.x,spec.y,spec.z,spec.w,other.x,p,id,enclosure,
        inside,live(u.late),lamp,eye,sunlight,shade,probe(u,N,world),live(u.meter),
        pantry,sampler(pantry),...environment(u)));
      If(id.equal(12).or(id.equal(14)),()=>{
        const h=positionGeometry.y.sub(liquid.x).div(liquid.y.sub(liquid.x)).saturate();
        const glow=h.mul(3.14159).sin().mul(n.dot(view).saturate()).mul(.097);
        c.addAssign(base.rgb.mul(glow.add(.053)))
      });
      If(other.y.greaterThan(.5),()=>{
        const rim=n.dot(view).oneMinus().saturate().pow(2.717);
        c.addAssign(mix(vec3(.036,.031,.026),vec3(.071,.086,.103),n.y.add(.491).saturate())
          .mul(rim).mul(enclosure.mul(.67).oneMinus()))
      })
    });
    return weather(c,N)
  })();
  return m
}

const crumbs=wgslFn(`
fn crumbs(p:vec3f,source:vec3f,hot:f32,elapsed:f32,progress:f32)->vec4f{
  var xyz=source;
  if(hot>0.){
    let phase=elapsed*1.327+3.79*p.z-4.117*p.y;
    let d=.007+.018*p.y;
    xyz.x+=.012*(p.z-1.5)+sin(phase)*(.003+.017*p.y)+p.x*d;
    xyz.y+=p.y*.123;
    xyz.z+=.011*cos(phase+.16*p.z);
    return vec4f(xyz,.54+.46*sin(phase-.719*p.y));
  }
  let i=p.z;
  let t=progress*.337;
  let speed=.073+.097*fract(i*.761);
  let a=2.39996*i;
  xyz+=vec3f(t*(.124+speed*cos(a)),t*(.173+speed*sin(a)-t*4.905),-.033-t*speed);
  xyz+=vec3f(p.xy*(.00051+.00113*fract(.764*i)),0.);
  return vec4f(xyz,.437+.551*fract(i*.313));
}`);

export function mealEffect(src){
  const u=src.uniforms,m=actorSurface(src),hot=live(u.hot),progress=live(u.progress);
  const point=crumbs(positionGeometry,live(u.source),hot,live(u.elapsed),progress).toVar();
  m.vertexNode=cameraProjectionMatrix.mul(vec4(point.xyz,1));
  const tone=varying(point.w),st=positionGeometry.xy,steam=hot.greaterThan(0);
  const strand=st.x.mul(st.x).oneMinus().max(0).pow(2.6);
  const fade=st.y.smoothstep(0,.139).mul(st.y.smoothstep(.21,1).oneMinus());
  m.colorNode=steam.select(vec3(.993,.946,.889),tone.mul(vec3(.996,.648,.277)));
  m.opacityNode=steam.select(hot.mul(.109).mul(tone).mul(strand).mul(fade),
    progress.smoothstep(.34,.891).oneMinus().mul(.939));
  return m
}
