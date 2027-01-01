import * as T from 'three';
import {TAU,random} from './geo.js';
import {swim} from './waterfront.js';
import {hoursGLSL} from './window-hours.js';
import {berths} from './college-berths.js';

// The same courses, berth positions, colour identifiers and clock as
// the outdoor Lake. One combined draw keeps the glazing view inexpensive.
const boats=[
  [-12,-89,7.8,.15,0xc2452c],[96,-146,8.45,2.98,0x2c7bbc],
  [29,-127,6.8,-.6,0xe1b452],[-104,-254,9.6,3.53,0xf0f4ff],
  [136,-74,6.6,4,0x215aa5],[-177,-106,6.5,.36,0xe9bd39],
  [200,-381,12,3.28,0xf9f5e8],[5,-53,6.7,.49,0x174779,false],
  [-44,-105,6.5,-.29,0x326668,false],[-82,-99,6.1,-.54,0x254a71,false],
  [21,-193,8.7,1.31,0xe35d47],[-130,-132,6.5,.4,0xa33d36,false]
];
const courses=[],speeds=[];
const randomPhase=random(17461);
for(const [i,[x,z,length,a,,moving=true]] of boats.entries()){
  const r=i===0?27:i===2?26:i===4?21:i<11?32:38;
  const phase=randomPhase()*TAU;
  const rate=(1.56+.139*(length-6)+.198*Math.cos(phase))/r;
  courses.push(new T.Vector4(x,z,length,a));
  speeds.push(new T.Vector3(phase,moving?r:0,moving?rate:0))
}

export function docks(b,piers,swimPier){
  for(const p of piers){
    if(p[0].length<6||Math.abs(p[0][0]+74)>228||p[0][1]>8)continue;
    const line=p[0],height=p===swimPier?swim.level:.864;
    // Follow the outdoor deck boards across each long gangway. The
    // close boarding and hardware merge at the angle of the windows.
    const first=b.tile.length,edges=[];
    for(let i=0,j=line.length-2;i<line.length;j=i,i+=2){
      const x=line[i]-line[j],z=line[i+1]-line[j+1],L=Math.hypot(x,z);
      if(L>.01)edges.push({u:x/L,v:z/L,L})
    }
    if(!edges.length)continue;
    const long=edges.reduce((a,b)=>a.L>b.L?a:b);
    const {u,v}=edges.find(s=>s.L>long.L*.877&&Math.abs(s.u)>.873)||long;
    b.flat(p,height,0xfffaf0,217);
    for(let i=first;i<b.tile.length;i++){
      const x=b.pos[3*i],z=b.pos[3*i+2];
      b.uv[2*i]=(-x*v+z*u)/3.231;
      b.uv[2*i+1]=(x*u+z*v)/.157
    }
    for(let i=0,j=line.length-2;i<line.length;j=i,i+=2){
      const x=line[i],z=line[i+1],X=line[j],Z=line[j+1];
      b.quad([x,.431,z],[x,height,z],[X,height,Z],[X,.431,Z],0x6f6251,206);
      b.cyl(x,.511,z,.068,1.19,0x6d624d,4,.061,206,false)
    }
  }
}

