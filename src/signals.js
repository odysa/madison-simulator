import {RAD} from './geo.js';
import {signalPhase,signalTime} from './road-controls.js';
import {roadLamp} from './road-lamps.js';

// The south curb of University also carries an eastbound cycle track.
// Keep each pole in the narrow gap between the two, off both crosswalks.
// Each row is the travel heading followed by north and south curb masts,
// with signed reach in metres along the driver's right. Support locations
// are estimated from the mapped kerbs and overhead campus photographs.
const avenues=[
  // University Avenue, headed west from Frances to Randall.
  [-89,328,412.4,-6.16,327,428.3,5.08],
  [-89,194.4,409.8,-6.24,198.6,423.7,3.83],
  [-89,69.8,407.5,-6.01,66.4,422.1,4.74],
  [-88.7,-66,404,-5.72,-66,420,4.84],
  [-89,-205,401.2,-6.38,-206,416.8,4.92],
  [-89,-345,399.1,-5.72,-346,414.2,5.1],
  [-89,-513.8,396.4,-6.41,-514,411.8,4.72],
  [-89,-605.8,396,-5.89,-605.4,411.1,5.06],
  [-89,-744,394.2,-5.61,-743,409.2,5.16],
  // West Johnson Street, headed east from Orchard to Frances.
  [104,-587.8,518.5,5.37,-589,534.6,-5.13],
  [90,-456,528.6,5.29,-456,543.8,-5.11],
  [91,-321.6,532.1,5.48,-320.4,547.4,-4.93],
  [91,-188.4,535.4,5.34,-192.4,550,-4.77],
  [90,-41.4,539.8,3.26,-44.8,551.3,-3.74],
  [91,84,542,3.88,85,553.8,-3.54],
  [91,215.8,544.9,3.65,219.2,556.6,-3.71],
  [91,346.8,547.8,3.84,346.4,559.4,-3.6]
];
// Supplement the mapped intersection posts with the opposing approaches
// along North Park, and both ends of the busy university crossings.
const extra=[
  // x, z, travel heading, mast arm, pedestrian travel heading
  [-42.6,404.2,1,-5.48,1],[-61.5,419.8,182,-5.63,-89],
  [-48.3,539.4,8,-5.66,8],[-76,537.6,91,0,-89],
  [-56,664.6,5,-5.57,-89],[-82.5,677.2,185,-5.76,91],
  [-718.8,409,181,0,181],[-722,394,1,0,1],
  [-186,401,1,0,1],[-186,417,-89,0,181],
  [87,408,-89,0,1],[87,422,-89,0,181],
  [215.1,410,1,0,1],
  [-341.7,532.2,1,0,1],[-208.1,535,1,0,1],
  [63,541.9,91,0,1],[63,553.5,91,0,181],
  [329,547,1,0,1]
];

export function completeSignals(tiles,add){
  // Several posts were already placed at curb level by the OSM pass.
  // Reuse them for the cross street, the median and the shorter repeaters.
  for(const items of tiles.cells.values())for(const o of items){
    if(o.kind!=='traffic_signals')continue;
    const {x,z}=o;
    if(z>390&&z<430&&x> -750&&x<358){
      if(x> -48&&x< -38){o.a=RAD;o.walk=91*RAD;o.bracket=1}
      else if(x>70&&x<90){o.a=-89*RAD;o.walk=(z<415?1:181)*RAD;if(z>415)o.reverse=true}
      else if(x>195&&x<224){o.a=181*RAD;o.walk=181*RAD;o.reverse=true;o.bracket=-1}
      else if(z>410&&x< -500){o.a=-89*RAD;o.walk=181*RAD}
      else o.a=(x< -476&&x> -524?-29:1)*RAD;
    }
    if(x> -80&&x< -45&&z>550&&z<555){
      if(x< -71){o.arm=-5.86;o.a=189*RAD;o.walk=189*RAD}
      else {o.a=91*RAD;o.walk=91*RAD}
    }
    if(z>662&&z<680&&x> -88&&x< -52){
      const west=x< -70;
      o.a=(west?-89:91)*RAD;
      o.arm=west?-3.66:-3.83;
      o.walk=(west?5:185)*RAD
    }
    if(z>522&&z<570&&x> -604&&x<359&&!(x> -80&&x< -45)){
      o.walk=(z<532&&x< -450&&x> -500?1:181)*RAD;
      if(x>68&&x<80)o.a=91*RAD;
      else if(x> -460||x< -585)o.a=181*RAD;
    }
  }
  function install(x,z,heading,arm,walk){
    const o=add('traffic_signals',x,z,heading*RAD);
    if(o){o.arm=arm;o.walk=walk*RAD}
  }
  for(const [a,x,z,reach,X,Z,other] of avenues){
    install(x,z,a,reach,1);
    install(X,Z,a,other,181)
  }
  for(const slot of extra)install(...slot);
}

