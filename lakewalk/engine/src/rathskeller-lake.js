// The north- and west-facing stretches of Lakeview Lounge follow the
// exterior gallery's corner, mullions and door bays, in reverse order.
import {pi,sides,wing,corner,front,westX,northZ,returnZ} from './rathskeller-plan.js';
import {oak,oakY,steel,art,brass,white,hot,pewter,ceiling,board,ceramic} from './rathskeller-frame.js';
import {ink} from './rathskeller-print.js';
import {returnVent,speaker,slot} from './rathskeller-lamps.js';
import {curtainBay} from './rathskeller-sash.js';
import {flooring,wall} from './rathskeller-stone.js';

const stone=0xd7c29f,brushed=0xb8aca0;
const Z=-14.992,X=23.696,H=3.499;
export const loungeBar={x:36.89,z:-17.473};
function cladding(m,a,b,z){
  const x=(a+b)*.5,w=b-a;
  wall(m,a,b,z,H+.113,0xe4d9c2,false);
  m.box(x,.137,z+.034,w,.274,.071,0x6d5345,oak,2);
  m.box(x,.724,z+.021,w,.91,.039,0xb08b67,oakY,2);
  m.box(x,1.204,z+.076,w,.09,.194,0x765136,oak,2);
  m.box(x,3.373,z+.041,w,.262,.074,0xc6996b,oak,2)
}
function pendant(m,x,z){
  m.cyl(x,3.061,z,.012,.852,brushed,pewter,5,false);
  m.lathe(x,z,[[2.521,.228],[2.549,.219],[2.637,.055],[2.756,.04]],brushed,pewter,10);
  m.lathe(x,z,[[2.519,0],[2.519,.219]],0xfff7e2,white,10);
  m.halo(x,2.47,z,.751,0xfff7e2,.095);
  m.lamp(x,2.489,z,1.398,0xffecc6,.145,1,3.931)
}
function hole(m,x,z){
  m.lathe(x,z,[[H-.024,0],[H-.024,.104],[H-.024,.123,0xbeb7a7,pewter]],0xfffbdd,hot,8);
  m.lamp(x,H-.094,z,2.48,0xffeed6,.121,1,6.24)
}

// The espresso-coloured canopy continues past the bar, over the seating
// bays. Slats cross on two levels. The main runs are visible from the lake.
function grid(m,x,z,w,d,n,k){
  for(let i=0;i<=k;i++){
    const v=z+d*(i/k-.5);
    m.box(x,3.293,v,w+.124,.204,.112,0x855433,oak,16)
  }
  for(let j=0;j<=n;j++){
    const u=x+w*(j/n-.5);
    m.box(u,3.123,z,.124,.147,d+.137,0x8c5936,oak,16)
  }
  for(const s of sides){
    m.box(x,3.327,z+s*d*.5,w+.135,.064,.026,0x4c3929,steel);
    m.box(x+s*w*.5,3.31,z,.055,.046,d,0x5c3e2c,steel)
  }
}
function casing(m,x,z){
  m.box(x,H*.5,z,.461,H,.476,0x9c653e,oakY,48);
  m.block(x,z,.466,.477,.022);
  for(const y of [.047,1.172,3.1])m.box(x,y,z,.482,.029,.521,0x6e4c2f,steel);
  for(const y of [.129,3.349])m.box(x,y,z,.477,.121,.506,0xb9976e,oak)
}
function display(m,x,y,z,w,name){
  m.box(x,y,z,w+.146,w*.483+.124,.128,0x744830,oak,2);
  m.box(x,y,z+.064,w+.082,w*.483+.063,.023,0xdfd7bf,ceramic,2);
  m.face(x,y,z+.082,w,w*.481,0xe9d8b2,art,ink(name));
  m.lamp(x,y+.585,z+.418,.498,0xfff6ca,.117,1,2.158,[0,-.727,-.687])
}

