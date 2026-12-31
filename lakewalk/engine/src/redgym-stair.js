import {C,M,beam,pi,signs,hash,shade,cap} from './redgym-kit.js';
import {stair as S,rise,head} from './redgym-plan.js';
import {windows} from './redgym-sash.js';
import {pendant} from './redgym-fixtures.js';
import {hang,plaque} from './redgym-print.js';

const H=rise*.5,r=H/S.n,d=S.run/S.n;
const gap=.544,low=S.split-gap*.5,high=S.split+gap*.5;
const wall=-4.192,ceiling=9.792;
const wide=S.wall-S.end;
const first=low-S.north,last=S.south-high;
const rail=C.rail,stile=C.baluster;

// The square stair posts and the double rail between them follow the
// surviving profile visible in NPS photograph 6. The stairs themselves
// are open across the landing. There is no separate load or teleport.
function newel(m,x,y,z,end){
  const wood=end?C.panel:rail;
  const h=(end?1.115:1.032);
  m.box(x,y+h*.5,z,.181,h,.181,wood,M.walnutY,32);
  m.box(x,y+.103,z,.209,.206,.209,stile,M.walnutY,48);
  for(const [a,w,t]of [[.213,.222,.024],[.247,.199,.031],[h-.159,.204,.037],
    [h-.122,.228,.052],[h-.073,.21,.064],[h-.036,.242,.026]]){
    m.box(x,y+a,z,w,t,w,wood,M.walnut)
  }
  cap(m,x,y+h+.031,z,.251,.251,.061,wood,M.walnut,.017);
  if(end){
    for(const s of signs){
      m.at(x,y,z+s*.091,s===1?0:pi,()=>{
        m.face(0,.54,.001,.116,.462,shade(wood,1.123),M.oakY);
        for(const i of signs)m.face(i*.055,.54,.003,.007,.454,shade(wood,.69),M.walnutY)
      })
    }
  }
}
function grip(m,a,b,z){
  const p=(pt,h,d)=>[pt[0],pt[1]+h,z+d];
  beam(m,p(a,0,0),p(b,0,0),.062,.082,rail,M.walnut);
  beam(m,p(a,-.041,0),p(b,-.041,0),.028,.097,stile,M.walnut);
  m.rod(p(a,.027,0),p(b,.027,0),.043,0x80492c,M.oak,8)
}
function spindle(m,x,y,z,h,alt){
  // Turned octagonal centre between the square shoulders.
  const c=shade(stile,alt?1.038:.923);
  m.box(x,y+h*.104,z,.043,h*.208,.043,c,M.walnutY,48);
  m.box(x,y+h*.89,z,.046,h*.22,.046,c,M.walnutY,48);
  m.lathe(x,z,[
    [y+h*.199,.027],[y+h*.258,.029],[y+h*.29,.019],
    [y+h*.373,.026],[y+h*.722,.016],[y+h*.744,.03],[y+h*.79,.028]
  ],c,M.walnutY,5)
}
function flight(m,width,start){
  const z=width*.5,post=z-.083;
  const line=x=>H*x/S.run;
  // A half tread at either end meets the player slope at each nosing
  // midpoint. Thin inlaid anti-slip strips catch the landing light.
  for(let i=1;i<=S.n;i++){
    const x=i*d,y=i*r;
    const c=shade(C.stair,.937+.124*hash(i,33));
    m.side(x-d*.5,0,pi*.5,()=>{
      m.face(0,y-r*.5,0,width,r,C.panel,M.oak)
    });
    if(i===S.n)continue;
    const depth=d+.031;
    const a=x-.014,b=y-.033;
    m.flat(a,y,0,depth,width,c,M.oak,[.1*i,0,depth,width]);
    m.side(x-d*.5-.028,0,pi*.5,()=>{
      m.face(0,y-.019,0,width,.038,c,M.oak);
      m.box(0,b-.007,-.008,width-.02,.018,.028,shade(C.panel,.87),M.oak,18)
    });
    m.box(x-d*.5+.035,y+.0009,0,.021,.002,width-.066,0x4b4135,M.rubber,32)
  }
  for(const s of signs){
    const u=s*(z-.036);
    beam(m,[-.007,-.026,u],[S.run+.008,H-.026,u],.269,.074,rail,M.walnut);
    beam(m,[.022,.089,u],[S.run+.027,H+.089,u],.036,.102,stile,M.oak);
    // Full cheek of the closed stringer, visible from the other flight.
    const side=s*z,base=start?0:-H;
    const polygon=[[0,base,side],[S.run,base,side],[S.run,H-.026,side],[0,-.026,side]];
    if(start)polygon[3][1]=.01;
    if(s<0)polygon.reverse();
    m.quad(...polygon,start?C.rail:C.lime,start?M.walnutY:M.wash);
  }
  const w=-z+.111;
  grip(m,[-.176,.912],[S.run+.114,H+.912],w);
  for(let i=0;i<5;i++){
    const x=.273+i*.884,y=line(x)+.788;
    m.rod([x,y,-z],[x,y+.079,w],.015,C.brass,M.brass,6);
    m.tube([x,y,-z],[x,y,-z+.019],.047,.033,C.brass,M.brass,8)
  }
  for(let i=0;i<S.n*2-1;i++){
    const x=.195+i*d*.5;
    if(x>S.run-.134)continue;
    spindle(m,x,line(x)+.113,post,.719,i%2)
  }
  grip(m,[0,.915],[S.run,H+.915],post);
  newel(m,0,0,post,start);
  newel(m,S.run,H,post,!start)
}

