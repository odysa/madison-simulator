import * as T from 'three';
import {paddlerHand} from './cockpit-gloves.js';
import {specular} from './ray-shader.js';
import {Paddler,sleeveTransform} from './kayak-arms.js';
import {clothSwatch,textiles} from './cockpit-fabric.js';
import {Batch,vec,plus,unit,cross,shade,rgb} from './mesh.js';
import {PI,TAU,mix,clamp,wrap} from './geo.js';
import {material,common,relief} from './light.js';
import {CharacterLimbs} from './character-limbs.js';

// First-person touring kayak cockpit: UW-crimson bow & foredeck, cockpit
// coaming, front hatch, bungee rigging, and a double-bladed touring paddle
// held by the rider with alternating figure-8 stroke animation.
const chrome=1,paint=3,anodized=4,rubber=6,satin=7,cord=8,bladeMat=18;
const hatchY=-.363;

const silver=0xdadcda,black=0x232427,dark=0x34363a,red=0xb21b29,cream=0xf2ede4;
const amber=0xf2a624,amberSpine=0xc97e12;

function rod(m,a,b,r,tint,id=chrome,n=10){
  m.tube(a,b,r,r,tint,n,id,1,true)
}
function connect(m,first,n,i,j){
  if(i&&j){
    const k=first+i*(n+1)+j;
    m.idx.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
  }
}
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

