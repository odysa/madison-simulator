import * as T from 'three';
import {mix,RAD} from './geo.js';
import {common,material,relief} from './light.js';
import {forms,fishGeometry} from './fishing-anatomy.js';
import {fish} from './fishing-catch.js';
import {smooth,risen,scoop} from './fishing-rod.js';
import {releaseTime} from './fishing-sim.js';

const vertex=`
attribute vec3 tint;
attribute float tile;
uniform vec4 motion;
uniform mat4 eyePose;
uniform float onWater;
varying vec3 world,eye,N,color,rest;
varying vec2 st;
varying float skin;
void main(){
  float x=position.x+.5;
  float tail=smoothstep(.19,1.,x);
  float phase=motion.x-4.7*x;
  float wave=sin(phase);
  float bend=motion.y*tail;
  vec3 p=position,n=normal;
  // Travel the flex from shoulder to tail. The operculum rises and the
  // lower jaw opens a little during the much slower breathing cycle.
  // In the net the belly rests against the bag. The nose and tail
  // rise towards the curved rim, particularly on long pike and musky.
  float r=2.*abs(position.x);
  float arch=.186*motion.w;
  p.z+=bend*wave+.026*motion.w*tail+arch*pow(r,3.37);
  n.x-=6.74*arch*sign(position.x)*pow(r,2.37)*normal.z;
  p.y+=bend*.24*cos(phase-.56);
  p.x-=bend*bend*1.86;
  n.x-=bend*(1.82*wave-4.7*cos(phase))*normal.z;
  if(tile==1.||tile==2.)p.z+=sign(position.z)*.00164*motion.z;
  if(tile==3.)p.y-=.00268*motion.z*(1.-smoothstep(.02,.16,x));
  if(tile==8.)p.z+=sign(position.z)*.0081*uv.y*motion.z;
  vec4 q=modelMatrix*vec4(p,1.);
  N=normalize(mat3(modelMatrix)*n);
  if(onWater>.5){
    world=q.xyz;eye=cameraPosition;
  }else{
    world=(eyePose*q).xyz;eye=eyePose[3].xyz;
    N=mat3(eyePose)*N;
  }
  color=tint;skin=tile;st=uv;rest=position;
  gl_Position=projectionMatrix*viewMatrix*q;
}`;

