// The big twin of the chrome cruiser with everything round it: covers, pipes,
// frame and floorboards. Two cylinders lean 22.5 degrees to the front and back.
import {rod,net,plastic,rubber,shellPaint,fins,metal} from './motorcycle-shape.js';
import {turned,bolt,capsule,loftRings,rounder,solid,pillow,block,shell,sweep,both,unit,TAU,
  chrome,polished,brushed,frame} from './motorcycle-cruiser-kit.js';

const satin=0xc6cacb;
// Place in the frame of one cylinder: across the bike, away from the other
// cylinder and up along its own axis from the crank.
const crank=[.26,.074],c=Math.cos(Math.PI/8),s_=Math.sin(Math.PI/8);
const at=(k,x,u,d)=>[x,crank[0]-u*s_+d*c,crank[1]+k*(u*c+d*s_)];
const eight=(x0,x1,u0,u1,i,q)=>{const x=(x0+x1)/2,u=(u0+u1)/2,w=(x1-x0)/2-i,h=(u1-u0)/2-i;return [[w-q,h],[w,h-q],[w,q-h],[w-q,-h],[q-w,-h],[-w,q-h],[-w,h-q],[q-w,h]].map(([a,b])=>[x+a,u+b])};
// How far the fins reach away from the other cylinder and toward it.
const reach=[[.150,.050,-.056],[.172,.062,-.061],[.190,.086,-.063],[.212,.097,-.064],[.369,.109,-.076]];
const fin=d=>{const i=Math.max(1,reach.findIndex(r=>r[0]>=d)),[a,b]=[reach[i-1],reach[i]],t=(d-a[0])/(b[0]-a[0]);return [a[2]+(b[2]-a[2])*t,a[1]+(b[1]-a[1])*t]};
function cylinder(m,k,level){
  const many=[5,8,14][level],ring=(d,inset)=>{const [a,b]=fin(d);return eight(-.082,.082,a,b,inset,.022).map(([x,u])=>at(k,x,u,d))};
  // A black core. The edges of its fins are cut bright on both sides of the
  // machine and stay black at the front and the back.
  loftRings(m,(level>1?[[.150,.009],[.190,.007],[.367,.007],[.371,.020],[.404,.020]]:[[.150,.006],[.390,.006]]).map(r=>ring(...r)),0x0e0e10,plastic,.5);
  for(let i=0;i<many;i++){
    const d=.176+i*(.183/(many-1)),t=[.0062,.0040,.0021][level],a=ring(d-t,0),b=ring(d+t,0),edge=j=>[j,(j+1)%8,8+(j+1)%8,8+j],about=at(k,0,.01,d);
    shell(m,[...a,...b],(level>1?[0,1,2,4,5,6]:[1,5]).map(edge),level?satin:0x8d9092,chrome,{crease:1,about});
    if(level>1)shell(m,[...a,...b],[3,7].map(edge),0x26272a,plastic,{about})
  }
  // Two chrome boxes on each head, a dark gap between them.
  for(const [u0,u1,w,top] of [[-.093,.010,.086,.431],[.024,.117,.091,.433]]){
    // Their sides lean inward, so that they mirror the sky.
    const box=(d,i)=>(level>1?eight(-w,w,u0,u1,i,.012):[[i-w,u0+i],[w-i,u0+i],[w-i,u1-i],[i-w,u1-i]]).map(([x,u])=>at(k,x,u,d));
    loftRings(m,level>1?[box(.364,0),box(.390,.0030),box(.391,.0075),box(top-.009,.0130),box(top,.023)]:level?[box(.364,0),box(top-.014,.008),box(top,.020)]:[box(.364,0),box(top,.012)],polished,chrome,.95,1);
    if(level>1&&u0>0)for(const s of [1,-1])bolt(m,at(k,s*(w-.0001),.071,.379),[s,0,0],.0070,6,0xa9adb0,chrome)
  }
}
// Outline of the chrome cover of the primary drive on the left.
const primary=[[.170,.262],[.166,.302],[.140,.337],[.084,.3565],[.030,.366],[-.040,.383],[-.100,.400],[-.140,.428],[-.178,.459],[-.212,.4705],[-.270,.460],[-.326,.449],[-.350,.420],[-.358,.360],[-.361,.270],[-.342,.212],[-.300,.182],[-.240,.176],[-.100,.177],[.060,.177],[.118,.184],[.152,.210]];
const soft=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t)};
function covers(m,level){
  const n=[6,10,18][level];
  // A flange with bolts, then the wall and the face.
  pillow(m,rounder(m,primary),.120,level>1?[[0,.166],[.003,.170],[.011,.170],[.015,.179],[.023,.199],[.034,.2055]]:[[.004,.170],[0,0],[.022,.2025]],polished,chrome,.16);
  if(level>1)pillow(m,[[.095,.298],[.045,.3145],[-.060,.3355],[-.128,.3505],[-.143,.335],[-.149,.290],[-.142,.250],[-.100,.2425],[.012,.239],[.060,.236],[.100,.250]],.2020,[[.007,.2150]],polished,chrome,.16);
  // The drum of the clutch, and a low bulge over the front pulley.
  turned(m,[.200,.314,-.250],[1,0,0],[[.1180,-.012],[.1070,.007],[.0985,.0360],[.0930,.0450]],n,polished,chrome);
  if(level>1)loftRings(m,[[1.04,-.003],[.90,.0045],[.62,.0070]].map(([k,h])=>Array.from({length:14},(_,i)=>{const a=i*TAU/14,y=Math.sin(a)*.036*k;return [.2175+h-.16*y,.274+y,.0705+Math.cos(a)*.050*k+y*.3]})),polished,chrome,1.2,1);
  // Black clutch cover in a chrome ring.
  turned(m,[.225,.314,-.250],[1,0,0],[[.0935,.0180],[.0900,.0490],[.0860,.0530],[.0800,.0530],[.0795,.0500]],n,polished,chrome);
  turned(m,[.225,.314,-.250],[1,0,0],[[.0798,.048],[.0770,.0560],[.0730,.0575],[0,.0585]],n,0x0e0f11,shellPaint);
  if(level>1){
    for(let i=0;i<5;i++){const a=i*TAU/5+Math.PI/2;bolt(m,[.2832,.314+.067*Math.sin(a),-.250+.067*Math.cos(a)],[1,0,0],.0045,6,0xe3e6e8,chrome)}
    for(const [z,y] of [[.128,.352],[.018,.379],[-.120,.417],[-.200,.475],[-.322,.458]])turned(m,[.160,y,z],[1,0,0],[[.0095,0],[.0085,.022],[0,.023]],6,polished,chrome)
  }
  // Crankcase, gearbox and what fills the middle.
  block(m,[0,.305,.075],[.225,.215,.215],0,0x202123,metal);
  block(m,[-.005,.330,-.150],[.250,.200,.300],0,0x1d1e20,metal);
  if(level>1)for(let i=0;i<4;i++)block(m,[-.131,.292+.031*i,-.105],[.012,.011,.150],0,0x2b2c2f,metal);
  block(m,[0,.520,.074],[.120,.250,.105],0,0x0e0f10,plastic);
  if(level)block(m,[.020,.250,.215],[.170,.150,.110],.15,0x131416,plastic);
  // Coils between the cylinders on the left.
  block(m,[.100,.588,.078],[.034,.066,.098],0,0x202124,plastic);
  if(level>1){
    shell(m,Array.from({length:20},(_,i)=>[.1176,.563+.0105*(i>>2)+(i%4>1?.0045:0),.078+(i%4===0||i%4===3?-.044:.044)]),Array.from({length:5},(_,i)=>[0,1,2,3].map(j=>4*i+j)),0x3a3c40,plastic,{about:[0,.588,.078]});
    turned(m,[.060,.368,.238],[1,0,0],[[.042,0],[.041,.046],[.034,.051],[0,.052]],12,0x141517,plastic);
    solid(m,capsule([.082,.3720],.039,.0095,0),.1125,.1165,0xd5d6d6,chrome,{lean:.2})
  }
  // Right side: chrome cover with the round one on it, lifter blocks, pushrods.
  solid(m,[[.012,.268],[.001,.315],[.014,.370],[.040,.393],[.078,.404],[.118,.394],[.149,.367],[.162,.330],[.146,.278],[.112,.247],[.050,.244]],-.108,-.148,polished,chrome,{bevel:.009});
  turned(m,[-.146,.332,.0815],[-1,0,0],[[.0680,0],[.0650,.015],[.0595,.021],[.0590,.036],[.0530,.0425],[0,.0445]],n,polished,chrome);
  if(level>1){
    // A plain black wedge where the maker's badge sits, two screws.
    solid(m,[[.0600,.332],[.0680,.3500],[.0900,.3570],[.1400,.3570],[.1330,.3390],[.1190,.3130],[.0980,.3080],[.0740,.3110]],-.1800,-.1940,0x101113,shellPaint,{bevel:.0025});
    for(const y of [.3685,.2955])bolt(m,[-.1908,y,.0815],[-1,0,0],.0060,6,0x8d9194,chrome);
    for(let i=0;i<6;i++){const a=i*TAU/6+.3;bolt(m,[-.1492,.332+.0745*Math.sin(a),.0790+.0735*Math.cos(a)],[-1,0,0],.0062,6,0x8d9194,chrome)}
    // Low chrome box between the two mufflers.
    solid(m,[[-.275,.272],[-.262,.306],[-.246,.314],[-.155,.315],[-.142,.300],[-.136,.275],[-.150,.258],[-.262,.258]],-.120,-.168,polished,chrome,{bevel:.012})
  }
  for(const k of [1,-1]){
    if(level)block(m,[-.134,k>0?.409:.410,k>0?.127:.041],[.050,.026,.060],k>0?-.28:.30,polished,chrome);
    rod(m,k>0?[-.146,.408,.141]:[-.146,.408,.024],k>0?[-.118,.600,.222]:[-.118,.565,-.056],.0110,polished,chrome,[3,5,7][level],.0110,false)
  }
  // Air cleaner: a black body, the chrome shield on it and a round insert. Its
  // front stands out farther than its back, so it shows its face to the rear.
  const from=m.tile.length;
  pillow(m,rounder(m,[[-.069,.560],[-.060,.588],[-.036,.622],[-.007,.640],[.066,.653],[.153,.652],[.246,.639],[.233,.600],[.204,.538],[.170,.462],[.146,.450],[.102,.447],[.026,.452],[-.004,.480],[-.025,.509],[-.055,.535]]),-.100,[[0,-.211],[.008,-.218]],0x1a1b1d,plastic);
  const shield=[[-.0535,.558],[-.0480,.580],[-.0300,.609],[0,.6265],[.066,.6390],[.140,.6385],[.226,.6295],[.2130,.6000],[.1770,.5380],[.1500,.4930],[.1160,.4860],[.066,.4885],[.022,.5000],[-.022,.5210],[-.0450,.5390]];
  pillow(m,rounder(m,shield),-.205,level>1?[[0,-.2400],[.0015,-.2470],[.0060,-.2510]]:[[0,-.2400],[0,0],[.0040,-.2505]],polished,chrome,.24);
  const badge=[-.2520,.5615,.0855],to=[-1,.235,0];
  turned(m,badge,to,[[.0600,-.010],[.0590,.0045],[.0550,.0065],[.0515,.0040]],n,polished,chrome);
  turned(m,badge,to,[[.0520,.0030],[.0495,.0045],[0,.0052]],n,0x141517,shellPaint);
  if(level>1){
    turned(m,badge,to,[[.0085,.004],[.0080,.0072],[0,.0076]],8,satin,chrome);
    // The mesh of the intake looks forward.
    shell(m,[[-.146,.619,.2495],[-.206,.619,.2495],[-.206,.512,.2070],[-.146,.512,.2070]],[[0,1,2,3]],0x3a3c3f,fins,{about:[-.17,.56,0]})
  }
  splay(m,from,.25,.085,.033)
}
// Everything drawn since `from` moves out by `out` and by `k` for each metre
// forward of z0. Normals follow.
function splay(m,from,k,z0,out){
  for(let i=3*from;i<m.pos.length;i+=3){
    m.pos[i]+=out-k*(m.pos[i+2]-z0);
    const [x,y,z]=unit([m.ns[i],m.ns[i+1],m.ns[i+2]+k*m.ns[i]]);m.ns[i]=x;m.ns[i+1]=y;m.ns[i+2]=z
  }
}
// ---- Two pipes and two long mufflers, one above the other on the right
function exhaust(m,level){
  const n=[4,6,10][level],k=[5,9,13][level];
  rod(m,[-.085,.538,-.1650],[-.2030,.4935,-.1400],.0205,0x17181a,plastic,n,.0205,false);rod(m,[-.085,.545,.3020],[-.1865,.5010,.3000],.0215,0x17181a,plastic,n,.0215,false);
  sweep(m,[[-.199,.5070,-.1540],[-.212,.462,-.107],[-.221,.425,-.066],[-.225,.390,-.047],[-.229,.358,-.066],[-.232,.3435,-.105],[-.235,.341,-.160],[-.235,.341,-.375]],t=>.0235+.0015*soft(.3,.6,t),polished,chrome,k,n);
  sweep(m,[[-.182,.5140,.3060],[-.194,.445,.272],[-.206,.375,.236],[-.218,.312,.201],[-.225,.262,.156],[-.228,.236,.103],[-.231,.229,.030],[-.235,.229,-.240]],.0255,polished,chrome,k,n);
  const can=(y,z0,z1,r,thin)=>{
    const long=z0-z1,l=[...(level?[[thin+.0010,-.002],[thin+.0030,.002],[thin+.0030,.013]]:[]),[thin+.0015,.016],[thin+.0045,.040],[r-.0010,.106],[r,long-.012],[r-.0025,long-.002],[r-.0110,long-.001],[r-.018,long-.016]];
    turned(m,[-.235,y[0],z0],unit([0,y[1]-y[0],-1]),l,level>1?14:level?9:6,polished,chrome);
    turned(m,[-.235,y[1],z1],[0,0,-1],[[level>1?.0195:r-.012,-.015],[0,level>1?-.050:-.002]],level>1?14:level?9:6,0x0a0a0b,plastic)
  };
  can([.341,.345],-.366,-.946,.0445,.0245);can([.2285,.2225],-.228,-.804,.0405,.0250);
  if(!level)return;
  // Long dark slots in the shields, and the hanger that joins both cans.
  const slot=(y,z0,z1,r,x=-.235)=>{const h=.0052,rows=[-h/r,0,h/r].map(a=>[x-(r+.0008)*Math.cos(a),y+(r+.0008)*Math.sin(a)]);
    shell(m,[z0,z0-.006,z1+.006,z1].flatMap((z,i)=>rows.map(([a,b],j)=>[a,(i===0||i===3)&&j!==1?y+(b-y)*.45:b,z])),[0,1,2].flatMap(i=>[0,1].map(j=>[i*3+j,i*3+j+1,i*3+j+4,i*3+j+3])),0x0c0d0e,plastic,{about:[0,y,(z0+z1)/2]})};
  if(level>1){slot(.341,-.130,-.272,.0252);slot(.229,.004,-.136,.0257,-.2335);block(m,[-.232,.2845,-.572],[.012,.018,.062],0,brushed,chrome)}
  block(m,[-.190,.290,-.600],[.034,.050,.180],0,0x18191b,plastic)
}
// ---- Frame, swingarm, coolers and what is bolted to them
function chassis(m,level){
  const n=[3,5,8][level],tube=(a,b,r,color=frame,id=shellPaint)=>rod(m,a,b,r,color,id,n,r,false);
  both(s=>{
    tube([s*.0625,.690,.3855],[s*.104,.180,.294],.0175);
    // It bends forward at the top and runs back to the neck.
    if(level)sweep(m,[[s*.0632,.682,.3840],[s*.0595,.750,.3990],[s*.0520,.795,.3930],[s*.036,.815,.3540]],.0172,frame,shellPaint,level>1?5:3,level>1?6:4);
    sweep(m,[[.106,.198,.302],[.115,.158,.286],[.120,.144,.215],[.121,.143,.080],[.121,.143,-.285],[.121,.166,-.368],[.121,.222,-.420],[.121,.330,-.445],[.121,.497,-.445]].map(([x,y,z])=>[s*x,y,z]),.0165,frame,shellPaint,[4,6,11][level],[3,4,6][level]);
    if(level)tube([s*.150,.590,-.190],[s*.150,.505,-.430],.0150);
    const x=s>0?.180:-.148;
    tube([x,.505,-.480],[x,.345,-.805],.0170);if(level)tube([x,.273,-.545],[x,.292,-.805],.0145);
    turned(m,[x-s*.014,.318,-.826],[s,0,0],[[.043,0],[.0425,.0250],[.0390,.0270],[.0210,.0270]].slice(0,level?4:3),level>1?12:n+2,0x202123,shellPaint);
    if(level>1)turned(m,[x-s*.014,.318,-.826],[s,0,0],[[.0215,.0265],[.0195,.0320],[.0105,.0320],[.0100,.024,.2],[0,.024,.2]],level>1?8:6,brushed,chrome)
  });
  // Pivot behind the engine, and a black guard that follows the rear tire.
  block(m,[0,.390,-.386],[.226,.340,.188],.06,0x1f2022,plastic);
  if(level>1)both(s=>bolt(m,[s*.1385,.300,-.4445],[s,0,0],.0125,6,0xb9bdc0,chrome));
  const bow=(level>1?[112,133,154,175,196]:[112,140,168,196]).map(a=>{const t=a*Math.PI/180,p=r=>[.316+r*Math.sin(t),-.826-r*Math.cos(t)];return [[-.122,...p(.322)],[-.112,...p(.338)],[.112,...p(.338)],[.122,...p(.322)]]});
  shell(m,...net(bow,1,1),0x1b1c1e,plastic,{about:[0,.316,-.826]});
  block(m,[0,.545,-.300],[.262,.150,.230],-.30,0x121214,plastic);
  block(m,[0,.642,-.050],[.120,.085,.460],-.25,0x141416,plastic);
  solid(m,[[-.186,.606],[-.248,.592],[-.421,.491],[-.404,.448],[-.313,.462],[-.199,.490],[-.182,.546]],.120,.149,0x0f1012,shellPaint,{bevel:.007});
  solid(m,[[-.373,.545],[-.255,.590],[-.204,.616],[-.186,.532],[-.195,.465],[-.233,.425],[-.386,.421],[-.417,.496]],-.120,-.149,0x0f1012,shellPaint,{bevel:.007});
  if(level>1){for(const [z,y] of [[-.388,.513],[-.396,.463]])bolt(m,[-.1495,y,z],[-1,0,0],.0062,6,0xb9bdc0,chrome);bolt(m,[.1495,.470,-.385],[1,0,0],.0062,6,0xb9bdc0,chrome);
    both(s=>turned(m,[s*.135,.601,-.176],[s,0,0],[[.013,0],[.012,.024],[0,.026]],8,0xc9cdcf,chrome))}
  // Oil cooler between the front tubes, louvres in a black frame, then the regulator.
  block(m,[0,.360,.333],[.166,.330,.036],-.175,0x232427,plastic,level>1?.006:0);
  const cool=(x,v,d)=>[x,.360+v*.9847+d*.1741,.333+d*.9847-v*.1741];
  if(level){
    // A dark window with level slats that look down.
    const many=level>1?15:7,step=.215/many;
    shell(m,[cool(-.049,-.090,.0187),cool(.049,-.090,.0187),cool(.049,.130,.0187),cool(-.049,.130,.0187)],[[0,1,2,3]],0x0b0b0c,plastic,{about:[0,.36,0]});
    for(let i=0;i<many;i++){const v=-.0875+step*i;shell(m,[cool(-.047,v,.0190),cool(.047,v,.0190),cool(.047,v+step*.62,.0235),cool(-.047,v+step*.62,.0235)],[[0,1,2,3]],0x46484c,plastic,{about:[0,.36,0]})}
    block(m,[0,.172,.306],[.190,.066,.050],-.10,0x19191b,plastic,.012);
    // What sits under the front of the tank, and the horn.
    block(m,[0,.683,.318],[.120,.062,.090],-.30,0x141416,plastic,level>1?.008:0);
    if(level>1)turned(m,[0,.640,.395],[0,-.1,1],[[.036,-.020],[.037,.004],[.031,.010],[.020,.0105],[0,.0175]],14,0x151517,plastic)}
  if(level>1){for(let i=0;i<7;i++)block(m,[-.066+.022*i,.172,.336],[.0065,.060,.022],-.10,0x36383c,plastic);
    both(s=>sweep(m,[[s*.040,.800,.395],[s*.052,.735,.372],[s*.066,.660,.356],[s*.088,.470,.322]],.0078,0x141416,rubber,4,3))}
  // Steering head and the lower yoke.
  // Behind the covers the stem does not show from the side.
  tube([0,.915,.4550],[0,.7385,.5570],.018,0x161618,plastic);
  block(m,[0,.7385,.557],[.200,.014,.046],-.53,brushed,chrome);
  // The cast neck that joins it to the frame.
  neck(m,level);
  boards(m,level)
}
// The neck of the frame: thick at the stem, slim at the tank, with a bolt.
export function neck(m,level){
  const side=(x,k)=>[[.452,.860],[.425,.876],[.375,.872],[.338,.866],[.318,.846],[.316,.800],[.338,.772],[.380,.760],[.430,.742],[.494,.772]].filter((_,i)=>level||[0,4,6,9].includes(i)).map(([z,y])=>[x,.815+(y-.815)*k,.385+(z-.385)*k]);
  loftRings(m,level>1?[side(-.040,.82),side(-.030,1),side(.030,1),side(.040,.82)]:[side(-.036,1),side(.036,1)],0x232427,shellPaint,.7);
  if(level>1)for(const s of [1,-1])turned(m,[s*.036,.846,.352],[s,0,0],[[.0125,0],[.0115,.008],[0,.009]],8,0xb9bdc0,chrome)
}
// Half-moon floorboards with ribbed rubber, the levers over them and the pegs.
function boards(m,level){
  const n=[3,5,7][level],plan=[[.252,.022],[.296,.020],[.334,.040],[.358,.092],[.369,.160],[.370,.226],[.360,.286],[.336,.326],[.300,.342],[.252,.342]].filter((_,i)=>level||![1,3,5,6,8].includes(i));
  const top=z=>.2305+(z-.022)*.1853;
  both(s=>{
    const ring=(k,h)=>plan.map(([x,z])=>{const X=.311+(x-.311)*k,Z=.182+(z-.182)*(1-(1-k)*.4);return [s*X,top(Z)+h,Z]});
    loftRings(m,level>1?[ring(.955,-.016),ring(1,-.011),ring(1,.003),ring(.965,.0060)]:[ring(1,-.012),ring(.98,.005)],polished,chrome,.6);
    if(level>1)loftRings(m,[ring(.90,.0050),ring(.885,.0120)],0x1d1d1f,rubber,.5,1);
    else if(level)shell(m,ring(.90,.0110),[plan.map((_,i)=>i)],0x1d1d1f,rubber,{about:[s*.31,-1,.18]});
    if(level>1)for(let i=0;i<6;i++){const x=.268+.0158*i,z=[.050,.056,.068,.086,.112,.150][i],e=[.325,.324,.318,.308,.292,.262][i];const f=(a,q)=>[s*(x+a),top(q)+.0128,q];shell(m,[f(-.0032,z),f(.0032,z),f(.0032,e),f(-.0032,e)],[[0,1,2,3]],0x38383b,rubber,{about:[s*x,-1,z]})}
    if(!level)return;
    // Black brackets come up from the frame.
    for(const z of level>1?[.255,.090]:[.170])sweep(m,[[s*.118,.150,z],[s*.190,.172,z],[s*.245,.205,z],[s*.300,top(z)-.014,z]],.0115,0x1a1a1c,plastic,level>1?3:2,level>1?4:3)
  });
  if(!level)return;
  const steelRod=(path,r,k=3)=>sweep(m,path,r,polished,chrome,k,level>1?5:3);
  // Gear lever with its toe peg and the rod back to the gearbox.
  steelRod([[.205,.322,.196],[.236,.358,.268],[.262,.392,.342]],.0075);
  rod(m,[.256,.394,.345],[.312,.394,.345],.0115,0x1b1b1d,rubber,n);
  steelRod([[.200,.330,.205],[.200,.375,.207],[.200,.437,.196]],.0095);
  steelRod([[.203,.435,.193],[.200,.430,.040],[.196,.425,-.112]],.0048,2);
  if(level>1)for(const [y,z] of [[.436,.194],[.330,.204],[.4255,-.112]])turned(m,[.190,y,z],[1,0,0],[[.0125,0],[.0115,.023],[0,.025]],6,polished,chrome);
  // Brake pedal: a chrome arm and a broad rubber pad.
  solid(m,[[.214,.264],[.232,.238],[.262,.256],[.322,.324],[.344,.362],[.322,.374],[.262,.316]],-.236,-.250,polished,chrome,{lean:.12});
  solid(m,[[.310,.349],[.322,.344],[.342,.363],[.361,.390],[.349,.404],[.328,.373]],-.222,-.312,0x1c1c1e,rubber);
  // Passenger pegs, folded out, and the side stand along the rail.
  for(const [s,x,y,z] of [[1,.309,.284,-.410],[-1,.325,.300,-.378]]){rod(m,[s*.120,y-.006,z],[s*(x+.004),y,z],.0085,0x1d1d1f,plastic,n,.0085,false);rod(m,[s*x,y,z],[s*(x+.103),y+.003,z],.0150,0x1c1c1e,rubber,n+1)}
  if(level>1)sweep(m,[[.140,.200,-.070],[.158,.160,-.095],[.150,.140,-.160],[.146,.146,-.290]],.0105,0x18181a,plastic,6,5)
}
export function engine(m,level){for(const k of [1,-1])cylinder(m,k,level);covers(m,level);exhaust(m,level);chassis(m,level)}
