// The white sport motorcycle seen from outside, at three levels of detail:
// low split nose with closed wings, a black belly with the silver engine above
// it, a short silver muffler on the right only, and a high tail with a gap of
// air over the wide rear tire. Shapes and places follow side, front and
// three-quarter photos. Numbers and axes: motorcycle-racer.js.
import * as T from 'three';
import {Shape,shell,net,bend,sheet,solid,bolt,loft,block,both,rod,sweep,spun,dial,plastic,metal,rubber,steel,paint,
  lamp,brake,amber,vinyl,fins,disc,plate,chain,shellPaint,tread,joints} from './motorcycle-shape.js';
import {TAU} from './geo.js';
import {racer} from './motorcycle-racer.js';
import {fairing,tank,pair,middle,thin,white,sky,navy,red,matte,coal} from './motorcycle-racer-fairing.js';
import {screen,handlebars,mirrors,clocks,fork} from './motorcycle-racer-front.js';

const {front,rear}=racer.wheels;
const gloss=0x141416,arm=0x6b6b64,bare=0xb4b3b1,pipe=0x87817b,cast=0x2a2b2e,links=0xa3956f;

// ---- Wheels. The tire and the round discs have fewer corners than the shared
// ones, so that seven spokes and three colors of tape fit in.
const around=(hub,q,t,x=0)=>[x,hub.y+q*Math.cos(t),hub.z+q*Math.sin(t)];
function tire(m,hub,level,rim){
  const {y,z,r,w}=hub,from=m.tile.length,n=[12,18,36][level];
  const line=[[-.76,.735],[-.97,.81],[-1,.875],[-.86,.935],[-.50,.985],[0,1],[.50,.985],[.86,.935],[1,.875],[.97,.81],[.76,.735]];
  spun(m,0,y,z,1,(level>1?line:line.filter((_,i)=>level?i!==1&&i!==4&&i!==6&&i!==9:[0,2,5,8,10].includes(i))).map(([d,k])=>[d*w,k<.75?rim:k*r]),n,0x232325,tread);
  // The tread pattern is drawn by the share of the radius.
  for(let i=from;i<m.tile.length;i++)m.uv[2*i+1]/=r
}
function rotor(m,hub,x,outer,inner,s,level){
  const k=[8,16,32][level],{y,z}=hub;
  spun(m,x,y,z,s,[[.0025,outer],[.0025,inner]],k,0xc9cbcb,disc);
  if(level>1)spun(m,x,y,z,-s,[[.0025,outer],[.0025,inner]],k,0xc9cbcb,disc)
}
function wheel(m,hub,level){
  const {y,z,w}=hub,own=hub===front,R=.2185,W=w-(own?.014:.022);
  tire(m,hub,level,R);
  const half=[[W,R+.002],[W-.004,R-.013]].slice(0,level>1?2:1);
  spun(m,0,y,z,1,[...half,[0,R-.026],...half.map(([x,q])=>[-x,q]).reverse()],[12,18,36][level],gloss,shellPaint);
  // Seven spokes, a little curved, that spread at the rim into round windows.
  const wide=own?.017:.022,ring=(q,t,h,k)=>[[-k,-h],[-k*.5,h],[k*.5,h],[k,-h]].map(([x,e])=>around(hub,q,t+e/q,x));
  for(let i=0;i<7;i++){
    const a=i*TAU/7+(own?.12:.30);
    if(level<1){rod(m,around(hub,.03,a),around(hub,.2,a),.011,gloss,shellPaint,3,.011,false);continue}
    const rows=[ring(.036,a-.10,.017,wide*1.15),ring(.120,a-.01,.0115,wide*.85),ring(.182,a,.0150,wide*.8),ring(.2045,a-.01,.034,wide*.9)];
    loft(m,level>1?rows:[rows[0],rows[3]],gloss,shellPaint,{caps:false})
  }
  // Tape on the rim in three colors, twice round on each side. The order runs
  // the other way on the right.
  if(level)both(s=>{for(const start of [0,Math.PI]){
    let a=start+(s>0?-.16:2.23);
    for(const [color,l] of s>0?[[sky,.525],[navy,.525],[red,.525]]:[[red,.525],[navy,.525],[sky,.525]]){
      const k=level>1?4:2,b=a;a+=l;
      shell(m,...net(Array.from({length:k+1},(_,j)=>[[.2068,.0024],[.2212,-.0012]].map(([q,d])=>around(hub,q,b+l*j/k,s*(W-d))))),color,shellPaint,{crease:1.2,about:[-s,y,z]})
    }
  }});
  if(!level)spun(m,0,y,z,1,[[-.07,.045],[.07,.045]],5,0x1b1c1e,metal);
  else spun(m,0,y,z,1,[[-.070,.014],[-.068,.031],[-.045,.042],[.045,.042],[.068,.031],[.070,.014]].filter((_,i)=>level>1||i%3!==1),level>1?12:6,0x1b1c1e,metal);
  const carrier=(x,s,inner,legs)=>{
    // Dark arms from the hub to the disc, in pairs, each with a bright button.
    for(let i=0;i<legs;i++){
      const a=(i+(i%2?-.13:.13))*TAU/legs+.2,b=(i-i%2+.5)*TAU/legs+.2,at=(q,t)=>[x+s*.004,...around(hub,q,t).slice(1)];
      shell(m,[at(.034,b+(i%2?.06:-.28)),at(inner+.008,a-.045),at(inner+.008,a+.045),at(.034,b+(i%2?.28:-.06))],[[0,1,2,3]],0x1c1d20,metal,{about:[x-s,y,z]});
      if(level>1)bolt(m,1,x+s*.0062,...at(inner+.004,a).slice(1),.0080,0xa9abad,steel,6,s)
    }
  };
  if(own){
    both(s=>{
      rotor(m,hub,s*.075,.16,.112,s,level);if(level)carrier(s*.075,s,.112,level>1?10:6);
      // The ring of the wheel speed sensor. The shader cuts its slots.
      if(level>1)spun(m,s*.0790,y,z,s,[[.0005,.050],[.0005,.034]],16,0x17181a,disc)
    });
    return
  }
  rotor(m,hub,-.08,.11,.068,-1,level);if(level)carrier(-.08,-1,.068,level>1?6:4);
  // The chain runs on the left, over a dark sprocket on an open spider.
  if(level>1){
    const teeth=46,points=[],faces=[];
    for(let i=0;i<teeth*2;i++){
      const a=i*TAU/teeth/2,j=2*i,k=(j+2)%(teeth*4);
      points.push([.095,...around(hub,i%2?.109:.116,a).slice(1)],[.095,...around(hub,.092,a).slice(1)]);faces.push([j,k,k+1,j+1])
    }
    shell(m,points,faces,0x2a2b2d,metal,{about:[-1,y,z]})
  }else spun(m,.092,y,z,1,[[.003,.114],[.003,.090]],level?16:8,0x2a2b2d,metal);
  // The far side of the sprocket.
  if(level>1)spun(m,.092,y,z,-1,[[0,.114],[0,.090]],20,0x2a2b2d,metal);
  if(level)for(let i=0;i<5;i++){
    const a=i*TAU/5,at=(q,t)=>around(hub,q,t,.0945);
    shell(m,[at(.044,a-.34),at(.070,a-.13),at(.094,a-.24),at(.094,a+.24),at(.070,a+.13),at(.044,a+.34)],[[0,1,4,5],[1,2,3,4]],0x2a2b2d,metal,{about:[-1,y,z]});
    if(level>1)rod(m,at(.078,a),around(hub,.078,a,.107),.0085,0xb9bcbd,steel,5)
  }
  spun(m,.092,y,z,1,[[.003,.050],[.020,.036],[.020,.001]],[5,8,16][level],0x1a1b1d,metal)
}

