// Finish of the motorcycle outside: enamel, plastic, metal, rubber, lamps and
// the clear parts. One shader for all of them, like the cars on the street.
import {common,material} from './light.js';

// A cheap world for glossy parts: road, tree line and the game's own sky.
export const surroundings=`
vec3 around(vec3 r,float sh){
  float a=atan(r.z,r.x)*.63662;
  vec3 leaves=textureLod(palette,vec3(vec2(a,r.y)*.88+.0189*vP.xz,31.),2.4).rgb;
  float line=.16+(leaves.g-.51)*.58+.083*sin(14.*a);
  vec3 soil=mix(vec3(.126,.115,.105),vec3(.536,.538,.507),.376+leaves.r*.316);
  vec3 trees=vec3(.117,.121,.115)+vec3(.179,.131,.05)*leaves.b;
  vec3 land=mix(soil,trees,smoothstep(-.274,-.015,r.y))*(.44+.53*sh);
  return mix(land,skybox(r)*(.676+.27*sh),smoothstep(-.086,.072,r.y-line));
}
vec3 sunColor(){return mix(vec3(1.,.932,.82),vec3(1.077,.827,.587),lowSun());}`;

// The colors of a machine in the shade, outside and from the seat. Only the blue sky lights the world
// there. Red would turn purple, bare metal and a white plate blue, so each keeps more of its own
// color. Not the lime, which is green enough.
export const shady=`
float reds(vec3 b){return clamp(9.*(b.r-max(b.g,b.b))-.27,0.,1.);}
// \`day\` is the light on something white, red comes from reds().
vec3 daylight(vec3 day,vec3 b,float red){
  float blue=min(max(day.b-day.r,0.)*10.,1.)*clamp(1.-10.*(b.g-max(b.r,b.b)),0.,1.);
  return mix(day,vec3(dot(day,vec3(.30,.59,.11))),(.66+.26*red)*blue);
}
// A red paint also mirrors the sky without its blue.
vec3 mirrored(vec3 world,float red){return mix(world,dot(world,vec3(.32,.58,.10))*vec3(1.06,.98,.95),.8*red);}
// What dull metal gives back: road, then sky, without clouds or leaves in it.
vec3 dull(vec3 r,float sh){
  vec3 sky=mix(vec3(.84,.85,.86),vec3(.95,.86,.76),lowSun())*(.80+.20*sh);
  return mix(vec3(.31,.305,.295)*(.55+.45*sh),sky,smoothstep(-.30,.42,r.y));
}`;

// Helpers for the paint of every motorcycle, see motorcycle-sport-paint.js.
export const decor=`
// 1 between a and b. e is how much v changes across one pixel. It is taken from the derivatives
// of the place, so that the costly parts can stay behind a branch.
float within(float v,float e,float a,float b){
  e=max(e,.0003);
  return smoothstep(a-e,a+e,v)*(1.-smoothstep(b-e,b+e,v));
}
float within(float v,float a,float b){return within(v,fwidth(v),a,b);}
// Distance to a rectangle, negative inside.
float box(vec2 p,vec2 a,vec2 b){vec2 d=abs(p-(a+b)*.5)-(b-a)*.5;return max(d.x,d.y);}
float change(vec2 g,vec2 dx,vec2 dy){return abs(dot(g,dx))+abs(dot(g,dy));}
// A dark gap between two panels.
float gap(vec2 p,vec2 dx,vec2 dy,vec2 a,vec2 b){
  vec2 q=p-a,e=b-a,r=q-e*clamp(dot(q,e)/dot(e,e),0.,1.);
  float d=length(r),w=max(change(r/max(d,1e-5),dx,dy),.0004);
  return (1.-smoothstep(.0008,.0008+w,d))*min(1.,.0020/w);
}
float gap(vec2 p,vec2 a,vec2 b){return gap(p,dFdx(p),dFdy(p),a,b);}`;