function guard(m){
  const x=S.start-.088,z0=S.north+.143,z1=high+.085;
  m.side(x,z1,-pi*.5,()=>{
    const len=z1-z0;
    m.box(len*.5,rise+.095,0,len,.186,.133,rail,M.walnut,32);
    grip(m,[0,rise+1.005],[len,rise+1.005],0);
    newel(m,len,rise,0,true);
    for(let i=1;i<20;i++)spindle(m,len*i/20,rise+.166,0,.77,i%2);
    m.block(len*.5,0,len+.141,.194)
  })
}

function joinery(m){
  const width=S.start-wall;
  const centre=.5*(wall+S.start);
  // Fourteen solid risers on each side of the well. The landing slab
  // extends into the last tread and under the first riser of the return.
  m.flat((S.end+S.wall-.15)*.5,H,(S.south+S.north)*.5,wide+.15,S.south-S.north,C.floor,M.wood);
  m.side(S.end-.15,(S.south+S.north)*.5,pi*.5,()=>{
    m.face(0,H*.5,0,S.south-S.north,H,C.panel,M.walnutY)
  });
  m.flat(centre,rise,(S.south+S.north)*.5,width,S.south-S.north,C.floor,M.wood);
  m.quad([wall,rise-.247,S.north],[S.start,rise-.247,S.north],
    [S.start,rise-.247,S.south],[wall,rise-.247,S.south],C.chalk,M.plaster);
  m.box(centre,rise-.135,S.south-.046,width,.275,.113,rail,M.oak);
  m.box(S.start-.034,rise-.129,(S.south+S.north)*.5,.079,.257,S.south-S.north,stile,M.oakY,48);
  m.box(wall,rise-.077,(S.south+S.north)*.5,.148,.292,S.south-S.north+.009,rail,M.oak,16);
  m.box(wall,rise-.253,(S.south+S.north)*.5,.181,.06,S.south-S.north+.039,stile,M.oak,16);
  m.at(S.start,0,S.north+first*.5,0,()=>flight(m,first,true));
  m.at(S.end,H,S.south-last*.5,pi,()=>flight(m,last,false));
  m.flat(S.start+.075,rise,S.south-last*.5,.15,last,C.floor,M.wood);
  m.box(S.start+.048,rise-.032,S.south-last*.5,.205,.067,last,stile,M.oak,48);
  // The inset well between the opposing rails is lined all the way to
  // the ground-floor enclosure. No cracks into the undercroft.
  m.flat((S.start+S.end)*.5,.041,S.split,S.run,gap,0x362b25,M.walnut);
  m.box((S.start+S.end)*.5,.114,S.split,S.run,.213,gap-.09,rail,M.oak,32);
  m.block((S.start+S.end-.039)*.5,S.split,S.run+.197,gap+.136);
  for(const s of signs)m.post(S.end,S.split+s*(gap*.5+.085),.137);
  // Short return joining the two square newels on the half landing.
  for(const y of [.247,.858])m.box(S.end,H+y,S.split,.086,.088,gap+.096,rail,M.walnut);
  m.box(S.end,H+.544,S.split,.051,.598,.049,stile,M.walnutY);
  m.block(S.end,S.split,.201,gap+.212)
}

