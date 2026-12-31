// Geometry of the lime motorcycle seen from outside, at three levels of detail.
// motorcycle.js moves it, motorcycle-surface.js draws it. The shapes follow the
// side, front and three-quarter photos of the real 2027 machine: two slanting
// lamps, the big side panel with its vent, a high tank, a short pointed tail and
// an open black engine. Its sizes are in motorcycle-sport.js.
import * as T from 'three';
import {Shape,shell,net,whole,bend,flow,sheet,solid,loft,block,both,rod,sweep,spun,dial,bolt,tire,rotor,joints,
  paint,plastic,metal,rubber,steel,lamp,brake,amber,vinyl,fins,disc,plate,chain,
  shellPaint,rim,lime,slate,black,bright,pipe} from './motorcycle-shape.js';
import {panels,nose,tank,flank,screen,handlebars,mirrors,clocks,fork} from './motorcycle-sport-front.js';
import {TAU} from './geo.js';
import {sport} from './motorcycle-sport.js';

const {wheels:{front,rear},stem,pegs,pegRadius}=sport;

function wheel(m,hub,level){
  const {y,z,w}=hub,own=hub===front,n=[14,24,44][level],R=.2205,W=w-.012;
  tire(m,hub,level,R);
  spun(m,0,y,z,1,[[W,R+.002],[W-.010,R-.016],...(level>1?[[.3*W,R-.024],[-.3*W,R-.024]]:[]),[-W+.010,R-.016],[-W,R+.002]],n,0x1b1c1f,rim);
  // Five slim spokes. Two legs leave the hub and meet on the way to the rim,
  // where each spoke spreads again.
  const arm=own?.020:.026,lead=own?.3:.52;
  const at=(q,t,x=0)=>[x,y+q*Math.cos(t),z+q*Math.sin(t)];
  const ring=(q,t,h,k)=>[[-k,-h],[-k*.6,h],[k*.6,h],[k,-h]].map(([x,e])=>at(q,t+e/q,x));
  for(let i=0;i<5;i++){
    const a=i*TAU/5+lead;
    if(level<1){rod(m,at(.03,a),at(.2,a),.012,0x1b1c1f,shellPaint,3,.012,false);continue}
    if(level<2){loft(m,[ring(.03,a,.012,arm),ring(.202,a,.008,arm*.7)],0x1b1c1f,shellPaint,{caps:false});continue}
    for(const d of [-1,1])loft(m,[ring(.034,a+d*.42,.0055,arm),ring(.118,a+d*.035,.0055,arm*.84)],0x1b1c1f,shellPaint,{caps:false});
    loft(m,[ring(.108,a,.0085,arm*.86),ring(.176,a,.0075,arm*.7),ring(.2,a,.019,arm*.66)],0x1b1c1f,shellPaint,{caps:false})
  }
  if(level)spun(m,0,y,z,1,[[-.062,.012],[-.062,.031],[-.045,.036],[.045,.036],[.062,.031],[.062,.012]],level>1?16:8,0x1f2023,metal);
  if(own){both(s=>rotor(m,hub,s*.069,.15,.112,s,level,undefined,(at,x)=>carrier(m,hub,at,x,s)));return}
  rotor(m,hub,-.09,.11,.074,-1,level);
  // The chain runs on the left, over a sprocket on an open spider.
  const teeth=level>1?46:0;
  if(teeth){
    const points=[],faces=[];
    for(let i=0;i<teeth*2;i++){
      const a=i*TAU/teeth/2,q=i%2?.1115:.1185,j=2*i,k=(j+2)%(teeth*4);
      points.push([.093,...at(q,a).slice(1)],[.093,...at(.092,a).slice(1)]);
      faces.push([j,k,k+1,j+1])
    }
    shell(m,points,faces,0x9a9c9b,steel,{about:[-1,y,z]})
  }else spun(m,.09,y,z,1,[[.003,.115],[.003,.090]],level?16:8,0x9a9c9b,steel);
  if(level)for(let i=0;i<(level>1?10:5);i++){
    const a=i*TAU/(level>1?10:5),o=level>1?.10:.16;
    shell(m,[at(.050,a-1.4*o,.0925),at(.072,a-o,.0925),at(.094,a-1.9*o,.0925),at(.094,a+1.9*o,.0925),at(.072,a+o,.0925),at(.050,a+1.4*o,.0925)],[[0,1,4,5],[1,2,3,4]],0x9a9c9b,steel,{about:[-1,y,z]});
    if(level>1&&i%2)bolt(m,1,.094,...at(.058,a).slice(1),.0055)
  }
  spun(m,.092,y,z,1,[[.003,.054],[.018,.036],[.018,.001]],[5,8,16][level],0x1a1b1d,metal)
}

// What holds the front discs: a slim black ring on five short arms, with the slotted ring of the
// wheel speed sensor behind them. Buttons sit by turns on the ring and on tabs of the disc.
function carrier(m,{y,z},at,x,s){
  const f=x+s*.004,about=[x-s,y,z],strip=(n,rows,from,to)=>net(Array.from({length:n+1},(_,i)=>rows.map(q=>at(q,from+(to-from)*i/n,f))));
  spun(m,x,y,z,s,[[.004,.093],[.004,.076]],20,0x1c1d20,metal);
  spun(m,x,y,z,s,[[.001,.056],[.001,.030]],16,0x17181a,disc);
  for(let i=0;i<10;i++){
    const a=i*TAU/10+.2,tab=i%2;
    if(tab)shell(m,...strip(1,[.115,.092],a-.10,a+.10),0xc9cbca,steel,{about});
    else shell(m,...strip(1,[.078,.034],a-.17,a+.17),0x1c1d20,metal,{about});
    bolt(m,1,x+s*.0055,...at(tab?.099:.084,a,0).slice(1),.0075,bright,steel,6,s)
  }
}

