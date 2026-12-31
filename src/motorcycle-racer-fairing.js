// The painted front of the white sport motorcycle and its tank, seen from
// outside and from the seat: a split nose with an air slot between two slim
// lamps, closed wings, and a side that differs from left to right. Places are
// measured in side and front photos. A third value in a [z,y] outline marks a
// seam with the next panel. Axes and sizes: motorcycle-racer.js.
import {shell,net,whole,sheet,bend,both,block,sweep,dial,paint,plastic,shellPaint,metal,steel,lamp} from './motorcycle-shape.js';
import {vec,cross,unit,rgb} from './mesh.js';

// The decor is drawn on white alone, not on the slightly darker plain white.
export const white=0xf0f0f3,plain=0xe3e3e6,sky=0x3b8ad8,blue=0x2f6fc2,navy=0x13205a,red=0xe0362a,silver=0x9d9c95,matte=0x25262a,coal=0x141517,pads=0x2c2c2f;

// ---- Panels from rows of points. They face away from a point inside, and
// every twisted cell is cut along the diagonal that folds it less.
const fold=(p,[a,b,c,d])=>{const n=cross(vec(p[a],p[b]),vec(p[a],p[c])),q=cross(vec(p[a],p[c]),vec(p[a],p[d]));return (n[0]*q[0]+n[1]*q[1]+n[2]*q[2])/(Math.hypot(...n)*Math.hypot(...q)||1)};
export function skin(m,rows,color,id,about,{across=1,along=1,crease=1,uv,...more}={}){
  const [p,f]=net(rows,across,along);let out=0;
  for(const [a,b,c,d] of f){const n=cross(vec(p[a],p[c]),vec(p[b],p[d])),q=vec(about,p[a]);out+=n[0]*q[0]+n[1]*q[1]+n[2]*q[2]}
  const cut=f.map(([a,b,c,d])=>fold(p,[a,b,c,d])<fold(p,[b,c,d,a])-.001?[b,c,d,a]:[a,b,c,d]);
  const faces=out<0?cut.map(([a,b,c,d])=>[a,d,c,b]):cut;
  if(crease<1.05)return shell(m,p,faces,color,id,{crease,uv,...more});
  // Large round panels have no edges: one normal for each point.
  const normals=p.map(()=>[0,0,0]),dye=rgb(color),first=m.tile.length;
  for(const f of faces){
    const n=cross(vec(p[f[0]],p[f[2]]),vec(p[f[1]],p[f[3]]));
    for(const i of f)for(let k=0;k<3;k++)normals[i][k]+=n[k]
  }
  p.forEach((q,i)=>{const [u,v]=uv?uv(q,i):[q[2],q[1]];m.v(q,unit(normals[i]),dye,u,v,id)});
  for(const [a,b,c,d] of faces)m.idx.push(first+a,first+b,first+c,first+a,first+c,first+d)
}
const turned=(s,rows)=>rows.map(r=>r.map(([x,y,z])=>[s*x,y,z]));
// On both sides, where `color` may differ from left to right, or once across the middle.
export const pair=(m,rows,color,id,[x,y,z],more)=>both(s=>skin(m,turned(s,rows),typeof color==='function'?color(s):color,id,[s*x,y,z],more));
export const middle=(m,rows,color,id,about,more)=>skin(m,whole(rows),color,id,about,more);
// Every other row and column for a machine far away.
export const thin=(rows,level,cols=false)=>{
  const some=r=>r.filter((_,i)=>i%2===0||i===r.length-1);
  return level?rows:some(rows).map(r=>cols?some(r):r)
};

