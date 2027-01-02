import {bolt} from './cycle-bolt.js';
import * as T from 'three';
import {riderHand} from './cockpit-gloves.js';
import {clothSwatch,textiles} from './cockpit-fabric.js';
import {Batch,vec,plus,unit,cross,shade,rgb} from './mesh.js';
import {PI,TAU,mix,clamp,wrap} from './geo.js';
import {material,common,relief} from './light.js';
import {CharacterLimbs} from './character-limbs.js';

// Short projection for the rider's bicycle. Everything shares one indexed
// mesh, including both moving brake levers, the cables and the bell.
const chrome=1,brass=2,paint=3,anodized=4,leather=5,rubber=6,satin=7,knurled=8;
const tread=12,spoke=13,enamel=14,steelRim=0x9f9fa1;
const silver=0xdadcda,nickel=0xbfc4c5,gold=0xd19d58,black=0x282729,red=0x9b1823;
const along=(a,b,t)=>plus(a,vec(a,b),t);
function rod(m,a,b,r,tint,id=chrome,n=10){
  m.tube(a,b,r,r,tint,n,id,1,true)
}
function connect(m,first,n,i,j){
  if(i&&j){
    const k=first+i*(n+1)+j;
    m.idx.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
  }
}

// A single set of rings runs down each bend. Parallel transport avoids seams
// or hard facets where a swept tube turns and the lever starts to flare.
function sweep(m,path,r,tint,id,steps,n){
  const curve=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)));
  const first=m.tile.length,color=rgb(tint);
  let top=[0,1,0];
  for(let i=0;i<=steps;i++){
    const t=i/steps,p=curve.getPoint(t).toArray(),axis=curve.getTangent(t).toArray();
    const side=unit(cross(axis,top));
    top=unit(cross(side,axis));
    const radius=typeof r==='function'?r(t):r;
    for(let j=0;j<=n;j++){
      const a=TAU*j/n;
      const normal=plus(side.map(v=>v*Math.sin(a)),top,Math.cos(a));
      m.v(plus(p,normal,radius),normal,color,j/n,t,id);
      connect(m,first,n,i,j)
    }
  }
}
// The handlebar and rider are closed forms. Ensure mirrored grips and
// rings in the ZY plane wind outward too, so the backs can be culled.
function reverseFaces(m,start){
  const {idx}=m;
  for(let i=start;i<idx.length;i+=3){
    const a=idx[i+1];idx[i+1]=idx[i+2];idx[i+2]=a
  }
}
function turned(m,a,b,profile,color,id,n=18,mirror=false){
  const index=m.idx.length;
  const first=m.tile.length,axis=unit(vec(a,b)),length=Math.hypot(...vec(a,b));
  const top=Math.abs(axis[1])>.89?[0,0,1]:[0,1,0];
  const side=unit(cross(axis,top)),up=unit(cross(side,axis));
  for(let i=0;i<profile.length;i++){
    const [t,r,tone=1]=profile[i],p=along(a,b,t);
    const prev=profile[Math.max(0,i-1)],next=profile[Math.min(profile.length-1,i+1)];
    const tilt=(prev[1]-next[1])/Math.max(.00001,(next[0]-prev[0])*length);
    const tint=shade(color,tone);
    for(let j=0;j<=n;j++){
      const u=j/n,A=TAU*u;
      const radial=plus(up.map(v=>v*Math.cos(A)),side,Math.sin(A)*(mirror?-1:1));
      m.v(plus(p,radial,r),unit(plus(radial,axis,tilt)),tint,u,t,id);
      connect(m,first,n,i,j)
    }
  }
  if(mirror)reverseFaces(m,index)
}
function stem(m){
  // Burgundy enamel, two thin races, chromed quill and recessed hex cap.
  const base=[0,-.526,-.742],head=[0,-.276,-.688];
  const P=t=>along(base,head,t);
  rod(m,base,P(.712),.027,red,paint,21);
  turned(m,P(.632),P(.765),[[0,.026,.5],[.062,.032],[.293,.032],
    [.34,.03,.64],[.41,.031],[.699,.03],[.896,.025],[1,.019]],nickel,chrome);
  rod(m,P(.761),P(.822),.022,black,anodized,20);
  rod(m,P(.808),P(1.037),.018,silver,chrome,20);
  // Two brass pinstripes on the quill and a raised seat for the cap screw.
  for(const t of [.843,.879])m.tube(P(t),P(t+.012),.0186,.0186,gold,20,brass);
  const joint=[0,-.271,-.687];
  turned(m,P(.93),[0,-.238,-.68],[[0,.018],[.12,.022],[.81,.022],
    [.95,.021],[1,.017],[1,.0001,.55]],nickel,satin);
  const crown=[0,-.238,-.68],up=[0,.976,.218];
  turned(m,plus(crown,up,-.001),plus(crown,up,.0015),
    [[0,.015],[.65,.0145],[1,.012],[1,.0085,.55]],gold,brass,20);
  bolt(m,crown,up,.0066);
  turned(m,joint,[0,-.245,-.781],[[0,.018],[.073,.021],[.316,.017],[.765,.0165],
    [.884,.022],[1,.022]],silver,satin,20);
  const left=[-.034,-.244,-.781],right=[.034,-.244,-.781];
  turned(m,left,right,[[0,.016,.66],[.029,.021],[.082,.022],
    [.279,.022],[.372,.021],[.62,.021],[.742,.022],[.936,.022],
    [.981,.021],[1,.016,.61]],nickel,satin,22);
  for(const s of [-1,1]){
    const x=.026*s;
    m.box(x,-.246,-.759,.016,.03,.012,0x91918d,satin);
    m.box(x,-.245,-.752,.0164,.002,.003,black,anodized);
    for(const y of [-.253,-.238])bolt(m,[x,y,-.751],[0,0,1],.004);
    rod(m,[s*.047,-.244,-.781],[s*.061,-.244,-.781],.0156,0xb5b7b6,knurled,16)
  }
}
function handle(m,s,moving){
  const p=(x,y,z)=>[s*x,y,z];
  const a=p(.235,-.174,-.73),b=p(.401,-.164,-.66);
  const at=t=>along(a,b,t);
  sweep(m,[p(0,-.244,-.781),p(.06,-.244,-.781),p(.114,-.237,-.775),
    p(.159,-.211,-.759),p(.194,-.185,-.746),a,at(.184)],
    t=>.01448-.00186*t,silver,chrome,19,18);
  // Slightly palm-shaped leather grips, rolled edges, clamping rings
  // and a dark rubber bumper around an inset end cap.
  turned(m,at(.14),at(1),[[0,.018,.59],[.016,.021,.85],[.041,.0215],
    [.136,.0209],[.42,.0201,.97],[.67,.0214],[.849,.0226],
    [.959,.0225],[.98,.022,.91],[1,.02,.683]],0xf9eeda,leather,24,s<0);
  rod(m,at(.107),at(.157),.0211,0x433426,anodized,18);
  rod(m,at(.132),at(.153),.0221,0xb68e5d,brass,20);
  rod(m,at(.105),at(.118),.0218,nickel,chrome,18);
  rod(m,at(.98),at(.999),.0225,0xc09359,brass,18);
  rod(m,at(.994),at(1.036),.0222,black,rubber,20);
  rod(m,at(1.018),at(1.041),.0174,nickel,satin,16);
  // Forged brake perch is angled slightly toward the road. The lower
  // cable and lever barrel are attached to the fixed half of the perch.
  rod(m,at(-.02),at(.117),.0187,0x343434,anodized,18);
  rod(m,at(-.032),at(-.014),.0189,nickel,satin,18);
  rod(m,at(.069),at(.08),.0191,0x141418,rubber,18);
  const pivot=p(.24,-.16,-.802);
  turned(m,at(.039),pivot,[[0,.015],[.319,.0161],[.59,.0138],[.86,.0121],[1,.0116]],0x24282a,anodized,11);
  bolt(m,p(.24,-.15,-.802),[0,1,0],.0074);
  const ferrule=p(.19,-.164,-.82);
  rod(m,p(.245,-.16,-.796),p(.218,-.162,-.812),.0085,0x313333,anodized);
  rod(m,p(.219,-.162,-.812),ferrule,.0054,silver,satin);
  rod(m,p(.222,-.162,-.811),p(.21,-.163,-.815),.0082,nickel,knurled,12);
  rod(m,p(.198,-.164,-.818),p(.188,-.164,-.82),.0063,black,rubber);
  // Exposed threads between the knurled locknut and the cable boot.
  const thread=t=>along(p(.21,-.163,-.815),p(.198,-.164,-.818),t);
  for(let i=0;i<4;i++)m.tube(thread(i/4),thread((i+.55)/4),.0059,.0055,0x656463,9,satin);
  const first=m.tile.length;
  sweep(m,[pivot,p(.261,-.161,-.802),p(.299,-.16,-.783),
    p(.336,-.158,-.764),p(.373,-.156,-.756),p(.391,-.153,-.758)],
    t=>.0052+.0046*(1-t)**4+.0018*t**5,silver,satin,14,11);
  m.oval(s*.391,-.153,-.758,.0077,.007,.0075,silver,10,5,satin);
  moving.push([first,m.tile.length,s]);
  sweep(m,[ferrule,p(.135,-.178,-.851),p(.067,-.215,-.883),
    p(-.026,-.287,-.914+.014*s),p(-.064,-.354,-.938+.021*s),
    p(-.068,-.408,-.925+.011*s),p(-.057,-.431,-.891),p(-.047,-.448,-.839)],
    .00284,0x29282b,rubber,23,7);
  // Barrel adjusters and brake arms mounted on the fork, just above the pads.
  rod(m,p(-.047,-.446,-.841),p(-.044,-.455,-.816),.0056,nickel,knurled,9);
  sweep(m,[p(-.044,-.455,-.819),p(-.043,-.464,-.799),p(-.041,-.479,-.79),
    p(-.041,-.503,-.794)],.007,0x27292b,anodized,8,7);
  bolt(m,p(-.044,-.495,-.793),[-s,0,0],.0057);
  rod(m,p(-.041,-.49,-.789),p(-.026,-.489,-.791),.005,nickel,satin,8);
  m.box(-s*.022,-.49,-.791,.011,.015,.029,black,rubber)
}
function bell(m){
  const x=-.196,z=-.744;
  rod(m,[-.204,-.182,-.743],[-.185,-.187,-.747],.0166,black,anodized);
  rod(m,[x,-.181,z],[x,-.142,z],.0106,0x373330,anodized);
  rod(m,[x,-.155,z],[x,-.148,z],.0285,0x35312e,anodized,26);
  // Spun dome with a rolled skirt, recessed bead and crown screw.
  turned(m,[x,-.149,z],[x,-.106,z],[
    [0,.026,.57],[.034,.0334,.691],[.079,.0342,.95],[.126,.034],
    [.166,.032,.721],[.224,.032],[.34,.031],[.534,.029],
    [.68,.0255],[.809,.02],[.924,.014],[.979,.008],[1,.001]
  ],gold,brass,30);
  // Rolled bead at the bottom of the bell and a dished brass washer at the crown.
  turned(m,[x,-.141,z],[x,-.137,z],[[0,.032],[.35,.0333],[.75,.0333],[1,.032]],0xb77931,brass,30);
  turned(m,[x,-.109,z],[x,-.106,z],[[0,.014],[.68,.012],[1,.009],[1,.005,.6]],0xb7813e,brass,20);
  rod(m,[x,-.107,z],[x,-.104,z],.0059,0x8d632f,brass,13);
  m.box(x,-.1036,z,.009,.001,.0019,0x49362e,anodized);
  rod(m,[-.213,-.155,-.732],[-.226,-.152,-.727],.0078,0x6a6351,satin,8);
  rod(m,[-.217,-.153,-.729],[-.251,-.143,-.709],.0042,0x343133,anodized,8);
  rod(m,[-.247,-.147,-.711],[-.264,-.144,-.705],.009,0x332f2b,knurled,10);
  for(let j=0;j<4;j++){
    const p=i=>[-.249-.0037*i,-.147+.00068*i,-.711+.00139*i];
    rod(m,p(j),p(j+.39),.00951,0x494647,rubber,9)
  }
}
function frontWheel(m){
  // Fork, hub and frame are visible when the rider looks down.
  const y=-.753,z=-.98,index=m.idx.length;
  let first=m.tile.length;
  m.ring(0,y,z,.347,.023,0x202022,47,8,'zy');
  m.tile.fill(tread,first);
  first=m.tile.length;
  m.ring(0,y,z,.322,.009,0xa7a9a8,39,5,'zy');
  m.tile.fill(satin,first);reverseFaces(m,index);
  rod(m,[-.057,y,z],[.057,y,z],.021,nickel,chrome,14);
  for(let i=0;i<24;i++){
    const a=TAU*i/24;
    m.tube([(i%2-.5)*.071,y,z],[0,y+.32*Math.sin(a),z+.32*Math.cos(a)],.0013,.0013,steelRim,3,spoke)
  }
  first=m.tile.length;
  for(let j=0;j<=31;j++){
    const a=.33+2.19*j/31,c=Math.cos(a),s=Math.sin(a);
    for(let k=0;k<=10;k++){
      const d=(k-5)/5,r=.393-.012*d*d;
      m.v([d*.032,y+s*r,z+c*r],unit([d*.83,s,c]),rgb(k===0||k===10?nickel:red),k/10,j/31,paint);
      connect(m,first,10,j,k)
    }
  }
  for(const s of [-1,1]){
    const p=(x,h,d)=>[s*x,h,d];
    const axle=p(.046,y,z);
    sweep(m,[p(.014,-.473,-.733),p(.044,-.494,-.789),p(.047,-.526,-.836),
      p(.047,-.631,-.912),axle],t=>.022-.01*t,red,paint,12,10);
    bolt(m,p(.053,y,z),[s,0,0],.012);
    for(const a of [.388,2.432]){
      const end=p(.029,y+Math.sin(a)*.388,z+Math.cos(a)*.388);
      rod(m,axle,end,.0026,nickel,chrome,6)
    }
  }
  // Curved top tube and a lower brace continue under the saddle.
  sweep(m,[[0,-.428,-.719],[0,-.439,-.631],[0,-.472,-.496],
    [0,-.552,-.322],[0,-.604,-.201],[0,-.669,-.081],
    [0,-.713,.055],[0,-1.21,.165]],.0246,red,enamel,23,17);
  rod(m,[0,-.488,-.751],[0,-1.102,-.211],.028,red,enamel,14);
}
function bicycle(){
  const m=new Batch(),moving=[];
  stem(m);
  for(const s of [-1,1]){riderHand(m,s,moving);handle(m,s,moving)}
  bell(m);frontWheel(m);
  const g=m.geometry(),lever=new Float32Array(m.tile.length);
  for(const [first,end,s] of moving)lever.fill(s,first,end);
  g.setAttribute('lever',new T.BufferAttribute(lever,1));
  return g
}
const vertex=`
attribute float lever,tile;
attribute vec3 tint;
uniform float braking,steering,rolling,dressed;
varying vec3 vPosition,vNormal,vLocal,vTint;
varying vec2 vUv;
varying float part;
mat2 turn(float a){
  return mat2(cos(a),-sin(a),sin(a),cos(a));
}
void main(){
  if(dressed>.5&&tile==10.){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 p=position,n=normal;
  if(abs(lever)>.5){
    float effort=braking;
    if(tile==9.)effort*=smoothstep(.707,.785,-p.z);
    mat2 rot=turn(-.191*lever*effort);
    vec2 hinge=vec2(.24*lever,-.802);
    p.xz=hinge+rot*(p.xz-hinge);
    p.y-=effort*.011*smoothstep(.24,.38,abs(position.x));
    n.xz=rot*n.xz;
  }
  if(tile==10.){
    // Keep the elbow nearer the rider while the wrist follows the bar.
    float reach=smoothstep(-.556,-.065,p.z);
    p.x-=steering*reach*.264;
    p.y-=braking*reach*.018;
    n.xz=turn(-steering*.506*reach)*n.xz;
  }
  if(dressed>.5&&tile==11.){
    // Reach cleanly over the tucked end of the character's own sleeve.
    p+=vec3(.086*sign(p.x),-.59,.8)*.014*smoothstep(-.6,-.566,position.z);
  }
  if(tile==12.||tile==13.){
    vec2 hub=vec2(-.753,-.98);
    p.yz=hub+turn(rolling)*(p.yz-hub);
    n.yz=turn(rolling)*n.yz;
  }
  if(tile==14.){
    // Only the fork turns. Keep the top tube under the rider's chest.
    vec2 headset=vec2(0.,-.721);
    p.xz=headset+turn(-steering)*(p.xz-headset);
    n.xz=turn(-steering)*n.xz;
  }
  vPosition=(modelMatrix*vec4(p,1.)).xyz;
  vNormal=normalize(transpose(mat3(viewMatrix))*normalMatrix*n);
  vLocal=p;vUv=uv;vTint=tint;part=tile;
  gl_Position=projectionMatrix*viewMatrix*vec4(vPosition,1.);
}`;