// ---- Bodywork, left half, [z,y] outlines from the side photo.
const seamed=p=>p.map(q=>[...q,1]);
// Under the lamps the painted lip juts out. Beside it a dark blade runs back.
const lip=[
  [[.030,.724,.830],[.026,.706,.848],[.016,.685,.852]],
  [[.068,.728,.806],[.068,.708,.821],[.063,.684,.826]],
  [[.092,.724,.786],[.094,.711,.796],[.090,.697,.800]],
  [[.114,.720,.769],[.115,.717,.769],[.114,.714,.769]]];
// Lens, inner end first, each row from the upper edge down.
const lens=[
  [[.018,.768,.858],[.022,.748,.852],[.030,.724,.830]],
  [[.050,.782,.832],[.056,.758,.828],[.062,.731,.808]],
  [[.092,.796,.792],[.096,.764,.792],[.092,.727,.784]],
  [[.138,.811,.740],[.136,.774,.748],[.120,.725,.764]],
  [[.180,.821,.681],[.164,.778,.714],[.142,.736,.741]]];
const blade=bend([[.812,.677,.066],[.802,.702,.076],[.768,.722,.104],[.738,.735,.134],[.692,.741,.170],[.614,.777,.222],[.645,.729,.194],[.722,.691,.150],[.704,.678,.146],[.760,.677,.104]]);
const whisker=[[.812,.677],[.802,.704],[.768,.728],[.738,.744],[.692,.752],[.606,.785],[.632,.722],[.712,.679],[.760,.677]];
const seam=[[.722,.690],[.652,.708],[.592,.717],[.515,.720],[.442,.712],[.393,.700],[.354,.683]];
const under=[[.194,.545],[.150,.557],[.106,.574]],tip=[.088,.574];
const vent=[[.329,.660],[.295,.633],[.247,.590]],roof=flow([[.169,.560],[.162,.574],[.174,.590],[.219,.628],[.268,.665],[.307,.687],[.341,.690]],2);
const arch=[...seamed(seam.slice(0,1)),[.646,.728],...seamed([[.612,.777],[.566,.757],[.522,.735]]),...flow([[.483,.738],[.445,.741],[.395,.741],[.337,.735],[.298,.725],[.258,.710],[.229,.692],[.199,.670],[.150,.627],[.110,.593]],2),[...tip,1],
  ...seamed([...under].reverse()),...roof,...seamed([...seam].reverse().slice(0,-1))];
const belly=[...seamed(seam),...vent,...seamed([...under,tip]),[.120,.553],[.180,.525],[.248,.490],[.294,.467],[.273,.448],[.248,.438],[.200,.443],[.116,.461],[.150,.425],[.199,.360],[.248,.290],[.287,.235],[.312,.214],[.341,.194],[.358,.182],
  [.351,.250],[.341,.340],[.336,.378],[.344,.388],[.366,.412],[.415,.455],[.454,.488],[.493,.522],[.542,.556],[.591,.590],[.650,.634],[.708,.680]];
// The arch leans in above the seam, which leaves a crisp line on the panel.
const fence=[...seam,...vent,...under,tip];
const lean=(z,y)=>{
  let near=1;
  for(let i=1;i<fence.length;i++){
    const [a,b]=fence[i-1],u=fence[i][0]-a,v=fence[i][1]-b,t=Math.max(0,Math.min(1,((z-a)*u+(y-b)*v)/(u*u+v*v)));
    near=Math.min(near,Math.hypot(z-a-u*t,y-b-v*t))
  }
  return flank(z,y)-.013*(1-Math.exp(-near/.022))
};
const lampSide=[[.617,.628],[.558,.638],[.506,.600],[.494,.541]];
const pan=[[.386,.157],[.382,.205],[.345,.222],[.285,.252],[.207,.288],[.138,.262],[.050,.267],[0,.247],[-.050,.214],[-.030,.204],[.120,.184],[.236,.172],[.355,.157]];
const keel=bend([[.386,.157,.066],[.382,.205,.076],[.345,.222,.112],[.285,.252,.138],[.207,.288,.170],[.138,.262,.174],[.050,.267,.172],[0,.247,.164],[-.050,.214,.146],[-.030,.204,.136],[.120,.184,.128],[.236,.172,.116],[.355,.157,.098],[.200,.230,.156]]);
// Painted strip under the tank and the seat, then the tail.
const hip=bend([[.172,.789,.192],[.118,.807,.177],[.060,.7866,.178],[0,.7656,.176],[-.050,.748,.166],[-.090,.734,.150],[-.165,.747,.112],[-.172,.730,.118],[-.200,.718,.132],[-.250,.708,.146],[-.310,.699,.152],[-.275,.667,.158],[-.200,.654,.160],[-.150,.642,.163],[-.060,.574,.170],[.013,.577,.174],[-.050,.642,.180],[0,.678,.188],[.100,.745,.200],[-.100,.690,.174],[-.180,.690,.158]]);
const strip=[[.172,.789],[.118,.807],[.060,.7866],[0,.7656],[-.050,.748],[-.090,.734],[-.165,.747],[-.172,.730],[-.200,.718],[-.250,.708],[-.310,.699],[-.275,.667],[-.200,.654],[-.150,.642],[-.130,.630],[-.090,.600],[-.060,.574],[-.040,.567],[.013,.577],[-.015,.603],[-.050,.642],[0,.678],[.100,.745]];
const tail=bend([[-.275,.667,.160],[-.310,.699,.154],[-.400,.750,.164],[-.450,.783,.160],[-.500,.838,.144],[-.527,.862,.134],[-.600,.886,.120],[-.700,.918,.092],[-.785,.945,.062],[-.778,.925,.064],[-.700,.885,.098],[-.635,.850,.122],[-.560,.748,.142],[-.505,.697,.150],[-.455,.664,.156],[-.400,.680,.172],[-.560,.810,.146],[-.738,.858,.072],[-.690,.812,.088]]);
const quarter=[[-.275,.667],[-.310,.699],[-.360,.727],[-.400,.750],[-.450,.783],[-.475,.808],[-.500,.838],[-.527,.862,1],[-.580,.868,1],[-.634,.868,1],[-.642,.846],[-.600,.797],[-.560,.748],[-.530,.712],[-.505,.697],[-.480,.680],[-.455,.664],[-.435,.676],[-.420,.678],[-.405,.673],[-.395,.665]];
const ridge=[[-.527,.862,1],[-.560,.874],[-.600,.886],[-.650,.902],[-.700,.918],[-.745,.934],[-.776,.942],[-.768,.923],[-.740,.905],[-.700,.885],[-.660,.862],[-.637,.846],[-.634,.868,1],[-.580,.868,1]];
const undertail=[[-.490,.690],[-.520,.722],[-.550,.755],[-.590,.805],[-.630,.852],[-.660,.868],[-.700,.891],[-.740,.911],[-.774,.931],[-.784,.928],[-.756,.890],[-.727,.848],[-.720,.836],[-.690,.812],[-.650,.786],[-.600,.765],[-.550,.728]];