// ---- Nose: half of it, rows from the lamp up to the screen, columns from the
// air slot out to the edge beside the rider's hands.
const cowl=[
  [[.026,.727,.850],[.046,.727,.845],[.074,.742,.820],[.108,.769,.786],[.140,.780,.746],[.178,.781,.698],[.235,.809,.612],[.254,.820,.573]],
  [[.027,.735,.851],[.047,.734,.849],[.073,.753,.832],[.106,.784,.806],[.147,.812,.770],[.193,.817,.722],[.236,.836,.661],[.2565,.847,.587]],
  [[.034,.780,.833],[.053,.780,.829],[.086,.805,.806],[.126,.836,.772],[.170,.858,.733],[.213,.866,.688],[.246,.872,.640],[.2515,.876,.609]],
  [[.042,.830,.805],[.059,.830,.800],[.094,.858,.770],[.134,.888,.731],[.172,.906,.695],[.206,.912,.660],[.231,.916,.633],[.2375,.919,.616]],
  [[.050,.883,.773],[.063,.885,.767],[.093,.915,.728],[.124,.942,.690],[.152,.955,.658],[.180,.960,.630],[.200,.962,.608],[.2065,.962,.597]],
  [[.096,.938,.700],[.103,.945,.692],[.116,.961,.671],[.132,.975,.647],[.147,.985,.624],[.162,.990,.600],[.173,.993,.580],[.1775,.994,.568]],
  [[.098,.990,.638],[.105,.993,.630],[.117,.999,.615],[.131,1.005,.597],[.145,1.010,.579],[.158,1.013,.560],[.169,1.015,.542],[.1735,1.015,.530]],
  [[.101,1.030,.580],[.108,1.031,.572],[.120,1.033,.558],[.133,1.034,.542],[.146,1.034,.525],[.158,1.033,.508],[.168,1.031,.492],[.173,1.029,.480]],
  [[.110,1.034,.535],[.116,1.036,.527],[.127,1.040,.515],[.138,1.042,.502],[.149,1.042,.490],[.160,1.041,.479],[.170,1.038,.470],[.176,1.034,.464]]];
// How wide that edge is folded in at each row.
const tuck=[.022,.022,.020,.018,.016,.012,.007,.005,.004];
// The gray chin under the slot runs out to both lamps and carries the wings.
const chin=[
  [[0,.772,.836],[.018,.772,.836],[.029,.772,.840]],
  [[0,.748,.845],[.018,.748,.845],[.031,.745,.850]],
  [[0,.727,.855],[.030,.727,.854],[.060,.728,.836]],
  [[0,.714,.866],[.044,.712,.862],[.090,.713,.818]],
  [[0,.703,.870],[.036,.702,.867],[.090,.692,.822]],
  [[0,.696,.860],[.036,.695,.856],[.086,.680,.810]]];
const walls=[[[.050,.884,.770],[.047,.868,.726]],[[.042,.830,.803],[.040,.822,.758]],[[.033,.780,.826],[.033,.776,.786]],[[.027,.766,.830],[.027,.764,.795]]];
const tray=[
  [[0,.880,.712],[.050,.882,.710],[.105,.885,.732],[.150,.880,.716],[.200,.862,.685]],
  [[0,.766,.786],[.030,.766,.786],[.088,.775,.758],[.148,.790,.692],[.185,.795,.640]],
  [[0,.700,.800],[.050,.700,.800],[.092,.692,.764],[.140,.690,.690],[.175,.700,.640]]];
// ---- The side. Both halves lean on one crest that runs back from the wing.
const crest=[[.548,.729],[.500,.731],[.428,.728],[.399,.721],[.203,.681],[.100,.661],[.047,.653],[-.020,.649],[-.047,.6485]];
const foot=[[.526,.608],[.538,.634],[.490,.638],[.425,.647],[.388,.646],[.328,.659],[.213,.649],[.162,.629],[.047,.622],[-.030,.642]];
const crestX=[.236,.243,.250,.250,.243,.234,.226,.212,.207];
const mark=(line,xs)=>line.map(([z,y],i)=>[z,y,xs[i]]),soft=(marks,by=.001)=>marks.map(p=>[...p,by]);
const above=bend([[.721,.722,.140],[.694,.769,.172],[.654,.785,.205],[.573,.813,.244],[.530,.796,.243],[.473,.759,.247],[.423,.757,.246],[.276,.717,.240],[.185,.697,.235],[.046,.686,.220],[-.059,.659,.204],
  [.685,.722,.172],[.620,.726,.205],...mark(crest,crestX)]);
const between=bend([[.620,.7085,.214],[.572,.657,.221],...mark(crest,crestX),...mark(foot,[.226,.230,.235,.240,.241,.241,.234,.226,.216,.208]),
  ...soft([[.450,.690,.242],[.300,.680,.240],[.350,.690,.242],[.120,.645,.225]])]);