// Sleek touring kayak foredeck extending forward from the cockpit to the bow.
function buildHull(){
  const m=new Batch(),steps=28,across=20;
  const first=m.tile.length,positions=[],colors=[],uvs=[],tiles=[];

  // Deck profile from cockpit (t=0, z=+0.10) to bow tip (t=1, z=-2.28).
  for(let i=0;i<=steps;i++){
    const t=i/steps;
    const z=mix(.10,-2.28,t);
    // Beam narrows gracefully from 0.34m at cockpit to a sharp touring prow.
    const beam=t<.22?mix(.33,.34,t/.22):.34*Math.pow(1-(t-.22)/.78,.82);
    // Upturned bow rocker & crowned foredeck ridge.
    const edgeY=-.52+.05*t+.11*Math.pow(t,2.6);
    const crown=t<.18?mix(.11,.135,t/.18):.135*(1-.78*Math.pow((t-.18)/.82,1.1));

    for(let j=0;j<=across;j++){
      const u=j/across;       // 0 = left chine, 0.5 = center ridge, 1 = right chine
      const s=(u-.5)*2;       // -1 .. +1
      const x=s*beam;
      // Arched deck crown with a subtle central keel crease.
      const arch=Math.cos(s*PI*.5);
      const ridge=.018*(1-Math.abs(s))*(1-t*.7);
      let y=edgeY+crown*Math.pow(Math.max(0,arch),.82)+ridge;
      // Carve cockpit opening near the rider (t < 0.22, |s| < 0.72).
      const skirt=Math.hypot(x/.247,(z+.14)/.30);
      const inCockpit=skirt<1;
      if(inCockpit)y-=.075*(1-skirt*skirt);
      const rim=clamp((.177-Math.hypot(x,z+1.18))/.057);
      y=mix(y,hatchY,rim*rim*(3-2*rim));

      const isTrim=Math.abs(s)>.88;
      const isDeckStripe=t>.18&&Math.abs(s)<.065;
      const tint=isTrim||isDeckStripe?cream:inCockpit?dark:red;
      const id=paint;
      const tone=.94+.06*arch;
      positions.push([x,y,z]);
      colors.push(shade(tint,tone));
      uvs.push([u,t]);
      tiles.push(id)
    }
  }
  const cols=across+1;
  for(let i=0;i<=steps;i++)for(let j=0;j<cols;j++){
    const k=i*cols+j;
    const pL=positions[i*cols+Math.max(0,j-1)],pR=positions[i*cols+Math.min(across,j+1)];
    const pB=positions[Math.max(0,i-1)*cols+j],pF=positions[Math.min(steps,i+1)*cols+j];
    const side=vec(pL,pR),axis=vec(pB,pF);
    const normal=unit(cross(side,axis));
    m.v(positions[k],normal,colors[k],uvs[k][0],uvs[k][1],tiles[k]);
    if(i&&j){
      const p=first+i*cols+j;
      m.idx.push(p-cols-1,p-cols,p,p-cols-1,p,p-1)
    }
  }

  // Sample the *triangulated* deck for every fitting. A straight line
  // between the anchors runs through the crown and disappears from view.
  const onDeck=(x,z,lift=0)=>{
    const a=clamp((.10-z)/2.38)*steps,i=Math.min(steps-1,Math.floor(a)),f=a-i;
    const width=mix(positions[i*cols+across][0],positions[(i+1)*cols+across][0],f);
    const b=clamp(.5+.5*x/Math.max(.001,width))*across;
    const j=Math.min(across-1,Math.floor(b)),g=b-j,k=i*cols+j;
    const low=positions[k][1],high=positions[k+cols+1][1];
    const h=f>g?positions[k+cols][1]:positions[k+1][1];
    const y=(1-Math.max(f,g))*low+Math.abs(f-g)*h+Math.min(f,g)*high;
    return [x,y+lift,z]
  };
  const cap=(x,y,z,r,h,c,id,n=20)=>m.cyl(x,y,z,r,h,c,n,r*.975,id);
  const coaming=[];
  for(let i=0;i<=24;i++){
    const a=mix(-PI*.62,PI*.62,i/24);
    coaming.push(onDeck(Math.sin(a)*.247,-.14-Math.cos(a)*.30,.015))
  }
  sweep(m,coaming,.0167,black,rubber,32,10);
  sweep(m,coaming.map(([x,y,z])=>[x,y+.0145,z]),.0035,0x635450,anodized,32,7);

  // Deck hatch with a rolled lip, compression ring, textured cap,
  // captive strap and a webbing pull. The surrounding recess is level.
  const h=hatchY,z=-1.18;
  cap(0,h+.004,z,.136,.022,0x401620,rubber,44);
  cap(0,h+.016,z,.131,.014,black,rubber,44);
  cap(0,h+.024,z,.12,.009,0x45484b,anodized,44);
  cap(0,h+.029,z,.102,.004,0x343639,rubber,40);
  cap(0,h+.032,z,.084,.003,0x393a3c,rubber,40);
  for(let i=0;i<8;i++){
    const a=(i+.5)*TAU/8,x=.124*Math.cos(a),v=z+.124*Math.sin(a);
    cap(x,h+.023,v,.0048,.002,0x888888,satin,8)
  }
  m.box(0,h+.036,z,.249,.006,.022,0x232528,rubber);
  for(const s of [-1,1]){
    m.box(.109*s,h+.041,z,.021,.008,.031,0x4d4f52,anodized);
    m.box(.109*s,h+.046,z,.009,.002,.024,black,rubber);
    m.box(.072*s,h+.039,z,.005,.001,.021,0x858382,rubber)
  }
  sweep(m,[[.095,h+.041,z],[.078,h+.057,z-.002],[.05,h+.047,z]],
    .0042,0xcb6630,rubber,9,7);

  // Shock cord sits above the painted surface, with clearance for the
  // crossing strand in the centre of each X. Metal eyelets are shared.
  const anchors=[[-.62,.215],[-.93,.173],[-1.445,.127],[-1.765,.081]];
  for(const [v,x] of anchors)for(const s of [-1,1]){
    const p=onDeck(s*x,v,.004);
    cap(...p,.018,.014,0x191c20,rubber,14);
    cap(p[0],p[1]+.009,v,.012,.009,0x464c50,anodized,12);
    for(const j of [-1,1])cap(p[0],p[1]+.008,v+j*.012,.003,.003,silver,satin,7)
  }
  const tie=(a,b,over=0)=>{
    const path=[];
    for(let i=0;i<=18;i++){
      const t=i/18,v=mix(a[1],b[1],t),x=mix(a[0],b[0],t);
      const lift=.0067+.015*Math.abs(2*t-1)**7+over*.0105*Math.sin(t*PI);
      path.push(onDeck(x,v,lift))
    }
    sweep(m,path,.0046,0x20242a,cord,28,7)
  };
  for(let i=0;i<4;i+=2){
    const [[u,x],[v,y]]=anchors.slice(i);
    tie([-x,u],[x,u]);tie([-x,u],[y,v]);tie([x,u],[-y,v],1);tie([-y,v],[y,v]);
    for(const s of [-1,1])tie([s*x,u],[s*y,v])
  }
  for(const s of [-1,1]){
    const points=anchors.map(([v,x])=>onDeck(s*x,v,.018));
    points.splice(2,0,onDeck(s*.151,-1.18,.016));
    points.push(onDeck(s*.032,-2.088,.016));
    sweep(m,points,.0036,0xefe0ca,cord,29,7)
  }
  // Bow carry handle on short deck lanyards.
  const grip=onDeck(0,-2.05,.032);
  rod(m,[-.047,grip[1],grip[2]],[.047,grip[1],grip[2]],.0105,black,rubber,12);
  for(const s of [-1,1]){
    rod(m,onDeck(s*.011,-2.12,.002),[s*.023,grip[1],grip[2]],.0039,cream,cord,7);
    rod(m,[s*.042,grip[1],grip[2]],[s*.047,grip[1],grip[2]],.0117,dark,rubber,12)
  }

  const geo=m.geometry();
  geo.userData.foredeck={along:steps,across};
  return geo
}