const saddle=whole([
  [[0,.797,-.164],[.046,.795,-.164],[.071,.780,-.163],[.106,.722,-.158]],
  [[0,.791,-.235],[.070,.789,-.235],[.108,.770,-.235],[.137,.698,-.235]],
  [[0,.786,-.300],[.092,.785,-.300],[.136,.766,-.300],[.150,.700,-.302]],
  [[0,.790,-.360],[.100,.789,-.360],[.148,.770,-.360],[.160,.722,-.360]],
  [[0,.807,-.420],[.098,.806,-.420],[.146,.790,-.420],[.160,.758,-.418]],
  [[0,.820,-.458],[.092,.819,-.458],[.134,.806,-.458],[.152,.786,-.456]],
  [[0,.816,-.480],[.084,.815,-.480],[.122,.804,-.480],[.140,.794,-.478]]]);
const pillion=whole([
  [[0,.815,-.468],[.080,.815,-.468],[.116,.812,-.468],[.142,.800,-.466]],
  [[0,.868,-.482],[.077,.866,-.482],[.110,.848,-.484],[.140,.818,-.486]],
  [[0,.912,-.504],[.073,.910,-.504],[.106,.886,-.506],[.135,.840,-.506]],
  [[0,.944,-.534],[.069,.941,-.534],[.101,.918,-.534],[.130,.862,-.532]],
  [[0,.951,-.566],[.067,.949,-.566],[.098,.928,-.566],[.124,.874,-.566]],
  [[0,.952,-.630],[.062,.950,-.630],[.090,.934,-.630],[.105,.889,-.630]],
  [[0,.959,-.700],[.055,.957,-.700],[.078,.944,-.700],[.085,.909,-.700]],
  [[0,.965,-.770],[.044,.963,-.770],[.060,.954,-.770],[.062,.926,-.770]],
  [[0,.955,-.812],[.028,.955,-.811],[.040,.950,-.809],[.046,.940,-.803]],
  [[0,.945,-.803],[.026,.945,-.802],[.036,.943,-.800],[.040,.939,-.796]]]);

