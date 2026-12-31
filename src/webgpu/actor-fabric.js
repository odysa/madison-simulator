// Physical-width seams, gloves, rider skin and shoes. Match the shared
// fabric swatch, UV scales and filtering in cockpit-fabric.js and
// recumbent-surface.js. The columns are albedo, normal and AO / sheen.
import {wgslFn} from 'three/tsl';
import {reflectionHash,actorNormal} from './actor-reflections.js';

export const cloth=wgslFn(`
fn clothSurface(id:f32,vPosition:vec3f,vLocal:vec3f,vUv:vec2f,
  n0:vec3f,base0:vec3f,palette:texture_2d_array<f32>,tiles:sampler,
  swatch:texture_2d<f32>,filterCloth:sampler)->mat3x3f{
  var base=base0;
  var n=n0;
  var ao=1.;
  var sheen=0.;
  let p=vUv;
  let du=fwidth(p);
  let pixel=clamp(.47*du.x+.53*du.y,.12,3.4);
  let dye=textureSample(palette,tiles,p*.0091,31).rgb-vec3f(.593,.589,.562);
  let st=textureSample(swatch,filterCloth,(p+1.17*dye.xy)*(select(.03125,.039,id==15.)));
  let brushed=st.b-.5;
  let wool=st.r-.486-.184*(st.a-.21);
  let weave=st.g-.454;
  var height=.387*brushed+.286*dye.b;
  var crease=0.;
  var stitch=0.;
  var piping=0.;
  sheen=.239;
  if(id==10.){
    // Weatherproof nylon with a double-stitched inset and a folded hem.
    let panel=abs(p.x+8.3*sin(.0162*p.y+.22)+.016*p.y+2.44*dye.b)-40.7;
    let hem=p.y-13.1+.041*p.x;
    let side=smoothstep(-.7,.7,panel);
    let join=traceLine(panel,1.24,pixel);
    let lip=traceLine(hem,.919,pixel);
    let seam=sewnThread(panel-2.8,p.y,pixel);
    crease=max(join,lip);
    stitch=max(seam,sewnThread(hem+2.41,p.x,pixel));
    piping=traceLine(panel+1.68,.661,pixel);
    let fold=cos(p.y*.149+.67*sin(p.x*.121)+1.47*dye.g);
    let puckers=(.5+.5*cos(p.x*.421-.031*p.y))*(1.-smoothstep(.0,39.,p.y));
    height+=.416*weave+.194*fold+.278*puckers;
    height+=.572*traceLine(hem+3.8,2.61,pixel);
    base*=vec3f(1.)-vec3f(.187,.176,.154)*side;
    base*=.976+.387*weave+.125*brushed+.098*puckers+.049*fold;
    base+=vec3f(.11,.122,.137)*piping;
    sheen=.347;
  }else if(id==11.){
    let ridge=cos(p.x*1.182)*(1.-smoothstep(.84,4.14,du.x));
    height+=.757*wool+.33*ridge;
    base*=.991+.783*wool+.21*ridge;
    ao*=.73+.27*smoothstep(1.,7.,min(p.y-92.,117.-p.y));
  }else if(id==15.){
    // Warm stretch fabric over the knuckles, shaped leather gussets
    // toward the thumb and little finger, with bound and sewn edges.
    let side=abs(p.x+.113*p.y)+.117*p.y-38.6;
    let arc=p.y-16.4-.0048*p.x*p.x-.081*p.x;
    let inset=max(side,-arc)+max(.0,6.2-abs(side+arc))*.28;
    let pad=1.-smoothstep(-.46,.67,inset);
    let channel=abs(fract((p.x-.032*p.y+.15)/23.5+.5)-.5)*23.5;
    let slot=traceLine(channel,1.32,pixel)*(1.-smoothstep(4.,22.,p.y));
    let joint=smoothstep(32.,51.,p.y)*(1.-smoothstep(-44.,-23.,p.x));
    let pipingEnd=1.-smoothstep(54.,66.,p.y);
    crease=max(traceLine(inset,.896,pixel),.91*slot);
    stitch=sewnThread(inset-2.16,p.x+p.y,pixel);
    piping=traceLine(side+1.88,.643,pixel)*smoothstep(.3,3.1,arc)*pipingEnd;
    let ribs=cos(.517*p.y+.0019*p.x*p.x)*(1.-smoothstep(-.5,2.6,arc));
    height+=.569*wool*pad-.551*slot+.149*ribs;
    base*=.817+.173*pad+.411*(pad*wool+(1.-pad)*brushed)+.07*ribs;
    base+=vec3f(.173,.177,.184)*piping;
    base*=1.-.204*joint;
    sheen=.316-.16*pad;
    ao*=.891+.109*smoothstep(-12.,19.,p.y);
  }else if(id==17.){
    // Overlapping adjustable cuff tab and the seam around its rounded end.
    let v=p.y-80.62;
    let edge=length(vec2f(max(0.,p.x-15.),v))-8.2;
    let tab=1.-smoothstep(-.24,.87,edge);
    crease=traceLine(edge,1.23,pixel);
    stitch=sewnThread(edge+2.5,p.x+p.y,pixel);
    let grip=cos(.991*p.x-.429*v)*(1.-smoothstep(1.15,3.28,pixel));
    let tip=tab*smoothstep(1.,4.,p.x);
    height+=.492*tab+.243*grip*tip+.427*weave;
    base*=.872+.367*tab+.169*grip*tip+.498*weave;
    sheen=.294;
  }else{
    // Flexion pleats across the proximal joints, suede at the thumb.
    let d=abs(p.x)-(select(14.2,10.8,id==9.));
    let joint=abs(p.y-(select(40.,56.,id==9.)))-.087*p.x;
    let welt=traceLine(joint-3.2,1.14,pixel);
    let onset=smoothstep(16.,43.,p.y);
    crease=max(traceLine(d,.96,pixel)*onset,welt*.616);
    stitch=sewnThread(d+2.09,p.y,pixel)*onset;
    height+=.297*brushed;
    base*=.951+.43*brushed-.151*smoothstep(-.26,.72,d);
    ao*=.756+.244*smoothstep(-.205,-.14,vLocal.y);
    if(id==16.){base=mix(vec3f(.154,.162,.173),base,onset);}
    sheen=.342;
  }
  height+=.25*stitch-.53*crease+.28*piping;
  n=actorNormal(vPosition,n,height,.00094);
  base*=1.+.199*dye.r+.117*dye.g-.436*crease;
  base+=vec3f(.131,.139,.147)*stitch;
  return mat3x3f(base,n,vec3f(ao,sheen,0.));
}
fn traceLine(d:f32,halfWidth:f32,pixel:f32)->f32{
  let coverage=clamp(.5+(halfWidth-abs(d))*.862/pixel,.0,1.);
  return coverage*min(1.,2.07*halfWidth/pixel);
}
fn sewnThread(d:f32,along:f32,pixel:f32)->f32{
  let dash=1.-smoothstep(.24,.426,abs(fract(along*.228)-.5));
  return traceLine(d,.454,pixel)*mix(dash,.667,smoothstep(1.4,3.2,pixel));
}`,[actorNormal]);