const below=bend([...mark(foot.slice(0,7),[.226,.230,.235,.240,.241,.241,.234]),[.578,.580,.232],[.492,.530,.227],[.400,.476,.213],[.382,.471,.212],[.339,.498,.223],[.278,.536,.238],[.264,.556,.240],[.323,.583,.248],[.366,.626,.245],
  ...soft([[.500,.595,.242],[.420,.605,.246],[.400,.540,.233],[.460,.560,.238]])]);
const seamed=line=>line.map(([z,y])=>[z,y,1]);
const shoulder=[[.721,.722],[.694,.769],[.654,.785],[.573,.813],[.530,.796],[.473,.759],[.423,.757],[.276,.717],[.185,.697],[.046,.686],[-.045,.664],[-.059,.659],[-.057,.652],...seamed(crest).reverse(),[.620,.726],[.685,.722]];
const band=[[.620,.7085],...seamed(crest),[-.030,.642],[.047,.622],[.162,.629],[.213,.649],...seamed(foot.slice(1,6)).reverse()];
const tooth=[...seamed(foot.slice(0,6)),[.366,.626],[.323,.583],[.264,.556],[.268,.545],[.278,.536],[.339,.498],[.372,.474],[.382,.471],[.400,.476],[.492,.530],[.578,.580]];
// On the right that panel reaches farther back. Its three gills are paint.
const gilled=[...seamed(foot.slice(0,6)),[.268,.650],[.2975,.621],[.3165,.584],[.286,.556],[.280,.545],[.284,.535],[.339,.498],[.372,.474],[.382,.471],[.400,.476],[.492,.530],[.578,.580]];
// Wings, a closed loop from the chin out to the tip, down and back to the side:
// outer front, outer rear, inner rear and inner front edge.
const wing=[
  [[.048,.697,.859],[.080,.713,.800],[.080,.701,.798],[.052,.684,.852]],
  [[.130,.702,.846],[.142,.721,.722],[.143,.707,.722],[.134,.684,.838]],
  [[.205,.688,.817],[.205,.7065,.645],[.201,.692,.647],[.200,.660,.808]],
  [[.286,.661,.793],[.284,.650,.684],[.269,.640,.683],[.258,.629,.788]],
  [[.295,.648,.789],[.288,.640,.679],[.274,.631,.679],[.270,.614,.785]],
  [[.290,.612,.782],[.277,.612,.638],[.265,.608,.640],[.270,.597,.776]],
  [[.275,.571,.728],[.265,.585,.598],[.252,.590,.604],[.263,.571,.723]],
  [[.263,.547,.668],[.241,.571,.562],[.252,.590,.604],[.256,.557,.690]]];
// The floor of that loop, lined in color, its white underside, and the edge
// around the rear mouth down to the side.
const sill=[[[.256,.557,.690],[.252,.590,.604]],[[.188,.598,.652],[.225,.613,.527]]];
const sole=[[[.256,.557,.690],[.263,.547,.668],[.241,.571,.562]],[[.200,.592,.652],[.205,.576,.646],[.232,.580,.565]]];
const lip=[[[.252,.590,.604],[.265,.585,.598],[.241,.571,.562]],[[.230,.612,.527],[.2365,.6085,.530],[.2345,.583,.553]]];
const wall=[
  [[.143,.716,.716],[.172,.715,.684],[.197,.711,.646],[.2125,.712,.6215],[.2040,.716,.590]],
  [[.150,.650,.705],[.176,.653,.682],[.202,.658,.636],[.2205,.658,.5735],[.2090,.658,.543]],
  [[.158,.624,.684],[.184,.626,.660],[.208,.631,.615],[.2250,.634,.5410],[.2130,.634,.512]],
  [[.168,.596,.660],[.192,.598,.634],[.213,.602,.592],[.2270,.6085,.527],[.2150,.598,.497]]];
const ledge=[[[.142,.7215,.721],[.142,.7215,.721]],[[.172,.722,.685],[.186,.712,.677]],[[.191,.724,.650],[.2055,.7065,.645]],[[.205,.726,.620],[.215,.709,.620]],[[.222,.7275,.582],[.226,.720,.578]],[[.236,.729,.548],[.236,.729,.548]]];
// Lens, inner end first, from its upper to its lower edge.
const lens=[
  [[.061,.742,.822],[.062,.727,.818],[.068,.710,.806]],
  [[.088,.757,.800],[.088,.733,.802],[.090,.709,.788]],
  [[.119,.776,.768],[.115,.744,.776],[.116,.714,.758]],
  [[.148,.775,.734],[.144,.748,.744],[.140,.721,.726]],
  [[.173,.771,.696],[.168,.757,.702],[.160,.738,.704]]];