// ---- Black belly with its opening, and the strut that rises behind the vent.
const pan=bend([[.493,.529,.216],[.439,.490,.208],[.401,.373,.172],[.402,.312,.146],[.411,.252,.116],[.433,.159,.066],[.241,.152,.090],[.192,.195,.126],[.095,.251,.160],[-.061,.277,.172],[-.082,.302,.176],
  [.056,.318,.186],[.187,.377,.204],[.159,.471,.207],[.056,.621,.205],[.140,.608,.214],[.152,.538,.212],[.262,.443,.214],[.382,.470,.214],[.300,.360,.186,.001],[.300,.260,.140,.001],[.200,.310,.176,.001]]);
const frontEdge=[[.493,.529],[.462,.512],[.439,.490],[.425,.468],[.417,.442],[.407,.408],[.401,.373],[.400,.342],[.402,.312],[.406,.282],[.411,.252],[.433,.159]];
const topEdge=[[.140,.612],[.120,.574],[.127,.552],[.152,.538],[.177,.528],[.198,.514],[.213,.496],[.226,.470],[.240,.450],[.262,.443],[.304,.453],[.342,.474],[.382,.474]];
const bellyLeft=[...frontEdge,[.241,.152],[.192,.195],[.095,.251],[.005,.280],[.056,.318],[.094,.344],[.155,.360],[.187,.377],[.198,.398],[.196,.424],[.159,.471],[.093,.607],[.056,.625],...topEdge];
const bellyRight=[...frontEdge,[.241,.152],[.192,.195],[.095,.251],[.005,.273],[-.061,.277],[-.082,.302],[.016,.311],[.094,.343],[.160,.368],[.189,.403],[.193,.437],[.151,.488],[.117,.526],[.091,.564],[.066,.602],[.050,.630],...topEdge];
const window_=[[.316,.207],[.285,.244],[.252,.269],[.190,.286],[.104,.286],[.095,.270],[.162,.235]];
const windowRight=[[.316,.207],[.285,.244],[.252,.269],[.190,.286],[.127,.282],[.122,.268],[.170,.238]];
const blade=[[.424,.190],[.360,.250],[.303,.303],[.251,.312],[.177,.305],[.060,.291],[.040,.277],[.088,.266],[.104,.289],[.190,.287],[.252,.270],[.286,.245],[.318,.208],[.395,.190]];
const bladeRight=blade.map(([z,y])=>z<.11?[z+.024,y-.004]:[z,y]);

// ---- Seat and tail, left half, rows from front to back.
const saddle=[
  [[0,.836,-.187],[.050,.832,-.181],[.080,.812,-.160],[.108,.790,-.138]],
  [[0,.831,-.220],[.058,.830,-.220],[.092,.817,-.218],[.135,.762,-.214]],
  [[0,.832,-.270],[.080,.831,-.270],[.121,.816,-.270],[.148,.757,-.272]],
  [[0,.838,-.330],[.105,.837,-.330],[.143,.820,-.330],[.158,.764,-.330]],
  [[0,.853,-.420],[.118,.852,-.420],[.148,.838,-.420],[.158,.792,-.420]],
  [[0,.866,-.470],[.110,.865,-.470],[.139,.852,-.470],[.149,.820,-.470]],
  [[0,.880,-.520],[.096,.879,-.520],[.119,.872,-.520],[.131,.853,-.520]]];
// The white cover over the rear seat: a raised middle and two shoulders that
// fall to sharp corners .4 m apart.
const hump=[
  [[0,.921,-.541],[.013,.917,-.539],[.036,.891,-.515],[.112,.938,-.580],[.152,.939,-.621],[.203,.909,-.620]],
  [[0,.966,-.556],[.046,.966,-.556],[.078,.962,-.559],[.119,.958,-.602],[.156,.947,-.632],[.205,.915,-.626]],
  [[0,.994,-.587],[.047,.994,-.587],[.071,.990,-.592],[.112,.977,-.626],[.156,.960,-.650],[.203,.923,-.643]],
  [[0,1.005,-.647],[.045,1.005,-.647],[.066,1.001,-.650],[.110,.989,-.671],[.156,.972,-.682],[.194,.938,-.674]],
  [[0,1.015,-.722],[.042,1.015,-.722],[.062,1.011,-.721],[.106,1.001,-.717],[.148,.987,-.711],[.182,.954,-.707]],
  [[0,1.016,-.729],[.041,1.016,-.729],[.061,1.012,-.728],[.105,1.002,-.724],[.140,.992,-.718],[.154,.988,-.713]],
  [[0,1.024,-.795],[.036,1.024,-.795],[.054,1.021,-.795],[.082,1.014,-.790],[.106,1.007,-.783],[.118,1.002,-.777]],
  [[0,1.029,-.862],[.024,1.029,-.861],[.034,1.026,-.859],[.044,1.022,-.855],[.052,1.018,-.851],[.056,1.014,-.848]],
  [[0,1.016,-.867],[.025,1.016,-.866],[.035,1.014,-.864],[.045,1.011,-.860],[.053,1.008,-.856],[.057,1.005,-.853]]];