function keelboat(b,reflection,L,color,moving,openCockpit=false){
  const white=0xf4ede3,silver=0xb8af9c,steel=0x696c6c;
  // Flared hull, sheer stripe, a low coach roof and a partly rolled jib.
  const beam=[.108,.134,.147,.14,.101,.043,.003];
  const at=(i,s,depth=0,scale=1)=>[L*(i/6-.5),L*(.089+.056*(i/6-.46)**2-depth),L*beam[i]*scale*s];
  for(let j=1;j<beam.length;j++){
    b.quad(at(j-1,1),at(j,1),at(j,-1),at(j-1,-1),0xccc7bd);
    for(const k of [-1,1]){
      const p=at(j-1,k),q=at(j,k),u=at(j-1,k,.018,.994),v=at(j,k,.018,.994);
      b.quad(p,q,v,u,color);
      b.quad(u,v,at(j,k,.096,.836),at(j-1,k,.096,.836),white)
    }
  }
  b.quad(at(0,-1),at(0,1),at(0,1,.088,.815),at(0,-1,.088,.815),0xe4e1d2);
  if(openCockpit){
    b.box(-.072*L,.088*L,0,.486*L,.018*L,.148*L,0x5c544a)
  }else{
    b.box(.023*L,.115*L,0,.388*L,.062*L,.173*L,0xe6ded5);
    b.box(.033*L,.12*L,0,.299*L,.024*L,.179*L,0x3b4244);
    b.box(.023*L,.148*L,0,.409*L,.012*L,.182*L,white)
  }
  const mast=L*.09,h=L*(moving?1.497:openCockpit?1.132:1.237);
  b.cyl(mast,h*.517,0,.042,h*.965,silver,4,.027,0,false);
  for(const s of [-1,1])b.tube([mast,h*.927,0],[s*L*.452,.092*L,0],.012,.012,silver,3);
  if(moving){
    const a=[mast-.063,h-.234,0],q=[mast-.071,L*.213,0],r=[-L*.466,L*.232,.264];
    const v=[-.063*L,.676*L,.206];
    b.tri(a,q,v,0xf3eddf);
    b.tri(q,r,v,0xfaf3e9);
    b.tri(a,v,r,0xefe8d5);
    b.tri([mast+.087,h*.909,0],[mast+.102,L*.209,.091],[L*.461,.102*L,.233],0xf9f3e7);
    b.quad([mast-.072,h*.818,.017],[mast-.072,h*.759,.017],[mast-.756,h*.75,.173],[mast-.627,h*.814,.147],color);
    b.tri([mast,h,0],[mast,h-.21,0],[mast-.689,h-.18,.034],0xa03431);
    b.tube(q,r,.036,.034,steel,4);
    const x=-L*.302,y=.113*L,z=-.054*L;
    b.tube([x,y,z],[x+.103,y+.482,z],.166,.198,color===0xf0f4ff?0xbd553a:0x33414b,5);
    b.oval(x+.103,y+.608,z,.106,.134,.104,0xb87653,5,3);
    b.tube([x+.191,y+.466,z],[x+.45,y+.257,z-.081],.083,.044,0x534d47,4)
  }else{
    const boom=L*(openCockpit?.194:.225);
    b.tube([mast,boom,0],[-L*.396,boom+.008*L,0],.139,.069,color,6);
    b.box(-L*.336,.107*L,0,L*.121,.051*L,L*.181,steel)
  }
  // Reflections extend beneath the water plane and are perturbed by
  // small waves independently from the boat's heel and leeway.
  reflection.panel(0,.352,.01,L,.682,0x233e49);
  reflection.panel(mast,h*.5,0,.106,h,0x594d40);
  if(moving){
    reflection.tri([mast,h-.21,0],[mast,.211*L,.011],[-L*.473,.221*L,.313],0xe2dbc6);
    reflection.tri([mast,h*.898,0],[mast,.213*L,.014],[L*.383,.122*L,.294],0xf9f2ec);
    reflection.quad([-L*.332,0,-.127*L],[-L*1.738,0,-.406*L],
      [-L*1.738,0,.406*L],[-L*.332,0,.127*L],0x000000)
  }
}

export function sailing(scenery,water,trail,w){
  docks(scenery,w.piers,w.swimPier);
  for(const [i,[,,L,,color,moving=true]] of boats.entries()){
    const start=water.tile.length,reflection=trail.tile.length;
    keelboat(water,trail,L,color,moving);
    water.tile.fill(i,start);
    trail.tile.fill(i,reflection)
  }
  // The close rows of bare masts and furled sails underneath the
  // library windows belong to the same berths as the outdoor marina.
  // Send one phase per hull, sharing the two existing fleet batches.
  if(w.piers.length)for(const [x,z,L,a,co,day] of berths){
    const begin=water.tile.length,shadow=trail.tile.length;
    water.at(x,.008,z,-a);trail.at(x,.008,z,-a);
    keelboat(water,trail,L,co,false,!!day);
    const id=-1-Math.abs(x%TAU);
    water.tile.fill(id,begin);
    trail.tile.fill(id,shadow)
  }
  water.at();trail.at()
}

