// Small contact and cast shadows inside the cockpit. Evaluate at the
// vertices, sharing the same joint locations used by the two-bone rig.
// The rider stays in the camera pass, with no second shadow map.
export const riderContact=`
uniform vec3 joints[6],bracket,crankTip,chainStart,chainTail;
uniform mat4 bikeFrame;
vec3 P,N;
uniform vec3 sun;
uniform vec2 direction;
varying vec2 vContact;
vec2 limb(vec3 a,vec3 b,float radius,vec3 light){
  vec3 line=b-a;
  vec3 start=a-P;
  float extent=dot(line,line);
  float along=dot(line,start);
  vec3 nearest=start+line*clamp(-along/extent,0.,1.);
  float r2=radius*radius;
  float d2=dot(nearest,nearest);
  float ao=r2/(r2+d2)*clamp(.292+.817*dot(N,nearest)*inversesqrt(d2+.00001),0.,1.);

  // Closest point on the limb as viewed from the sun. A soft transition
  // avoids hard-edged shadows stepping across the crank or a moving knee.
  float height=dot(start,light),rise=dot(line,light);
  float t=clamp((height*rise-along)/max(.00001,extent-rise*rise),0.,1.);
  vec3 p=start+t*line;
  float h=height+t*rise;
  float offset=dot(p,p)-h*h;
  float shade=smoothstep(.39*radius,1.74*radius,h)*(1.-smoothstep(.31*r2,2.15*r2,offset));
  return vec2(shade,ao);
}
vec2 riderShadow(){
  vec2 h=direction;
  vec3 dir=vec3(dot(h,sun.xz),sun.y,dot(vec2(-h.y,h.x),sun.xz));
  // Unproject the tilted, portrait-fitted cockpit before measuring any
  // clearance. Its transform only contains rotation and axis scales.
  mat3 R=mat3(bikeFrame);
  vec3 scale2=vec3(dot(R[0],R[0]),dot(R[1],R[1]),dot(R[2],R[2]));
  P=transpose(R)*(vPosition-bikeFrame[3].xyz)/scale2;
  N=normalize(transpose(R)*vNormal);
  vec3 light=normalize(transpose(R)*dir/scale2);
  vec2 a=limb(joints[0],joints[1],.072,light);
  vec2 b=limb(joints[1],joints[2],.047,light);
  vec2 c=limb(joints[3],joints[4],.072,light);
  vec2 d=limb(joints[4],joints[5],.047,light);
  vec2 cover=max(a,b)+max(c,d);
  if(abs(P.x)<.113&&P.z<-.53&&(tile<10.||tile>=25.)){
    // Only the mechanism needs these smaller occluders. The near
    // crank arm follows the exact pedal spindle through each turn.
    vec3 pivot=bracket+vec3(P.x<0.?-.083:.083,0.,0.);
    vec2 travel=crankTip.yz-bracket.yz;
    vec3 bolt=pivot+vec3(0.,P.x<0.?travel:-travel);
    vec3 span=vec3(.073,0.,0.);
    vec2 hub=limb(bracket-span,bracket+span,.0217,light);
    vec2 arm=limb(pivot,bolt,.012,light);
    vec2 boom=limb(bracket,vec3(0.,-.489,-.56),.0263,light);
    vec2 chain=limb(chainStart,chainTail,.0051,light);
    // Each surface has its own diffuse falloff, avoid darkening the
    // tube or chain by its own silhouette at grazing incidence.
    if(tile==26.)boom=vec2(0.);
    if(tile==25.)chain=vec2(0.);
    vec2 mechanism=max(max(boom,hub),max(arm,.77*chain));
    cover+=mechanism*vec2(.87,1.21);
  }
  return 1.-min(cover,vec2(1.)) * vec2(.894,.596);
}`;