// Chrome. Its tint is what the metal gives back, and the brightest channel
// picks the finish: .90 and more is polished, .80 and less is brushed. Brushed
// metal is scratched along u: round the axis on turned parts, lengthwise on
// others. The mirrored world hangs on the direction only, never on the place in
// the world, so nothing crawls over the metal while the machine rolls. Where
// the surface bends a lot within one pixel, the picture in it gets softer.
export const mirrorFinish=`
// Sky for a given softness (0 sharp, 1 only the light of that height).
vec3 chromeSky(vec3 r,float soft){
  float v=atan(max(0.,r.y)*mix(1.469,.7159,lowSun()),max(1e-5,length(r.xz)))*.63661977;
  float side=.5+.5*dot(normalize(r.xz+1e-5),normalize(sun.xz));
  vec3 even=textureLod(skyDome,vec2(.5,min(v,.86)),6.).rgb*(.90+.16*side);
  even=mix(even,mix(vec3(.83,.88,.93),vec3(.99,.84,.69),lowSun()),1.-smoothstep(0.,.20,v));
  // Hardly any blue of the sky is left: real chrome looks silver, not painted.
  vec3 c=soft>.6?even:mix(skybox(r),even,.25+.75*smoothstep(.06,.5,soft));
  return mix(c,vec3(dot(c,vec3(.30,.55,.15)))*1.07,mix(.95,.70,lowSun()));
}
// Sky, a dark line of trees, sunlit road, and the machine's own shadow under it.
vec3 chromeWorld(vec3 r,float soft,float high,float sh){
  float a=atan(r.z,r.x),e=.018+soft*.55;
  float top=.060+.024*sin(3.*a+.8)+.015*sin(7.*a+2.)+.008*sin(17.*a)*(1.-smoothstep(.03,.2,soft));
  float down=max(-r.y,.02),far=max(high,.05)*length(r.xz)/down;
  vec3 road=mix(vec3(.595,.592,.586),vec3(.55,.51,.47),lowSun())*(.62+.38*sh);
  // Bright toward the horizon, darker straight down: this makes a bend look round.
  road*=mix(1.18,.74,smoothstep(.02,.85,down));
  // Close to the wheels the road lies in shade.
  road*=mix(.34,1.,smoothstep(.10,.80+soft,far));
  vec3 trees=mix(vec3(.196,.200,.192),vec3(.222,.210,.196),.5+.5*sin(2.*a+1.));
  vec3 c=mix(road,trees,smoothstep(-.050-e,.012+e*.3,r.y));
  return mix(c,chromeSky(r,soft),smoothstep(top-e,top+e,r.y));
}
vec3 chromeAt(vec3 b,vec3 n,vec3 V,vec3 p,vec2 uv,float high,float sh){
  vec3 R=reflect(-V,n);
  float soft=clamp(length(fwidth(R))*.7,0.,1.),face=max(0.,dot(n,V)),F=pow(1.-face,5.);
  float satin=1.-smoothstep(.80,.90,max(b.r,max(b.g,b.b)));
  vec3 light=mix(vec3(1.,.932,.82),vec3(1.077,.827,.587),lowSun()),half_=normalize(V+sun),c=vec3(0.);
  if(satin<1.){
    c=chromeWorld(R,soft,high,sh);
    float g=max(0.,dot(R,sun)),tight=1./(1.+60.*soft*soft*8.);
    c+=light*sh*(1.3*pow(g,mix(60.,700.,tight))*mix(.25,1.,tight)+.10*pow(g,18.));
  }
  if(satin>0.){
    // The light spreads across the scratches.
    vec3 dx=dFdx(p),dy=dFdy(p),across=dx*dFdy(uv).x-dy*dFdx(uv).x;
    across-=n*dot(n,across);
    float l=length(across);across=l>1e-9?across/l:normalize(cross(n,vec3(0.,.8,.6)));
    vec3 s=vec3(0.);
    for(int i=-2;i<=2;i++){
      float k=float(i)*.21,w=i==0?.32:abs(i)==1?.23:.11;
      s+=w*chromeWorld(reflect(-V,normalize(n+across*k)),.75,high,sh);
    }
    vec3 along=cross(n,across);
    float u=dot(half_,across)/.34,v=dot(half_,along)/.10;
    s+=light*sh*(.75*exp(-u*u-v*v)*step(0.,dot(n,sun))+.10*max(0.,dot(n,sun)));
    c=mix(c,s*1.16+.04,satin);
  }
  return c*mix(b,vec3(1.),F*.8);
}`;

