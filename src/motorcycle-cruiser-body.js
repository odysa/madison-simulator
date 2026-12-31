// Geometry of the chrome cruiser seen from outside, at three levels of detail:
// solid disc wheels with fat tires, full round fenders, a dropped seat and the
// big twin in plain sight. It has no windscreen. Axes: motorcycle-frame.js.
import {Shape,rod,paint,plastic,rubber,shellPaint,vinyl,disc,plate,brake} from './motorcycle-shape.js';
import {turned,lens,bolt,tire,solid,block,capsule,loftRings,wheels,joints,shell,sweep,both,net,whole,TAU,
  chrome,polished,brushed,machined,oxblood,hide} from './motorcycle-cruiser-kit.js';
import {tank,shellLamp,fork,handlebars,mirrors,clocks,thin} from './motorcycle-cruiser-front.js';
import {engine} from './motorcycle-cruiser-engine.js';

export {joints};
export {tank,shellLamp,handlebars,mirrors,clocks} from './motorcycle-cruiser-front.js';

// ---- Wheels: a flat polished rim, eleven short webs and one solid plate
const sections={
  front:{tire:[[0,.318],[.036,.3125],[.061,.295],[.078,.266],[.066,.2415]],rim:.0600,web:[-.030,.034],
    plate:[[.024,-.110],[.046,-.110],[.0505,-.105],[.060,-.066],[.0715,-.034],[.092,-.0215],[.168,-.0170],[.171,-.0140],[.171,-.0140],[.171,.0090],[.040,.040]]},
  rear:{tire:[[0,.318],[.052,.3085],[.089,.285],[.113,.255],[.104,.2415]],rim:.1035,web:[-.018,.076],
    plate:[[.030,-.100],[.056,-.092],[.070,-.046],[.096,-.014],[.163,-.001],[.166,.002],[.166,.002],[.166,.057],[.040,.075]]}};