// Sculpted asymmetric kayak paddle blade extending from x = 0 to x = +0.44
// (mirrored for the left side). Spooned face with a central dihedral spine.
function addBlade(m,s){
  const startX=s*.50,len=.42,steps=16,segs=16;
  const first=m.tile.length,positions=[],colors=[],uvs=[],tiles=[];
  for(let i=0;i<=steps;i++){
    const t=i/steps;
    const x=startX+s*t*len;
    // Asymmetric touring blade outline: narrow neck flaring into wide spooned tip.
    const halfH=t<.14?mix(.016,.042,t/.14):t<.76?mix(.042,.088,Math.sin(((t-.14)/.62)*PI*.5)):mix(.088,.012,((t-.76)/.24)**1.55);
    // Slight upward asymmetry on the top edge (classic touring blade shape).
    const asym=.014*Math.sin(t*PI);
    // Spoon curvature along blade length (scoops water backward toward +Z).
    const spoon=.024*Math.sin(t*PI);
    const thick=mix(.011,.0045,t);
    for(let j=0;j<segs;j++){
      const a=TAU*j/segs;
      const cy=Math.cos(a),sz=Math.sin(a);
      const y=cy*halfH+asym;
      // Central raised dihedral spine along y ≈ asym.
      const spine=Math.exp(-((cy/.26)**2))*(.008*(1-t*.75));
      const z=sz*(thick+spine)+spoon*(1-.4*cy*cy);
      const isSpine=Math.abs(cy)<.20&&t<.82;
      const isTip=t>.88;
      const tint=isTip?red:isSpine?amberSpine:amber;
      const tone=.94+.06*Math.abs(sz);
      positions.push([x,y,z]);
      colors.push(shade(tint,tone));
      uvs.push([t,j/segs]);
      tiles.push(bladeMat)
    }
  }
  const count=steps+1;
  for(let i=0;i<count;i++)for(let j=0;j<=segs;j++){
    const col=j%segs,k=i*segs+col;
    const pL=positions[i*segs+(col+segs-1)%segs],pR=positions[i*segs+(col+1)%segs];
    const pB=positions[i>0?k-segs:k],pF=positions[i+1<count?k+segs:k];
    const side=vec(pL,pR),axis=vec(pB,pF);
    const normal=unit(s<0?cross(axis,side):cross(side,axis));
    m.v(positions[k],normal,colors[k],uvs[k][0],j<segs?uvs[k][1]:1,tiles[k]);
    if(i&&j){
      const p=first+i*(segs+1)+j;
      if(s<0)m.idx.push(p-segs-2,p,p-segs-1,p-segs-2,p-1,p);
      else m.idx.push(p-segs-2,p-segs-1,p,p-segs-2,p,p-1)
    }
  }
}