const tail=bend([[-.506,.876,.112],[-.560,.925,.128],[-.591,.950,.134],[-.624,.912,.172],[-.713,.944,.158],[-.732,.963,.143],[-.832,.990,.090],[-.866,.988,.053],[-.812,.966,.106],[-.723,.910,.152],[-.665,.872,.158],[-.574,.796,.142],[-.519,.738,.118],[-.487,.662,.076],[-.439,.644,.074],[-.341,.633,.074],
  [-.300,.665,.080],[-.330,.740,.098],[-.430,.795,.128],[-.530,.855,.136],[-.600,.880,.160,.001]]);
const quarter=[[-.506,.876],[-.560,.930],[-.591,.952],[-.610,.944],[-.622,.913],[-.660,.930],[-.713,.944],[-.732,.963],[-.775,.976],[-.832,.991],[-.864,.989],[-.812,.966],[-.723,.910],[-.665,.872],[-.620,.834],[-.574,.796],[-.519,.738],[-.500,.700],[-.487,.662],[-.439,.644],[-.341,.633],[-.300,.650],[-.310,.725],[-.430,.790],[-.500,.840]];
const under=[
  [[0,1.002,-.864],[.030,1.001,-.866],[.050,.995,-.866]],
  [[0,.962,-.796],[.066,.966,-.804],[.106,.966,-.812]],
  [[0,.900,-.742],[.095,.905,-.734],[.152,.910,-.723]],
  [[0,.850,-.690],[.095,.860,-.678],[.158,.872,-.665]],
  [[0,.782,-.600],[.085,.786,-.588],[.142,.796,-.574]],
  [[0,.722,-.540],[.070,.726,-.530],[.118,.738,-.519]],
  [[0,.655,-.490],[.040,.656,-.490],[.076,.662,-.487]],
  [[0,.638,-.440],[.040,.638,-.440],[.074,.644,-.439]],
  [[0,.628,-.341],[.040,.628,-.341],[.074,.633,-.341]]];
function bodywork(m,level){
  const fine=level>1?2:1;
  fairing(m,level);tank(m,level);
  sheet(m,bellyLeft,pan,level,matte,plastic,{only:1,holes:[window_],step:.14,fold:.012});
  sheet(m,bellyRight,pan,level,matte,plastic,{only:-1,holes:[windowRight],step:.14,fold:.012});
  // A raised blade above the opening.
  if(level)both(s=>sheet(m,s>0?blade:bladeRight,(z,y)=>pan(z,y)+.009,level,matte,plastic,{only:s,step:.12,fold:.012}));
  // The floor of the belly, open toward the front for the radiator.
  const keel=[[[0,.146,.432],[.066,.159,.433]],[[0,.140,.330],[.080,.155,.330]],[[0,.142,.241],[.090,.152,.241]],[[0,.170,.180],[.128,.200,.186]],[[0,.200,.095],[.158,.250,.095]]];
  for(const y of level?[.6,-.6]:[.6])middle(m,keel,matte,plastic,[0,y,.25],{crease:.8});
  for(const z of level>1?[.1,.9]:level?[.1]:[])pair(m,[[[.2225,.555,.499],[.120,.560,.470]],[[.208,.490,.439],[.150,.500,.430]],[[.172,.373,.401],[.130,.373,.395]],[[.116,.252,.411],[.085,.252,.400]],[[.066,.160,.433],[.040,.162,.420]]],coal,plastic,[.15,.40,z]);
  middle(m,thin(saddle,level),0x1d1d1f,vinyl,[0,.70,-.35],{across:fine,along:fine,crease:1.2});
  middle(m,level>1?hump:hump.filter((_,i)=>(level?[0,1,3,4,5,7,8]:[0,1,3,4,7]).includes(i)),white,paint,[0,.90,-.68],{across:1,crease:.6});
  // That cover is as thick as a finger where it hangs over the black tail.
  if(level)pair(m,[[.056,1.014,-.8485],[.118,1.0025,-.7775],[.154,.9885,-.7135],[.182,.955,-.7075],[.194,.939,-.6745],[.203,.910,-.6205]].map(([x,y,z])=>[[x,y,z],[x-.003,y-.012,z+.003]]),white,paint,[.05,.96,-.60],{crease:.8});
  if(level>1)dial(m,[0,.9045,-.5385],[0,.45,.9],[[.009,-.01],[.009,.003],[0,.004]],8,0xb4b6b9,steel);
  // Black pad on the front face of the cover.
  if(level)middle(m,[[[0,.943,-.550],[.036,.943,-.550],[.046,.945,-.553]],[[0,.944,-.544],[.036,.944,-.544],[.045,.946,-.547]],[[0,.969,-.549],[.044,.969,-.549],[.055,.968,-.552]],[[0,1.000,-.583],[.042,1.000,-.583],[.052,.998,-.586]],[[0,1.0095,-.640],[.030,1.0095,-.640],[.037,1.008,-.641]],[[0,1.0045,-.645],[.030,1.0045,-.645],[.037,1.003,-.646]]],0x232325,vinyl,[0,.92,-.68],{across:1,crease:.7});
  sheet(m,quarter,tail,level,matte,plastic,{step:.14,fold:0});
  middle(m,under,matte,plastic,[0,1.05,-.45],{across:1,crease:.7});
  // A dark step under the cover closes the slot behind it.
  middle(m,[[[0,1.001,-.862],[.030,1.000,-.862],[.050,.996,-.859]],[[0,.990,-.815],[.036,.989,-.815],[.098,.978,-.800]],[[0,1.016,-.797],[.036,1.016,-.797],[.112,.991,-.779]]],coal,plastic,[0,.80,-.75],{crease:.5});
  if(level)pair(m,[[[.112,.991,-.779],[.098,.978,-.800]],[[.148,.977,-.716],[.134,.952,-.738]],[[.176,.944,-.708],[.150,.932,-.716]]],coal,plastic,[.05,.90,-.70]);
  middle(m,[[[0,.870,-.505],[.112,.868,-.505]],[[0,.936,-.555],[.125,.945,-.588]]],matte,plastic,[0,.85,-.70]);
  // Signals on a dark block, clear arrows that glow red, and the plate below.
  loft(m,[[-.778,.950,.058,.020,.972],[-.850,.946,.066,.020,.968],[-.905,.955,.050,.004,.962]].filter((_,i)=>level||i!==1).map(([z,y,w,h,top])=>[[-w*.8,y-h,z],[-w,y,z],[-w*.8,top,z],[w*.8,top,z],[w,y,z],[w*.8,y-h,z]]),coal,plastic,{crease:.6});
  const leaf=[[.0915,.005],[.1130,.0155],[.1300,.0140],[.1560,.0095],[.1665,.0050]],arrow=[...leaf,...leaf.map(([x,h])=>[x,-h]).reverse()];
  both(s=>{
    if(level)rod(m,[s*.058,.945,-.853],[s*.096,.945,-.853],.0085,coal,plastic,level>1?6:4,.0065,false);
    const face=arrow.map(([x,y])=>[s*x,.945+y,-.868+(x-.0915)*.10]),n=arrow.length;
    shell(m,face,[arrow.map((_,i)=>i)],0xd4d7da,lamp,{about:[s*.13,.945,-.80],uv:([x,y])=>[(x*s-.0915)/.075,(y-.9295)/.031]});
    if(level)shell(m,[...face,...arrow.map(([x,y])=>[s*(x*.985+.002),.945+y*.62,-.847+(x-.0915)*.10])],[...arrow.map((_,i)=>{const j=(i+1)%n;return [i,j,j+n,i+n]}),arrow.map((_,i)=>i+n)],0x3a3c40,plastic,{about:[s*.13,.945,-.858],crease:.5})
  });
  const c=Math.cos(.40),k=Math.sin(.40),at=(x,v,d=0)=>[x,.858+v*c-d*k,-.927+v*k+d*c],corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
  shell(m,corners.map(([a,b])=>at(a*.089,b*.051)),[[0,1,2,3]],0xffffff,plate,{about:at(0,0,1),uv:(p,i)=>corners[i].map(v=>v/2+.5)});
  for(const d of level?[-1,1]:[-1])shell(m,corners.map(([a,b])=>at(a*.092,b*.054,.003)),[[0,1,2,3]],0x202023,plastic,{about:at(0,0,d)});
  // Its holder: a shield that narrows down to two rails and a long reflector.
  const post=rows=>loft(m,rows.map(([x,y,z,w,d])=>[[x-w,y,z-d],[x+w,y,z-d],[x+w,y,z+d],[x-w,y,z+d]]),coal,plastic);
  post([[0,.935,-.876,.040,.014],[0,.870,-.901,.036,.014]]);
  if(level){
    const shield=[[-.040,.066],[.040,.066],[.064,.036],[.060,.004],[.020,-.074],[-.020,-.074],[-.060,.004],[-.064,.036]];
    loft(m,[.004,.024].map(d=>shield.map(([x,v])=>at(x*(d>.01?.8:1),v,d))),coal,plastic)
  }
  for(const x of level>1?[-.013,.013]:[0])post([[x,.812,-.932,level>1?.0045:.014,.010],[x*.9,.722,-.978,level>1?.0045:.012,.007]]);
  if(level>1)post([[0,.772,-.952,.012,.006],[0,.760,-.958,.012,.006]]);
  block(m,[0,.710,-.984],[.120,.044,.014],.35,coal,plastic);
  shell(m,corners.map(([a,b])=>[a*.055,.710+b*.0175+.0028,-.984+b*.0064-.0077]),[[0,1,2,3]],0xa8201a,brake,{about:[0,.71,-.9]});
}