const fragment=`uniform vec3 rider;
#define VIEW_EYE rider
`+common+relief+`
varying vec3 vPosition,vNormal,vLocal,vTint;
varying vec2 vUv;
varying float part;
uniform vec2 direction;
${textiles}
vec3 toWorld(vec3 p){
  vec2 a=direction;
  return vec3(a.x*p.x-a.y*p.z,p.y,a.y*p.x+a.x*p.z);
}

// Convex chrome reflects the sky panorama, a broken canopy at the horizon
// and pavement underneath. All three stay fixed as the rider turns.
vec3 reflected(vec3 r,float sh,float satin){
  vec3 cloud=skybox(r);
  vec3 noise=tex(31.,r.xz*1.13+.165*r.y).rgb;
  float t=r.y+.051*(noise.r-.5);
  float late=lowSun();
  vec3 sky=mix(cloud,climateSkyAt(mix(vec3(.731,.806,.901),vec3(.841,.762,.655),late),r),.126+satin*.183);
  vec3 road=mix(vec3(.191,.159,.124),vec3(.736,.697,.629),.75*sh+.19*noise.r);
  road*=.831+.197*noise.b;
  road*=mix(vec3(1.),mix(vec3(.93,.931,.951),vec3(1.063,.948,.763),sh),late);
  vec3 band=mix(road,vec3(.084,.091,.104),smoothstep(-.493,-.072,t));
  float top=.048+.2*noise.g+.166*(1.-sh);
  vec3 trees=mix(vec3(.108,.101,.08),vec3(.735,.372,.094),smoothstep(.389,.759,noise.r));
  band=mix(band,trees,smoothstep(-.034,.061,t));
  float softness=.017+satin*.104;
  vec3 env=mix(band,sky,smoothstep(top-softness,top+softness,t));
  // Broad reflected shapes fixed to the frame. On the curved quill a
  // sliver of burgundy paint sits between the rider's darker sleeves.
  vec2 q=vec2(dot(r.xz,direction),dot(r.xz,vec2(-direction.y,direction.x)));
  float side=abs(q.x);
  float riderMask=smoothstep(.24,.73,q.y)*(1.-smoothstep(-.22,.51,t));
  float sleeves=smoothstep(.152,.411,side)*(1.-smoothstep(.675,.85,side));
  float bike=(1.-smoothstep(.089,.188,side))*(1.-smoothstep(-.54,-.237,t));
  vec3 fabric=vec3(.097,.128,.161)*(.73+.58*noise.g);
  env=mix(env,fabric,riderMask*(.169+.713*sleeves));
  bike*=1.-smoothstep(.016,.123,abs(vLocal.x));
  return mix(env,vec3(.391,.11,.107),.684*bike*riderMask);
}

void main(){
  float id=floor(part+.5);
  vec3 n=normalize(vNormal),view=normalize(-vPosition),albedo=vTint;
  vec2 uv=vUv;
  vec3 pos=rider+toWorld(vPosition)-vec3(0.,.206,0.);
  float sh=visibility(pos,toWorld(n));
  float ao=1.,wear=.0;
  bool cloth=(id>=9.&&id<=11.)||(id>=15.&&id<=17.);
  if(id==5.){
    // Hide grain, beveled piping, stitch holes and waxed saddle stitching
    // are parameterized around the actual circumference of the grips.
    vec3 hide=tex(47.,vec2(.938*uv.y,.92*uv.x)).rgb;
    vec2 p=vec2((uv.x-.149)*.134,uv.y*.149);
    vec2 fw=min(vec2(.0026),fwidth(p));
    float seam=1.-smoothstep(.00044,.00129+fw.x*.57,abs(p.x));
    float border=1.-smoothstep(.00022,.00086+fw.x*.47,abs(abs(p.x)-.0051));
    float turn=abs(fract(uv.y*11.5)-.5);
    float curve=(turn-.25)*.0121+.000327*sin(uv.y*49.);
    float lace=1.-smoothstep(.00046,.00103+.58*fw.x,abs(p.x-curve));
    float inset=smoothstep(.018,.052,uv.y)*(1.-smoothstep(.95,.981,uv.y));
    vec2 lumen=vec2(abs(p.x)-.00324,(min(turn,.5-turn))*.01298);
    float hole=1.-smoothstep(.00049,.00153+fw.x*.421,length(lumen));
    float bevel=abs(abs(uv.y-.5)-.433);
    float piping=1.-smoothstep(.001,.008+fw.y*3.,bevel);
    float patina=tex(31.,uv*vec2(.811,1.31)).g;
    float reliefHeight=.641*hide.g-.49*seam+.354*lace-.254*hole-.278*piping;
    n=surfaceNormal(vPosition,n,reliefHeight,.00067);
    albedo*=hide*(.774+.486*patina);
    albedo*=1.-.551*seam-.199*border-.396*hole-.273*piping;
    albedo=mix(albedo,vec3(.805,.631,.408),lace*inset*.852);
    ao=.769+.231*inset;
    wear=.32+.518*hide.r;
  }else if(id==1.||id==2.||id==7.||id==8.){
    vec3 grain=tex(31.,uv*vec2(.973,3.91)).rgb;
    float ridge=id==8.?sin(113.0973*uv.x):0.;
    wear=.378*grain.r+.321*grain.g+.227*grain.b;
    float strength=id==8.?.00041:id==7.?.000156:.0000774;
    n=surfaceNormal(vPosition,n,wear+.376*ridge,strength);
    albedo*=.94+.109*wear+.119*ridge;
    if(id==2.)albedo*=vec3(1.,1.019,1.076);
  }else if(cloth){
    clothSurface(id,n,albedo,ao,wear);
  }else if(id==12.){
    float t=uv.x*87.+sin(uv.y*12.5664)*.183;
    float knurl=sin(6.283185*t)*(1.-smoothstep(.152,.718,fwidth(t)));
    albedo*=.901+.178*knurl;
    n=surfaceNormal(vPosition,n,knurl,.00026);
  }else{
    float fleck=tex(31.,uv*vec2(1.69,3.7)).r;
    albedo*=.913+.149*fleck;
    n=surfaceNormal(vPosition,n,fleck,.000121);
  }

  vec3 N=toWorld(n),r=reflect(-toWorld(view),N);
  float facing=sat(dot(view,n));
  float fres=pow(1.-facing,4.);
  float a=sat(dot(sun,r));
  float softness=id==7.?.812:id==2.?.521:id==1.?.154:.415;
  vec3 c=lit(albedo,N,sh),tint=mix(vec3(1.,.89,.756),vec3(1.075,.805,.549),lowSun());
  if(id==1.||id==2.||id==7.||id==8.){
    vec3 env=reflected(r,sh,softness);
    float smoothness=1.-softness;
    float glint=.189*pow(a,17.)+.843*pow(a,101.+348.*smoothness);
    vec3 metal=albedo*(.049+env*1.116);
    c=mix(c,metal,.931-.287*softness);
    vec3 spec=id==2.?vec3(1.,.84,.559):vec3(1.);
    c+=spec*tint*(glint*sh+fres*.123);
    if(id==2.)c+=spec*sh*.187*pow(a,38.);
  }else if(id==3.||id==14.){
    vec3 env=reflected(r,sh,.273);
    c=mix(c,env,.12+.47*fres)+tint*sh*.733*pow(a,127.);
  }else if(id==5.){
    c+=vec3(.135,.092,.054)*sh*pow(a,28.)*wear;
    c+=vec3(.151,.107,.061)*fres;
  }else if(cloth){
    float reflectedSky=.63+.37*n.y;
    float sheen=.019+.13*fres;
    c+=vec3(.671,.757,.837)*sheen*reflectedSky;
    c+=tint*wear*sh*(.224*pow(a,23.)+.113*pow(a,6.));
  }else if(id==4.){
    vec3 env=reflected(r,sh,.738);
    c+=env*(.071+.213*fres)+tint*sh*.151*pow(a,84.);
  }else{
    c+=vec3(.91,.91,.975)*(.041*pow(a,33.)+.069*fres);
  }
  // Restrained contact darkening around fittings and under the bell.
  float grip=abs(vLocal.x);
  float hood=smoothstep(.213,.237,grip)*(1.-smoothstep(.241,.268,grip));
  float bell=length((vLocal-vec3(-.196,-.159,-.744))*vec3(1.,.6,1.));
  float socket=1.-smoothstep(.028,.046,bell);
  ao*=1.-.136*hood;
  if(id==5.){
    float hand=1.-smoothstep(.038,.06,abs(grip-.345));
    ao*=1.-.493*hand;
  }
  ao*=1.-.31*socket*(1.-smoothstep(-.159,-.137,vLocal.y));
  ao*=.873+.127*smoothstep(.025,.059,grip);
  c*=ao;
  c/=1.+max(vec3(0.),c-.87)*.87;
  lampSide=N;
  gl_FragColor=vec4(climateLit(c,pos),1.);
}`;
// Along the sleeve of the gloved hand, in the handlebar's frame.
// Elbows flare slightly outward with a relaxed cycling bend and anatomical
// bone lengths so forearms keep natural volume and exit cleanly off-edge.
const WRIST=[.334,-.184,-.606],ELBOW=[.456,-.335,-.412],SHOULDER=[.452,-.520,-.148];
export class Bicycle{
  constructor(light){
    this.scene=new T.Scene();
    this.cam=new T.PerspectiveCamera(53,1,.03,3);
    const u={...light.u,swatch:{value:clothSwatch()},direction:{value:new T.Vector2()},rider:{value:new T.Vector3()},
      braking:{value:0},steering:{value:0},rolling:{value:0},dressed:{value:0}};
    this.bars=new T.Mesh(bicycle(),material(u,vertex,fragment,{side:T.FrontSide}));
    this.scene.add(this.bars);
    this.arms=new CharacterLimbs(light,'arms');
    this.bars.add(this.arms.mesh);
    this.wrist=new T.Vector3();this.elbow=new T.Vector3();this.shoulder=new T.Vector3();
    this.raising=this.turn=this.grade=this.speed=this.covered=0;
    this.lastYaw=null
  }
  wear(id){if(this.arms.wear(id))this.bars.material.uniforms.dressed.value=1}
  // The wrists follow the bar. The elbows stay nearer the rider with clamped
  // bone lengths so steering turns never stretch or crush the sleeves.
  reach(steer,brake){
    const {wrist,elbow,shoulder}=this;
    for(const side of [-1,1]){
      wrist.set(side*WRIST[0],WRIST[1],WRIST[2]);
      elbow.set(side*ELBOW[0]-steer*.14,ELBOW[1]-brake*.007,ELBOW[2]+side*steer*.12);
      elbow.sub(wrist).clampLength(.245,.295).add(wrist);
      shoulder.set(side*SHOULDER[0]-steer*.32,SHOULDER[1]-brake*.016,SHOULDER[2]+side*steer*.24);
      shoulder.sub(elbow).clampLength(.275,.335).add(elbow);
      this.arms.arm(side,wrist,elbow,shoulder)
    }
  }
  render(renderer,cam,p,dt,photo,reduced){
    const up=p.state.mode==='bike'&&!photo;
    this.raising=mix(this.raising,up?1:0,reduced?1:1-Math.exp(-12*dt));
    if(photo||this.raising<.01){
      this.lastYaw=null;this.speed=this.grade=this.turn=0;
      return
    }
    const {state,distance=0}=p,aspect=cam.aspect,narrow=clamp(1.04-aspect);
    const u=this.bars.material.uniforms,yaw=state.yaw*PI/180;
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const speed=p.speed||0,orientation=this.lastYaw===null||dt===0;
    // Guided arcs use p.turn. Also follow a mouse/touch change in heading
    // at speed, filtering the discontinuity at 359 to 0 degrees.
    let input=p.turn||0;
    if(!orientation&&speed>.38){
      const mouse=clamp(wrap(yaw-this.lastYaw)/(1.728*dt),-1,1);
      input=mix(input,mouse,.82)
    }
    this.lastYaw=yaw;
    const gain=1-Math.exp(-13*dt),damping=orientation?1:gain;
    this.turn=reduced?0:mix(this.turn,input,damping);
    const turn=this.turn,riding=clamp(speed/6.4);
    const decel=!orientation&&dt>.002?(this.speed-speed)/dt:0;
    this.speed=speed;
    const brake=p.keys?.has('Space')?1:clamp((decel-2.38)*.131,0,.522);
    u.braking.value=mix(u.braking.value,brake,reduced?1:1-Math.exp(-18*dt));
    // Sample a wheelbase of terrain so the frame follows the path grade.
    // Ignore a large drop beside a pier or the deck of an overpass.
    let grade=0;
    if(p.world&&speed>.06&&!reduced){
      const {x,z,foot}=state,w=p.world;
      const front=w.floor(x+.56*s,z-.56*c),rear=w.floor(x-.49*s,z+.49*c);
      if(Math.abs(front-foot)<.184&&Math.abs(rear-foot)<.184)grade=clamp((front-rear)/1.05,-.136,.136)
    }
    this.grade=reduced?0:mix(this.grade,grade,damping*.77);
    const bob=reduced?0:p.bob||0,phase=distance*1.32;
    const sway=.0074*Math.sin(phase)*bob;
    const rumble=bob*riding*(.0014*Math.cos(distance*8.53)+.00085*Math.sin(distance*11.14));
    const bank=-.087*turn*riding+.0091*bob*Math.cos(phase);
    const steer=-turn*clamp(.965/(speed+1.61),.083,.19);
    const pitch=(state.pitch??-3)+3;
    this.cam.aspect=aspect;
    const fov=53+46*narrow+(reduced?0:clamp(speed-2,0,8)*.286);
    this.cam.fov=fov;
    this.cam.rotation.x=this.raising*clamp(pitch*.0115-.613*this.grade,-.443+.34*narrow,.462);
    this.cam.updateProjectionMatrix();
    // Keep true 1:1 proportions across all viewports (no horizontal squash on
    // portrait phones). Back the frame slightly so both hands fit comfortably
    // even at full steering lock while shoulders stay naturally off-screen.
    const tanV=Math.tan(fov*PI/360),tanH=tanV*aspect;
    const needZ=Math.max(.68,.435/(.84*tanH));
    const zPull=-(needZ-.68);
    const dip=reduced?0:.014*u.braking.value*riding;
    const targetY=(-.53-.05*narrow)*needZ*tanV+.167;
    const baseY=narrow>0?mix(-.025,targetY,clamp(narrow*2.2)):(-.025);
    const low=baseY-.635*(1-this.raising)+rumble-.0036*Math.cos(phase*2)*bob-dip;
    this.bars.position.set(.721*Math.sin(steer)+sway,low,zPull);
    this.bars.rotation.set(.009*bob,steer,bank,'YXZ');
    this.bars.scale.set(1,1,1);
    u.direction.value.set(c,s);
    u.rider.value.copy(cam.position);
    this.arms.heading(yaw,cam.position);this.reach(steer,u.braking.value);
    u.steering.value=steer;
    // The odometer counts up in reverse too. Add each frame with its sign.
    const rolled=(distance-this.covered)*(p.forward<0?-1:1);
    this.covered=distance;
    u.rolling.value=reduced?0:(u.rolling.value+rolled/.37)%TAU;
    const clear=renderer.autoClear;renderer.autoClear=false;
    renderer.clearDepth();renderer.render(this.scene,this.cam);renderer.autoClear=clear
  }
}