// Double-bladed kayak paddle + rider's gloved hands & forearms gripping the shaft.
function buildPaddle(){
  const m=new Batch();
  // Carbon-fiber shaft. It is rounder than the neck of a blade, so it stops
  // where the blade begins.
  rod(m,[-.5,0,0],[.5,0,0],.0155,dark,anodized,16);
  // Center chrome quick-release ferrule.
  rod(m,[-.042,0,0],[.042,0,0],.0175,silver,chrome,16);
  // Lock pin and seal bands on the adjustable two-piece ferrule.
  rod(m,[.012,.016,0],[.012,.021,0],.0045,0x5a5d5d,satin,12);
  // Textured grip sleeves & rubber drip rings on both sides.
  for(const s of [-1,1]){
    rod(m,[s*.041,0,0],[s*.046,0,0],.018,black,rubber,16);
    rod(m,[s*.19,0,0],[s*.199,0,0],.0159,0xe4d2bd,satin,16);
    rod(m,[s*.203,0,0],[s*.207,0,0],.0163,0xc97526,rubber,16);
    rod(m,[s*.21,0,0],[s*.38,0,0],.0172,black,rubber,14);
    // Flared drip ring prevents water running down onto the rider's hands.
    // The ZY plane is mirrored. Turn the faces outward, so only backs are culled.
    const start=m.idx.length;
    m.ring(s*.45,0,0,.025,.0065,black,18,6,'zy');
    for(let i=start;i<m.idx.length;i+=3)[m.idx[i+1],m.idx[i+2]]=[m.idx[i+2],m.idx[i+1]];
    rod(m,[s*.487,0,0],[s*.509,0,0],.0215,black,rubber,16);
    addBlade(m,s);

    paddlerHand(m,s);
  }
  return m.geometry()
}

const vertex=`
${sleeveTransform}
attribute float tile;
attribute vec3 tint;
varying vec3 vPosition,vNormal,vLocal,vTint;
varying vec2 vUv;
varying float part;
void main(){
  if(dressed>.5&&tile==10.){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 p=position,n=normal;
  if(tile==10.||tile==11.)fitSleeve(p,n);
  vPosition=(modelMatrix*vec4(p,1.)).xyz;
  vNormal=normalize(transpose(mat3(viewMatrix))*normalMatrix*n);
  vLocal=p;vUv=uv;vTint=tint;part=tile;
  gl_Position=projectionMatrix*viewMatrix*vec4(vPosition,1.);
}`;