// The dark wedge between the side panel and the rider's hands.
const wedge=[
  [[.218,.800,.604],[.214,.818,.592],[.200,.832,.560],[.150,.846,.540]],
  [[.243,.797,.530],[.226,.818,.515],[.194,.834,.500],[.143,.846,.478]],
  [[.247,.760,.473],[.226,.793,.462],[.188,.822,.448],[.143,.846,.430]],
  [[.246,.758,.423],[.223,.786,.412],[.186,.816,.402],[.146,.842,.390]],
  [[.2435,.738,.350],[.222,.761,.347],[.196,.786,.345],[.169,.806,.342]],
  [[.240,.718,.276],[.230,.721,.271],[.220,.725,.266],[.207,.731,.263]],
  [[.238,.706,.232],[.234,.705,.231],[.230,.704,.230],[.222,.702,.230]]];

export function fairing(m,level=2){
  const fine=level>1?2:1;
  // Broad faces, a brow over the lamps, and narrow edges at slot and hands.
  const front=level?cowl:thin(cowl,0,true),cut=(a,b,c,d)=>front.slice(a,b).map(r=>r.slice(c,d)),last=front[0].length;
  if(level){
    pair(m,cut(1,9,1,last-1),white,paint,[0,.86,.45],{across:fine,crease:1.1});
    pair(m,cut(0,2,1,last-1),white,paint,[0,.90,.45],{across:fine,crease:.9});
    pair(m,cut(0,9,0,2),white,paint,[.07,.82,.60],{crease:.8});
    pair(m,cut(0,9,last-2,last),white,paint,[0,.90,.60],{crease:.8})
  }else pair(m,front,white,paint,[0,.86,.45],{crease:.7});
  // Its dark inside, seen through the screen. The white edge beside the hands
  // is folded in before the dark begins.
  if(level){
    const lip=cowl.map((r,j)=>{const [x,y,z]=r[7],b=tuck[j];return [[x,y,z],[x-b*.55,y+.0012,z-.0015],[x-b,y-.004,z]]}),fold=level>1;
    if(fold){
      pair(m,lip,plain,paint,[0,.60,.75],{crease:.7});
      // Its last end under the screen is white on both sides.
      pair(m,cowl.slice(7).map(r=>[7,6,4].map(i=>[r[i][0]-.003,r[i][1]-.002,r[i][2]-.002])),plain,paint,[.5,1.2,1.2],{crease:.7})
    }
    pair(m,cowl.map((r,j)=>[...(fold?[0,2,5]:[0,4,7]).map(i=>[r[i][0]-.005,r[i][1]-.004,r[i][2]-(i<7&&j<8?j<2?.026:.012:0)]),...(fold?[lip[j][2]]:[])]),coal,plastic,[.5,1.2,1.2])
  }
  // A black tray behind nose and lamps, for eyes that look in from the seat.
  if(level)middle(m,level>1?tray:[tray[0],tray[2]].map(r=>[0,2,4].map(i=>[r[i][0]*.93,r[i][1],r[i][2]-r[i][0]*.1])),coal,plastic,[0,.70,1.0]);
  middle(m,thin(chin,level),silver,shellPaint,[0,.74,.70],{across:fine,along:1,crease:.8});
  // The air slot: gray cheeks, a dark floor and two slats across it.
  pair(m,walls,silver,shellPaint,[.2,.80,.70],{crease:.5});
  middle(m,[[[0,.874,.722],[.047,.872,.722]],[[0,.764,.795],[.029,.764,.795]]],0x08090a,plastic,[0,.80,.6]);
  if(level)for(const [y,z,w] of [[.846,.765,.044],[.806,.790,.037]])middle(m,[[[0,y+.006,z-.030],[w,y+.006,z-.030]],[[0,y,z+.016],[w,y+.002,z+.010]],[[0,y-.007,z+.014],[w,y-.005,z+.008]],[[0,y-.004,z-.030],[w,y-.004,z-.030]]],0x1a1b1e,plastic,[0,y,z-.02],{crease:.5});
  // Lamps set back in black, and dark plates that close the nose behind them.
  pair(m,lens.map(r=>r.map(([x,y,z],j)=>[x,y+[.010,0,-.012][j],z-[.030,.014,.012][j]])),0x0b0c0e,plastic,[.08,.74,.60]);
  pair(m,lens,0xdfe5ea,lamp,[.08,.74,.60],{across:1,along:1,crease:2});
  // Side panels.
  sheet(m,shoulder,above,level,white,paint,{fold:.016,step:.10});
  sheet(m,band,between,level,white,paint,{fold:.018,step:.08});
  sheet(m,tooth,below,level,white,paint,{only:1,fold:.022,step:.085});
  sheet(m,gilled,below,level,white,paint,{only:-1,fold:.022,step:.085});
  pair(m,ledge,white,paint,[.10,.60,.60],{crease:.7});
  // The wings are white outside and within. Their floor and the side seen
  // through them are light blue on the left and red on the right.
  const part=(a,b,rows=wing)=>rows.filter(r=>r[a]&&r[b]).map(r=>[r[a],r[b]]),lined=s=>s>0?blue:red,mid=[.215,.625,.70];
  const loop=level?wing:wing.filter((_,i)=>i!==1&&i!==5);
  pair(m,part(0,1,loop),white,paint,mid,{crease:.6});
  pair(m,part(3,2,loop.filter((_,i)=>i||level)),white,shellPaint,[.40,.80,.70],{crease:.6});
  pair(m,part(3,0,loop),white,paint,[.215,.62,.45],{crease:.6});
  pair(m,lip,white,paint,[.10,.52,.66],{crease:.6});
  if(level){
    pair(m,part(2,1,loop.slice(0,-1)),white,paint,[.215,.62,.95],{crease:.6});
    pair(m,sill,lined,shellPaint,[.23,.40,.64]);
    pair(m,sole,white,shellPaint,[.23,.90,.60],{crease:.7})
  }
  // Its last points tuck in behind the side panel.
  pair(m,level>1?wall:wall.map(r=>r.filter((_,i)=>i!==3)),lined,shellPaint,[.05,.63,.60],{crease:1});
  // A white edge runs along that wedge.
  const dark=level<2?wedge:wedge.map(([a,b,...r])=>[b.map((v,i)=>a[i]+(v-a[i])*.42),b,...r]);
  pair(m,thin(dark,level),matte,plastic,[.05,.60,.30],{across:1,along:fine});
  if(level>1)pair(m,thin(wedge.map(([[x,y,z]],j)=>[[x+.001,y-.005,z],dark[j][0]]),level),white,paint,[.05,.60,.30],{along:fine});
  // Inside of the nose, seen past the forks and through the screen.
  const floor=[[[0,.686,.852],[.092,.688,.808],[.128,.694,.772]],[[0,.700,.70],[.10,.698,.70],[.146,.696,.694]],[[0,.720,.50],[.12,.715,.50],[.200,.704,.50]]];
  for(const y of level?[.95,.40]:[.95])middle(m,floor,coal,plastic,[0,y,.65])
}