function bodywork(m,level){
  const {thin,panel,middle}=panels(m,level),fine=level>1?2:1;
  nose(m,level);tank(m,level);
  // The face: lamps, beak, lip and the dark blades beside them.
  panel(lip,lime,paint,[.06,.74,.70],{along:1,across:1,crease:.4});
  panel(lens.map((r,i)=>r.map(([x,y,z],j)=>[x,y+[[.010,.010,.010,.016,.014],[0,0,0,0,0],[-.010,-.010,-.010,-.006,0]][j][i],z-(i>2&&!j?.034:.008)])),0x0b0c0e,plastic,[.04,.72,.62],{along:1,across:1});
  panel(lens,0xdfe5ea,lamp,[.04,.72,.62],{along:fine,across:fine,crease:2,uv:(p,i)=>[Math.floor(i/(2*fine+1))/(4*fine),1-i%(2*fine+1)/(2*fine)]});
  sheet(m,whisker,blade,level,slate,shellPaint,{step:.1});
  // Side panel: the arch over the vent and the flank under it.
  sheet(m,arch,lean,level,lime,paint,{fold:.022});
  sheet(m,belly,flank,level,lime,paint,{fold:.024});
  // Flush turn signals in its leading edge.
  sheet(m,lampSide,(z,y)=>flank(z,y)+.006,level,0x5d5f62,amber,{step:.05,fold:.010,round:.006});
  // Dark behind the vent, the notch under it and the front edge.
  if(level)sheet(m,[[.650,.660],[.590,.600],[.500,.535],[.400,.450],[.345,.370],[.300,.400],[.240,.425],[.150,.435],[.100,.500],[.110,.560],[.180,.655],[.300,.710],[.500,.705]],(z,y)=>flank(z,y)-.036,level,0x0b0b0c,plastic,{step:.2,fold:0,round:0});
  // Black strip down the front edge, then the belly pan.
  panel([[[.160,.388,.342],[.120,.358,.371]],[[.146,.300,.342],[.100,.300,.374]],[[.118,.186,.353],[.076,.202,.384]],[[.104,.156,.352],[.066,.156,.384]]],0x1b1b1d,plastic,[.10,.30,.10],{along:1,across:1});
  sheet(m,pan,keel,level,0x1b1b1d,paint,{step:.12,fold:0});
  middle([[[0,.156,.386],[.066,.157,.386]],[[0,.150,.300],[.107,.165,.300]],[[0,.160,.120],[.128,.184,.120]],[[0,.190,-.030],[.136,.204,-.030]],[[0,.214,-.049],[.145,.214,-.049]],[[0,.250,.004],[.163,.247,.002]]],0x161618,plastic,[0,.6,.2],{along:1,across:1});
  sheet(m,strip,hip,level,lime,paint,{fold:.022});
  // The gap between the tank and that strip, in short pieces: one long one would cut through the curve.
  if(level>1)[[.118,.8082],[.060,.7878],[0,.7668],[-.050,.7492],[-.090,.7353],[-.165,.7483]].reduce(([z,y],[w,v])=>(sheet(m,[[z,y],[w,v],[w,v-.0024],[z,y-.0024]],(a,b)=>hip(a,b)+.0014,level,0x0b0f0a,plastic,{fold:0,round:0,flat:true}),[w,v]));
  shell(m,...net(thin(saddle),fine),0x222225,vinyl,{crease:1.2,about:[0,.72,-.33]});
  shell(m,...net(thin(pillion),fine),0x222225,vinyl,{crease:1,about:[0,.80,-.62]});
  sheet(m,quarter,tail,level,lime,paint);
  // Above the crease the paint leans in and catches the sky.
  sheet(m,ridge,(z,y)=>tail(z,y)-.55*Math.max(0,y-(z<-.634?.868-(z+.634)*.47:.868)),level,lime,paint);
  sheet(m,undertail,(z,y)=>tail(z,y)-.010,level,0x19191b,plastic,{step:.12,fold:0});
  middle([[[0,.640,-.300],[.140,.655,-.300]],[[0,.665,-.480],[.140,.690,-.490]],[[0,.735,-.590],[.120,.765,-.600]],[[0,.800,-.700],[.082,.820,-.700]],[[0,.862,-.750],[.070,.856,-.732]]],0x19191b,plastic,[0,1.2,-.55],{along:1,across:1});
  // Clear tail lamp that wraps round both sides, red behind the glass.
  panel([[[0,.949,-.812],[.030,.949,-.809],[.050,.942,-.800],[.060,.927,-.774]],[[0,.905,-.792],[.030,.905,-.789],[.057,.899,-.777],[.069,.890,-.748]],[[0,.856,-.752],[.030,.856,-.750],[.060,.852,-.742],[.078,.848,-.719]]],0xc9ccd0,brake,[0,.90,-.60],{along:1,across:1,crease:.7,uv:p=>[p[0]/.06,(p[1]-.858)/.086]});
  // The slim arm behind the tail with the plate, seven by four inches.
  loft(m,[[.810,-.690,.040,.027],[.788,-.795,.029,.019],[.787,-.843,.036,.024],[.776,-.978,.026,.017],[.774,-1.022,.021,.012]].filter((_,i)=>level||i%2===0).map(([y,z,w,h])=>[[-w,y-h,z],[-w,y+h*.6,z],[-w*.6,y+h,z],[w*.6,y+h,z],[w,y+h*.6,z],[w,y-h,z]]),0x202023,plastic,{crease:.7});
  solid(m,[[-.855,.772],[-.905,.742],[-.948,.700],[-.960,.690],[-.990,.690],[-.975,.716],[-.975,.768]],-.017,.017,0x202023,plastic);
  const c=Math.cos(.55),k=Math.sin(.55),sheetAt=(x,v,d=0)=>[x,.652+v*c-d*k,-1.012+v*k+d*c],corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
  shell(m,corners.map(([a,b])=>sheetAt(a*.089,b*.051)),[[0,1,2,3]],0xffffff,plate,{about:sheetAt(0,0,1),uv:(p,i)=>corners[i].map(v=>v/2+.5)});
  shell(m,corners.map(([a,b])=>sheetAt(a*.092,b*.054,.003)),[[0,1,2,3]],0x202023,plastic,{about:sheetAt(0,0,-1)});
  if(!level)return;
  both(s=>{
    rod(m,[s*.02,.776,-.876],[s*.092,.776,-.876],.0085,black,plastic,level>1?6:3,.0085,false);
    block(m,[s*.114,.776,-.878],[.052,.026,.030],0,0xd9d6cf,amber,level>1?.007:0);
  });
  // Dark red reflectors in black cups. The bar between them ends inside the cups.
  block(m,[0,.7305,-.980],[.066,.033,.012],0,0x202023,plastic);
  block(m,[0,.7305,-.987],[.056,.023,.004],0,0x7c1512,brake);
  both(s=>{
    block(m,[s*.098,.674,-.957],[.010,.046,.068],0,0x202023,plastic);
    block(m,[s*.104,.674,-.957],[.004,.036,.058],0,0x7c1512,brake)
  });
  block(m,[0,.682,-.950],[.192,.016,.018],0,0x202023,plastic);
  // Inside of the nose, seen past the forks.
  middle([[[0,.694,.832],[.070,.700,.790],[.092,.712,.768]],[[0,.720,.70],[.09,.705,.70],[.132,.690,.70]],[[0,.735,.56],[.10,.735,.56],[.19,.700,.56]]],0x121315,plastic,[0,.95,.68],{along:1,across:1});
  // Bolts that hold the panels.
  if(level>1)both(s=>{for(const [x,y,z] of [[.197,.646,-.008],[.171,.850,.184],[.171,.226,0],[.153,.690,-.268]])bolt(m,s,x,y,z,.0062)})
}
// ---- Engine, frame and exhaust
function engine(m,level){
  const cut=v=>level>1?v:0,dark=0x26272a,coal=0x303135;
  block(m,[0,.362,.045],[.270,.250,.390],0,dark,metal,cut(.02));
  block(m,[0,.545,.115],[.27,.24,.17],.26,0x232427,metal,cut(.02));
  block(m,[0,.680,.150],[.25,.07,.19],.26,0x232427,metal,cut(.015));
  // Radiator behind the front wheel, leaning with the engine.
  block(m,[0,.560,.392],[.330,.270,.032],.30,0x4a4c4f,fins);
  block(m,[0,.560,.386],[.352,.290,.026],.30,black,plastic);
  const cap=(s,x0,x1,y,z,r,color=coal)=>{
    const d=x1-x0,face=[[0,r],[d-.012,r*.985],[d-.012,r*.985],[d,r*.88],[d,r*.88],[d,r*.60],[d-.005,r*.55],[d-.005,0]];
    spun(m,s*x0,y,z,s,level>1&&r>.05?face:[face[0],face[1],face[1],face[3],face[3],[d,0]],level>1?r>.05?26:12:level?12:6,color,metal)
  };
  // The two round covers: alternator on the left, clutch on the right.
  cap(1,.13,.200,.342,.102,.086);cap(-1,.14,.212,.427,0,.088);
  solid(m,[[.045,.540],[-.036,.542],[-.095,.490],[-.120,.422],[-.117,.344],[-.060,.293],[.008,.262],[.078,.280],[.150,.322],[.132,.400],[.105,.495]],-.12,-.156,dark,metal,{bevel:cut(.008)});
  if(level){
    cap(-1,.13,.182,.349,.103,.031);
    cap(-1,.13,.166,.297,-.006,.016,0x5a5c50);
    // Raised blades on both covers.
    if(level>1)for(let i=0;i<6;i++){
      const a=i*TAU/6+.35,q=.052,t=.022,at=(x,s,y,z,r)=>[s*x,y+r*Math.sin(a),z+r*Math.cos(a)];
      rod(m,at(.2115,-1,.427,0,q),at(.2115,-1,.427,0,q+t),.004,coal,metal,4,.002,false);
      rod(m,at(.1995,1,.342,.102,q-.004),at(.1995,1,.342,.102,q+t-.004),.004,coal,metal,4,.002,false)
    }
    if(level>1){
      for(const [z,y] of [[.037,.509],[.039,.451],[.043,.262],[.112,.469],[.080,.523],[-.090,.300]])bolt(m,1,.1365,y,z,.0058);
      for(const [z,y] of [[-.092,.350],[-.092,.385],[0,.478]])bolt(m,1,.1735,y,z,.0055,0x3a3b3e,metal);
      for(const [z,y] of [[-.035,.529],[.038,.528],[.097,.478],[.115,.415],[-.086,.476],[-.108,.420],[-.105,.352],[-.052,.304],[.070,.292],[.134,.340],[.010,.274]])bolt(m,-1,.1575,y,z,.0060);
      // Where the fairing is held, in the notch under the vent.
      both(s=>{bolt(m,s,.194,.463,.243,.015,0x34353a,metal,12);bolt(m,s,.1955,.463,.243,.006)})
    }
  }
  solid(m,[[.026,.470],[.010,.492],[-.072,.498],[-.108,.470],[-.118,.400],[-.108,.358],[0,.342],[.016,.370],[.020,.430]],.12,.172,coal,metal,{bevel:cut(.012)});
  if(level>1)solid(m,[[-.022,.444],[-.066,.462],[-.100,.452],[-.104,.384],[-.052,.366],[-.004,.384]],.168,.180,0x35363a,metal,{bevel:.008});
  both(s=>{
    // Black frame: over the engine to the pivot, then up to the seat.
    const n=level>1?8:level?5:4,tube=(a,b,r=.0150,c=0x1f2023)=>rod(m,[s*a[0],a[1],a[2]],[s*b[0],b[1],b[2]],r,c,shellPaint,n,r,false);
    tube([.115,.500,-.205],[.146,.610,-.366],.013);tube([.146,.610,-.366],[.150,.672,-.425],.013);
    if(!level)return;
    tube([.045,.860,.395],[.168,.660,.120],.013);
    tube([.150,.672,-.425],[.150,.600,-.426],.012);tube([.150,.600,-.426],[.156,.535,-.482],.012);tube([.150,.600,-.366],[.156,.535,-.470],.011);
    if(level>1){
      cap(s,.13,.174,.400,-.142,.029,0x2a2b2e);cap(s,.17,.178,.400,-.142,.012,0x8d9093);
      bolt(m,s,.166,.668,-.425,.010);bolt(m,s,.160,.610,-.366,.009);
      sweep(m,[[s*.10,.650,.20],[s*.135,.600,.25],[s*.140,.500,.24],[s*.120,.430,.18]],.011,0x18191b,rubber,8,6)
    }
  });
  // Cast side of the frame: a spar and a brace that meet at the pivot.
  if(level)sheet(m,[[-.048,.566],[-.066,.590],[-.092,.590],[-.182,.497],[-.200,.446],[-.189,.394],[-.168,.374],[-.125,.374],[-.112,.396],[-.1185,.438],[-.116,.482],[-.070,.540]],()=>.158,level,0x2b2c2f,shellPaint,{holes:level?[[[-.106,.522],[-.166,.476],[-.180,.440],[-.146,.432],[-.138,.477]]]:[],step:.2,round:.003,fold:.028,flat:true});
  // Far away the inside is one dark plate, so that no sky shows through.
  if(!level)shell(m,[[0,.860,.360],[0,.860,.080],[0,.450,.100],[0,.550,.450]],[[0,1,2,3]],0x141516,plastic,{about:[-1,.7,.2]});
  // Dark cover between the frame and the seat.
  sheet(m,[[-.080,.618],[-.130,.645],[-.200,.668],[-.275,.680],[-.350,.674],[-.352,.622],[-.205,.500],[-.170,.512]],(z,y)=>.142-.06*Math.max(0,-.2-z),level,0x3a3a3d,plastic,{step:.12,fold:.03});
  block(m,[0,.560,-.215],[.220,.150,.200],0,0x161718,plastic);
  if(level)block(m,[0,.545,-.045],[.200,.210,.190],.1,0x1b1c1e,metal);
  // Footrest hangers, pegs and the folded pegs for a passenger.
  both(s=>{
    solid(m,[[-.118,.372],[-.176,.452],[-.290,.476],[-.318,.452],[-.262,.334],[-.232,.288],[-.196,.292],[-.130,.330]],s*.134,s*.148,0x232427,metal,{bevel:cut(.004)});
    // White heel guards.
    const edge=[[-.231,.414],[-.202,.431],[-.210,.452],[-.303,.474],[-.349,.467],[-.315,.417],[-.303,.373],[-.243,.366],[-.221,.380]].filter((_,i)=>level||[1,3,4,6].includes(i)),k=edge.length;
    // The first point lies in a notch. Both sides fan out from it.
    if(s>0){edge.push(edge.shift());edge.reverse()}
    shell(m,[.153,.145].slice(0,level>1?2:1).flatMap(x=>edge.map(([z,y])=>[s*x,y,z])),[edge.map((_,i)=>i),...(level>1?edge.map((_,i)=>[i,(i+1)%k,(i+1)%k+k,i+k]):[])],0xe6e7ea,shellPaint,{crease:.4,about:[s*.12,.42,-.268]});
    if(level>1)shell(m,[[-.274,.433],[-.276,.439],[-.306,.450],[-.303,.442]].map(([z,y])=>[s*.1535,y,z]),[[0,1,2,3]],0x1a1a1c,shellPaint,{about:[0,.44,-.29]});
    const [a,b]=pegs.map(([x,y,z])=>[s*x,y,z]);
    if(level>1)rod(m,[s*.146,.301,-.232],a,.011,bright,steel,8);
    rod(m,a,b,pegRadius,0x2b2c2f,rubber,[4,6,10][level]);
    solid(m,[[-.462,.560],[-.490,.545],[-.556,.480],[-.560,.460],[-.500,.440],[-.470,.402],[-.412,.410],[-.392,.442]],s*.146,s*.158,0x232427,metal,{bevel:cut(.003)});
    if(level<2)return;
    block(m,[s*.172,.523,-.530],[.022,.100,.022],-.45,0xb3b6b8,steel,.004)
  });
  // Gear lever on the left, rear brake pedal on the right.
  if(level>1){
    solid(m,[[-.182,.380],[-.194,.374],[-.164,.292],[-.110,.262],[-.098,.250],[-.094,.262],[-.148,.300],[-.172,.352]],.166,.173,0x9ea1a3,steel);
    rod(m,[.170,.366,-.172],[.170,.284,-.052],.0045,0x9ea1a3,steel,6);
    rod(m,[.172,.254,-.098],[.232,.256,-.098],.0095,0x1b1c1e,rubber,9);
    sweep(m,[[-.172,.322,-.215],[-.186,.290,-.170],[-.200,.262,-.112]],.0075,0x9ea1a3,steel,6,7);
    block(m,[-.206,.262,-.108],[.046,.012,.030],0,0x9ea1a3,steel)
  }
  // Swingarm: straight on the left, a high curve over the silencer on the right.
  const arm=0x232427;
  if(!level)both(s=>solid(m,s>0?[[-.12,.440],[-.50,.390],[-.757,.312],[-.72,.268],[-.12,.360]]:[[-.12,.450],[-.45,.465],[-.766,.305],[-.70,.268],[-.45,.385],[-.12,.360]],s*.106,s*.140,arm,metal));
  if(level)solid(m,[[-.12,.440],[-.28,.424],[-.40,.413],[-.50,.390],[-.60,.352],[-.715,.327],[-.757,.312],[-.757,.294],[-.720,.268],[-.60,.285],[-.50,.301],[-.36,.318],[-.24,.336],[-.12,.360]],.106,.140,arm,metal,{bevel:cut(.008)});
  if(level)solid(m,[[-.12,.450],[-.24,.460],[-.35,.456],[-.43,.465],[-.49,.458],[-.55,.420],[-.62,.366],[-.68,.336],[-.75,.324],[-.766,.305],[-.758,.276],[-.70,.268],[-.66,.285],[-.58,.318],[-.50,.365],[-.42,.385],[-.30,.378],[-.12,.360]],-.106,-.140,arm,metal,{bevel:cut(.008)});
  if(level>1){
    // Shallow pockets in the flat sides.
    for(const p of [[[-.320,.394],[-.335,.350],[-.390,.332],[-.470,.366],[-.460,.376]],[[-.470,.330],[-.520,.350],[-.606,.324],[-.590,.310],[-.480,.318]]])solid(m,p,.139,.1406,0x19191b,metal);
    solid(m,[[-.380,.440],[-.480,.436],[-.560,.386],[-.640,.336],[-.640,.326],[-.550,.366],[-.480,.412],[-.380,.420]],-.139,-.1406,0x19191b,metal)
  }
  both(s=>rod(m,[s*.118,rear.y,rear.z],[s*.147,rear.y,rear.z],.026,0x2a2b2e,metal,[5,8,12][level]));
  block(m,[0,.396,-.255],[.22,.062,.070],.1,arm,metal,cut(.01));
  if(level>1)rod(m,[-.154,rear.y,rear.z],[.152,rear.y,rear.z],.0125,0xa7aaac,steel,10);
  if(level){
    solid(m,[[-.29,.486],[-.50,.474],[-.70,.454],[-.775,.447],[-.758,.430],[-.60,.428],[-.29,.452]],.078,.112,0x232427,plastic);
    // Hugger over the rear tire.
    const arc=[],k=level>1?6:3;
    for(let i=0;i<=k;i++){const a=.55+.68*i/k;arc.push([-.062,-.04,.04,.062].map((d,j)=>{const q=j%3?.334:.318;return [d,rear.y+q*Math.sin(a),rear.z+q*Math.cos(a)]}))}
    shell(m,...net(arc),0x232427,plastic,{about:[0,rear.y,rear.z],crease:.5});
    block(m,[-.094,.420,-.690],[.040,.052,.094],-.1,0x2a2b2e,metal,level>1?.008:0);
    rod(m,[.030,.545,-.165],[.030,.480,-.360],.034,0x1b1c1e,shellPaint,level>1?12:6)
  }
  // Chain: two straight runs between the sprockets.
  const ribbon=(a,b,h=.011)=>block(m,[.09,(a[1]+b[1])/2,(a[0]+b[0])/2],[.011,h,Math.hypot(a[0]-b[0],a[1]-b[1])],-Math.atan2(b[1]-a[1],b[0]-a[0]),0x96948f,chain);
  if(level>1)shell(m,...net(Array.from({length:15},(_,i)=>{const a=1.49+3.62*i/14;return [.1075,.1195].map(q=>[.0957,rear.y+q*Math.sin(a),rear.z+q*Math.cos(a)])})),0x96948f,chain,{about:[-1,rear.y,rear.z]});
  ribbon([-.690,.4285],[-.060,.452]);ribbon([-.655,.203],[-.060,.382]);
  // Exhaust: two headers, a gold-brown pipe under the engine and a wide, short silencer.
  both(s=>sweep(m,[[s*.060,.545,.235],[s*.062,.440,.300],[s*.056,.300,.310],[s*.040,.204,.268],[s*.012,.176,.200]],.0195,pipe,steel,[3,5,10][level],[4,5,8][level]));
  rod(m,[0,.176,.262],[.004,.1597,.150],.0225,pipe,steel,[5,8,14][level],.0262,false);
  rod(m,[.004,.1595,.158],[0,.168,-.041],.0265,pipe,steel,[5,8,16][level],.0265,level<2);
  // The dark step between the two shells of the muffler, on the outside.
  if(level>1){
    const step=[[-.143,.178,.2085,-.0818,.0778,.0476],[-.186,.229,.2205,-.0845,.0815,.0478],[-.240,.2555,.2335,-.088,.085,.048],[-.297,.2835,.2525,-.0943,.0857,.0523]];
    const wall=(y,[,,c,x,a,b])=>x-a*(1-Math.min(1,Math.abs(y-c)/b)**4)**.25-.0030;
    shell(m,...net(step.map(p=>[-.0022,.0022].map(d=>[wall(p[1]+d,p),p[1]+d,p[0]]))),0x17181a,plastic,{about:[0,.23,-.22]})
  }
  if(level>1)for(const [x,y,z] of [[.004,.1595,.155],[0,.1678,-.036]])rod(m,[x,y,z],[x-.0002,y+.0003,z-.007],.0295,pipe,steel,14);
  if(level)rod(m,[-.002,.169,-.040],[-.040,.186,-.112],.0205,pipe,steel,level>1?12:8,.0205,false);
  const count=[6,8,16][level],box=(z,x,y,a,b,t=.27)=>Array.from({length:count},(_,i)=>{
    const u=(i+.5)*TAU/count,p=Math.cos(u),q=Math.sin(u),f=1/(p**4+q**4)**.25;return [x+a*p*f,y+b*q*f,z+b*q*f*t]});
  // It lies along the rising axis: a cone, a clamp, a flat-sided body with a step at the end.
  loft(m,[box(.052,-.102,.172,.022,.0245),box(-.100,-.080,.199,.070,.043),box(-.118,-.080,.2025,.076,.0475),box(-.240,-.088,.2335,.085,.048),box(-.318,-.096,.259,.086,.054),box(-.345,-.100,.272,.081,.053,.12),box(-.351,-.102,.281,.070,.043,.1),box(-.398,-.108,.300,.064,.038,0),box(-.412,-.110,.304,.050,.028,0)].filter((_,i)=>level>1||(level?i!==1&&i!==7:[0,2,4,8].includes(i))),0xaeaca7,metal,{crease:.6});
  if(level)loft(m,[box(-.405,-.110,.304,.043,.022,0),box(-.4155,-.111,.306,.040,.020,0)],0x1d1e20,plastic,{crease:.5});
  if(level>1)loft(m,[box(-.102,-.080,.2,.0765,.0480),box(-.122,-.081,.2045,.0800,.0510)],0x8f9294,steel,{crease:.5,caps:false})
}
function stand(m,level){
  // The side stand, folded back along the swingarm.
  const n=level?8:5;
  rod(m,[.140,.258,-.085],[.160,.258,-.085],.016,black,metal,n);
  rod(m,[.152,.258,-.085],[.158,.2475,-.352],.0100,black,metal,n,.0085);
  loft(m,[[.138,-.3546,-.3493],[.186,-.3667,-.3618]].map(([x,a,b])=>[[x,.2655,a+.009],[x,.2295,b+.009],[x,.2295,b],[x,.2655,a]]),black,metal)
}