function wheel(m,own,level){
  const hub=wheels[own],{y,z}=hub,{tire:half,rim,web,plate:face}=sections[own],n=[14,22,34][level],wide=face.filter(([r])=>r>.163).map(([,x])=>x);
  tire(m,hub,level>1?half:half.filter((_,i)=>i!==1&&(level||i!==2)),n);
  // The rim: a flat ring, a step and the barrel between both sides.
  const side=level>1?[[.2420,rim],[.2170,rim-.0008],[.2170,rim-.0008],[.2125,rim*.60]]:[[.2420,rim-.003],[.2150,rim]];
  turned(m,[0,y,z],[1,0,0],[...side,...side.map(([r,x])=>[r,-x]).reverse()],n,machined,chrome);
  const at=(q,a,x=0)=>[x,y+q*Math.sin(a),z+q*Math.cos(a)],faces=(a,b)=>Array.from({length:4},(_,j)=>[a+j,a+(j+1)%4,b+(j+1)%4,b+j]);
  turned(m,[0,y,z],[1,0,0],level>1?face:level?face.filter((_,i)=>i%2===0||i===face.length-1):[0,.4,.7,1].map(t=>face[Math.round(t*(face.length-1))]),[10,15,24][level],brushed,chrome);
  // Webs that widen into the plate and into the rim, so the gaps between them
  // are long slots with round corners. [radius, half as wide, share of the way out]
  const ribs=[[.1690,.0230,0],[.1775,.0100,.25],[.2020,.0075,.75],[.2140,.0200,1]].filter((_,i)=>level>1||i%3===0).map(([q,t,k])=>[q,level>1?t:.0125,k]),lo=Math.min(...wide)+.001,hi=Math.max(...wide)-.001;
  for(let i=0;i<11;i++){
    const a=(i+(own==='front'?.25:.75))*TAU/11,ring=([q,t,k])=>{const c=lo+(web[0]-lo)*k,d=hi+(web[1]-hi)*k;return [[c,-t],[d,-t],[d,t],[c,t]].map(([x,e])=>at(q,a+e/q,x))},rows=ribs.map(ring);
    // Far away only the two broad sides are left.
    if(level)shell(m,rows.flat(),rows.slice(1).flatMap((_,i)=>faces(4*i,4*i+4)),machined,chrome,{crease:.7,about:at(.19,a,(lo+hi)/2)});
    else for(const x of [lo,hi])shell(m,[[.165,-.011],[.216,-.011],[.216,.011],[.165,.011]].map(([q,e])=>at(q,a+e/q,x)),[[0,1,2,3]],machined,chrome,{about:at(.19,a,(lo+hi)/2)})
  }
  const s=own==='front'?1:-1,x=own==='front'?.075:-.120,outer=own==='front'?.150:.146,inner=own==='front'?.097:.092;
  turned(m,[x,y,z],[s,0,0],[[outer,-.004],[outer,.003],[outer,.003],[inner,.003]].slice(level>1&&own==='front'?0:2),[10,15,26][level],0xf4f5f4,disc);
  if(level>1){
    // A carrier with seven rounded windows holds the disc.
    const p=(q,t)=>at(q,t,x+s*.0045);
    turned(m,[x,y,z],[s,0,0],[[.102,.0005],[.050,.0005]],14,0x6e7070,chrome);
    for(let i=0;i<7;i++){
      const a=i*TAU/7+.2;
      shell(m,[p(.101,a-.17),p(.101,a+.17),p(.090,a+.13),p(.074,a+.24),p(.052,a+.45),p(.052,a+.16),p(.073,a),p(.052,a-.16),p(.052,a-.45),p(.074,a-.24),p(.090,a-.13)],[[0,1,2,6,10],[2,3,6],[3,4,5,6],[6,7,8,9],[10,6,9]],0xd6d8d7,chrome,{about:[x-s,y,z]});
      bolt(m,[x+s*.0062,...p(.090,a).slice(1)],[s,0,0],.0085,6,0xf0f2f2,chrome)
    }
    turned(m,[x,y,z],[s,0,0],[[.056,.0045],[.036,.0055],[.030,.016]],12,0xd6d8d7,chrome)
  }
  if(own==='front'){
    turned(m,[.040,y,z],[1,0,0],[[.022,0],[.022,.074]],[5,7,12][level],brushed,chrome);
    if(level)turned(m,[-.118,y,z],[1,0,0],[[.020,0],[.020,.012]],level>1?12:7,brushed,chrome);return
  }
  // The toothed belt runs under the bright flange of a pulley with ten windows.
  const q=.157,edge=[10,14,24][level],flat=level>1?14:8;
  turned(m,[0,y,z],[1,0,0],[[.1385,.124],[.1400,.126],[.1400,q-.003]],edge,0x19191b,rubber);
  turned(m,[0,y,z],[1,0,0],[[.1430,q-.005],[.1415,q],[.1415,q],[.1130,q],[.1130,q],[.1100,q-.007]].slice(level>1?0:2,level>1?6:4),edge,machined,chrome);
  turned(m,[.100,y,z],[1,0,0],[[.128,0],[0,0]],edge,0x5e6062,chrome);
  turned(m,[0,y,z],[1,0,0],[[.0560,q-.006],[.0520,q],[.0300,q+.003],[.0280,q+.014]],flat,machined,chrome);
  if(level)for(let i=0;i<10;i++){
    // A spoke with a round root at both ends.
    const a=i*TAU/10+.16,e=(r,t)=>[at(r,a-t/r,q-.0004),at(r,a+t/r,q-.0004)],line=level>1?[e(.050,.0150),e(.061,.0085),e(.098,.0085),e(.108,.0135),e(.115,.0250)]:[e(.050,.0120),e(.114,.0120)];
    shell(m,line.flat(),line.slice(1).map((_,j)=>[2*j,2*j+1,2*j+3,2*j+2]),machined,chrome,{about:[-1,y,z]})
  }
}