const steel=0xc4c4bc,base=0x929591,black=0x202225,yellow=0xf7ad29;
const width=1.49,height=.703,spacing=.393;
function head(m,lod,x,y,z,ns,overhead){
  const w=overhead?width:height,h=overhead?height:width;
  m.box(x,y,z-.047,w,h,.065,black);
  if(lod<2){
    // Yellow rear housings and a ventilated black backplate.
    m.box(x,y,z-.178,overhead?1.151:.377,overhead?.377:1.151,.213,yellow);
  }
  m.panel(x,y,z,w,h,black,-20-Number(ns)-(overhead?0:2));
  if(lod>0)return;
  for(let i=-1;i<=1;i++){
    const a=x+(overhead?spacing*i:0),b=y+(overhead?0:spacing*i);
    // Open-bottom lens visors shade the LEDs while leaving a clear view
    // from a vehicle stopped close to the intersection.
    const arc=(t,f)=>{
      const u=Math.sin(t),v=Math.cos(t);
      return [a+.167*u,b+.167*v,z+f*(.153+.099*v)+.003]
    };
    for(let j=0;j<8;j++){
      const t=(j-4)*.473,s=t+.473;
      m.quad(arc(t,0),arc(s,0),arc(s,1),arc(t,1),black)
    }
    // Flush steel latches on the sides of each housing.
    for(const side of [-1,1]){
      const point=(u,v)=>overhead?[a+u,b+.191*side,z-v]:[a+.191*side,b+u,z-v];
      m.quad(point(-.091,.08),point(.091,.08),point(.091,.193),point(-.091,.193),base)
    }
  }
}