const shared=`
varying vec3 vP,vN,vL,vColor;
varying vec2 vUv;
flat varying float vTile;`;
const vertex=shared+`
attribute vec3 tint;
attribute float tile,joint;
uniform mat4 moves[5];
void main(){
  mat4 m=moves[int(joint+.5)];
  vec4 p=modelMatrix*(m*vec4(position,1.));
  vP=p.xyz;vL=position;vN=mat3(modelMatrix)*(mat3(m)*normal);
  vColor=tint;vUv=uv;vTile=tile;
  gl_Position=projectionMatrix*viewMatrix*p;
}`;
// Tire, brake disc, chain and number plate. Lengths are in metres.
const wheels=`
// The tread: long grooves that sweep from near the middle to the shoulder, thirteen on each side,
// and short ones between them. r is the share of the radius, x the place across the tire.
float tread(float turn,float x,float r,float e){
  const float step_=.15;
  float path=3.4*x-1.1*(1.-max(r,.955)),slant=mix(.52,.31,smoothstep(.980,.993,r));
  vec2 f=abs(mod(turn*13.*step_-path+vec2(.5,0.)*step_,step_)-.5*step_)*slant;
  float shoulder=smoothstep(.895,.925,r);
  vec2 wide=vec2(.0021*smoothstep(.007,.017,x)*shoulder,.0017*max(smoothstep(.003,.006,x)*(1.-smoothstep(.015,.020,x)),shoulder*(1.-smoothstep(.940,.955,r))));
  vec2 cut=(1.-smoothstep(wide-e,wide+e,f))*min(vec2(1.),wide/e);
  return max(cut.x,cut.y);
}
// Raised marks on the side wall that read as writing from a few steps away. They are no letters.
float marks(float turn,float v){
  float k=fract(turn*3.)*46.,i=floor(k),f=fract(k),h=fract(sin(i*12.9+4.1)*437.5);
  float ink=max(step(.18,f)*step(f,.38),max(step(.62,f)*step(f,.80)*step(.35,h),step(.18,f)*step(f,.80)*step(abs(v-(h>.6?.5:.88)),.10)));
  return ink*step(abs(v-.5),.5)*step(4.,i)*step(i,h>.5?15.:14.)*step(.12,fract(i*.143));
}
// Links side by side: round ends with a pin in each, a waist between them, every other one behind.
vec3 link(vec3 b,vec2 uv,float e){
  float t=uv.x/.0159,k=floor(t),f=abs(fract(t)-.5),v=abs(uv.y);
  float a=(.5-f)*.0159,q=length(vec2(a,v*.0115)),behind=mod(k,2.);
  float edge=.50-.17*(1.-smoothstep(.16,.42,f)),out_=smoothstep(edge-.03,edge+.05+60.*e,v+.02);
  float seam=behind*(1.-smoothstep(.0003,.0010+e,abs(q-.0055))),pin=1.-smoothstep(.0017,.0023+e,q),ring=1.-smoothstep(.0003,.0007+e,abs(q-.0028));
  vec3 c=b*(1.-.24*behind*step(.0055,q))*(1.-.55*max(seam,.7*ring))*(1.+.25*pin);
  return mix(mix(c,b*.16,out_),b*.68,smoothstep(.0025,.0065,e));
}
// Noughts only, so that it is nobody's number.
vec3 number(vec2 uv,float e){
  vec2 p=(uv-.5)*vec2(.178,.102),q=abs(p);
  float inside=max(q.x-.0855,q.y-.0475),line=(1.-smoothstep(.0007,.0007+e,abs(inside+.0035)));
  float x=q.x-.0075,i=floor(x/.0220);
  vec2 d=abs(vec2(x-(i+.5)*.0220,p.y+.002))-vec2(.0038,.0170);
  float o=abs(length(max(d,0.))+min(max(d.x,d.y),0.)-.0036)-.0019,ink=(1.-smoothstep(-e,e,o))*step(0.,x)*step(i,2.);
  float bolt=1.-smoothstep(.0035,.0035+e,length(vec2(q.x-.070,q.y-.040)));
  vec3 c=mix(vec3(.90,.90,.885),vec3(.115,.135,.235),max(ink,.55*line));
  return mix(c,vec3(.42),bolt)*(1.-.4*smoothstep(0.,e,inside));
}`;