// ---- Fenders. Stations along each: the edge on top, the edge of the skirt.
// Between them the metal rolls over from the crown to an upright side.
const polar=(a,top,low)=>{const t=a*Math.PI/180,c=Math.cos(t),s=Math.sin(t);return [.826+top*c,.316+top*s,.826+low*c,.316+low*s]};
export const fenders={
  front:{half:.095,roll:.056,rows:[[52.6,.3325,.3265],[55,.3335,.3125],[59,.3345,.3000],[66,.3360,.2795],[84,.3395,.2515],[94,.3412,.2465],[102,.3428,.2430],[104.5,.3432,.2360],[107.5,.3440,.2160],[113,.3448,.2190],[118.5,.3455,.2050],[128.5,.3470,.2115],[136.5,.3478,.2060],[140.5,.3482,.2420],[146,.3490,.2720],[161,.3520,.2750],[166,.3540,.2820],[169.2,.3558,.3440]].map(r=>polar(...r))},
  rear:{half:.135,roll:.075,rows:[[-.503,.626,-.503,.536],[-.556,.659,-.543,.510],[-.603,.688,-.584,.508],[-.653,.712,-.640,.528],[-.721,.731,-.700,.558],[-.775,.7365,-.755,.5715],[-.830,.7375,-.820,.5750],[-.885,.7330,-.880,.5735],[-.947,.7165,-.945,.5665],[-1.000,.6905,-1.000,.5615],[-1.045,.6570,-1.040,.5710],[-1.075,.6320,-1.066,.5830],[-1.100,.6205,-1.088,.5930],[-1.116,.6155,-1.101,.5990],[-1.130,.6040,-1.112,.5985]]}};
export function fender(m,{half,roll,rows},level){
  // How far down and how far out, as shares of the roll and of half the width.
  const cut=level>1?half<.1?[[0,0],[.35,.045],[.62,.175],[.82,.40],[.95,.71],[1,1]]:[[0,0],[.45,.022],[.70,.110],[.86,.29],[.96,.60],[1,1]]:level?[[0,0],[.66,.09],[.92,.42],[1,1]]:[[0,0],[.80,.20],[1,1]];
  const line=level>1?rows:rows.filter((_,i)=>i%(level?2:4)===0||i===rows.length-1);
  const grid=line.map(([z,y,Z,Y])=>{
    const long=Math.hypot(Z-z,Y-y),way=[(Z-z)/long,(Y-y)/long],k=Math.min(roll,long*.82);
    const side=[...cut.map(([o,d])=>[o*half,y+way[1]*d*k,z+way[0]*d*k]),[half,Y,Z]];
    // The edge is folded inward.
    if(level>1)side.push([half-.010,Y-way[1]*.001,Z-way[0]*.001]);
    return side
  });
  const [points,faces]=net(whole(grid),1,1),own=half<.1;
  shell(m,points,faces,oxblood,paint,{crease:.95,about:[0,own?.36:.42,own?.80:-.84]})
}

// ---- Seat and passenger pad, half sections from the middle outward
const seatRows=[
  [-.128,[0,.750],[.040,.747],[.064,.728],[.068,.706],[.062,.686]],
  [-.142,[0,.7625],[.052,.759],[.079,.735],[.086,.705],[.080,.680]],
  [-.180,[0,.7440],[.074,.741],[.105,.715],[.113,.686],[.106,.661]],
  [-.225,[0,.7185],[.100,.7160],[.131,.692],[.139,.663],[.130,.641]],
  [-.310,[0,.6810],[.136,.6790],[.176,.654],[.184,.624],[.172,.600]],
  [-.365,[0,.6735],[.150,.6715],[.190,.644],[.195,.607],[.180,.576]],
  [-.430,[0,.6920],[.150,.6890],[.190,.652],[.190,.610],[.174,.568]],
  [-.490,[0,.7280],[.134,.7250],[.168,.690],[.168,.641],[.152,.597]],
  [-.535,[0,.7360],[.118,.7300],[.146,.704],[.146,.676],[.134,.636]],
  [-.606,[0,.7160],[.100,.7130],[.121,.706],[.124,.696],[.118,.682]]].map(([z,...h])=>h.map(([x,y])=>[x,y,z]));