// ---- Engine, frame and exhaust
const cap=(m,s,x0,x1,y,z,r,color,n)=>{
  const d=x1-x0,big=r>.05&&n>12;
  spun(m,s*x0,y,z,s,big?[[0,r],[d-.014,r*.985],[d-.014,r*.985],[d-.004,r*.90],[d-.004,r*.90],[d,r*.84],[d,r*.40],[d-.003,r*.36],[d-.003,0]]:[[0,r],[d-.006,r],[d-.006,r],[d,r*.86],[d,r*.86],[d,0]],n,color,metal)
};
const spar=bend([[.392,.845,.148],[.345,.808,.171],[.262,.728,.210],[.228,.696,.214],[.352,.885,.128],[.334,.858,.143],[.300,.836,.158],[.262,.806,.175],[.205,.766,.202],[.170,.725,.202],[.140,.700,.184],[.050,.690,.183],[-.055,.665,.174]]);
const side=bend([[.140,.700,.176],[.050,.700,.176],[-.060,.676,.166],[-.124,.676,.160],[-.153,.586,.160],[-.168,.443,.168],[-.162,.385,.168],[-.134,.318,.160],[-.095,.385,.168],[-.095,.568,.166],[-.020,.615,.172],[.060,.625,.178]]);
function engine(m,level){
  const cut=v=>level>1?v:0,dark=0x202124,n=[6,10,18][level],small=[5,6,10][level];
  // Crankcase, leaning cylinders and silver head.
  block(m,[0,.375,.040],[.290,.230,.330],0,dark,metal,cut(.02));
  block(m,[0,.540,.010],[.220,.170,.210],0,0x151618,plastic);
  block(m,[0,.500,.150],[.270,.170,.170],-.56,0x232427,metal);
  block(m,[0,.545,.212],[.300,.080,.150],-.56,0x9b9a98,metal,cut(.012));
  block(m,[0,.655,.150],[.292,.110,.330],0,0x101113,plastic);
  // Ribs, a bright bolt and a black rail on each end of the head, then the
  // round rubber mount behind the belly.
  if(level>1)both(s=>{
    const on=(a,b)=>[.545+b*.848+a*.531,.212-b*.531+a*.848];
    for(const b of [-.026,-.008,.010]){const [y,z]=on(0,b);block(m,[s*.152,y,z],[.008,.007,.120],-.56,0xc4c3c1,metal)}
    for(const [a,b] of [[-.060,.028],[0,.028],[.058,.028],[.064,-.028]]){const [y,z]=on(a,b);bolt(m,s,.1535,y,z,.0075,0xd0d2d4)}
    // Black engine mount across the head.
    rod(m,[s*.160,.628,.335],[s*.160,.505,.262],.011,0x1b1c1e,plastic,6);rod(m,[s*.160,.612,.300],[s*.160,.622,.165],.011,0x1b1c1e,plastic,6);
    rod(m,[s*.150,.470,.292],[s*.120,.440,.330],.016,coal,rubber,8)
  });
  if(level>1){rod(m,[.120,.578,-.024],[.160,.578,-.024],.015,0x9b9a98,metal,8);rod(m,[.120,.545,-.030],[.156,.545,-.030],.009,0x9b9a98,metal,6)}
  // Radiator and oil cooler behind the front wheel.
  block(m,[0,.475,.386],[.310,.230,.030],.28,0x55575a,fins);
  if(level)block(m,[0,.590,.330],[.280,.190,.090],0,coal,plastic);
  if(level)block(m,[0,.475,.378],[.326,.250,.026],.28,coal,plastic);
  block(m,[0,.268,.372],[.170,.120,.030],.12,0x55575a,fins);
  const baffle=[[[0,.700,.405],[.200,.690,.405]],[[0,.600,.372],[.202,.600,.372]],[[0,.300,.330],[.140,.300,.330]],[[0,.170,.345],[.070,.170,.345]]];
  for(const z of level?[-.2,1.2]:[-.2])middle(m,baffle,coal,plastic,[0,.4,z]);
  // Right: silver case, the big black clutch cover, two small covers.
  solid(m,[[.180,.470],[.110,.560],[.020,.590],[-.070,.560],[-.080,.450],[-.072,.345],[-.020,.310],[.060,.306],[.140,.352],[.196,.412]],-.12,-.176,bare,metal,{bevel:cut(.010)});
  cap(m,-1,.170,.226,.509,.014,.090,0x1b1c1e,n);
  cap(m,1,.120,.196,.413,.112,.068,0x1b1c1e,n);
  solid(m,[[.182,.480],[.120,.505],[.030,.480],[-.040,.505],[-.090,.450],[-.090,.340],[-.030,.300],[.080,.318],[.165,.352],[.196,.410]],.12,.150,dark,metal,{bevel:cut(.010)});
  if(level){
    if(level>1){cap(m,-1,.170,.190,.419,.113,.027,0x1b1c1e,small);cap(m,-1,.170,.186,.323,.028,.024,0x4c4e44,small)}
    // Raised blades on both covers.
    if(level>1)for(let i=0;i<5;i++){
      const a=i*TAU/5+.55,at=(x,s,y,z,r)=>[s*x,y+r*Math.sin(a),z+r*Math.cos(a)];
      rod(m,at(.2262,-1,.509,.014,.036),at(.2262,-1,.509,.014,.074),.0045,0x232427,metal,4,.003,false);
      rod(m,at(.1962,1,.413,.112,.028),at(.1962,1,.413,.112,.056),.004,0x232427,metal,4,.0025,false)
    }
    if(level>1){
      // Two bright plugs and a rib on the case.
      for(const [y,z,r] of [[.487,.128,.013],[.452,.150,.012]])rod(m,[-.172,y,z],[-.180,y,z],r,0xc2c4c6,metal,8);
      rod(m,[-.1765,.330,.110],[-.1765,.400,.030],.006,0xa3a2a0,metal,5);
      for(let i=0;i<9;i++){const a=i*TAU/9+.2;bolt(m,-1,.1785,.509+.097*Math.sin(a),.014+.097*Math.cos(a),.0068,0xc6c8ca)}
      for(let i=0;i<8;i++){const a=i*TAU/8+.1;bolt(m,1,.1525,.413+.077*Math.sin(a),.112+.077*Math.cos(a),.0068,0xc6c8ca)}
      sweep(m,[[-.184,.445,.020],[-.196,.402,.060],[-.198,.380,.120],[-.190,.372,.190]],.005,coal,rubber,6,5);
      // Hose with bright clamps below the left cover, and the shift rod.
      sweep(m,[[.120,.362,-.020],[.158,.358,-.004],[.166,.332,.045],[.150,.300,.110]],.016,coal,rubber,6,7);
      rod(m,[.170,.532,-.010],[.172,.486,-.028],.0125,0xb9bcbf,steel,8);for(const [y,z] of [[.350,.022],[.318,.080]])rod(m,[.158,y,z-.004],[.158,y-.005,z+.004],.0205,0xb9bcbf,steel,8);rod(m,[.171,.488,-.027],[.166,.340,-.090],.005,0xb9bcbf,steel,5);
      both(s=>dial(m,[s*.196,.487,.247],[s,0,0],[[.022,-.05],[.022,.012],[.017,.016],[.009,.012],[0,.012]],10,0x1b1c1e,metal))
    }
  }
  // Black frame: arms beside the tank and a plate down to the swingarm.
  sheet(m,[[.392,.872],[.352,.885],[.334,.858],[.300,.836],[.262,.806],[.205,.766],[.170,.728],[.140,.714],[.095,.706],[.050,.702],[-.055,.675],[-.055,.655],[.050,.680],[.130,.678],[.190,.682],[.228,.696],[.262,.728],[.345,.808],[.392,.845]],spar,level,0x303135,shellPaint,{fold:.03,step:.2,flat:true});
  sheet(m,[[.140,.704],[.050,.702],[-.060,.678],[-.124,.676],[-.145,.630],[-.153,.586],[-.162,.510],[-.168,.443],[-.162,.385],[-.134,.318],[-.110,.345],[-.095,.385],[-.090,.470],[-.095,.568],[-.060,.592],[-.020,.612],[.050,.622]],side,level,cast,shellPaint,{fold:.04,step:.2,flat:true});
  both(s=>{
    if(level)cap(m,s,.165,.182,.434,-.120,s>0?.026:.034,0xb9bcbf,small);
    if(level>1){bolt(m,s,.1705,.630,-.090,.009);bolt(m,s,.166,.655,-.112,.008);cap(m,s,.180,.186,.434,-.120,.012,0x2a2b2e,8)}
    // Rear frame of round tubes.
    const tube=(path,r=.0135,steps=1)=>sweep(m,path.map(([x,y,z])=>[s*x,y,z]),r,arm,shellPaint,steps,level>1?7:level?4:3);
    tube([[.150,.669,-.126],[.143,.690,-.200],[.120,.790,-.452]]);
    tube([[.150,.548,-.165],[.138,.658,-.300],[.128,.735,-.422],[.116,.806,-.505]],.0135,level>1?6:level?3:2);
    if(level){tube([[.136,.746,-.351],[.136,.692,-.348]],.0075);tube([[.144,.682,-.192],[.141,.654,-.294]],.0075)}
    if(level>1)for(const [x,y,z] of [[.1645,.671,-.130],[.1520,.7415,-.352],[.1550,.6540,-.294],[.1435,.7350,-.420]])bolt(m,s,x-.001,y,z,.0085,0x8f8f88)
  });
  // Dark box under the tank and between the tubes, and everything behind the engine.
  block(m,[0,.745,.055],[.230,.120,.300],0,0x101113,plastic);
  block(m,[0,.690,-.300],[.170,.130,.300],-.30,0x131416,plastic);
  block(m,[0,.560,-.100],[.230,.280,.120],0,0x131416,plastic);
  // Shock with a red spring end and a round reservoir.
  if(level){
    rod(m,[0,.590,-.300],[0,.480,-.300],.036,0xa9abad,metal,level>1?11:6);
    if(level>1){rod(m,[0,.560,-.300],[0,.550,-.300],.041,0xb9bcbf,metal,11);rod(m,[0,.492,-.300],[0,.476,-.300],.040,0xb0261c,shellPaint,11);
      block(m,[-.035,.602,-.335],[.060,.050,.070],0,0xa9abad,metal,.008)}
    rod(m,[-.100,.602,-.367],[-.040,.602,-.367],.027,0xb4a98a,metal,level>1?11:6);rod(m,[.040,.602,-.367],[.075,.602,-.367],.024,0xa9abad,metal,level>1?12:6)
  }
}
function exhaust(m,level){
  const n=[5,8,14][level],K=level>1?14:8,ring=(p,a,b,t,k=K)=>Array.from({length:k},(_,i)=>{const u=(i+.5)*TAU/k,q=(Math.abs(Math.cos(u))**5+Math.abs(Math.sin(u))**5)**(-1/5),x=a*q*Math.cos(u),y=b*q*Math.sin(u);return [p[0]+x,p[1]+y*Math.cos(t),p[2]+y*Math.sin(t)]});
  // Four pipes behind the opening in the belly, a round collector, a flat box.
  if(level)for(const x of level>1?[-.135,-.045,.045,.135]:[-.10,.10])sweep(m,[[x*.95,.500,.290],[x*.84,.390,.312],[x*.66,.280,.292],[x*.50,.217,.218],[x*.28,.182,.120]],.0195,pipe,steel,level>1?5:3,level>1?6:3);
  rod(m,[0,.177,.150],[0,.177,.095],.034,pipe,steel,n,.0385,false);
  rod(m,[0,.177,.096],[0,.176,-.072],.0385,pipe,steel,n,.0385,false);
  rod(m,[0,.176,-.070],[0,.178,-.100],.0385,pipe,steel,n,.030,false);
  // A flat slab with chamfered ends, and a hump where the pipe leaves it.
  const box=(z,y0,y1,w,k=.014,c=Math.min(k,(y1-y0)*.45))=>[[-w,y0+c,z],[-w,y1-c,z],[-w+c,y1,z],[w-c,y1,z],[w,y1-c,z],[w,y0+c,z],[w-c,y0,z],[-w+c,y0,z]],tin=0x857d74;
  loft(m,(level?[[-.076,.160,.216,.108],[-.090,.149,.228,.122],[-.262,.149,.228,.122],[-.330,.150,.212,.116],[-.349,.164,.197,.104]]:[[-.080,.149,.228,.120],[-.349,.155,.206,.112]]).map(a=>box(...a)),tin,steel,{crease:.45});
  loft(m,(level?[[-.079,.200,.270,.092],[-.092,.200,.284,.100],[-.166,.200,.284,.100],[-.212,.200,.232,.094]]:[[-.080,.200,.284,.100],[-.205,.200,.235,.096]]).map(a=>box(...a,.018)),tin,steel,{crease:.3});
  if(level>1)both(s=>{
    // Rounded seam between both halves and three pressed marks.
    rod(m,[s*.1215,.2225,-.092],[s*.1215,.2225,-.262],.0045,0x9b948b,steel,5,.0045,false);
    for(const z of [-.135,-.185,-.235])shell(m,[[s*.1226,.206,z+.016],[s*.1226,.2005,z+.014],[s*.1226,.180,z-.022],[s*.1226,.190,z-.012]],[[0,1,2,3]],0x4d4843,steel,{about:[0,.19,z]})
  });
  // Up to the muffler, on the right only, with a thin second pipe below.
  sweep(m,[[-.060,.255,-.168],[-.106,.292,-.212],[-.150,.330,-.300],[-.180,.374,-.382],[-.186,.386,-.402]],t=>.033-.003*t,pipe,steel,level>1?7:3,level>1?11:n);
  if(level>1){
    sweep(m,[[-.158,.318,-.330],[-.140,.284,-.308],[-.116,.250,-.286],[-.108,.222,-.280]],.0105,0xa39c93,steel,4,6);
    rod(m,[-.1835,.381,-.392],[-.190,.398,-.415],.0335,0xa7a6a2,steel,12)
  }
  // Four corners, a cone in front, and a short slanted cap behind.
  const can=0xbab9b6,sharp={crease:level>1?.75:.45},body=[ring([-.196,.415,-.4585],.050,.0577,.619),ring([-.220,.5725,-.669],.052,.0612,.350)];
  loft(m,[ring([-.188,.389,-.408],.031,.031,.80),body[0],body[1]],can,steel,sharp);
  loft(m,[body[1],ring([-.225,.581,-.7185],.046,.049,.07)],0x9d9c9a,steel,sharp);
  if(level)shell(m,ring([-.225,.581,-.7215],.030,.034,.07),[Array.from({length:K},(_,i)=>i)],0x0c0c0d,plastic,{about:[-.225,.58,-.6]});
  if(level){
    // Its bracket: an open silver arm to a round bolt on the frame.
    const hold=[[-.352,.475],[-.392,.492],[-.446,.528],[-.500,.532],[-.497,.522],[-.450,.512],[-.430,.486],[-.375,.462]];
    solid(m,hold,-.150,-.160,bare,metal);if(level>1)rod(m,[-.146,.476,-.366],[-.170,.476,-.366],.021,0xc2c4c6,metal,10)
  }
}