const OVERHEAD=5.872,UPRIGHT=3.81;
const northSouth=o=>Math.abs(Math.cos(o.a))>.707;
// The upright head hangs on the curb side of its pole.
const uprightAt=o=>[(o.arm?-Math.sign(o.arm):o.reverse?-1:1)*.463,o.bracket?.025:.154];
// The lit lens of each head, in the space of its pole. Stage 0 is red.
export function litLenses(o,eastWest,southNorth){
  const stage=northSouth(o)?southNorth:eastWest,step=spacing*(stage-1),[x,z]=uprightAt(o);
  const lenses=[{x,y:UPRIGHT-step,z,stage}];
  if(o.arm)lenses.push({x:o.arm+step,y:OVERHEAD,z:.295,stage});
  return lenses
}
export function crossing(m,o,lod){
  const arm=o.arm||0,top=arm?6.36:4.86,ns=northSouth(o);
  const n=[9,6,4][lod];
  m.cyl(0,top*.5-.083,0,arm?.115:.084,top+.166,steel,n,arm?.075:.061,0,lod!==2);
  if(lod<2){
    m.cyl(0,.122,0,.217,.328,base,6,.156);
    m.cyl(0,.323,0,.139,.087,steel,n);
    m.cyl(0,top,0,.09,.086,base,n,.071);
  }
  if(arm){
    // The local horizontal supports are ladder-shaped aluminium trusses.
    // A low, vertical repeater sits directly under the mast on each curb.
    const tube=(a,b,r)=>m.tube(a,b,r,r,steel,lod===0?6:4);
    const lower=f=>5.137+.477*f,upper=f=>6.143-.013*f;
    for(const line of [lower,upper]){
      tube([0,line(0),0],[arm,line(1),0],.042);
      if(lod===0)m.cyl(0,line(0),0,.113,.128,base,8)
    }
    const ties=Math.max(2,Math.round(Math.abs(arm)/1.47));
    if(lod<2)for(let i=1;i<ties;i++){
      const f=i/ties;
      tube([arm*f,lower(f),0],[arm*f,upper(f),0],.033)
    }
    head(m,lod,arm,OVERHEAD,.295,ns,true)
  }
  // The brackets keep the black plate clear of the post at every angle.
  const [x,front]=uprightAt(o);
  if(lod<2)for(const h of [3.276,4.344]){
    m.box(x*.5,h,-.066,.469,.072,.051,base);
    m.box(x,h,-.061,.063,.066,.061,yellow)
  }
  head(m,lod,x,UPRIGHT,front,ns,false);
  if(o.lamp!=null){
    m.at(o.x,o.y,o.z,o.lamp);roadLamp(m,lod,top);m.at(o.x,o.y,o.z,o.a)
  }
  if(o.walk==null||lod===2)return;
  m.at(o.x,o.y,o.z,o.walk);
  if(o.bracket){
    // On two tight corners the pedestrian unit needs a side mount to
    // stay entirely behind the adjacent bus and bicycle lane edges.
    m.box(.233*o.bracket,2.595,0,.438,.081,.079,base);
    m.at(...m.point(.469*o.bracket,0,-.282),o.walk)
  }
  m.box(0,2.595,.215,.59,.48,.222,0xd59026);
  m.box(0,2.595,.339,.609,.488,.052,black);
  m.panel(0,2.595,.37,.568,.439,black,-24-Number(Math.abs(Math.cos(o.walk))>.707));
  if(lod===0){
    m.box(0,2.848,.376,.629,.024,.09,black);
    m.at(o.x,o.y,o.z,o.walk);
    for(const y of [.992,1.196]){
      const r=arm?.12:.091;
      m.cyl(0,y,0,r,.032,base,7,r,0,false)
    }
    m.box(0,1.094,.127,.142,.274,.073,yellow);
    m.tube([0,1.094,.152],[0,1.094,.18],.05,.048,black,10,0,0,true);
    m.tube([0,1.094,.178],[0,1.094,.192],.034,.034,steel,10,0,0,true)
  }
}