const padRows=[
  [-.497,[0,.722],[.070,.720],[.094,.712],[.099,.705],[.095,.698]],
  [-.516,[0,.7715],[.080,.769],[.107,.752],[.112,.728],[.106,.712]],
  [-.555,[0,.7920],[.088,.789],[.115,.763],[.119,.716],[.113,.698]],
  [-.590,[0,.8020],[.092,.799],[.119,.768],[.121,.708],[.115,.690]],
  [-.625,[0,.8050],[.092,.802],[.119,.770],[.121,.707],[.115,.692]],
  [-.720,[0,.7955],[.091,.792],[.117,.765],[.118,.726],[.112,.714]],
  [-.795,[0,.7875],[.082,.784],[.107,.764],[.109,.742],[.103,.730]],
  [-.835,[0,.7690],[.066,.766],[.090,.755],[.093,.743],[.088,.733]],
  [-.846,[0,.7520],[.056,.751],[.078,.746],[.080,.741],[.076,.736]]].map(([z,...h])=>h.map(([x,y])=>[x,y,z]));
function seats(m,level){
  const fine=level>1;
  const [points,faces]=net(thin(seatRows,level),fine?[1,2,2,1,1,2,2,1]:1,fine?[1,1,2,2,2,1,1,1,1]:1),n=fine?13:thin(seatRows,level)[0].length;
  // Closed below and at the back, where the fender goes under it.
  shell(m,points,[Array.from({length:n},(_,i)=>points.length-n+i),...Array.from({length:points.length/n-1},(_,i)=>[i*n,i*n+n-1,i*n+2*n-1,i*n+n])],hide,vinyl,{about:[0,.80,-.40]});
  shell(m,points,faces,hide,vinyl,{crease:1.2,about:[0,.625,-.37]});
  shell(m,...net(thin(padRows,level),fine?[1,1,2,2,2,2,1,1]:1,1),hide,vinyl,{crease:1.1,about:[0,.70,-.66]});
  if(!fine)return;
  // A strap goes over the pad.
  const strap=[-.588,-.592,-.618,-.622].map((z,i)=>padRows[3].map(([x,y])=>[x*(i%3?1.028:1.004),y+(i%3?.0035:0)+(i>1?.002:0),z]));
  shell(m,...net(whole(strap),[1,1,2,2,2,2,1,1],1),0x232323,vinyl,{crease:.8,about:[0,.70,-.605]})
}
// ---- Struts, lamps and the plate behind
function tail(m,level){
  const fine=level>1,round=[4,6,10][level];
  both(s=>{
    solid(m,[[-.425,.556],[-.532,.605],[-.576,.628],[-.598,.638],[-.622,.6420],[-.700,.6425],[-.797,.640],[-.935,.635],[-.948,.627],[-.935,.602],[-.798,.597],[-.642,.5945],[-.610,.586],[-.532,.548],[-.480,.518]],s*.132,s*.1525,brushed,chrome,{bevel:.004,lean:.2});
    if(level)solid(m,[[-.360,.557],[-.367,.569],[-.392,.570],[-.491,.526],[-.496,.512],[-.488,.498],[-.472,.492],[-.456,.498],[-.376,.538]],s*.148,s*.1640,brushed,chrome,{bevel:.004,lean:.2});
    if(level)solid(m,[[-.675,.6250],[-.681,.6305],[-.806,.6305],[-.812,.6250],[-.812,.6135],[-.806,.6080],[-.681,.6080],[-.675,.6135]],s*.1520,s*.1565,0xb01a18,brake,{lean:.2});
    if(fine)for(const [z,y,x] of [[-.650,.6190,.1525],[-.866,.6185,.1525],[-.382,.5565,.1625],[-.4755,.5095,.1625]])bolt(m,[s*(x+.0015),y,z],[s,0,0],.0085,8,0x9a9fa2,chrome);
    // Bullet lamp: turn signal, tail lamp and stop lamp in one.
    turned(m,[s*.211,.618,-.932],[0,0,-1],[[0,-.004],[.0110,.004],[.0215,.024],[.0276,.056],[.0282,.0760],[.0282,.0760,.08,plastic],[.0280,.0860,.08,plastic],[.0236,.0860,.08,plastic]],round,polished,chrome);
    lens(m,[s*.211,.618,-1.0165],[0,0,-1],.0245,round,0xffffff,0);
    if(level)rod(m,[s*.186,.618,-.955],[s*.140,.618,-.945],.0085,polished,chrome,fine?6:4,.0085,false)
  });
  block(m,[0,.5895,-1.1120],[.142,.023,.012],.30,0xb01a18,brake,.004);
  // The plate stands on the left behind the lamp.
  const c=Math.cos(.10),k=Math.sin(.10),on=(x,v,d=0)=>[.287+x,.526+v*c+d*k,-1.000-v*k*-1-d*c],corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
  shell(m,corners.map(([a,b])=>on(a*.0885,b*.0510)),[[0,1,2,3]],0xffffff,plate,{about:on(0,0,-1),uv:(p,i)=>[.5-corners[i][0]/2,.5+corners[i][1]/2]});
  loftRings(m,[-.0060,-.0004].map(d=>corners.map(([a,b])=>on(a*.0925,b*.0550,d))),0x1d1e20,plastic,.5);
  if(level){block(m,[.205,.548,-.988],[.020,.085,.018],.1,0x1a1a1c,plastic);block(m,[.170,.560,-.978],[.075,.022,.020],0,0x1a1a1c,plastic)}
}
// Belt guards on the left, and the calipers
function guards(m,level){
  solid(m,[[-.474,.395],[-.499,.448],[-.576,.450],[-.632,.457],[-.765,.4685],[-.826,.4705],[-.880,.464],[-.925,.446],[-.918,.434],[-.872,.450],[-.826,.4560],[-.765,.452],[-.700,.432],[-.636,.4165],[-.576,.408]],.124,.164,brushed,chrome,{lean:.2});
  solid(m,[[-.432,.193],[-.446,.213],[-.457,.248],[-.643,.226],[-.705,.256],[-.723,.233],[-.754,.197],[-.752,.179],[-.621,.186],[-.510,.197]],.140,.158,0x2b2c2e,plastic);
  solid(m,[[.739,.392],[.722,.4055],[.690,.4085],[.663,.402],[.651,.378],[.647,.330],[.651,.284],[.665,.268],[.685,.273],[.703,.295],[.716,.335],[.738,.372]],.082,.135,0x1a1b1d,shellPaint,{bevel:.006});
  if(level<2)return;
  solid(m,capsule([.6890,.338],.0370,.0110,1.42),.133,.1420,polished,chrome,{lean:.15});
  // Rear caliper, low in front of the axle on the right.
  solid(m,[[-.700,.250],[-.672,.300],[-.664,.350],[-.690,.372],[-.722,.350],[-.728,.290],[-.738,.255]],-.100,-.146,0x131315,shellPaint,{bevel:.005});
  // Brake hose with its loop behind the fork.
  sweep(m,[[.075,.738,.552],[.078,.650,.480],[.098,.560,.452],[.110,.500,.488],[.116,.450,.580],[.118,.410,.668]],.0050,0x131415,rubber,9,3)
}

export function machine(level){
  const m=new Shape();m.loose=[.008,.0035,0][level];
  m.on(joints.front,m=>wheel(m,'front',level));
  m.on(joints.rear,m=>wheel(m,'rear',level));
  m.on(joints.body,m=>{
    fender(m,fenders.rear,level);tank(m,level);clocks(m,level);
    engine(m,level);seats(m,level);tail(m,level);guards(m,level)
  });
  m.on(joints.steer,m=>{for(const part of [shellLamp,fork,handlebars,mirrors])part(m,level);fender(m,fenders.front,level)});
  const g=m.build();g.computeBoundingSphere();return g
}