// ---- Tank, left half, rows from front to back. Columns: the ridge, the edge of
// the raised middle, the foot of that step, the line where the shoulder breaks
// down to the side, the side, and the edge with the dark pad. From above it is
// broadest ahead of the rider's knees and narrow at the seat.
const bulk=[
  [[0,.944,.366],[.045,.940,.366],[.045,.940,.366],[.071,.924,.360],[.089,.900,.354],[.101,.866,.346]],
  [[0,.957,.342],[.052,.954,.342],[.052,.954,.342],[.081,.945,.332],[.104,.938,.326],[.1185,.930,.318]],
  [[0,.985,.272],[.062,.982,.272],[.064,.979,.272],[.096,.973,.271],[.118,.965,.269],[.131,.957,.266]],
  [[0,1.002,.212],[.070,.999,.212],[.077,.994,.212],[.118,.986,.210],[.140,.979,.207],[.154,.970,.206]],
  [[0,1.0105,.165],[.075,1.008,.165],[.083,1.000,.165],[.145,.983,.163],[.181,.963,.162],[.193,.944,.160]],
  [[0,1.0165,.115],[.075,1.014,.115],[.082,1.006,.115],[.163,.982,.114],[.2045,.940,.115],[.2115,.891,.115]],
  [[0,1.0205,.062],[.069,1.018,.062],[.076,1.010,.062],[.150,.988,.063],[.183,.945,.064],[.189,.855,.065]],
  [[0,1.0205,.002],[.058,1.0175,.002],[.064,1.0105,.002],[.120,.991,.002],[.151,.951,.001],[.159,.832,0]],
  [[0,1.000,-.055],[.047,.997,-.055],[.0500,.994,-.055],[.086,.976,-.055],[.121,.924,-.055],[.137,.817,-.055]],
  [[0,.961,-.108],[.037,.959,-.108],[.044,.955,-.108],[.064,.945,-.108],[.095,.908,-.106],[.116,.806,-.100]],
  [[0,.914,-.155],[.030,.912,-.155],[.044,.907,-.155],[.060,.896,-.153],[.084,.866,-.145],[.107,.799,-.128]],
  [[0,.843,-.190],[.026,.841,-.189],[.042,.837,-.186],[.058,.828,-.177],[.080,.814,-.160],[.103,.797,-.138]]];