export const leg=wgslFn(`
fn skinSurface(id:f32,vPosition:vec3f,vLocal:vec3f,vUv:vec2f,
  n0:vec3f,base0:vec3f,palette:texture_2d_array<f32>,tiles:sampler,
  swatch:texture_2d<f32>,filterCloth:sampler)->mat3x3f{
  var base=base0;
  var n=n0;
  var ao=1.;
  var sheen=0.;
  let p=vUv;
  let uv=p+sign(vLocal.x)*vec2f(42.1,23.8);
  let tone=textureSample(palette,tiles,uv*.00484,31).rgb-.5;
  let detail=textureSample(palette,tiles,mat2x2f(.018,.014,-.011,.021)*uv+.207*tone.rg,31).rgb-.5;
  let grain=textureSample(swatch,filterCloth,p*.03154+.066*tone.gb).b-.49;
  let px=max(.15,.54*length(fwidth(p)));
  // Break up the colour over the kneecap and the folds at the joint.
  let knee=1.-smoothstep(9.,84.,abs(p.y));
  let cap=knee*(1.-smoothstep(21.,71.,abs(p.x)));
  let back=knee*smoothstep(79.,145.,abs(p.x));
  let folds=sin(.469*p.y+2.6*tone.g)*back;
  // Isolated follicles and short hairs. Integrate the widths into the
  // pixel footprint so these fade out on a small screen without sparkle.
  let cell=mat2x2f(.101,-.091,.084,.097)*p+tone.rg*.729+detail.gb*.149;
  let seed=windowHash(floor(cell));
  let d=(fract(cell)-.5)*7.52-3.84*(fract(seed*vec2f(17.137,13.261))-.5);
  let q=mat2x2f(.733,.681,-.681,.733)*d;
  let spot=traceLine(length(q),.355,px);
  let axis=q.x+(.85*seed-.53)*q.y+.054*q.y*q.y;
  let hair=traceLine(axis,.126,px)*(1.-edgeAA(abs(q.y-.78)-.962,px));
  let pores=(spot+.67*hair)*smoothstep(.53,.975,seed)*(1.-.77*cap);
  let spots=.37*smoothstep(.238,.421,detail.b+.33*grain+.277*tone.r);
  let fleck=(spots+pores)*(1.-smoothstep(1.5,4.,px));
  base+=vec3f(.028,-.018,-.023)*cap+.12*tone.r*vec3f(.58,1.,1.12);
  base*=1.+.106*detail.r+.179*grain-.119*fleck+.046*folds;
  ao*=1.-.16*back;
  sheen=.51+.088*tone.g+.055*detail.b;
  n=actorNormal(vPosition,n,.388*detail.g+.379*grain+.221*folds-.082*fleck,.00051);
  return mat3x3f(base,n,vec3f(ao,sheen,0.));
}
fn knitSurface(id:f32,vPosition:vec3f,vLocal:vec3f,vUv:vec2f,
  n0:vec3f,base0:vec3f,palette:texture_2d_array<f32>,tiles:sampler,
  swatch:texture_2d<f32>,filterCloth:sampler)->mat3x3f{
  var base=base0;
  var n=n0;
  var ao=1.;
  var sheen=0.;
  let p=vUv;
  let delta=fwidth(p);
  let px=clamp(.51*length(delta),.16,6.);
  let dye=textureSample(palette,tiles,p*.0082,31).rgb-.5;
  let fabric=textureSample(swatch,filterCloth,p*.032+.034*dye.rg);
  let yarnLoop=fabric.r-.485-.18*(fabric.a-.21);
  let weave=fabric.g-.458;
  let nap=fabric.b-.492;
  var h=.26*nap+.31*dye.g;
  if(id==10.){
    // Compression shorts. The panel seams follow the quadriceps and
    // double back into a gripper sewn just above the lower hem.
    let edge=p.y+.011*p.x+.426*dye.r;
    let join=abs(p.x+6.75*sin(.015*p.y)-.08*p.y)-71.-.09*p.y;
    let cover=edgeAA(edge-35.,px);
    let inset=edgeAA(join,px)*cover;
    let seam=seamAt(join,p.y,px)*cover;
    let welt=seamAt(edge-35.,p.x,px)+.71*seamAt(edge-2.1,p.x,px);
    var stitch=sewnThread(edge-30.5,p.x,px);
    let trim=edgeAA(edge-6.,px)*(1.-edgeAA(edge-20.,px));
    let piping=traceLine(edge-24.5,.89,px);
    let fold=.5+.5*cos(.127*edge+.64*sin(.083*p.x)+1.42*dye.g);
    let tension=cos(.327*p.x+.025*p.y+2.2*dye.b)*(1.-smoothstep(41.,85.,p.y));
    let dim=.974+.158*nap+.283*weave+.12*dye.r+.057*tension+.085*fold;
    h+=.44*weave+.18*fold+.26*tension-.78*seam-.62*welt+.37*stitch;
    base*=1.-.157*inset;
    base=mix(base,vec3f(.62,.084,.129),trim);
    base+=vec3f(.46,.47,.45)*piping+vec3f(.109,.121,.13)*stitch;
    base*=dim;
    ao*=1.-.49*seam-.25*welt;
    sheen=.222+.128*inset;
  }else{
    let turn=p.y+.006*p.x;
    let cuff=1.-edgeAA(turn-6.2,px);
    let edge=traceLine(turn-6.2,.81,px);
    var red=edgeAA(turn-10.,px)*(1.-edgeAA(turn-19.,px));
    red+=traceLine(turn-24.5,1.86,px)+.73*traceLine(turn-119.,1.44,px);
    let ribs=cos(1.274*p.x+.18*dye.g)*(1.-smoothstep(.86,3.04,delta.x));
    let rib=ribs*(1.-cuff);
    base=mix(base,vec3f(.595,.071,.113),red);
    base*=.955+.46*yarnLoop+.16*nap+.10*rib+.099*dye.r;
    ao*=1.-.18*edge;
    sheen=.089;
    h+=.689*yarnLoop+.313*rib+.24*cuff-.336*edge;
  }
  n=actorNormal(vPosition,n,h,.00076);
  return mat3x3f(base,n,vec3f(ao,sheen,0.));
}
fn shoeSurface(id:f32,vPosition:vec3f,vLocal:vec3f,vUv:vec2f,
  n0:vec3f,base0:vec3f,palette:texture_2d_array<f32>,tiles:sampler,
  swatch:texture_2d<f32>,filterCloth:sampler)->mat3x3f{
  var base=base0;
  var n=n0;
  var ao=1.;
  var sheen=0.;
  let p=vUv;
  let px=clamp(.53*length(fwidth(p)),.16,5.);
  let dye=textureSample(palette,tiles,p*.0151,31).rgb-.5;
  let sampleYarn=textureSample(swatch,filterCloth,p*.0387+.026*dye.rg);
  let nap=sampleYarn.b-.49;
  let yarn=sampleYarn.r-.486-.196*(sampleYarn.a-.21);
  var h=.36*nap+.22*dye.g;
  sheen=.12;

  if(id==20.){
    // Soft microfibre panels with an inset toe guard, stitched eyestays
    // and a bonded reinforcement wrapping around the heel.
    let x=abs(p.x+12.*smoothstep(152.,220.,p.y));
    let toe=194.-.0087*x*x-p.y;
    let guard=1.-edgeAA(toe,px);
    let heel=p.y+21.-.018*x*x;
    let inset=x+(.0622*p.y)-26.3;
    let collar=clamp(1.-edgeAA(heel,px)+.95*traceLine(heel-4.,1.13,px),0.,1.);
    let track=max(max(42.-p.y,p.y-149.),abs(inset)-6.82);
    let rim=1.-edgeAA(track,px);
    let saddle=traceLine(track-.6,.87,px);
    let seam=seamAt(toe,p.x,px)+.78*seamAt(heel-2.,p.x,px)+.67*saddle;
    var stitch=sewnThread(track+2.16,p.y,px)+sewnThread(toe-4.86,p.x,px);

    let row=clamp(floor((p.y-44.)/18.),0.,5.);
    let grommet=length(vec2f(abs(p.x)-23.+1.12*row,p.y-53.-18.*row));
    let hole=1.-edgeAA(grommet-2.34,px);
    let ferrule=traceLine(grommet-2.93,.603,px);
    var vents=perforations(p,px)*smoothstep(2.,9.,toe)*smoothstep(148.,157.,p.y);
    vents*=1.-smoothstep(31.,40.,x);
    let outboard=x-43.3+.185*(p.y-85.)+.00093*(p.y-90.)*(p.y-90.);
    let width=4.1+2.7*(1.-smoothstep(46.,87.,p.y));
    let patchDist=max(abs(outboard)-width,max(52.-p.y+.625*outboard,p.y-136.+.62*outboard));
    let accent=1.-edgeAA(patchDist,px);
    stitch+=.61*sewnThread(patchDist+1.38,p.y,px);
    let arch=1.-smoothstep(30.,47.,abs(p.y-97.));
    let roll=sin(.39*(p.y+.007*x*x)+2.*dye.r)*arch*smoothstep(16.,42.,x);
    base=mix(base,vec3f(.808,.796,.758),guard);
    base=mix(base,vec3f(.848,.82,.775),rim);
    base=mix(base,vec3f(.628,.082,.119),max(collar,accent));
    base=mix(base,vec3f(.24,.23,.209),hole);
    base=mix(base,vec3f(.692,.663,.573),ferrule);
    base*=.99+.102*nap+.092*dye.r+.049*roll;
    base+=vec3f(.132*stitch);
    ao*=1.-.362*seam-.66*vents;
    sheen=.205+.48*ferrule-.104*guard;
    h+=.245*roll+.17*guard+.28*rim+.34*stitch-.868*vents-.49*seam+.47*ferrule-.69*hole;
  }else if(id==21.){
    // Contact shade beneath the woven crossings on the raised tongue.
    let t=(p.y-53.)/18.;
    let halfWidth=max(16.,23.-1.12*t);
    let crossDist=18.*abs(abs(fract(t)-.5)-.5*abs(p.x)/halfWidth);
    let under=1.-smoothstep(.7,5.,crossDist);
    let toe=1.-smoothstep(.62,4.,abs(p.y-143.));
    ao*=1.-.471*max(under,toe)-.124*smoothstep(11.,19.,abs(p.x));
    h+=.84*yarn;
    base*=1.+.748*yarn+.211*nap;
  }else if(id==22.){
    let twist=sin(3.24*p.y+.83*p.x)*(1.-smoothstep(.48,1.86,px));
    base*=.965+.37*yarn+.17*nap+.128*twist;
    h+=.72*yarn+.18*twist;
  }else{
    var stitch=sewnThread(p.y-42.-.0036*p.x*p.x,p.x,px);
    if(id==24.){
      base+=vec3f(.58,.65,.61)*traceLine(p.y-46.3-.0036*p.x*p.x,.85,px);
      base+=vec3f(.117*stitch);
      h+=.373*stitch;
    }
    base*=1.+.392*yarn+.18*nap;
    h+=.611*yarn;
  }
  n=actorNormal(vPosition,n,h,.000865);
  return mat3x3f(base,n,vec3f(ao,sheen,0.));
}
fn edgeAA(d:f32,px:f32)->f32{
  return smoothstep(-.54*px,.54*px,d);
}
fn seamAt(d:f32,along:f32,px:f32)->f32{
  let seam=traceLine(d,.83,px);
  return seam-.34*sewnThread(d-2.05,along,px);
}
fn perforations(point:vec2f,px:f32)->f32{
  var p=point;
  // Staggered vents punched into the toe panel.
  p/=5.9;
  p.x+=.5*(floor(p.y)%2.);
  let dist=5.9*length(fract(p)-.5);
  return traceLine(dist,.94,px)*(1.-smoothstep(1.64,4.26,px));
}`,[actorNormal,reflectionHash,cloth]);