function forks(m,level){
  const n=[5,8,16][level],cut=v=>level>1?v:0;
  handlebars(m,level);
  block(m,[0,.795,stem(.795)+.014],[.262,.040,.080],-.42,0x1f2023,metal,cut(.01));
  both(s=>{
    const x=s*.1035,at=y=>[x,y,fork(y)];
    // Bright tubes slide in thick dark legs.
    rod(m,at(.962),at(.590),.0205,0xd2d5d6,steel,n,.0205,false);
    rod(m,at(.610),at(.300),.0265,0x37373a,metal,n,.0285);
    // A round reflector in a black cup, over the end of the mudguard's leg.
    if(level){
      if(level>1)dial(m,[s*.133,.438,.688],[s,0,0],[[.029,-.024],[.029,0],[.0265,.001]],16,0x17181a,plastic);
      dial(m,[s*.133,.438,.688],[s,0,0],[[level>1?.0265:.029,.0008],[0,.0014]],level>1?16:6,0xc8702a,shellPaint)
    }
    rod(m,[s*.084,front.y,front.z],[s*.128,front.y,front.z],.027,0x232427,metal,n);
    if(level>1)rod(m,[s*.120,front.y,front.z],[s*.134,front.y,front.z],.013,0x9ea1a3,steel,10);
    block(m,[s*.090,.304,.562],[.050,.118,.052],-.20,0x202124,metal,cut(.012));
    if(level>1){
      block(m,[s*.098,.330,.620],[.022,.040,.090],-.1,0x202124,metal);
      sweep(m,[[s*.092,.362,.560],[s*.112,.430,.540],[s*.106,.520,.512],[s*.080,.660,.500]],.005,0x131415,rubber,8,5)
    }
  });
  // Mudguard: a wide painted crown in front of the fork with legs that reach
  // down beside the wheel, a narrow one between the fork legs behind it.
  const {panel,middle}=panels(m,level),fine=level>1?2:1;
  middle(level?guard:guard.map(r=>r.filter((_,i)=>i!==1)),lime,paint,[0,front.y,front.z],{along:fine,across:fine,crease:.8});
  middle([1.79,2.12,2.36,2.6,2.82,2.98].map((a,i)=>[[0,.315],[.045,.313],[.066-.002*i,.300],[.070-.002*i,.268+.004*i]].map(([x,r])=>[x,front.y+r*Math.sin(a),front.z+r*Math.cos(a)])),lime,paint,[0,front.y,front.z],{along:1,across:1,crease:.8});
  sheet(m,[[.800,.578,1],[.746,.563,1],[.690,.554,1],[.646,.548,1],[.628,.558,1],[.646,.527],[.657,.490],[.668,.460],[.676,.426],[.694,.409],[.716,.409],[.725,.430],[.726,.460],[.718,.512],[.757,.541]],leg,level,lime,paint,{step:.08,fold:.036,dark:.92});
  if(level>1)both(s=>{bolt(m,s,leg(.6775,.4915)+.0016,.4915,.6775,.0075)});
  if(level>1)sheet(m,[[.712,.578],[.700,.572],[.662,.569],[.647,.579],[.656,.587],[.679,.587]],(z,y)=>brow(z,y)+.0022,level,0x0c0d0c,plastic,{fold:0,round:0})
}
const guard=[
  [[0,.578,.862],[.016,.577,.860],[.029,.574,.854],[.036,.570,.846]],
  [[0,.597,.812],[.040,.594,.811],[.068,.584,.808],[.079,.570,.800]],
  [[0,.611,.752],[.050,.607,.752],[.086,.589,.750],[.101,.552,.746]],
  [[0,.617,.690],[.054,.612,.690],[.093,.592,.690],[.110,.543,.690]],
  [[0,.614,.640],[.054,.609,.640],[.094,.587,.642],[.1125,.537,.646]],
  [[0,.602,.604],[.050,.598,.606],[.088,.578,.612],[.105,.548,.628]]];