const pad=[
  [[.100,.880,.342],[.122,.868,.338],[.140,.855,.334]],
  [[.1185,.931,.317],[.150,.885,.308],[.166,.838,.300]],
  [[.132,.958,.266],[.178,.885,.264],[.196,.808,.262]],
  [[.156,.971,.206],[.212,.880,.205],[.214,.768,.207]],
  [[.195,.944,.160],[.220,.865,.160],[.212,.771,.160]],
  [[.212,.892,.115],[.207,.840,.115],[.196,.775,.112]],
  [[.190,.856,.065],[.189,.822,.065],[.182,.776,.062]],
  [[.160,.833,0],[.164,.808,0],[.163,.778,0]],
  [[.138,.818,-.055],[.145,.795,-.055],[.145,.766,-.055]],
  [[.117,.807,-.100],[.127,.783,-.106],[.131,.750,-.110]],
  [[.104,.798,-.138],[.118,.768,-.150],[.127,.728,-.168]],
  [[.122,.772,-.200],[.133,.740,-.205],[.138,.702,-.205]],
  [[.138,.766,-.300],[.139,.752,-.305],[.139,.735,-.305]]];
// The white panel below the pad: its upper edge, a crease that rises from the
// front and turns back below that edge, and the lower edge with the vent.
const hip=[
  [[.2125,.766,.224],[.2130,.757,.215],[.2120,.750,.205]],
  [[.2075,.775,.150],[.2125,.745,.148],[.2115,.706,.145]],
  [[.1940,.782,.092],[.2060,.730,.083],[.1990,.691,.080]],
  [[.1790,.786,.040],[.1890,.739,.030],[.1770,.704,.025]],
  [[.1630,.786,-.010],[.1750,.757,-.015],[.1620,.703,-.018]],
  [[.1470,.774,-.060],[.1590,.750,-.055],[.1560,.686,-.062]],
  [[.1340,.756,-.113],[.1480,.733,-.105],[.1520,.662,-.088]],
  [[.1300,.738,-.165],[.1450,.715,-.150],[.1490,.688,-.140]],
  [[.1390,.709,-.187],[.1420,.706,-.186],[.1440,.703,-.183]]];
// The cover ahead of the filler cap, half of it: rows from its inner to its outer edge.
const cover=[
  [[0,1.0088,.1760],[0,.9950,.2393],[0,.9733,.3027],[0,.9440,.3660]],
  [[.0290,1.0081,.1740],[.0343,.9938,.2380],[.0397,.9715,.3020],[.0450,.9400,.3660]],
  [[.0490,1.0097,.1590],[.0587,.9960,.2253],[.0683,.9709,.2917],[.0780,.9260,.3580]],
  [[.0550,1.0110,.1480],[.0697,.9990,.2123],[.0843,.9733,.2767],[.0990,.9210,.3410]],
  [[.0600,1.0125,.1340],[.0795,.9969,.1953],[.0990,.9773,.2567],[.1185,.9300,.3180]],
  [[.0670,1.0149,.1080],[.0887,.9991,.1600],[.1103,.9872,.2120],[.1320,.9570,.2640]],
  [[.0760,1.0131,.0880],[.1017,.9991,.1267],[.1273,.9877,.1653],[.1530,.9700,.2040]],
  [[.0870,1.0066,.0770],[.1000,1.0026,.0853],[.1130,.9984,.0937],[.1260,.9940,.1020]]];