const fragment=paint=>common+shared+surroundings+shady+decor+mirrorFinish+wheels+paint+`
uniform vec3 dye,stripe; // helmet
uniform vec4 axles; // y and z of the front one, then of the rear one
uniform float stop; // the brake light
void main(){
  int id=int(vTile+.5);
  vec3 n=normalize(vN),b=vColor,p=vP;
  vec3 V=normalize(cameraPosition-p);
  bool lining=!gl_FrontFacing;
  if(lining)n=-n;
  vec2 uv=vUv;
  exposedSurface=0.;lampSide=n;
  float sh=visibility(p,n);
  if(id==21){gl_FragColor=vec4(fogged(chromeAt(lining?b*.22:b,n,V,p,uv,vL.y,sh),p),1.);return;}
  float near=1.-smoothstep(5.,16.,distance(cameraPosition,p));
  float coat=0.,spec=.08,power=24.,glow=0.,opacity=1.;
  float e=.5*length(fwidth(p)); // about a pixel
  if(id==1||id==14||id==19||id==20){ // enamel
    coat=.075;spec=.32;power=70.;
    if(id==1&&!lining)b=livery(b,vL);
    if(id==14||id==20){coat=.045;spec=.30;power=46.;}
    #ifdef OWN_RIM
    if(id==20)b=rimPaint(b,uv);
    #endif
    if(id==19){
      // The opening for the eyes. The shield is drawn on its own.
      float a=atan(vL.x,vL.z-.012),y=vL.y;
      vec2 q=abs(vec2(a*.13,y-.090))-vec2(.128,.040);
      float port=length(max(q+.022,0.))+min(max(q.x,q.y)+.022,0.)-.022;
      if(port<0.)discard;
      float band=smoothstep(.0,.0015,port-.006),x=abs(vL.x);
      // A stripe on each side, from the back of the crown to the chin.
      vec2 q2=vL.zy-vec2(.004,.075);
      float d=dot(q2,vec2(.77,.64)),t=dot(q2,vec2(.64,-.77)),wide=.012+.07*(t+.14);
      float side=smoothstep(.055,.060,x)*step(-.20,t);
      b=mix(mix(dye,stripe,side*within(d,-wide,wide*.55)),vec3(.91,.92,.93),side*within(d,wide*.55+.006,wide*.55+.011));
      b=mix(vec3(.05),b,band);
      b=mix(b,vec3(.055,.057,.063),1.-smoothstep(-.084,-.080,y));
      coat=.05*band;spec=.42;
    }
  }else if(id==2){spec=.10;power=16.;coat=.012;} // moulded plastic
  else if(id==3){spec=.17+.22*step(.35,b.r);power=26.;coat=.015+.09*step(.35,b.r);} // cast metal
  else if(id==4){spec=.05;power=10.;}
  else if(id==5){spec=.6;power=54.;coat=.30;b*=.80;} // bare metal
  else if(id==18){ // tire, uv.y is the share of its radius
    // A tire that measures v on a wheel of .3 m stays below .5.
    float r=uv.y<.5?uv.y/.3:uv.y,x=abs(vL.x);
    spec=.05;power=8.;b*=.74;
    // The edge of the tread, then a ridge that guards the rim, with marks between them.
    float fine=max(.004,e*3.3);
    if(r>.87){
      // Grooves point one way in front and the other way behind. The sides take turns.
      float turn=(vL.z>0.?-uv.x:uv.x)+step(0.,vL.x)*.0385;
      b*=(1.-.72*tread(turn,x,r,e)*near)*(1.-.30*(1.-smoothstep(.002,.002+fine,abs(r-.893)))*near);
    }else b*=1.+(.42*(1.-smoothstep(.003,.003+fine,abs(r-.806)))+.30*marks(uv.x,(r-.832)/.036)*(1.-smoothstep(.0015,.004,e)))*near;
    b*=.94+.10*smoothstep(.90,1.,r);
  }else if(id==9){ // seat
    spec=.07;power=8.;
    #ifdef OWN_SEAM
    b*=1.-.55*gap(vL.zy,OWN_SEAM)*near;
    #endif
  }else if(id==10){ // radiator
    float line=abs(fract(vL.y*110.)-.5)*2.,w=clamp(e*220.,.08,1.);
    b*=mix(.34+.72*smoothstep(.62-w,.62+w,line),.62,smoothstep(.45,1.,w));spec=.05;
  }else if(id==11&&b.g<.2){ // the slotted ring of the wheel speed sensor
    float w=clamp(e*160.,.05,1.),slot=1.-smoothstep(.30-w,.30+w,abs(fract(uv.x*48.)-.5)*2.);
    b=mix(b,vec3(.60),.8*slot*within(uv.y,e,.037,.049));spec=.12;
  }else if(id==11){ // drilled brake disc
    float light=dot(b,vec3(.333)),r=uv.y;
    // Small holes in slanted rows of three and two by turns. Brighter discs have fewer.
    vec3 grid=light>.85?vec3(.0162,.07242,30.):vec3(.01275,.0653,42.);
    float row=floor((r-grid.y)/grid.x+.5),group=uv.x*grid.z+row*.34,along=(fract(group)-.5)*6.28318*r/grid.z;
    float q=length(vec2(along,r-grid.y-row*grid.x)),wide=light>.85?.0031:.0028,hole=(1.-smoothstep(wide-e,wide+e,q))*min(1.,wide/e);
    hole*=1.-step(1.,mod(floor(group),2.))*step(1.,mod(row,2.));
    // Every disc is bright steel, also one with a dark tint. It is brushed round the axle, so light
    // stands in it as two fans that stay where they are while the wheel turns.
    vec2 out_=vL.yz-(vL.z>0.?axles.xy:axles.zw),dx=dFdx(vL.yz),dy=dFdy(vL.yz);
    vec3 round_=normalize((dFdx(p)*(out_.x*dy.y-out_.y*dy.x)+dFdy(p)*(dx.x*out_.y-dx.y*out_.x))*(dx.x*dy.y-dx.y*dy.x)+vec3(1e-20));
    float h=dot(normalize(V+sun),round_),v=dot(normalize(V+vec3(0.,1.,0.)),round_);
    b=mix(vec3(light),b,.3)*.55+vec3(.375,.372,.365);
    b*=.835+.20*pow(max(0.,1.-v*v),10.)+.42*pow(max(0.,1.-h*h),46.)*sh;
    b*=1.-.78*hole*near-.07*(1.-near);
    spec=.16*(1.-hole);power=20.;coat=.22*(1.-hole*near);
  }else if(id==13){b=link(b,uv,e);spec=.2;coat=.10;}
  else if(id==12){b=number(uv,max(e,.0002));spec=.2;power=40.;
  }else if(id==6){vec4 q=lamp(b,uv,vL);b=q.rgb;glow=max(.05,q.w);spec=.8;power=240.;coat=.10*(1.-q.w);
  }else if(id==7){ // tail lamp: red behind clear glass, and the reflectors
    if(b.b>.5){
      float u=abs(uv.x),v=uv.y,core=within(v,fwidth(v),.30+.10*u,.74-.12*u)*(1.-smoothstep(.86,.90,u));
      // Smoked at the rim, a bright reflector behind the middle.
      float clear=1.-smoothstep(.15,.62,abs(v-.5)),fold=smoothstep(.49,.53,v),cut=smoothstep(.30,.42,abs(fract(u*2.6+v*1.4)-.5));
      clear*=.35+.65*cut;
      b=mix(mix(vec3(.30,.31,.33),vec3(.68,.70,.73),clear*(.75+.25*fold)),vec3(.86,.05,.04)*(.80+.20*fold),core);glow=.12+.6*core;
    }else glow=.25;
    // On it is brighter than anything in the sun.
    float lit=stop*step(b.g*2.,b.r);
    b=mix(b,vec3(1.45,.20,.13),lit*.85);glow=mix(glow,1.,lit);
    spec=.5;power=120.;coat=.08;
  }else if(id==8){ // turn signals: clear behind, smoked in the fairing
    b=mix(b,vec3(.74,.42,.16),.14*step(.6,b.g));glow=.08;spec=.6;power=170.;coat=.10;
  }else if(id==15){coat=.90;spec=.9;power=400.;b=vec3(.45,.47,.49);}
  else if(id==17){coat=.07;spec=.7;power=240.;}
  else if(id==16){
    vec2 q=min(uv,1.-uv);
    float trim=1.-smoothstep(.006,.020,min(q.x,q.y*1.3));
    float facing=abs(dot(n,V)),film=pow(1.-facing,3.);
    b=mix(vec3(.60,.66,.69),vec3(.90,.94,.95),trim);
    opacity=.10+.34*film+.30*trim;coat=.35+.5*film;spec=.9;power=300.;glow=.3;
    if(uv.y<0.){b=mix(vec3(.66,.72,.73),vec3(.15,.18,.19),smoothstep(.16,.18,-uv.y));opacity=.75;} // the cut edge
  }
  if(lining&&id!=16&&id!=15){b=mix(vec3(.052,.053,.056),b,id==14||id==3||id==5?.8:.06);coat=0.;spec=.03;}
  vec3 R=reflect(-V,n);
  float facing=1.-abs(dot(n,V)),F=facing*facing,red=reds(b);F*=F;
  float glint=max(0.,dot(R,sun));
  coat*=1.+(id==5||id==15||id==11?0.:7.*F);
  vec3 c=mix(b*daylight(litAt(vec3(1.),n,sh,p),b,red),b,glow);
  if(coat>.002){
    // Metal colors what it mirrors. Plastic and satin paint show no more than light and dark. A mirror
    // seen from outside shows a pale sky, wherever it points.
    vec3 world=id==15?mix(mix(vec3(.75,.775,.795),vec3(.70,.74,.785),uv.y),vec3(.86,.75,.64),lowSun())*(.80+.18*sh)*(.86+.12*uv.y+.10*R.z*R.z)
      :dull(R,sh)*(id==5||id==11||id==13?b*1.7:vec3(1.));
    if(id==1||(id>15&&id<20)||(id>5&&id<9))world=mirrored(around(R,sh),red);
    c=mix(c,world,min(.96,coat));
  }
  c+=spec*pow(glint,power)*sh*sunColor()*(1.-glow*.6);
  if(id==6||id==7||id==8)nightGlow=b*glow;
  gl_FragColor=vec4(fogged(c,p),min(1.,opacity+spec*pow(glint,power)*(id==16?1.:0.)));
}`;

// `own` holds what differs between two motorcycles: moves, axles, dye and stripe. Two
// with the same model share their programs.
export function machineFinish(light,own,{paint}){
  const uniforms={...light.u,...own},text=fragment(paint);
  return [material(uniforms,vertex,text),
    material(uniforms,vertex,text,{transparent:true,depthWrite:false,forceSinglePass:true})]
}