// ---- Swingarm, chain, stand and foot controls
function rearEnd(m,level){
  const cut=v=>level>1?v:0;
  const beam=level?[[-.125,.487],[-.335,.434],[-.505,.398],[-.666,.370],[-.780,.363],[-.788,.350],[-.788,.314],[-.780,.301],[-.647,.297],[-.600,.312],[-.553,.334],[-.335,.360],[-.125,.382]]:[[-.125,.487],[-.505,.398],[-.788,.355],[-.788,.305],[-.620,.302],[-.125,.382]];
  const brace=[[-.255,.350],[-.285,.302],[-.322,.264],[-.360,.249],[-.420,.246],[-.500,.267],[-.600,.294],[-.650,.299],[-.585,.314],[-.555,.306],[-.430,.279],[-.385,.277],[-.348,.294],[-.322,.328],[-.300,.368]];
  const lean=(s,k=0)=>([x,y,z])=>[x+s*(.030*Math.min(1,Math.max(0,(-.125-z)/.4))-k),y,z];
  both(s=>{
    solid(m,beam,s*.082,s*.120,arm,shellPaint,{bevel:cut(.007),place:lean(s)});
    if(level)solid(m,level>1?brace:brace.filter((_,i)=>i%2===0),s*.086,s*.116,arm,shellPaint,{bevel:cut(.006),place:lean(s)});
    // Polished end with the axle.
    if(level)solid(m,[[-.780,.357],[-.655,.357],[-.625,.303],[-.780,.303]],s*.149,s*.1535,0xc9cacb,steel);if(level>1)solid(m,[[-.562,.350],[-.645,.355],[-.617,.314],[-.592,.310]],s*.146,s*.1535,0xb9bbbd,steel);
    rod(m,[s*.120,rear.y,rear.z],[s*.166,rear.y,rear.z],.0175,0xb0b2b4,steel,[5,6,6][level]);
    if(level>1){solid(m,[[-.668,.341],[-.695,.341],[-.695,.319],[-.668,.319]],s*.1535,s*.1542,0x2a2b2d,metal);dial(m,[s*.153,rear.y,rear.z],[s,0,0],[[.026,0],[.024,.006],[0,.006]],6,0xd2d4d5,steel);
      dial(m,[s*.1595,rear.y,rear.z],[s,0,0],[[.0125,0],[0,.0003]],8,0x232426,metal)}
  });
  block(m,[0,.430,-.300],[.200,.070,.080],.1,arm,shellPaint,cut(.01));
  if(level){
    solid(m,[[-.150,.528],[-.300,.524],[-.550,.505],[-.700,.496],[-.835,.480],[-.790,.468],[-.560,.470],[-.420,.472],[-.385,.442],[-.335,.438],[-.300,.470],[-.220,.500],[-.160,.505]],.106,.146,0x1b1c1e,plastic,{bevel:cut(.004)});
    // Hugger over the rear tire, rising to a point behind.
    if(level>1){rod(m,[.140,.484,-.470],[.146,.388,-.632],.0055,0x1b1c1e,plastic,4);rod(m,[.140,.474,-.602],[.146,.388,-.636],.0055,0x1b1c1e,plastic,4)}
    const guard=[[[.112,.492,-.345],[.108,.522,-.430],[.100,.588,-.515]],[[.101,.522,-.350],[.098,.562,-.425],[.090,.630,-.527]],[[.054,.540,-.352],[.052,.582,-.432],[.046,.648,-.546]],[[0,.546,-.352],[0,.590,-.434],[0,.657,-.555]]];
    for(const y of level>1?[.33,1]:[.33])pair(m,guard,coal,plastic,[0,y,-.60-.15*(y<1)],{along:level>1?2:1,crease:.8});
    // Rear caliper above the axle.
    block(m,[-.100,.400,-.650],[.036,.050,.090],.25,0x1c1d1f,metal,cut(.008))
  }
  const ribbon=(a,b,h=.0115)=>block(m,[.095,(a[1]+b[1])/2,(a[0]+b[0])/2],[.012,h,Math.hypot(a[0]-b[0],a[1]-b[1])],-Math.atan2(b[1]-a[1],b[0]-a[0]),links,chain);
  if(level>1)shell(m,...net(Array.from({length:15},(_,i)=>{const a=1.52+3.56*i/14;return [.107,.1185].map(q=>[.0985,rear.y+q*Math.sin(a),rear.z+q*Math.cos(a)])})),links,chain,{about:[-1,rear.y,rear.z]});
  ribbon([-.720,.440],[-.090,.462]);ribbon([-.690,.217],[-.150,.330]);
  // Pegs on dark brackets, heel guards, levers.
  both(s=>{
    const [a,b]=racer.pegs.map(([x,y,z])=>[s*x,y,z]);
    if(level)solid(m,[[-.105,.420],[-.200,.448],[-.300,.432],[-.318,.418],[-.318,.392],[-.280,.384],[-.215,.405],[-.150,.330],[-.105,.316]],s*.166,s*.178,coal,metal,{bevel:cut(.003)});
    if(level)solid(m,s>0?[[-.223,.468],[-.263,.507],[-.338,.479],[-.386,.448],[-.366,.433],[-.273,.432]]:[[-.308,.448],[-.286,.477],[-.199,.512],[-.207,.477],[-.232,.459],[-.251,.439]],s*.168,s*.173,coal,plastic);
    rod(m,a,b,racer.pegRadius,0xb0b2b4,metal,[4,6,10][level])
  });
  if(level<2)return;
  const lever=(path,color=0x1b1c1e,r=.0068)=>sweep(m,path,r,color,metal,4,5);
  lever([[.176,.301,-.065],[.180,.320,-.120],[.182,.337,-.173]]);rod(m,[.180,.337,-.173],[.222,.337,-.174],.009,0xb0b2b4,metal,8);
  lever([[-.182,.381,-.290],[-.184,.375,-.250],[-.184,.346,-.216],[-.182,.333,-.200]]);rod(m,[-.180,.333,-.200],[-.224,.332,-.187],.009,0xb0b2b4,metal,8);
  // Side stand, folded back along the exhaust.
  rod(m,[.142,.259,-.108],[.160,.259,-.108],.017,0x1b1c1e,metal,10);
  rod(m,[.150,.259,-.115],[.170,.323,-.345],.0125,bare,metal,8,.0095);
  block(m,[.176,.327,-.352],[.030,.040,.010],-.4,bare,metal)
}