function glazing(m){
  const dx=(wing-corner)/11,dz=(returnZ-front)/6;
  for(let i=0;i<11;i++){
    const x=corner+i*dx;
    m.along(x,northZ(x),x+dx,northZ(x+dx),w=>curtainBay(m,w,[1,3,9].includes(i),i===3))
  }
  for(let i=0;i<6;i++){
    const z=front+i*dz;
    m.along(westX(z+dz),z+dz,westX(z),z,w=>curtainBay(m,w,[1,4].includes(i),i===1))
  }
  const dzE=(Z-northZ(wing))/3;
  for(let i=0;i<3;i++)m.side(wing,northZ(wing)+(i+.5)*dzE,pi/2,()=>curtainBay(m,dzE,i===1,false));
  for(const [x,z] of [[wing,Z],[wing,northZ(wing)],[corner,front],[westX(returnZ),returnZ]]){
    m.box(x,H*.5,z,.112,H,.112,brushed,steel,48)
  }
}
export function lakeview(m){
  m.batch('Lakeview Lounge');
  flooring(m,corner,front,wing,Z,0,0xb59776,board);
  flooring(m,corner,Z,X,returnZ,0,0xb59776,board);
  flooring(m,westX(returnZ),returnZ,X,-1.73,0,0xb59776,board);
  m.flat((corner+wing)*.5,H,(front+Z)*.5,wing-corner,front-Z,0xf0ede1,ceiling);
  m.flat((corner+X)*.5,H,(Z-1.73)*.5,X-corner,Z+1.73,0xeee9df,ceiling);
  glazing(m);
  slot(m,34.565,-21.349,H,40.391);
  for(const x of [18.605,30.805,43.005,51.545])returnVent(m,x,H,-23.485);
  for(const x of [15.555,21.655,28.365,36.295,44.225,50.325])speaker(m,x,H,-22.875);
  for(const z of [-13.115,-7.015])speaker(m,17.385,H,z);
  m.side((X+wing)*.5,Z,pi,()=>{
    const w=wing-X;
    cladding(m,-w*.5,w*.5,0);
    display(m,-11.462,2.166,.107,3.101,'regatta');
    display(m,11.891,2.128,.107,2.792,'fields');
    for(const x of [-8.162,8.39]){
      m.box(x,H*.5,.24,.38,H,.53,0xb68d6a,oakY,48);
      m.block(x,.24,.381,.531)
    }
  });
  m.side(X,0,pi/2,()=>{
    cladding(m,Z,-1.719,0);
    display(m,-7.521,2.141,.122,3.495,'regatta');
    m.box(-11.854,1.352,.047,2.158,2.702,.166,0x7e5336,oakY,2);
    m.block(-11.854,.094,2.159,.224);
    for(const s of sides){
      m.box(-11.854+s*.526,1.537,.162,.843,1.966,.09,0x5d605c,pewter);
      m.cyl(-11.854+s*.124,1.159,.242,.024,.574,0x88724b,brass,6)
    }
    m.face(-11.854,2.825,.205,2.257,.307,0x373738,art,ink('lakesign'))
  });
  m.side((westX(returnZ)+X)*.5,-1.73,pi,()=>{
    const w=X-westX(returnZ);
    cladding(m,-w*.5,w*.5,0);
    m.face(.284,2.118,.126,2.601,.493,0x473629,art,ink('arrow'));
    m.box(.284,2.4,.094,2.702,.075,.236,0x774f33,oak,2)
  });
  // A low lintel and bronze frame mark the passage into the older room.
  m.side(14.321,-3.291,pi/2,()=>{
    m.box(0,3.186,0,3.09,.922,.256,0xb89562,oak,2);
    m.face(0,3.024,.14,2.167,.448,0xecc58a,art,ink('banner'));
    for(const s of sides)m.box(s*1.498,1.419,0,.186,2.838,.254,0x6a4630,oakY);
    m.face(0,2.743,.161,2.669,.033,0x613529,brass)
  });
  for(const z of [-17.528,-9.482])grid(m,18.911,z,7.698,2.426,6,2);
  grid(m,loungeBar.x,-18.036,8.937,5.759,8,5);
  for(const [x,z] of [[23.713,-19.02],[46.962,-18.301],[19.52,-12.433],[19.52,-4.843]]){
    casing(m,x,z)
  }
  for(const x of [16.565,20.343,24.12,27.891,31.614,35.39,39.118,42.857,46.623,50.369,53.466]){
    for(const z of [-22.218,-18.439])hole(m,x,z);
    if(x<22||x>31)pendant(m,x,-24.514)
  }
  for(const z of [-14.874,-11.569,-8.242,-5.132]){
    pendant(m,15.232,z);
    for(const x of [17.634,21.224])hole(m,x,z)
  }
  hole(m,16.506,-3.394);
  for(const x of [25.316,28.855,43.685,48.983,52.186])pendant(m,x,-16.539)
}