const fragment=`uniform vec3 rider;
#define VIEW_EYE rider
`+common+specular+relief+`
varying vec3 vPosition,vNormal,vLocal,vTint;
varying vec2 vUv;
varying float part;
uniform vec2 direction;
uniform vec3 shaft,axis;
${textiles}
vec3 toWorld(vec3 p){
  vec2 a=direction;
  return vec3(a.x*p.x-a.y*p.z,p.y,a.y*p.x+a.x*p.z);
}
vec3 reflected(vec3 r,float sh,float satin){
  vec3 cloud=skybox(r);
  vec3 noise=tex(31.,r.xz*1.13+.165*r.y).rgb;
  float t=r.y+.051*(noise.r-.5);
  float late=lowSun();
  vec3 sky=mix(cloud,climateSkyAt(mix(vec3(.731,.806,.901),vec3(.841,.762,.655),late),r),.126+satin*.183);
  vec3 lake=mix(vec3(.11,.21,.31),vec3(.32,.49,.62),.55*sh+.2*noise.r);
  float softness=.02+satin*.10;
  vec3 ambient=mix(lake,sky,smoothstep(-.04-softness,.04+softness,t));
  if(rayViewport.x>0.&&rayHeader.x>.5&&satin<.36){
    // The cockpit camera is at the origin. Depth matching still uses
    // its real distance to the deck, independent of the world heading.
    ambient=traceReflection(ambient,vPosition,r,r,1.-satin,.027,23.);
  }
  return ambient;
}
// Closest approach of a sunlight ray to the moving paddle. Widen the
// occluder at each hand and blade. A small penumbra follows the height
// of the shaft so the projected shadow stays attached during a stroke.
float paddleShadow(vec3 p){
  vec3 L=vec3(dot(sun.xz,direction),sun.y,dot(sun.xz,vec2(-direction.y,direction.x)));
  vec3 d=p-shaft;
  float a=dot(L,axis);
  float y=clamp((dot(d,axis)-a*dot(d,L))/max(.0001,1.-a*a),-.90,.90);
  vec3 toBar=y*axis-d;
  float t=dot(toBar,L);
  float r=.016+.035*(1.-smoothstep(.032,.071,abs(abs(y)-.29)));
  r+=.057*smoothstep(.51,.71,abs(y));
  float width=.002+.011*max(0.,t);
  float q=length(toBar-L*t)-r;
  return smoothstep(0.,.055,t)*(1.-smoothstep(-width,width,q));
}
float dew(vec2 p){
  vec2 tile=floor(p);
  float f=hash12(tile);
  vec2 x=fract(p)-.22-.56*vec2(hash12(tile+3.87),hash12(tile-2.77));
  x.y*=.81;
  float q=dot(x,x);
  return (.34+.66*f)*(1.-smoothstep(.001,.024*f+.008,q))*smoothstep(.23,.47,f);
}
void main(){
  float id=floor(part+.5);
  vec3 n=normalize(vNormal),view=normalize(-vPosition),albedo=vTint;
  vec2 uv=vUv;
  vec3 pos=rider+toWorld(vPosition)-vec3(0.,.20,0.);
  float sh=visibility(pos,toWorld(n));
  float ao=1.,wear=.0,wet=.0;
  if(id==3.||(vLocal.y<-.21&&id<9.))sh*=1.-.81*paddleShadow(vPosition);
  bool textiles=(id>=9.&&id<=11.)||(id>=15.&&id<=17.);
  if(id==3.){
    vec2 p=vLocal.xz;
    float water=dew(p*48.)+.37*dew(p.yx*103.+.371);
    wet=water*(1.-smoothstep(.002,.006,length(fwidth(p))));
    float hatch=length(p+vec2(0.,1.18));
    float waist=length((p+vec2(0.,.14))/vec2(.247,.30));
    float skirt=1.-smoothstep(.946,1.,waist);
    float grain=tex(31.,p*1.46).r;
    float grit=tex(31.,p*7.1).g;
    float pixel=clamp(fwidth(p.x),.0002,.012);
    float radius=abs(p.x);
    float stripe=1.-smoothstep(.010-pixel,.010+pixel,radius);
    stripe=max(stripe,.69*(1.-smoothstep(.001,.0015+pixel,abs(radius-.016))));
    stripe*=smoothstep(.418,.46,-p.y);
    float rim=smoothstep(.934,.941,abs(uv.x*2.-1.));
    float rails=1.-smoothstep(.002,.008,abs(abs(uv.x*2.-1.)-.885));
    vec3 pigment=mix(vec3(.493,.042,.065),vec3(.734,.085,.132),.4+.43*grain);
    pigment*=.946+.082*grit+.081*smoothstep(.04,.29,radius);
    albedo=mix(pigment,vec3(.921,.857,.713),max(max(stripe,rim),.764*rails));
    albedo=mix(albedo,vec3(.139,.147,.162)*(.69+.64*grain),skirt);
    ao*=.49+.51*smoothstep(.111,.169,hatch);
    ao*=.542+.458*smoothstep(.006,.17,abs(waist-1.));
    // Paired lines of contact beneath the two bungee crosses.
    vec2 x0=vec2(-.62,-1.445),x1=vec2(-.93,-1.765);
    vec2 along=(p.y-x0)/(x1-x0);
    vec2 span=mix(vec2(.215,.127),vec2(.173,.081),clamp(along,0.,1.));
    vec2 g=abs(radius-abs(mix(vec2(.215,.127),vec2(-.173,-.081),along)));
    g=min(min(g,abs(radius-span)),min(abs(p.y-x0),abs(p.y-x1)));
    g+=max(vec2(0.),abs(along-.5)-.5)+max(vec2(0.),radius-span);
    ao*=.723+.277*smoothstep(.001,.021,min(g.x,g.y));
    n=surfaceNormal(vPosition,n,.034*grain+.013*grit+wet,.00148);
  }else if(id==18.){
    vec2 p=vLocal.xy;
    float grain=tex(31.,p*4.1).g;
    wet=dew(p*47.2)*(1.-smoothstep(.002,.007,length(fwidth(p))));
    n=surfaceNormal(vPosition,n,.085*grain+wet,.00133);
    albedo*=.944+.096*grain;
  }else if(id==8.){
    float weave=sin(uv.x*31.416-uv.y*113.)*cos(uv.x*31.416+uv.y*113.);
    weave*=1.-smoothstep(.004,.028,fwidth(uv.y));
    albedo*=.90+.23*weave;
    n=surfaceNormal(vPosition,n,weave,.00021);
    ao*=.82;
  }else if(id==4.&&length(vLocal.yz)<.025){
    vec2 cord=vec2(vLocal.x,atan(vLocal.y,vLocal.z)*.0155)*198.;
    float pattern=sin(6.283*(cord.x-cord.y))*sin(3.142*(cord.x+cord.y));
    pattern*=1.-smoothstep(.35,1.4,length(fwidth(cord)));
    albedo*=.875+.261*pattern;
    n=surfaceNormal(vPosition,n,pattern,.00017);
  }else if(textiles){
    clothSurface(id,n,albedo,ao,wear);
  }else if(id==1.||id==7.){
    vec3 grain=tex(31.,uv*vec2(.97,3.9)).rgb;
    wear=.38*grain.r+.32*grain.g+.22*grain.b;
    n=surfaceNormal(vPosition,n,wear,id==7.?.00015:.00008);
    albedo*=.94+.11*wear;
  }else{
    float fleck=tex(31.,uv*vec2(1.6,3.4)).r;
    albedo*=.93+.12*fleck;
    n=surfaceNormal(vPosition,n,fleck,.00010);
  }

  vec3 N=toWorld(n),r=reflect(-toWorld(view),N);
  float facing=sat(dot(view,n));
  float fres=pow(1.-facing,4.);
  float a=sat(dot(sun,r));
  vec3 c=lit(albedo,N,sh),tint=mix(vec3(1.,.89,.756),vec3(1.075,.805,.549),lowSun());

  if(id==3.||id==18.){
    // Glossy marine gelcoat hull & wet sunlit paddle blades.
    vec3 env=reflected(r,sh,id==3.?.18:.24);
    c=mix(c,env,.094+.41*fres+.29*wet)+tint*sh*((id==3.?.59:.68)*pow(a,108.)+1.4*wet*pow(a,43.));
    c+=vec3(.068,.082,.097)*wet;
  }else if(id==1.||id==7.){
    vec3 env=reflected(r,sh,id==1.?.16:.75);
    c=mix(c,albedo*(.05+env*1.12),id==1.?.90:.65)+tint*sh*.75*pow(a,120.);
  }else if(textiles){
    float reflectedSky=.63+.37*n.y;
    c+=vec3(.67,.76,.84)*(.02+.13*fres)*reflectedSky+tint*wear*sh*.20*pow(a,20.);
  }else if(id==4.){
    vec3 env=reflected(r,sh,.70);
    c+=env*(.07+.18*fres)+tint*sh*.16*pow(a,72.);
  }else{
    c+=vec3(.90,.92,.97)*(.05*pow(a,28.)+.07*fres);
  }
  if(id==18.&&abs(rider.y-.86)<.175){
    float depth=pos.y+.011*sin(pos.x*2.04+pos.z*1.33-time*4.89);
    float lip=1.-smoothstep(.002,.012,abs(depth));
    c=mix(c*.47+vec3(.021,.097,.138),c,smoothstep(-.058,.018,depth));
    c+=vec3(.143,.173,.179)*lip;
  }
  c*=ao;
  c/=1.+max(vec3(0.),c-.87)*.87;
  lampSide=N;
  gl_FragColor=vec4(climateLit(c,pos),1.);
}`;

