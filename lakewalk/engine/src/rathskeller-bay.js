// The curved nine-light bay, raised apron and the low, brass-trimmed
// glazed entrance passage where the old and new parts of the Union meet.
import {pi,turn,sides,bow,shoulders} from './rathskeller-plan.js';
import {tints as t,plaster,oak,oakY,lead,brass,pewter,paint,terrazzo,art,iron,linen,hot,steel,ceiling} from './rathskeller-frame.js';
import {bowWindow,returnDoor} from './rathskeller-sash.js';
import {flooring,wall,dado} from './rathskeller-stone.js';
import {ink} from './rathskeller-print.js';

const fixed=0x312d2b;
function stage(m){
  m.block(0,-.433,6.629,3.796);
  m.box(0,.144,-.433,6.559,.288,3.764,0x302320,oak,32);
  m.box(0,.284,-.418,6.632,.039,3.814,0x704628,oak);
  m.box(0,.139,1.461,6.59,.231,.059,0x392925,oak);
  m.box(0,.08,1.643,4.06,.159,.384,0x5b3426,oak,32);
  m.box(0,.158,1.654,4.12,.02,.416,0x9a6338,oak);
  m.block(0,1.654,4.12,.413);
  // Retracted screen, a short lighting pipe and twin line arrays.
  m.box(0,3.758,1.082,4.756,.167,.216,0x2b2724,steel);
  m.box(0,3.644,1.118,4.604,.088,.097,0x403c38,iron);
  m.rod([-3.163,3.88,1.503],[3.163,3.88,1.503],.038,0x282325,steel,7,true);
  for(const x of [-2.922,-1.354,0,1.354,2.922]){
    m.cyl(x,4.048,1.503,.014,.392,0x473328,steel,5,false)
  }
  for(const s of sides){
    m.side(s*3.478,1.075,s*.238,()=>{
      for(let i=0;i<3;i++){
        const h=2.794+.194*i;
        m.box(0,h,.148,.526,.191,.332,fixed,iron);
        m.face(0,h,.316,.503,.161,0x1c1715,linen);
        for(const k of sides)m.box(.255*k,h,.204,.041,.043,.166,0x46433e,steel)
      }
      for(const k of sides)m.rod([k*.188,3.344,.091],[k*.188,3.621,.06],.014,0x413c39,iron,5);
      m.block(0,.148,.528,.332)
    });
    for(const x of [.474,1.867,2.472])m.side(s*x,1.49,0,()=>{
      m.box(0,3.801,0,.187,.156,.199,fixed,iron);
      m.tube([0,3.74,0],[0,3.612,-.128],.075,.113,0x352f31,iron,9,true);
      m.rod([0,3.602,-.128],[0,3.59,-.14],.085,0x443a33,lead,8,true)
    });
    // Low monitor wedges keep the glazed bay visible between performances.
    m.side(s*2.742,.878,s*.253,()=>{
      const face=[[.305,-.19],[.535,-.17],[.54,.03],[.363,.169],[.305,.169]];
      for(let i=1;i<face.length;i++){
        const [a,d]=face[i-1],[b,e]=face[i];
        m.quad([-.262,a,d],[.262,a,d],[.262,b,e],[-.262,b,e],i===3?0x191919:0x302827,i===3?linen:steel)
      }
      for(const d of sides)for(let i=2;i<face.length;i++){
        const P=j=>[d*.262,...face[j]];
        m.tri(P(0),P(d>0?i-1:i),P(d>0?i:i-1),0x403932,iron)
      }
    })
  }
  m.side(1.887,.304,.309,()=>{
    m.cyl(0,.902,0,.013,1.164,0x4a4341,pewter,7);
    m.cyl(0,1.61,0,.008,.306,0x2b251f,steel,6);
    m.cyl(0,1.465,0,.024,.097,0x3b3533,steel,6);
    m.rod([0,1.727,0],[-.301,1.805,.194],.011,0x342e2a,steel,6);
    m.rod([-.28,1.8,.173],[-.342,1.822,.231],.025,0x78675c,pewter,8,true);
    for(let j=0;j<3;j++)m.side(0,0,j*turn/3,()=>m.rod([0,.492,0],[0,.318,.3],.014,0x423d37,lead,5))
  })
}

