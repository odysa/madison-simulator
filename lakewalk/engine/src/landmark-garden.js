import {PI,TAU,random} from './geo.js';
import {shade} from './mesh.js';
import {hipRoof,gable,entrance,plaque,steps} from './landmark-kit.js';

const cedar=0x604338,stone=0xcdac86,wall=0xfad2bb,lattice=0xecd6b4;

// Curving beds at the Allen Centennial Garden are low enough to step over.
// The late-season planting mixes golden seed heads, chrysanthemums and russet foliage.
function beds(m,w){
  const rand=random(125845);
  const plant=(x,z,h,color,petals)=>{
    const y=w.altitude(x,z)+.05;
    const leaf=rand()>.5?0x616c37:0x819047;
    for(let j=0;j<petals;j++){
      const a=TAU*(j+rand()*.42)/petals;
      const H=h*(.44+rand()*.57),r=(.23+rand()*.73)*h;
      const u=Math.sin(a),v=Math.cos(a),W=h*(.06+rand()*.16);
      const P=[x+u*r,y+H,z+v*r],A=[x+v*W,y,z-u*W],B=[x-v*W,y,z+u*W];
      const Q=[x+u*r*.36,y+H*.72,z+v*r*.36];
      m.tri(A,Q,B,leaf);
      m.tri(A,P,Q,shade(leaf,1.22));
      m.tri(Q,P,B,shade(leaf,.93));
      if(j%2!==0)continue;
      const d=h*(.117+rand()*.078),bx=P[0],by=P[1],bz=P[2];
      const top=[bx,by+d*.831,bz],co=shade(color,.912+.192*rand());
      for(let i=0;i<5;i++){
        const pt=t=>[bx+d*Math.sin(t*TAU/5),by+d*(i%2)*.21,bz+d*Math.cos(t*TAU/5)];
        m.tri(pt(i),pt(i+1),top,shade(co,.842+i*.063))
      }
    }
  };
  const planter=(x,z,a,b,angle,co,count,h)=>{
    const c=Math.cos(angle),s=Math.sin(angle);
    const pos=(t,r)=>[x+r*(c*a*Math.cos(t)-s*b*Math.sin(t)),z+r*(s*a*Math.cos(t)+c*b*Math.sin(t))];
    const p=(t,r,y)=>{
      const [X,Z]=pos(t*TAU/24,r);
      return [X,w.altitude(X,Z)+y,Z]
    };
    for(let i=0;i<24;i++){
      const t=i+.995;
      m.quad(p(i,1,-.078),p(t,1,-.078),p(t,1,.148),p(i,1,.148),0xa68e6b);
      m.quad(p(i,1,.148),p(i,.932,.149),p(t,.932,.149),p(t,1,.148),i%2?0xc5ae88:0xd4bf99);
      m.tri(p(i,.958,.092),p(i,0,.196),p(i+1,.958,.092),0x644933)
    }
    for(let i=0;i<count;i++){
      const r=Math.sqrt((i+.31)/count)*.927;
      const [X,Z]=pos(i*2.3999,r);
      plant(X,Z,h*(1.421-r*.756+.236*rand()),rand()<.803?co:0xe1a726,9)
    }
  };
  const fire=0xd76627,burgundy=0xa73e44,gold=0xf7bc38;
  planter(-1080.25,16.5,4.1,2.35,.354,burgundy,42,.681);
  planter(-1074.425,13.073,5.761,2.046,-.496,gold,28,.568);
  planter(-1098.198,17.046,5.129,2.56,.081,fire,31,.633);
  planter(-1094.946,4.897,5.759,1.563,.082,gold,21,.654);
  planter(-1080.12,30.066,4.027,2.123,-.302,fire,19,.567)
}