const brow=bend([[.712,.578,.0970],[.695,.5828,.0964],[.679,.587,.0954],[.656,.587,.0951],[.647,.579,.0979],[.662,.569,.1032],[.700,.572,.1006],[.680,.578,.0992],[.662,.578,.0994],[.668,.583,.0973],[.680,.571,.1021]]);
// The top of the leg goes up inside the crown.
const leg=bend([[.800,.578,.068],[.746,.563,.092],[.690,.554,.101],[.646,.548,.1035],[.628,.558,.097],[.757,.541,.100],[.718,.512,.106],[.726,.460,.098],[.729,.400,.092],[.714,.355,.090],[.697,.385,.104],[.672,.450,.112],[.657,.490,.114],[.644,.530,.114]]);
// One batch for all solid parts and one for the see-through screen.
const reach=new T.Sphere(new T.Vector3(0,.75,-.08),1.32);
export function machine(level=2){
  const m=new Shape();
  m.on(joints.body,()=>{bodywork(m,level);engine(m,level);mirrors(m,level);clocks(m,level)});
  m.on(joints.steer,()=>forks(m,level));
  m.on(joints.front,()=>wheel(m,front,level));
  m.on(joints.rear,()=>wheel(m,rear,level));
  m.on(joints.body,()=>stand(m,level));
  const g=m.build();g.boundingSphere=reach.clone();return g
}
export function glazing(level=2){
  const m=new Shape();
  m.on(joints.body,()=>screen(m,level));
  const g=m.build();g.boundingSphere=reach.clone();return g
}