// ---- Fork, front brake and mudguard
const blue_=0x24489c;
const leg=bend([[.764,.560,.140],[.789,.511,.142],[.796,.461,.146],[.821,.378,.157],[.775,.335,.158],[.700,.330,.158],[.642,.496,.143],[.636,.540,.141],[.652,.406,.150]]);
const duct=bend([[.729,.383,.169],[.737,.337,.167],[.704,.394,.167],[.651,.401,.159],[.622,.387,.155],[.604,.361,.153],[.599,.314,.153],[.657,.314,.163],[.692,.325,.167],[.685,.362,.177],[.640,.352,.170]]);
function forks(m,level){
  const n=[5,6,13][level],cut=v=>level>1?v:0;
  handlebars(m,level);
  const low=at=>[0,at,fork(at)-.012];
  block(m,low(.790),[.270,.036,.080],-.41,0x17181a,metal,cut(.01));
  both(s=>{
    const at=(y,x=.1)=>[s*x,y,fork(y)];
    rod(m,at(.965),at(.500),.0275,0x1a1a1c,shellPaint,n,.0275,false);
    if(level>1)rod(m,at(.512),at(.492),.0295,0x232427,metal,n);
    rod(m,at(.495),at(.345),.0225,0xb9bdc4,steel,n,.0225,false);
    rod(m,at(.372,.102),[s*.104,.300,.728],.027,0xa4a6a9,metal,n,.030);
    rod(m,[s*.080,front.y,front.z],[s*.142,front.y,front.z],.024,0xb4b6b9,metal,n);
    if(level>1)dial(m,[s*.142,front.y,front.z],[s,0,0],[[.0185,0],[.0185,.004],[.0115,.004],[.0115,.0008],[0,.0008]],8,0x8d8f92,steel);
    // Blue four-piston caliper behind the leg: two halves over a dark slot.
    block(m,[s*.112,.343,.566],[.046,level?.100:.116,.064],.22,level?0x1d3a80:blue_,metal);
    if(level)for(const d of [-1,1])block(m,[s*.114,.343+d*.0325,.566+d*.0073],[.062,.047,.070],.22,blue_,metal,cut(.011));
    if(level){
      // Bright arms of the fork foot hold it above and below.
      sweep(m,[[s*.124,.302,.722],[s*.120,.289,.668],[s*.116,.292,.596]],.0115,0xb0b2b5,metal,level>1?4:2,level>1?6:4);
      if(level>1){rod(m,[s*.114,.408,.664],[s*.116,.392,.590],.011,0xb0b2b5,metal,6);for(const d of [-1,1])rod(m,[s*.140,.343+d*.041,.578+d*.009],[s*.1485,.343+d*.041,.578+d*.009],.0085,0xb9bcbf,steel,6)}
      sweep(m,[[s*.112,.400,.560],[s*.108,.470,.545],[s*.106,.555,.525],[s*.100,.640,.500]],.0045,0xa9abad,steel,level>1?6:3,level>1?5:3)
    }
  });
  // Black mudguard: a pointed crown over the tire and tall legs beside it,
  // each with a bulge that cools the brake and an amber reflector.
  const arc=(a,r,w,d)=>[[0,front.y+r*Math.sin(a),front.z+r*Math.cos(a)],[w*.62,front.y+(r-.004)*Math.sin(a),front.z+(r-.004)*Math.cos(a)],[w,front.y+(r-d*.45)*Math.sin(a),front.z+(r-d*.45)*Math.cos(a)],[w+.004,front.y+(r-d)*Math.sin(a),front.z+(r-d)*Math.cos(a)]];
  const crown=[[.985,.324,.041,.010],[1.06,.325,.066,.034],[1.156,.326,.083,.064],[1.24,.325,.093,.082],[1.50,.322,.094,.078],[1.72,.320,.092,.058],[1.95,.318,.086,.036],[2.18,.316,.074,.022],[2.36,.314,.064,.012]].map(a=>arc(...a));
  middle(m,thin(crown,level>1),cast,shellPaint,[0,front.y,front.z],{across:1,along:1,crease:.8});
  sheet(m,[[.700,.606],[.735,.590],[.764,.560],[.789,.511],[.796,.461],[.803,.430],[.822,.380],[.816,.361],[.801,.340],[.769,.335],[.700,.340],[.640,.420],[.642,.496],[.636,.540],[.640,.585]],leg,level,cast,shellPaint,{fold:0,step:.16});
  // Each leg is a box, open below for the air to the brake.
  const front_=[[.764,.560],[.789,.511],[.796,.461],[.803,.430],[.822,.380]].filter((_,i)=>level||i===0||i>2);
  pair(m,front_.map(([z,y])=>{const x=leg(z,y);return [[x,y,z],[x-.012,y+.002,z+.005],[.090,y+.004,z+.002],[.080,y,z-.030]]}),cast,shellPaint,[.11,.47,.66],{crease:.7});
  pair(m,[[[.157,.380,.820],[.090,.382,.820]],[[.157,.337,.796],[.090,.341,.792]]],0x08090a,plastic,[.11,.40,.66]);
  if(level)pair(m,[[[.0905,.384,.826],[.080,.382,.794]],[[.0905,.334,.798],[.080,.334,.765]]],cast,shellPaint,[.12,.40,.70]);
  sheet(m,[[.729,.383],[.704,.394],[.651,.402],[.616,.399],[.602,.384],[.595,.345],[.596,.308],[.612,.302],[.657,.312],[.692,.325],[.737,.337]],duct,level,0x232427,plastic,{fold:.020,step:.10});
  if(level)both(s=>{
    // The red mouth of the pod joins it to the leg, the reflector sits above.
    const edge=(z,y,f,d)=>[s*(f(z,y)+d),y,z];
    shell(m,[edge(.729,.383,duct,0),edge(.752,.381,leg,.0015),edge(.759,.340,leg,.0015),edge(.737,.337,duct,0)],[[0,1,2,3]],red,shellPaint,{about:[0,.37,.70]});
    const p=(u,v,d=0)=>{const z=.668+u*.949-v*.330,y=.441+u*.317+v*.944;return [s*(leg(z,y)+d),y,z]},q=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[a*.0178,b*.0298]);
    shell(m,[...q.map(([a,b])=>p(a,b,.001)),...q.map(([a,b])=>p(a*.86,b*.93,.007))],[[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]],0xc8691c,amber,{about:[0,.445,.66],crease:.3});
    if(level>1)for(const [z,y] of [[.704,.489],[.738,.407]])bolt(m,s,leg(z,y)+.0018,y,z,.0068)
  })
}

const reach=new T.Sphere(new T.Vector3(0,.72,0),1.36);
// One batch for all solid parts and one for the clear screen.
export function machine(level=2){
  const m=new Shape();
  m.on(joints.body,()=>{bodywork(m,level);engine(m,level);exhaust(m,level);rearEnd(m,level);mirrors(m,level);clocks(m,level);
    // A dark floor between the fork and the tank.
    if(level)block(m,[0,.800,.350],[.270,.030,.150],0,coal,plastic)
  });
  m.on(joints.steer,()=>forks(m,level));
  m.on(joints.front,()=>wheel(m,front,level));
  m.on(joints.rear,()=>wheel(m,rear,level));
  const g=m.build();g.boundingSphere=reach.clone();return g
}
export function glazing(level=2){
  const m=new Shape();
  m.on(joints.body,()=>screen(m,level));
  const g=m.build();g.boundingSphere=reach.clone();return g
}