export function residence(m,b,w,lod){
  const y=b[3],a=.078;
  const local=t=>m.at(b.x,y,b.z,a+t);
  local(0);
  // The 19th century Agricultural Dean's Residence has intersecting gables
  // and an octagonal corner turret with a tall conical slate roof.
  m.box(-.894,7.645,.035,17.472,.833,13.888,wall,7,2.18);
  hipRoof(m,-.694,7.949,.005,19.128,15.028,5.322,0xc4bdb9,13,.956);
  m.box(-2.38,4.028,6.662,5.508,7.986,1.214,wall,7,2.183);
  gable(m,-2.38,7.874,7.338,5.497,4.479,7.731,0xd9b491,12,0xbdb7ad,.338);
  m.panel(-2.38,9.547,7.423,2.608,2.693,0xe9d5b7,16,2);
  m.panel(-2.38,5.879,7.384,4.536,3.547,0xf0dfc8,16,2,1);
  const tx=-7.423,tz=4.668;
  m.cyl(tx,3.918,tz,2.338,8.542,0xb46542,8);
  m.cyl(tx,8.311,tz,2.578,.399,cedar,8);
  m.cyl(tx,10.583,tz,2.739,4.217,0x5a514d,8,.102);
  m.cyl(tx,13.062,tz,.074,1.122,0xa89058,6,.021);
  m.box(5.78,10.367,-3.21,1.169,5.725,1.382,wall,7,2.13);
  m.box(5.78,13.303,-3.21,1.338,.229,1.59,0x8d5340);
  if(lod===2)return;
  for(const h of [.451,3.919,7.702]){
    m.cyl(tx,h,tz,2.423,.273,stone,8);
    m.box(-2.373,h,7.305,5.771,.227,.379,stone)
  }
  for(let j=-2;j<3;j++){
    local(0);
    const [x,,z]=m.point(tx,0,tz);
    m.at(x,y,z,a+(j+.5)*PI/4);
    for(let h of [2.247,5.887]){
      m.panel(0,h,2.194,1.726,3.013,0xf6e6d7,16);
      m.box(0,h-1.112,2.24,1.377,.122,.268,stone)
    }
    m.box(0,8.064,2.236,1.884,.276,.338,lattice)
  }
  local(0);
  m.box(-2.371,3.814,7.354,5.78,.357,.771,cedar);
  entrance(m,-2.392,.692,7.396,2.082,2.593,2,stone);
  steps(m,-2.389,.67,7.785,3.344,5,1.912,.845,true,0xb99c75);
  // Wraparound porch and carved woodwork.
  m.box(4.842,.238,7.218,9.627,.511,2.666,stone);
  m.box(4.837,3.805,7.218,9.971,.334,2.948,cedar);
  hipRoof(m,4.837,3.916,7.218,10.294,3.297,1.229,0xb2aca1,13,.906);
  for(let j=0;j<5;j++){
    let x=.462+j*2.244;
    m.box(x,.893,8.318,.329,.924,.343,cedar);
    m.cyl(x,2.398,8.318,.124,2.463,lattice,8,.092);
    m.box(x,3.516,8.318,.36,.221,.363,lattice);
    for(let s of [-1,1])m.tube([x,3.095,8.318],[x+s*.543,3.674,8.318],.065,.065,lattice,5)
  }
  m.box(4.959,1.394,8.318,9.328,.117,.187,lattice);
  if(lod===0){
    for(let i=0;i<45;i++)m.box(.489+i*.204,.973,8.319,.074,.835,.094,lattice);
    plaque(m,'ALLEN CENTENNIAL GARDEN',4.918,3.818,8.753,6.686,.604);
    for(let s of [-1,1]){
      m.tube([-2.378+s*2.941,7.676,7.801],[-2.379,12.449,7.801],.118,.118,lattice,5);
      for(let j=0;j<7;j++){
        const u=-2.379+s*(.142+j*.385),H=12.206-j*.636;
        m.box(u,H-.148,7.723,.075,.327,.09,lattice)
      }
    }
    m.at();
    beds(m,w)
  }
  m.at()
}