const vertex=`
attribute vec3 tint;
attribute float tile;
uniform vec4 courses[12];
uniform vec3 speeds[12];
uniform float seconds;
varying vec3 pos,axis,hue;
varying vec2 st;
vec2 turn(vec2 p,float angle){
  float s=sin(angle),c=cos(angle);
  return vec2(c*p.x-s*p.y,s*p.x+c*p.y);
}
vec3 orientation(vec3 p,float yaw,float heel,float trim){
  p.xy=turn(p.xy,trim);
  p.yz=turn(p.yz,heel);
  p.xz=turn(p.xz,-yaw);
  return p;
}
void main(){
  float t=seconds;
  if(tile<0.){
    t-=tile;
    axis=normal;
    pos=position;
    pos.y+=.021*sin(t*1.42);
  }else{
    int k=int(tile+.5);
    vec4 berth=courses[k];
    vec3 delta=speeds[k];
    t+=delta.x;
    float angle=seconds*delta.z+delta.x;
    float c=cos(angle),s=.52*sin(angle);
    vec2 drift=delta.y*turn(vec2(sin(angle),.52*c),-berth.w);
    float a=berth.w+(delta.y>.1?atan(s,c):0.);
    float heel=delta.y>.1?.041+.036*delta.z*delta.y*length(vec2(s,c)):0.;
    heel+=.033*sin(t*1.07);
    float trim=.018*cos(t*1.34);
    pos=orientation(position,a,heel,trim);
    pos.xz+=berth.xy+drift;
    pos.y+=.033*sin(t*1.62)+.023*sin(t*2.71);
    axis=orientation(normal,a,heel,trim);
  }
  st=uv;hue=tint;
  #ifdef HCW_WATER_IMAGE
    pos.y=-abs(pos.y);
    pos.xz+=vec2(.072,.093)*sin(1.732*t+.732*pos.x+3.121*pos.z)*max(-pos.y,.2);
  #endif
  vec4 q=projectionMatrix*modelViewMatrix*vec4(pos,1.);
  q.z=min(q.z,q.w*.999997);
  gl_Position=q;
}`;
const fragment=hoursGLSL+`
uniform float seconds,late;
varying vec3 pos,axis,hue;
varying vec2 st;
void main(){
  vec3 d=pos-cameraPosition;
  #ifdef HCW_WATER_IMAGE
    vec2 water=cameraPosition.xz-d.xz*cameraPosition.y/d.y;
    float chop=sin(water.x*2.71+water.y*6.37-1.428*seconds)+
      .72*cos(water.x*1.023+water.y*14.448+2.546*seconds);
    if(hue.r<.001){
      float edge=abs(st.y-.5);
      float curl=1.-smoothstep(.038,.174,abs(edge-.408+.037*chop));
      float stern=(1.-smoothstep(.05,.322,st.x))*(1.-smoothstep(.037,.381,edge));
      float foam=max(curl*(1.-st.x),stern)*(.267+.152*chop);
      gl_FragColor=vec4(hourTint(vec3(.926,.934,.871)),max(0.,foam));
    }else{
      float alpha=.297*(1.-smoothstep(1.,12.,-pos.y))*(1.+.41*chop);
      gl_FragColor=vec4(hourTint(hue),alpha);
    }
  #else
    if(pos.y<-.013)discard;
    vec3 v=-normalize(d),n=normalize(axis);
    if(dot(v,n)<0.)n=-n;
    vec3 sun=mix(vec3(1.,.941,.829),vec3(1.127,.79,.48),late);
    float scatter=smoothstep(1.72,4.528,pos.y);
    float incidence=dot(n,sundir);
    float through=mix(max(0.,incidence),abs(incidence),scatter*.562);
    sun*=hourSun();
    vec3 color=hue*(vec3(.691,.736,.812)+(.116+.681*through)*sun);
    color+=sun*.227*pow(max(0.,dot(reflect(-v,n),sundir)),42.);
    color*=.728+.317*smoothstep(-.06,.52,pos.y);
    vec3 air=hourAir(mix(vec3(.834,.91,.992),vec3(.932,.854,.791),late),vec3(d.x,0.,d.z));
    gl_FragColor=vec4(mix(hourTint(color),air,min(.391,length(d)*.00078)),1.);
  #endif
}`;
export function sailMaterial(uniforms,image=false){
  return new T.ShaderMaterial({
    name:image?'Reflected sails':'Lake Mendota keelboats',
    uniforms:{...uniforms,courses:{value:courses},speeds:{value:speeds}},
    defines:image?{HCW_WATER_IMAGE:1}:{},vertexShader:vertex,fragmentShader:fragment,
    transparent:image,depthWrite:!image,side:T.DoubleSide,forceSinglePass:true,toneMapped:false
  })
}