const round=[...cover.map(r=>r[0]),...cover.at(-1).slice(1,3),...cover.map(r=>r[3]).reverse()];
// Its outline from above, open across the middle, for the paint.
export const seam=[[-.1,round[0][2]],...round.map(([x,,z])=>[x,z]),[-.1,round.at(-1)[2]]];
export function tank(m,level=2){
  const fine=level>1?2:1;
  // From a few steps away nobody sees the step beside the ridge.
  const less=(rows,...gone)=>level>1?rows:thin(rows,level).map(r=>r.filter((_,i)=>!gone.includes(i)));
  middle(m,less(level?bulk:bulk.slice(1),2),white,paint,[0,.82,.06],{across:level>1?[1,2,1,1,1,1,1,1,2,1]:1,along:fine,crease:.58});
  // Its front edge, folded down before the steering head.
  if(level)middle(m,[bulk[0],bulk[0].map(([x,y,z])=>[x*.97,y-.022,z-.010])],white,paint,[0,.92,.20],{crease:.8});
  pair(m,less(pad,1),pads,plastic,[.05,.80,.08],{across:1,along:fine,crease:.9});
  // From far away the white panel below the pad is four plain faces.
  if(!level)return pair(m,[hip[0],hip[2],hip[5],hip[7]].map(([a,,b])=>[a,b]),white,paint,[.05,.74,.05],{crease:.9});
  pair(m,level>1?hip.map(r=>[...r,[r[2][0]-.016,r[2][1]+.002,r[2][2]]]):hip,white,paint,[.10,.74,.03],{crease:.42});
  // Slatted vent under that panel.
  if(level>1)both(s=>{for(let i=0;i<4;i++){const z=.066-.034*i,y=.7015-.004*i;sweep(m,[[.013,.004],[-.004,-.010],[-.018,-.022]].map(([a,b])=>[s*(.158+.25*z),y+a,z+b]),.0042,0x2a2b2e,plastic,1,4)}});
  const cap=[0,1.0190,.085],lean=[0,1,.06];
  if(level<3)dial(m,cap,lean,level>1?[[.055,-.004],[.054,.0045],[.044,.0050],[0,.0050]]:[[.055,-.004],[.050,.0050],[0,.0050]],level>1?18:8,0x17181a,metal);
  else{
    // The rider sees its two rings and the flap over the lock.
    dial(m,cap,lean,[[.0550,-.004],[.0550,.0035],[.0510,.0052],[.0470,.0050],[.0452,.0028],[.0430,.0052],[0,.0056]],24,0x1b1c1e,metal);
    block(m,[0,1.0250,.080],[.028,.0040,.030],.06,0x232427,metal,.0012);
    block(m,[0,1.0265,.061],[.044,.0036,.0050],.06,0x232427,metal,.0010)
  }
  if(level<2)return;
  // The cover stands 4 mm proud of the tank and is held by a screw on each side.
  const proud=([x,y,z],h=1)=>[x*(1+.022*h),y+.0042*h,z+(z>.33?.003*h:0)];
  middle(m,[0,1,2,3].map(t=>cover.map(r=>proud(r[t]))),white,paint,[0,.80,.20],{across:level>2?2:1,along:level>2?2:1,crease:1.2});
  for(const s of [1,-1])shell(m,[1,-.4].flatMap(h=>round.map(p=>{const [x,y,z]=proud(p,h);return [s*x,y,z]})),round.slice(1).map((_,i)=>{const q=[i,i+1,i+1+round.length,i+round.length];return s>0?q:q.reverse()}),plain,paint,{crease:.7});
  both(s=>{const at=[s*.1120,1.0060,.112],axis=[s*.30,.95,.12];if(level>2)dial(m,at,axis,[[.0095,.0006],[.0064,-.0006]],8,0x8f9196,steel);dial(m,at,axis,[[.0058,-.001],[.0054,.0014],[0,.0016]],6,0xc3c5c8,steel)})
}