export class Kayak{
  constructor(light){
    this.scene=new T.Scene();
    this.cam=new T.PerspectiveCamera(58,1,.03,5);
    this.paddler=new Paddler();
    const u={
      ...light.u,joints:{value:this.paddler.joints},
      shaft:{value:new T.Vector3()},axis:{value:new T.Vector3(1,0,0)},
      swatch:{value:clothSwatch()},
      direction:{value:new T.Vector2()},
      rider:{value:new T.Vector3()},dressed:{value:0}
    };
    this.mat=material(u,vertex,fragment,{side:T.FrontSide});
    this.root=new T.Group();
    this.scene.add(this.root);

    this.hull=new T.Mesh(buildHull(),this.mat);
    this.root.add(this.hull);

    this.paddle=new T.Mesh(buildPaddle(),this.mat);
    this.root.add(this.paddle);
    this.arms=new CharacterLimbs(light,'arms');
    this.paddle.add(this.arms.mesh);

    this.raising=this.turn=this.speed=this.phase=this.effort=0;
    this.lastYaw=null
  }
  updatePose(phase,effort,turn,time,reduced){
    // Alternating figure-8 kayak stroke:
    // sin(phase) > 0 -> left blade dips and pulls back while right blade lifts.
    // sin(phase) < 0 -> right blade dips and pulls back while left blade lifts.
    const s=Math.sin(phase),c=Math.cos(phase);
    const amp=reduced?0:effort;
    const idleWave=reduced?0:Math.sin(time*1.9)*.012;

    // Roll tilts the paddle shaft diagonally so one blade dips into the lake
    // while the opposite blade rises into view across the cockpit.
    const roll=.581*s*amp+.12*turn*(.35+.65*amp)+idleWave;
    // Yaw sweeps the submerged blade backward through the water.
    const yaw=-.30*c*amp-.10*turn;
    // Fore-aft reach & gentle vertical lift during the stroke cycle.
    const reach=-.68-.08*Math.abs(s)*amp;
    const height=-.16+.035*Math.cos(phase*2)*amp-.051*amp+idleWave*.4;
    // Carry the grip out over the working gunwale. The elbow and wrist
    // should clear the coaming even while making a hard sweep turn.
    const shift=-.119*s*amp-.031*turn;

    this.paddle.position.set(shift,height,reach);
    this.paddle.rotation.set(.10+.06*amp,yaw,roll,'YXZ');
    this.paddler.fit(this.paddle);
    for(const side of [-1,1])this.arms.sleeve(side,this.paddler.joints)
  }
  wear(id){if(this.arms.wear(id))this.mat.uniforms.dressed.value=1}
  render(renderer,cam,p,dt,photo,reduced){
    if(this.preparePose(cam,p,dt,photo,reduced))this.draw(renderer)
  }
  preparePose(cam,p,dt,photo,reduced){
    const up=p.state.mode==='kayak'&&!photo;
    this.afloat=false;
    this.raising=mix(this.raising,up?1:0,reduced?1:1-Math.exp(-12*dt));
    if(photo||this.raising<.01){
      this.lastYaw=null;this.speed=this.turn=this.effort=0;
      return
    }
    const {state}=p,aspect=cam.aspect,narrow=clamp(1.04-aspect);
    const u=this.mat.uniforms,yaw=state.yaw*PI/180;
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const speed=p.speed||0,orientation=this.lastYaw===null||dt===0;
    let input=p.turn||0;
    if(!orientation&&speed>.3){
      const mouse=clamp(wrap(yaw-this.lastYaw)/(1.728*dt),-1,1);
      input=mix(input,mouse,.75)
    }
    this.lastYaw=yaw;
    const gain=1-Math.exp(-10*dt),damping=orientation?1:gain;
    this.turn=reduced?0:mix(this.turn,input,damping);
    this.speed=speed;

    const paddling=Math.abs(p.forward||0)>.15||Math.abs(this.turn)>.15||speed>.35;
    const targetEffort=paddling?clamp(.35+speed/5.5+Math.abs(this.turn)*.45,0,1):0;
    this.effort=mix(this.effort,targetEffort,reduced?1:1-Math.exp(-7*dt));
    if(!reduced&&this.effort>.02){
      const strokeDir=(p.forward||0)<-.2?-1:1;
      const rate=2.1+speed*.42+Math.abs(this.turn)*1.2;
      this.phase=(this.phase+strokeDir*rate*dt+TAU)%TAU
    }
    const time=u.time?.value||0;
    this.updatePose(this.phase,this.effort,this.turn,time,reduced);

    const kSpeed=clamp(speed/6.7),wobble=kSpeed*kSpeed;
    const waves=p.waveTime??time*(1+1.67*kSpeed);
    const wavePitch=reduced?0:(.014+.042*wobble)*Math.sin(waves*2.2)+(.008+.024*wobble)*Math.cos(waves*1.5);
    const waveRoll=reduced?0:(.018+.082*wobble)*Math.cos(waves*1.85)-.065*this.turn*clamp(speed/4)-(.022+.048*wobble)*Math.sin(this.phase)*this.effort;
    const waveYaw=reduced?0:(.022*wobble)*Math.sin(this.phase)*this.effort;
    const pitch=(state.pitch??-4)+4;
    this.cam.aspect=aspect;
    this.cam.fov=58+(reduced?0:clamp(speed-2,0,6)*.55);
    this.cam.rotation.x=this.raising*clamp(pitch*.0115,-.46+.16*narrow,.48);
    this.cam.updateProjectionMatrix();

    const horizontal=clamp(aspect/(1.52-.22*narrow),.30,1);
    const body=clamp(horizontal+.09,.48,1);
    const low=-.01-.62*(1-this.raising)-.025*narrow+(reduced?0:.014*wobble*Math.sin(waves*3.2));
    this.root.position.set(0,low-.14*(1-body),-.10*narrow-.42*(1-body));
    this.root.rotation.set(wavePitch,waveYaw,waveRoll,'YXZ');
    this.root.scale.set(horizontal,body,body);

    this.root.updateMatrix();
    u.shaft.value.copy(this.paddle.position).applyMatrix4(this.root.matrix);
    u.axis.value.set(1,0,0).applyQuaternion(this.paddle.quaternion).transformDirection(this.root.matrix);
    u.direction.value.set(c,s);
    u.rider.value.copy(cam.position);
    this.arms.heading(yaw,cam.position);
    this.afloat=up;
    return true
  }
  draw(renderer){
    const clear=renderer.autoClear;renderer.autoClear=false;
    renderer.clearDepth();renderer.render(this.scene,this.cam);renderer.autoClear=clear
  }
}