const fragment=`varying vec3 eye;
#define VIEW_EYE eye
`+common+relief+`
uniform float onWater,species,rows,shoulder,immersion;
uniform vec2 flecks;
varying vec3 world,N,color,rest;
varying vec2 st;
varying float skin;

float cloudNoise(vec2 p){
  vec2 i=floor(p),s=fract(p);
  s=s*s*(3.-2.*s);
  return mix(mix(hash12(i),hash12(i+vec2(1.,0.)),s.x),
    mix(hash12(i+vec2(0.,1.)),hash12(i+vec2(1.)),s.x),s.y);
}
float dab(float x,float width,float blur){
  return 1.-smoothstep(width-blur,width+blur,abs(x));
}
float spots(vec2 p){
  vec2 k=floor(p);
  vec2 q=fract(p)-.5;
  float r=length(q+.35*(vec2(hash12(k),hash12(k+1.612))-.5));
  return 1.-smoothstep(.12,.23+.114*hash12(k-3.3),r);
}
// Irregular dashes follow the flank. Near the narrow tail they turn
// across it. Fine markings continue forward over the gill plates.
float pikeDash(vec2 p,float tall){
  float aa=clamp(length(fwidth(p)),.01,.86);
  float row=floor(p.y);
  p.x+=.427*row+hash12(vec2(31.2,row))*.58;
  vec2 cell=floor(p),q=fract(p)-.5;
  float k=hash12(cell+3.961);
  vec2 jitter=vec2(hash12(cell),hash12(cell+1.924))-.5;
  vec2 d=q-.314*jitter;
  d.y+=d.x*(.733*jitter.x+.086);
  vec2 radius=mix(vec2(.291,.199),vec2(.187,.31),tall);
  radius*=vec2(.792+.432*k,.726+.443*hash12(cell-2.11));
  float gap=length(d/radius);
  float chalk=(1.-smoothstep(.586-aa,1.191+aa,gap))*(.31+.69*smoothstep(.026,.37,k));
  float fade=1.-smoothstep(.373,.5,max(abs(q.x),abs(q.y)));
  return chalk*fade*(1.-smoothstep(.343,.86,aa));
}
void markings(inout vec3 c,float x,float h,float y,vec2 pos,vec3 grain){
  float low=cloudNoise(pos*vec2(18.,29.));
  float high=cloudNoise(pos*vec2(69.,92.));
  float distal=smoothstep(shoulder-.019,shoulder+.023,x);
  float upper=smoothstep(-.69,.13,h);
  float nose=1.-distal;
  float warp=(low-.5)*.014+(high-.5)*.009;
  float t=x+warp;
  if(species<5.){
    // Let the gold base show through sparse, irregular bronze pigment.
    // A second seam catches the light on the front of the gill cover.
    float dark=cloudNoise(pos*vec2(111.,176.));
    float seam=x-shoulder+.072+.045*h*h-.016*h;
    float flap=nose*smoothstep(.086,.191,x)*(1.-smoothstep(.26,.62,h));
    float jaw=dab(h+.772-.087*sin(x*37.),.086,.081);
    c*=.867+.228*(high*.69+dark*.49);
    c*=1.-.153*smoothstep(.561,.824,dark)*upper;
    c*=1.-.367*dab(seam,.0028,.005)*flap;
    c+=vec3(.11,.104,.103)*dab(seam+.006,.004,.005)*flap;
    c+=vec3(.056,.072,.077)*flap*jaw;
    float collar=dab(x-shoulder+.097*h*h,.014,.017);
    c*=1.-.37*collar*(1.-smoothstep(-.49,-.03,h));
  }
  float wave=cos(6.28318*(t*10.77-.185-.746*y));
  if(species==0.){
    // Yellow perch, irregular bars tapering toward the white belly.
    float base=cos(6.28318*(t*10.96+.03-y*.67)+.27*low);
    float band=smoothstep(-.366+.519*low,.579,base)*distal;
    band*=.667+.393*high;
    float extent=smoothstep(-.63,-.08,h+.44*low-.20*high+.13*base);
    c*=1.-vec3(.694,.581,.38)*band*extent;
    c+=vec3(.086,.054,-.035)*upper*(1.-band);
  }else if(species==1.){
    float bars=smoothstep(.087,.864,wave);
    c*=1.-.391*bars*upper*distal;
    float pearl=spots(pos*vec2(47.,76.));
    c+=vec3(.04,.09,.138)*pearl*nose;
    float teal=dab(h+.13+.088*cos(t*83.)+.133*high,.037,.036);
    c=mix(c,vec3(.35,.724,.769),.516*nose*teal);
    c*=1.-.197*smoothstep(.42,.72,high)*upper;
  }else if(species==2.){
    // Bronze bars and the three cheek stripes of the smallmouth.
    float broken=smoothstep(.24,.94,cos(t*83.-.86*sin(18.*y)+.79*low));
    c*=1.-.594*distal*broken*smoothstep(-.855,-.24,h)*(.47+.58*high);
    vec2 d=vec2(x-.112,y-.017);
    float stripes=smoothstep(.27,.898,cos(8.1*atan(d.y,d.x)+2.66*low));
    c*=1.-.512*nose*stripes*smoothstep(.019,.062,length(d))*smoothstep(.104,.138,x);
    c*=1.-.177*smoothstep(.468,.737,high)*distal*(1.-smoothstep(-.94,-.226,-h));
  }else if(species==3.){
    float dash=smoothstep(.319,.686,high*.41+low*.74+.245*wave);
    float cheek=dab(h-.199+.874*(x-.146),.055,.107)+dab(h+.126+3.21*(x-.142),.075,.12);
    c*=1.-.436*cheek*nose*smoothstep(.104,.157,x);
    float core=dab(h-.029+.084*low,.114+.118*high,.105);
    c*=1.-vec3(.72,.682,.55)*distal*core*(.493+.721*dash);
    c+=vec3(.078,.075,.022)*distal*dab(h-.286,.038,.112);
    c*=1.-.36*upper*smoothstep(.254,.715,.49*low+.61*high);
  }else if(species==4.){
    float brass=cloudNoise(pos*vec2(37.,63.));
    c*=1.-.609*upper*smoothstep(.314,.736,high*.38+brass*.546+low*.214);
    c*=1.-.258*upper*smoothstep(.316,.689,wave*.31+low*.68);
    c+=vec3(.154,.137,.086)*dab(h+.768,.18,.12);
    c+=vec3(.103,.057,.016)*(1.-abs(h));
  }else if(species==5.){
    float tail=smoothstep(.623,.808,x);
    vec2 path=vec2(x+.235*y+warp*.59,y-.005*cos(x*14.31));
    vec2 p=path*vec2(35.6,49.4)+vec2(.194*high,.371*low)+flecks*.487;
    float dash=pikeDash(p,tail);
    float flank=smoothstep(-.96,-.681,h)*(1.-smoothstep(.489,.921,h));
    float back=cloudNoise(pos*vec2(32.,93.));
    float marble=.6*low+.4*back;
    c*=mix(.823,1.177,marble);
    c+=vec3(.038,.031,-.013)*upper;
    vec3 ivory=mix(vec3(.795,.721,.37),vec3(.982,.923,.673),.21+.74*high);
    float mouth=smoothstep(.126,.192,x);
    float gill=pikeDash(1.319*p+vec2(.17,.51),.42);
    float pattern=mix(gill*.66*mouth,dash,smoothstep(.228,.31,x));
    c=mix(c,ivory,pattern*flank*(.72+.22*marble));
    c*=1.-.138*back*smoothstep(.56,.919,h);
    // A slim dark seam and irregular silver edge follow the front
    // of the overlapping cheek plate, above the pale throat.
    float edge=x-.197+.065*h*h-.026*h;
    float mask=smoothstep(-.79,-.46,h)*(1.-smoothstep(.219,.641,h));
    c*=1.-.314*dab(edge-.002,.0028,.0024)*mask;
    c+=vec3(.147,.126,.101)*dab(edge+.005,.003,.004)*mask;
    c+=vec3(.153,.139,.123)*dab(h+.708-.096*cos(t*39.),.064,.078)*mouth*nose;
    float orbit=length(vec2((x-.122)/.024,(h-.188)/.592));
    c*=1.-.314*dab(orbit-.782,.137,.204);
    c+=vec3(.104,.102,.078)*dab(orbit-1.02,.09,.156)*(1.-smoothstep(-.12,.31,h));
    float fold=dab(h+.83-.046*sin(x*129.),.025,.047);
    c+=vec3(.153,.142,.091)*fold*mouth*nose;
    vec2 under=vec2((x-.304)/.078,(h+.751)/.262);
    c*=1.-.236*(1.-smoothstep(.405,1.267,length(under)));
  }else{
    float band=cos(6.283*(t*17.-.73*abs(y)+.32*high));
    c*=1.-.523*distal*smoothstep(.2,.86,band)*upper;
    c+=vec3(.025,.039,.049)*low;
  }
  float mottled=.61*high+.42*low;
  c*=.858+.246*mottled+.093*grain.g;
  c*=1.-.18*upper*smoothstep(.78,.935,high);
  // A pale chain of scales follows the lateral line.
  float lateral=dab(h-.063-.017*sin(x*12.),.011,.021);
  c+=vec3(.112,.098,.062)*lateral*distal;
  float pores=smoothstep(.17,.86,cos(6.283185*x*rows));
  c*=1.-pores*.297*lateral*distal;
}

void main(){
  exposedSurface=0.;
  float id=floor(skin+.5);
  vec3 n=normalize(N);
  vec3 V=normalize(eye-world),base=color;
  if(dot(n,V)<0.)n=-n;
  float x=rest.x+.5;
  vec2 p=vec2(x,rest.y);
  vec2 spot=p+flecks;
  vec3 grain=tex(31.,spot*vec2(2.,3.71)).rgb-vec3(.59,.59,.55);
  float grit=cloudNoise(spot*vec2(231.,322.))-.5;
  float coat=.079,specular=.51,shine=101.,highlight=0.,height=0.;
  float through=0.,gleam=0.;
  if(id<1.5){
    float h=st.y;
    markings(base,x,h,p.y,spot,grain);
    // Curved overlapping scale margins in staggered rows. The relief
    // and the tiny highlights fade to zero at the edge of every plate.
    // Never vary a whole rectangular texel by one random colour.
    float body=smoothstep(shoulder-.045,shoulder+.07,x);
    float ridge=cloudNoise(spot*vec2(13.4,42.8));
    float curve=sin(x*13.6+.24*ridge)*.0038;
    vec2 q=vec2(x-.011*h*h+.216*p.y,(p.y+curve)*1.37)*rows;
    q+=vec2(.361*ridge,.218*cloudNoise(spot*vec2(35.3,23.4)));
    float pixel=clamp(length(fwidth(q)),.003,1.);
    float amount=(1.-smoothstep(.311,.825,pixel))*(.123+.877*body);
    float row=floor(q.y+.5);
    q.x+=.5*mod(row,2.)+.067*sin(row*17.2);
    vec2 index=floor(q+.5);
    vec2 local=q-index;
    float cell=hash12(index+flecks);
    float arc=local.x+.823*local.y*local.y;
    float taper=(1.-smoothstep(.318,.506,abs(local.y)))
      *(1.-smoothstep(.281,.505,abs(local.x)));
    float seam=dab(arc-.23,.039,.036+pixel*.277)*taper;
    float litEdge=dab(arc-.112,.071,.043+pixel*.288)*taper;
    float bevel=dab(arc,.175,.117)*taper;
    float spark=pow(cell,3.5)*litEdge;
    height+=amount*(.31*bevel-.26*seam+.24*litEdge+.17*cell*taper);
    base*=1.+amount*(.087*taper*(cell-.51)-.154*seam+.055*litEdge);
    base+=amount*spark*vec3(.067,.077,.048);
    highlight+=amount*spark*.197;
    float cheek=1.-body;
    float streaks=.5+.5*cos(x*224.+h*6.77+grain.r*2.72+.82*ridge);
    float sheen=cheek*streaks*smoothstep(-.82,.26,h);
    base+=vec3(.034,.052,.047)*sheen;
    height+=.136*sheen+.347*grain.r+.103*grit;
    float wet=spots((spot+grain.xy*.002)*72.)*smoothstep(.061,.32,grit);
    height+=.399*wet;coat+=wet*.127;
    n=surfaceNormal(world,n,height,species<5.?.000384:.000476);
    float glossBand=dot(reflect(-V,n),vec3(-.072,.989,.126));
    float glint=smoothstep(.272,.772,glossBand)*(1.-smoothstep(.862,.991,glossBand));
    highlight+=glint*(.112+.467*amount*spark+.29*wet+.061*ridge);
    if(species<5.)highlight*=.836;
    coat+=.069*glint+.033*body;
    specular=.748;shine=139.;
  }else if(id==4.){
    // The pupil is slightly forward of the iris centre. A dark limbus,
    // sparse radial amber striations and the hood over the eye break up
    // the ring. Catchlights follow the curvature of the clear cornea.
    float angle=6.283185*st.y;
    vec2 iris=vec2(cos(angle),sin(angle))*st.x;
    vec2 offset=iris+vec2(.063,.027);
    float r=length(offset*vec2(.948,1.036));
    float radial=cloudNoise(vec2(76.3*st.y,1.749*st.x));
    float pupil=1.-smoothstep(.478,.594,r);
    float globe=1.-smoothstep(.861,1.042,st.x);
    float rim=dab(r-.593,.036,.061);
    vec3 body=base;
    vec3 lens=base*(.682+.417*radial+.156*cos(11.*angle+radial*1.83));
    lens*=.634+.51*(1.-smoothstep(-.732,.67,iris.y));
    lens+=vec3(.432,.373,.185)*rim;
    vec3 inside=mix(vec3(.023,.04,.038),vec3(.125,.174,.124),species==4.?1.:0.);
    lens=mix(lens,inside,pupil);
    lens*=1.-.53*smoothstep(.691,1.043,st.x);
    base=mix(body,lens,globe);
    vec2 glimmer=(iris-vec2(-.257,.232))*vec2(.834,1.37);
    float pin=exp(-58.*dot(glimmer,glimmer));
    float soft=exp(-8.77*dot(glimmer,glimmer));
    float horizon=iris.y+.17*iris.x+.133*iris.x*iris.x;
    float blue=smoothstep(.064,.173,horizon)*(1.-smoothstep(.19,.634,horizon));
    gleam=globe*(.654*pin+.162*soft+.113*blue);
    coat=.045+.083*globe;
    specular=.396+1.372*globe;shine=249.;
  }else if(id>=6.){
    // The membrane is thinner near the scalloped trailing edge. A fin
    // ray splits near its tip and transmits warm light between branches.
    float progress=st.y;
    float vein=st.x-.046*sin(st.x*1.73+.14)*sin(progress*3.14);
    float split=.249*smoothstep(.54,.867,progress);
    float edge=abs(abs(fract(vein+.5)-.5)-split);
    float aa=clamp(fwidth(vein),.009,.861);
    float ray=(1.-smoothstep(.037,.122+.37*aa,edge))*(1.-smoothstep(.36,.773,aa));
    float flick=cos(18.85*st.x)*(1.-smoothstep(.134,.564,aa));
    float veil=smoothstep(.18,.972,progress);
    float fringe=smoothstep(.914,.995,progress);
    float strain=cloudNoise(vec2(vein*.79+flecks.x,progress*3.81+flecks.y));
    base*=.746+.217*progress+.201*ray+.056*flick+.078*grit+.059*grain.r;
    height=.397*ray+.08*flick+.136*grain.g;
    n=surfaceNormal(world,n,height,.000604);
    if(species<5.){
      // Narrow rays fan through translucent fins. Speckles darken the
      // tail and second dorsal of a walleye. The bluegill has a dark
      // patch at the trailing end of the dorsal fin.
      vec2 v=vec2(vein*.74,progress*6.81);
      float blot=cloudNoise(v+flecks);
      float dots=cloudNoise(v*vec2(1.28,2.11));
      float fibrils=.77+.29*ray+.11*flick+.142*strain;
      base*=fibrils;
      if(species==4.){
        float fan=smoothstep(.513,.581,x);
        float streak=sin(progress*37.+strain*4.43+vein*.34);
        base*=1.-(.681-.27*ray)*fan*smoothstep(.389,.741,.364*blot+.663*dots+.25*streak);
        if(p.y>.09&&x<.546)base=mix(base,vec3(.28,.345,.365),.49+.237*blot-.35*ray);
      }else if(species==1.){
        float patchTail=length((p-vec2(.681,.14))*vec2(.79,1.));
        base*=1.-.742*(1.-smoothstep(.023,.063,patchTail+.018*(blot-.45)));
      }else if(species==2.||species==3.){
        base*=1.-(.373-.12*ray)*smoothstep(.352,.74,.493*blot+.613*dots);
        base*=1.-.178*smoothstep(.816,.979,progress);
      }
      if(id==8.)base*=1.+.231*ray;
    }
    if(species==4.&&id==7.)base=mix(base,vec3(.936,.937,.857),
      (1.-smoothstep(-.08,-.051,p.y))*smoothstep(.53,.88,progress));
    if(species>=5.){
      // Broken streaks in the caudal fan follow the bones. The paired
      // fins are paler, especially the pectorals folded along the side.
      float tilt=.179*sin(progress*4.8+.753*vein)+.43*strain;
      vec2 fan=vec2(vein*1.247+tilt,progress*(id==7.?2.44:5.32))+flecks;
      float pigment=cloudNoise(fan);
      float tear=cloudNoise(fan*vec2(1.72,2.49));
      float mark=smoothstep(.473,.683,.69*pigment+.319*tear+.139*strain);
      float inky=id==7.?.817:id==8.?.226:.653;
      if(p.x<.615)inky*=.486;
      base=mix(base,vec3(.138,.108,.076),mark*inky*(1.-.426*ray));
      base+=vec3(.083,.037,.014)*veil*(1.-mark);
      if(id==7.){
        float root=1.-smoothstep(.867,.932,p.x+.016*tear+.004*cos(4.*vein));
        vec3 hinge=mix(vec3(.267,.297,.148),vec3(.681,.617,.346),pigment);
        base=mix(base,hinge,root*.782);
      }
    }
    float black=length((p-vec2(.448,.155))*vec2(1.,1.25));
    if(species==0.||species==4.)base*=.37+.63*smoothstep(.009,.043,black);
    base=mix(base,vec3(.607,.62,.546),.208*veil*(1.-ray)+.256*fringe);
    through=veil*(1.-.57*ray)*(.32+.74*strain);
    if(species<5.)through*=.689;
    coat=.057+.073*fringe;specular=species<5.?.117:id==7.?.143:.309;shine=77.;
  }else{
    n=surfaceNormal(world,n,grit,.000373);
    base*=.963+.131*grit;coat=.077;
  }
  float sh=visibility(world,n);
  float facing=sat(dot(n,V)),F=pow(1.-facing,3.7);
  vec3 r=reflect(-V,n);
  vec3 env=mix(vec3(.178,.303,.359),skybox(r),smoothstep(-.049,.084,r.y));
  vec3 c=litAt(base,n,sh,world);
  vec3 warm=mix(vec3(1.,.932,.793),vec3(1.,.812,.542),lowSun());
  vec3 fill=mix(vec3(.181,.136,.092),vec3(.107,.152,.164),sat(.5+.5*n.y));
  c+=base*fill*(.86+.21*sh);
  float reflected=sat(dot(r,sun));
  float sunGlint=(pow(reflected,shine)+.167*pow(reflected,18.37))*specular;
  vec3 cool=mix(vec3(.73,.864,.917),vec3(.958,.843,.709),lowSun());
  c=mix(c,env,coat+F*.256);
  c+=cool*highlight+vec3(.89,.948,1.)*gleam;
  float transmitted=sat(.31-.53*dot(n,sun)+.33*dot(-V,sun));
  c+=warm*base*through*(.123+.36*transmitted);
  c+=sh*warm*sunGlint;
  if(onWater>.5||immersion>.0){
    if(world.y<-.046&&immersion>.792)discard;
    float lip=1.-smoothstep(.0,.023,abs(world.y));
    c=mix(vec3(.112,.24,.29),c,1.-immersion*(1.-smoothstep(-.03,.033,world.y)));
    c+=vec3(.198,.197,.172)*lip;
  }
  c/=1.+.87*max(vec3(0.),c-.873);
  lampSide=n;
  gl_FragColor=vec4(onWater>.5?fogged(c,world):climateLit(c,world),1.);
}`;
// One mesh follows the caught fish, from a breach in the world pass
// through a close view in the net and finally back into moving water.
export class CatchModel{
  constructor(group,rod,light){
    this.group=group;this.rod=rod;this.light=light;
    this.u={...light.u,motion:{value:new T.Vector4()},onWater:{value:1},immersion:{value:0},
      species:{value:0},rows:{value:58},shoulder:{value:.25},
      flecks:{value:new T.Vector2()},eyePose:{value:rod.eye}};
    this.paint=material(this.u,vertex,fragment);
    this.point=new T.Vector3();this.swimmer=new T.Object3D();
    this.toNet=new T.Matrix4();this.rotation=new T.Matrix4();this.quaternion=new T.Quaternion()
  }
  select(catchInfo){
    if(this.info===catchInfo)return;
    const {species,mm}=catchInfo;
    this.info=catchInfo;
    if(this.id!==species.id){
      this.id=species.id;
      const form=forms[this.id],geometry=fishGeometry(this.id);
      if(this.model){
        this.model.geometry.dispose();this.model.geometry=geometry
      }else{
        this.model=new T.Mesh(geometry,this.paint);
        this.model.frustumCulled=false;this.model.visible=false
      }
      this.model.name=species.name;
      // A replay or dev-server reload can hold a separate copy of a
      // species descriptor. Its stable id determines the pattern.
      this.u.species.value=fish.findIndex(entry=>entry.id===species.id);
      this.u.rows.value=form.scale;this.u.shoulder.value=form.head
    }
    this.u.flecks.value.set((mm%367)*.037,(mm%111)*.125)
  }
  inLake(f,length,release,calm){
    const p=f.point(this.point),lane=f.lane,a=this.swimmer;
    const exit=release?smooth(.964,releaseTime,f.age):0;
    const swim=release?mix(-.321,-1.56,exit):
      Math.atan2(f.velocity,2.07)+.271*Math.sin(f.clock*4.73)*calm;
    const yaw=-lane.yaw*RAD+swim*(f.phase==='lifting'?1-smooth(.012,.347,f.age):1);
    const yawStep=length*.423,travel=exit*(.83+.41*length);
    const pitch=-.14-.57*f.crest+(release?.87*exit:0);
    // Anchor close to the jaw. A running fish turns away, then angles
    // toward the angler when the reel takes up line again.
    const flank=yawStep*Math.cos(pitch);
    const y=release?.009-.267*exit:f.hooked?
      p.y+.016+yawStep*Math.sin(pitch):-.018;
    a.position.set(p.x+flank*Math.cos(yaw)+travel*lane.u,y,
      p.z-flank*Math.sin(yaw)+travel*lane.v);
    // As the fish clears the water its nearer flank rolls upward. Roll
    // around the long axis first so the jaw stays on the taut line.
    const flash=release?0:f.crest*(.38+.117*Math.sin(f.clock*4.36));
    a.rotation.set((.186*Math.cos(f.beat)-flash)*calm,yaw,pitch,'YZX')
  }
  transfer(mesh,span,t){
    // At hand-off, preserve the fish's exact position and attitude.
    // Its pose changes reference frame from the world to the moving hoop.
    const settle=smooth(scoop,.328,t);
    const inv=this.toNet.copy(this.rod.eye).multiply(this.rod.net.matrix).invert();
    const q=this.quaternion.setFromRotationMatrix(this.rotation.extractRotation(inv));
    const a=this.swimmer;
    mesh.position.lerp(a.position.applyMatrix4(inv),1-settle);
    mesh.quaternion.slerp(a.quaternion.premultiply(q),1-settle);
    mesh.scale.lerp(this.point.setScalar(span),1-settle);
    return settle
  }
  update(f,reduced){
    if(this.model)this.model.visible=false;
    // Leave the short strike window free of first-time mesh generation.
    // Only a hook set needs a fish, before the first possible run.
    if(!f.fish||f.phase==='strike')return;
    this.select(f.fish);
    const mesh=this.model;
    const t=risen(f),net=t>scoop;
    const length=f.fish.mm*.001,release=f.phase==='release';
    const time=f.clock,calm=reduced?.13:1;
    const beat=f.beat;
    this.u.immersion.value=1-smooth(.173,.334,t);
    if(t<.328&&f.lane)this.inLake(f,length,release,calm);
    const breathe=calm*(.52+.48*Math.sin(time*6.82));
    if(net){
      if(mesh.parent!==this.rod.net)this.rod.net.add(mesh);
      const span=length/this.rod.net.scale.x;
      const size=Math.min(1,span);
      const slip=release?smooth(.17,.82,f.age):0;
      const flip=Math.sin(slip*Math.PI);
      const bustle=calm*(.35+flip+.61*(1-t));
      const y=Math.sin(time*3.51)*.0055*bustle;
      const tilt=this.rod.net.rotation.y;
      const rest=-.214+size*(forms[this.id].width+.029*size);
      mesh.position.set(-.018+.016*smooth(.763,.924,size)-flip*.18,y-.027+.069*flip,rest+.121*flip);
      mesh.scale.set(Math.min(.917,size),size,size);
      mesh.rotation.set(.136+.081*Math.sin(time*2.72)*bustle,-.5*tilt-.47*slip,
        y-.036+.017*breathe+.24*flip,'YXZ');
      const settle=t<.328?this.transfer(mesh,span,t):1;
      this.u.motion.value.set(beat,mix(.115*calm,.056*bustle,settle),breathe,size**2.56*settle);
      this.u.onWater.value=0
    }else{
      if(!f.hooked&&!release&&f.phase!=='lifting')return;
      if(f.depth>.047+.179*length&&!release)return;
      if(mesh.parent!==this.group)this.group.add(mesh);
      mesh.position.copy(this.swimmer.position);
      mesh.quaternion.copy(this.swimmer.quaternion);
      mesh.scale.setScalar(length);
      this.u.motion.value.set(beat,.115*calm,breathe,.0);
      this.u.onWater.value=1
    }
    mesh.visible=true
  }
}