// The street batches never change while a signal runs. Two small uniform
// pairs select the lit lenses and the pedestrian clearance countdown.
const stage={red:0,amber:1,green:2};
export function setSignalClock(clock,time){
  clock.set(stage[signalPhase(time,'EW')],signalTime(time,'EW'),
    stage[signalPhase(time,'NS')],signalTime(time,'NS'))
}
export const signalPixels=`
uniform vec4 campusSignals;
float strip(vec2 p,vec2 a,vec2 b){
  vec2 ba=b-a;
  return length(p-a-ba*sat(dot(p-a,ba)/dot(ba,ba)));
}
// Compact seven-segment countdown. Coordinates span the digit in metres.
float countdown(vec2 p,float number,float aa){
  vec2 q=abs(p);
  bool top=p.y>.0,side=p.x>.0;
  bool litBar=side ? (top?number!=5.&&number!=6.:number!=2.) :
    (top?number!=1.&&number!=2.&&number!=3.&&number!=7.:
       number==0.||number==2.||number==6.||number==8.);
  bool horizontal=q.y<.057?number!=0.&&number!=1.&&number!=7.:
    number!=1.&&number!=4.&&(top||number!=7.);
  float a=litBar?max(abs(q.x-.047),abs(q.y-.058)-.044):1.;
  float b=horizontal?max(abs(q.y-(q.y<.057?0.:.115)),q.x-.037):1.;
  return 1.-smoothstep(.007-aa,.011+aa,min(a,b));
}
vec3 walker(vec2 p,vec2 phase,float aa){
  bool go=phase.x>1.5,walk=go&&phase.y>12.;
  bool flash=go&&!walk;
  float d=1.;
  vec3 red=vec3(1.15,.232,.052),outCol=vec3(.053,.061,.063);
  if(p.x<.0){
    vec2 a=p+vec2(.135,.0);
    if(walk){
      d=length(a-vec2(-.027,.126))-.028;
      d=min(d,strip(a,vec2(-.016,.068),vec2(.003,-.018))-.029);
      d=min(d,strip(a,vec2(-.088,.008),vec2(-.022,.074))-.014);
      d=min(d,strip(a,vec2(-.013,.074),vec2(.061,.05))-.015);
      d=min(d,strip(a,vec2(.061,.05),vec2(.079,-.004))-.014);
      d=min(d,strip(a,vec2(-.003,-.014),vec2(-.078,-.14))-.019);
      d=min(d,strip(a,vec2(.002,-.019),vec2(.072,-.139))-.02);
    }else if(!flash||fract(phase.y)>.4){
      d=max(abs(a.x-.012)-.072,abs(a.y+.035)-.076);
      d=min(d,strip(a,vec2(-.09,.011),vec2(-.043,-.075))-.023);
      d=min(d,max(abs(a.x-.011)-.053,abs(a.y+.119)-.023));
      float i=clamp(floor((a.x+.065)*26.),0.,3.);
      d=min(d,strip(a,vec2(i*.038-.046,.023),
        vec2(i*.038-.048,.144-abs(i-1.4)*.022))-.014);
    }
    outCol+=mix(red,vec3(1.16,1.17,1.13),float(walk))*(1.-smoothstep(-aa,aa,d));
  }else if(flash){
    float n=ceil(phase.y);
    if(p.x>.133)outCol+=red*countdown(p-vec2(.198,0.),mod(n,10.),aa);
    else if(n>=10.)outCol+=red*countdown(p-vec2(.068,0.),1.,aa);
  }
  return outCol;
}
vec3 signalFace(float id,vec2 uv){
  vec2 phase=mod(id,2.)<.5?campusSignals.xy:campusSignals.zw;
  vec2 p=uv-.5;
  float footprint=length(fwidth(uv));
  float aa=clamp(.175*footprint,.001,.042);
  if(id>=24.)return walker(p*vec2(.568,.439),phase,aa);
  if(id>=22.)p=vec2(-p.y,p.x);
  p*=vec2(1.49,.703);
  // Reflective yellow border on a black plate, with real hoods up close.
  vec2 edge=abs(p)-vec2(.648,.255);
  float border=smoothstep(.028-aa,.04+aa,length(max(edge,.0)));
  float index=clamp(floor(p.x/.393+1.5),0.,2.);
  vec2 lens=p-vec2(.393*(index-1.),0.);
  vec3 lightColor=index<.5?vec3(1.37,.209,.055):index<1.5?
    vec3(1.35,.724,.036):vec3(.019,1.072,.814);
  float enabled=1.-step(.5,abs(index-phase.x));
  float r=length(lens);
  float rim=1.-smoothstep(.144-aa,.15+aa,r);
  float housing=1.-smoothstep(.178-aa,.188+aa,max(abs(lens.x),abs(lens.y)));
  float glass=1.-smoothstep(.0,.163,r);
  float glint=smoothstep(.055,.139,-lens.y-.28*lens.x);
  float diode=.068*cos(521.*lens.x)*cos(521.*lens.y)*(1.-smoothstep(.003,.023,footprint));
  vec3 lensColor=mix(lightColor*.134+glint*.113,
    lightColor*(1.013+diode)+vec3(.12*glass),enabled);
  vec3 plate=mix(vec3(.103,.11,.12),vec3(.078),housing);
  plate=mix(plate,vec3(1.03,.767,.093),border);
  return mix(plate,lensColor,rim);
}
`;