export const riderSurfaces=`
varying vec2 vContact;
uniform float links;

// Coordinates on the flexible parts are millimetres. Fade detail into
// the local average before stripes or stitching fall below a pixel.
float edgeAA(float d,float px){
  return smoothstep(-.54*px,.54*px,d);
}
float seamAt(float d,float along,float px){
  float seam=traceLine(d,.83,px);
  return seam-.34*thread(d-2.05,along,px);
}
float perforations(vec2 p,float px){
  // Staggered vents punched into the toe panel.
  p/=5.9;
  p.x+=.5*mod(floor(p.y),2.);
  float dist=5.9*length(fract(p)-.5);
  return traceLine(dist,.94,px)*(1.-smoothstep(1.64,4.26,px));
}
void skinSurface(inout vec3 n,inout vec3 base,inout float ao,inout float rough){
  vec2 p=vUv;
  vec2 uv=p+sign(vLocal.x)*vec2(42.1,23.8);
  vec3 tone=tex(31.,uv*.00484).rgb-.5;
  vec3 detail=tex(31.,mat2(.018,.014,-.011,.021)*uv+.207*tone.rg).rgb-.5;
  float grain=texture2D(swatch,p*.03154+.066*tone.gb).b-.49;
  float px=max(.15,.54*length(fwidth(p)));
  // Break up the colour over the kneecap and the folds at the joint.
  float knee=1.-smoothstep(9.,84.,abs(p.y));
  float cap=knee*(1.-smoothstep(21.,71.,abs(p.x)));
  float back=knee*smoothstep(79.,145.,abs(p.x));
  float folds=sin(.469*p.y+2.6*tone.g)*back;
  // Isolated follicles and short hairs. Integrate the widths into the
  // pixel footprint so these fade out on a small screen without sparkle.
  vec2 cell=mat2(.101,-.091,.084,.097)*p+tone.rg*.729+detail.gb*.149;
  float seed=hash12(floor(cell));
  vec2 d=(fract(cell)-.5)*7.52-3.84*(fract(seed*vec2(17.137,13.261))-.5);
  vec2 q=mat2(.733,.681,-.681,.733)*d;
  float spot=traceLine(length(q),.355,px);
  float axis=q.x+(.85*seed-.53)*q.y+.054*q.y*q.y;
  float hair=traceLine(axis,.126,px)*(1.-edgeAA(abs(q.y-.78)-.962,px));
  float pores=(spot+.67*hair)*smoothstep(.53,.975,seed)*(1.-.77*cap);
  float spots=.37*smoothstep(.238,.421,detail.b+.33*grain+.277*tone.r);
  float fleck=(spots+pores)*(1.-smoothstep(1.5,4.,px));
  base+=vec3(.028,-.018,-.023)*cap+.12*tone.r*vec3(.58,1.,1.12);
  base*=1.+.106*detail.r+.179*grain-.119*fleck+.046*folds;
  ao*=1.-.16*back;
  rough=.51+.088*tone.g+.055*detail.b;
  n=surfaceNormal(vPosition,n,.388*detail.g+.379*grain+.221*folds-.082*fleck,.00051);
}

void knitSurface(float id,inout vec3 n,inout vec3 base,inout float ao,inout float sheen){
  vec2 p=vUv;
  vec2 delta=fwidth(p);
  float px=clamp(.51*length(delta),.16,6.);
  vec3 dye=tex(31.,p*.0082).rgb-.5;
  vec4 fabric=texture2D(swatch,p*.032+.034*dye.rg);
  float loop=fabric.r-.485-.18*(fabric.a-.21);
  float weave=fabric.g-.458;
  float nap=fabric.b-.492;
  float h=.26*nap+.31*dye.g;
  if(id==10.){
    // Compression shorts. The panel seams follow the quadriceps and
    // double back into a gripper sewn just above the lower hem.
    float edge=p.y+.011*p.x+.426*dye.r;
    float join=abs(p.x+6.75*sin(.015*p.y)-.08*p.y)-71.-.09*p.y;
    float cover=edgeAA(edge-35.,px);
    float inset=edgeAA(join,px)*cover;
    float seam=seamAt(join,p.y,px)*cover;
    float welt=seamAt(edge-35.,p.x,px)+.71*seamAt(edge-2.1,p.x,px);
    float stitch=thread(edge-30.5,p.x,px);
    float trim=edgeAA(edge-6.,px)*(1.-edgeAA(edge-20.,px));
    float piping=traceLine(edge-24.5,.89,px);
    float fold=.5+.5*cos(.127*edge+.64*sin(.083*p.x)+1.42*dye.g);
    float tension=cos(.327*p.x+.025*p.y+2.2*dye.b)*(1.-smoothstep(41.,85.,p.y));
    float dim=.974+.158*nap+.283*weave+.12*dye.r+.057*tension+.085*fold;
    h+=.44*weave+.18*fold+.26*tension-.78*seam-.62*welt+.37*stitch;
    base*=1.-.157*inset;
    base=mix(base,vec3(.62,.084,.129),trim);
    base+=vec3(.46,.47,.45)*piping+vec3(.109,.121,.13)*stitch;
    base*=dim;
    ao*=1.-.49*seam-.25*welt;
    sheen=.222+.128*inset;
  }else{
    float turn=p.y+.006*p.x;
    float cuff=1.-edgeAA(turn-6.2,px);
    float edge=traceLine(turn-6.2,.81,px);
    float red=edgeAA(turn-10.,px)*(1.-edgeAA(turn-19.,px));
    red+=traceLine(turn-24.5,1.86,px)+.73*traceLine(turn-119.,1.44,px);
    float ribs=cos(1.274*p.x+.18*dye.g)*(1.-smoothstep(.86,3.04,delta.x));
    float rib=ribs*(1.-cuff);
    base=mix(base,vec3(.595,.071,.113),red);
    base*=.955+.46*loop+.16*nap+.10*rib+.099*dye.r;
    ao*=1.-.18*edge;
    sheen=.089;
    h+=.689*loop+.313*rib+.24*cuff-.336*edge;
  }
  n=surfaceNormal(vPosition,n,h,.00076);
}

void shoeSurface(float id,inout vec3 n,inout vec3 base,inout float ao,inout float sheen){
  vec2 p=vUv;
  float px=clamp(.53*length(fwidth(p)),.16,5.);
  vec3 dye=tex(31.,p*.0151).rgb-.5;
  vec4 sampleYarn=texture2D(swatch,p*.0387+.026*dye.rg);
  float nap=sampleYarn.b-.49;
  float yarn=sampleYarn.r-.486-.196*(sampleYarn.a-.21);
  float h=.36*nap+.22*dye.g;
  sheen=.12;

  if(id==20.){
    // Soft microfibre panels with an inset toe guard, stitched eyestays
    // and a bonded reinforcement wrapping around the heel.
    float x=abs(p.x+12.*smoothstep(152.,220.,p.y));
    float toe=194.-.0087*x*x-p.y;
    float guard=1.-edgeAA(toe,px);
    float heel=p.y+21.-.018*x*x;
    float inset=x+(.0622*p.y)-26.3;
    float collar=clamp(1.-edgeAA(heel,px)+.95*traceLine(heel-4.,1.13,px),0.,1.);
    float track=max(max(42.-p.y,p.y-149.),abs(inset)-6.82);
    float rim=1.-edgeAA(track,px);
    float saddle=traceLine(track-.6,.87,px);
    float seam=seamAt(toe,p.x,px)+.78*seamAt(heel-2.,p.x,px)+.67*saddle;
    float stitch=thread(track+2.16,p.y,px)+thread(toe-4.86,p.x,px);

    float row=clamp(floor((p.y-44.)/18.),0.,5.);
    float grommet=length(vec2(abs(p.x)-23.+1.12*row,p.y-53.-18.*row));
    float hole=1.-edgeAA(grommet-2.34,px);
    float ferrule=traceLine(grommet-2.93,.603,px);
    float vents=perforations(p,px)*smoothstep(2.,9.,toe)*smoothstep(148.,157.,p.y);
    vents*=1.-smoothstep(31.,40.,x);
    float outboard=x-43.3+.185*(p.y-85.)+.00093*(p.y-90.)*(p.y-90.);
    float width=4.1+2.7*(1.-smoothstep(46.,87.,p.y));
    float patchDist=max(abs(outboard)-width,max(52.-p.y+.625*outboard,p.y-136.+.62*outboard));
    float accent=1.-edgeAA(patchDist,px);
    stitch+=.61*thread(patchDist+1.38,p.y,px);
    float arch=1.-smoothstep(30.,47.,abs(p.y-97.));
    float roll=sin(.39*(p.y+.007*x*x)+2.*dye.r)*arch*smoothstep(16.,42.,x);
    base=mix(base,vec3(.808,.796,.758),guard);
    base=mix(base,vec3(.848,.82,.775),rim);
    base=mix(base,vec3(.628,.082,.119),max(collar,accent));
    base=mix(base,vec3(.24,.23,.209),hole);
    base=mix(base,vec3(.692,.663,.573),ferrule);
    base*=.99+.102*nap+.092*dye.r+.049*roll;
    base+=.132*stitch;
    ao*=1.-.362*seam-.66*vents;
    sheen=.205+.48*ferrule-.104*guard;
    h+=.245*roll+.17*guard+.28*rim+.34*stitch-.868*vents-.49*seam+.47*ferrule-.69*hole;
  }else if(id==21.){
    // Contact shade beneath the woven crossings on the raised tongue.
    float t=(p.y-53.)/18.;
    float halfWidth=max(16.,23.-1.12*t);
    float crossDist=18.*abs(abs(fract(t)-.5)-.5*abs(p.x)/halfWidth);
    float under=1.-smoothstep(.7,5.,crossDist);
    float toe=1.-smoothstep(.62,4.,abs(p.y-143.));
    ao*=1.-.471*max(under,toe)-.124*smoothstep(11.,19.,abs(p.x));
    h+=.84*yarn;
    base*=1.+.748*yarn+.211*nap;
  }else if(id==22.){
    float twist=sin(3.24*p.y+.83*p.x)*(1.-smoothstep(.48,1.86,px));
    base*=.965+.37*yarn+.17*nap+.128*twist;
    h+=.72*yarn+.18*twist;
  }else{
    float stitch=thread(p.y-42.-.0036*p.x*p.x,p.x,px);
    if(id==24.){
      base+=vec3(.58,.65,.61)*traceLine(p.y-46.3-.0036*p.x*p.x,.85,px);
      base+=.117*stitch;
      h+=.373*stitch;
    }
    base*=1.+.392*yarn+.18*nap;
    h+=.611*yarn;
  }
  n=surfaceNormal(vPosition,n,h,.000865);
}
`;