export function staircase(m){
  m.batch('Stair');
  const width=S.wall-wall,centre=(wall+S.wall)*.5;
  m.stage.deck=2;
  m.stage.area(S.start,S.north,S.wall,S.south);
  m.block(S.wall+.028,(S.south+S.north)*.5,.061,S.south-S.north+.03);
  m.block((S.start+S.wall)*.5,S.north+.013,S.wall-S.start,.071);
  m.block((S.start+S.wall)*.5,S.south-.013,S.wall-S.start,.071);
  joinery(m);
  // Tall east wall and corner door surround, seen from the stairs.
  m.side(S.wall,(S.south+S.north)*.5,pi*.5,()=>{
    const w=S.south-S.north;
    m.face(0,ceiling*.5,0,w,ceiling,C.lime,M.wash);
    m.box(0,H+.123,.039,w,.246,.096,rail,M.walnut,2);
    m.box(0,H+.262,.048,w,.036,.109,stile,M.walnut,2);
    hang(m,'iron',-.181,H+1.716,.002,1.918,1.263,0x5b4330,.114);
    plaque(m,'small',1.217,H+1.412,.016,.251,.226);
    m.lamp(.071,H+3.156,1.193,3.73,0xffe2b5,.083,1,5.383,[0,-.777,-.63]);
    m.cyl(.071,H+3.245,1.193,.103,.149,C.bronze,M.brass,9);
    m.cyl(.071,H+3.173,1.193,.093,.023,0xffeed0,M.tube,9);
    m.cyl(.071,(H+3.295+ceiling)*.5,1.193,.008,ceiling-H-3.295,C.bronze,M.iron,5,false);
  });
  m.at(0,0,S.south,pi,()=>{
    m.face(-(S.start+S.wall)*.5,rise*.5,0,S.wall-S.start,rise,C.lime,M.wash);
    windows(m,-S.wall,-wall,ceiling,[
      [-7.112,5.057,2.138,1.564,.689],[-2.824,6.504,2.132,1.576,.63],
      [.082,8.134,.464,.966,.638],
      [1.817,8.134,.464,.966,.638],[3.552,8.134,.464,.966,.638]
    ],C.lime,M.wash,rise)
  });
  m.stage.deck=1;
  m.stage.area(wall,head,S.start,S.south);
  m.block(centre,S.south,width,.066);
  m.block(wall,(S.south+S.north)*.5,.059,S.south-S.north);
  m.at(wall,rise,(S.south+S.north)*.5,-pi*.5,()=>{
    const w=S.south-S.north;
    m.face(0,(ceiling-rise)*.5,0,w,ceiling-rise,C.lime,M.wash);
    m.box(0,.129,.037,w,.263,.076,rail,M.walnut,2);
    m.box(0,.271,.044,w,.042,.098,stile,M.walnut,2);
    hang(m,'lake',-.669,1.794,.002,1.96,1.289,0x5e3d2a,.095);
    plaque(m,'way',1.117,1.583,.006,.957,.264)
  });
  guard(m);
  m.box((wall+S.start)*.5,rise+.097,S.south-.041,S.start-wall,.199,.099,C.panel,M.oak,2);
  m.box((wall+S.start)*.5,rise+2.993,S.south-.055,S.start-wall,.084,.124,C.panel,M.oak,2);
  m.box(wall+.044,7.728,(S.south+S.north)*.5,.11,.095,S.south-S.north,C.panel,M.walnut);
  m.quad([wall,ceiling,S.north],[S.wall,ceiling,S.north],
    [S.wall,ceiling,S.south],[wall,ceiling,S.south],0xd7cebb,M.planks);
  for(let i=0;i<6;i++){
    const x=wall+width*(i+.5)/6;
    m.box(x,ceiling-.076,(S.north+S.south)*.5,.143,.166,S.south-S.north,C.panel,M.oakY,16)
  }
  pendant(m,-1.694,8.029,-4.188,ceiling,.257,7.8);
  pendant(m,3.102,6.405,-4.105,ceiling,.286,10.8);
  pendant(m,6.655,7.703,-4.966,ceiling,.255,6.65)
}