export function northBay(m){
  m.batch('Rotunda');
  const y=3.632;
  const P=(i,h=0,d=0)=>[(bow.r-d)*Math.sin(i/9),h,bow.z-(bow.r-d)*Math.cos(i/9)];
  const [X,,Z]=P(9);
  m.stage.area(-9.913,Z,10.891,0);
  m.stage.area(-X,bow.z-bow.r,X,Z);
  // Carry both slabs exactly to the angled cheek walls. The gallery
  // overlooks the back of the rotunda, so filling the bounding rectangle
  // here would expose indoor terrazzo and ochre plaster on the Terrace.
  const ends=[...shoulders.slice(0,2),[-X,Z],[0,Z],[X,Z],...shoulders.slice(4)];
  const divisions=[-9.151,-8.663,-4.153,4.153,8.663];
  for(let i=1;i<ends.length;i++){
    const [a,p]=ends[i-1],[b,q]=ends[i];
    const cuts=[a,...divisions.filter(x=>x>a&&x<b),b];
    const depth=x=>p+(q-p)*(x-a)/(b-a);
    for(let j=1;j<cuts.length;j++){
      const l=cuts[j-1],r=cuts[j],A=depth(l),B=depth(r);
      m.quad([l,0,0],[r,0,0],[r,0,B],[l,0,A],t.floor,terrazzo);
      m.quad([l,y,A],[r,y,B],[r,y,.091],[l,y,.091],0xc39056,plaster)
    }
  }
  for(let i=-4;i<=4;i++){
    const a=P(i*2-1),b=P(i*2+1),c=P(i*2-1,y),d=P(i*2+1,y);
    m.tri([0,0,Z],b,a,t.floor,terrazzo,[0,-Z,b[0],-b[2],a[0],-a[2]]);
    m.tri([0,y,Z],c,d,0xc39056,plaster);
    m.along(a[0],a[2],b[0],b[2],w=>bowWindow(m,w+.002,i%2));
    m.along(...[a[0],a[2],b[0],b[2]],w=>{
      m.box(0,3.422,.167,w+.064,.126,.287,0x93572a,oak);
      m.box(0,3.513,.231,w+.081,.047,.334,0xdaaa68,paint)
    })
  }
  const wrap=(a,b,x,z)=>m.along(a,b,x,z,w=>wall(m,-w*.5,w*.5,0,3.674));
  for(const i of [0,1,3,4])wrap(...shoulders[i],...shoulders[i+1]);
  wrap(10.891,-1.734,8.637,-1.736);
  wrap(8.637,-1.736,8.637,.225);
  // Closed returns are outside the visit, including for a direct
  // multiplayer position probe that did not approach along the floor.
  m.block(9.764,-.867,2.254,1.734);
  m.block(-8.896,-.866,.518,1.732);
  m.along(-9.894,-1.732,-9.931,-5.533,w=>returnDoor(m,w));
  wrap(-9.894,-1.732,-8.637,-1.732);
  wrap(-8.637,-.062,-8.637,-1.732);
  // The short glazed return is the door carrying the Rathskeller sign.
  m.along(10.891,-4.954,14.321,-4.82,w=>returnDoor(m,w,'metal'));
  flooring(m,10.891,-4.965,14.321,-1.734);
  m.flat(12.625,3.633,-3.349,3.492,-3.261,0xcbb599,ceiling);
  // Looking down the food line one sees the Terrace beyond this
  // vestibule. Both doors are held open on their returns.
  flooring(m,10.891,-1.734,14.321,0);
  m.flat(12.606,3.433,-.866,3.444,-1.769,0xc7a170,ceiling);
  wrap(10.891,0,10.891,-1.734);
  wrap(14.321,-1.734,14.321,0);
  m.box(12.606,3.109,-1.702,3.419,1.051,.229,0xab8057,plaster);
  m.side(12.606,-1.835,pi,()=>m.face(0,2.924,0,1.714,.412,0xe6cfa3,art,ink('der')));
  for(const s of sides){
    const x=12.606+s*1.48;
    m.block(x,-.551,.188,1.166);
    m.box(x,1.155,-.551,.084,2.31,1.166,0x674b2c,oakY);
    m.box(x,1.655,-.55,.099,.821,.936,0x846548,pewter);
    m.box(x-s*.082,.869,-.896,.081,.484,.068,0x947849,brass)
  }
  for(const x of [10.318,14.214])for(const z of [-4.651,-1.913]){
    m.box(x,1.82,z,.388,3.643,.367,0x6d573e,oakY);
    m.block(x,z,.388,.367)
  }
  for(const x of [-8.7,-5.698,0,5.698,8.7,12.465]){
    m.lathe(x,-3.333,[[3.602,0],[3.602,.092],[3.632,.106,0x77644f,brass]],0xffe6ad,hot,8);
    m.lamp(x,3.544,-3.333,1.515,0xffdfbb,.091,1,5.58)
  }
  for(const s of sides){
    for(const [x,z,a] of [[1.34,-5.392,.18],[3.558,-3.78,.722]]){
      m.side(s*x,z,s*a,()=>{
        m.block(0,0,.521,.521,.039);
        m.box(0,1.844,0,.496,3.688,.496,0xc79464);
        for(let i=0;i<4;i++)m.side(0,0,i*pi/2,()=>{
          dado(m,0,.254,.586);
          m.face(0,3.012,.261,.549,.518,0x70392c,art,ink('medal'))
        });
        for(const h of [2.771,3.273])m.box(0,h,0,.596,.047,.596,0xdbc198,paint)
      })
    }
  }
  stage(m)
}
