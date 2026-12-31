import {M,C,pi,tau,signs,hash,shade,cap,field} from './redgym-kit.js';
import {rise,hall,lounge} from './redgym-plan.js';
import {front,left,right} from './redgym-hall.js';
import {localRoom,L,R} from './redgym-lounge.js';
import {art,plaque} from './redgym-print.js';
import {journal} from './redgym-tables.js';

export const fanAxis={x:8.107,y:rise+6.146,z:lounge.z+.28};

function blades(m){
  for(let j=0;j<6;j++)m.side(0,0,j*tau/6,()=>{
    // Shallow camber and a dark tip fence. The blades turn together as
    // one small mesh around the motor, clear of the suspended panels.
    const A=[.146,-.012,-.053],B=[1.52,-.026,-.09];
    const D=[.146,.019,.063],E=[1.472,.017,.105];
    const d=p=>[p[0],p[1]-.022,p[2]];
    m.quad(A,D,E,B,0x69746f,M.enamel);
    m.quad(d(A),d(B),d(E),d(D),0x575e59,M.enamel);
    m.quad(B,E,d(E),d(B),C.iron,M.iron);
    m.quad(A,B,d(B),d(A),0x525f58,M.enamel);
    m.quad(D,d(D),d(E),E,0x656d63,M.enamel);
    m.box(1.48,.031,.001,.069,.09,.186,0x414642,M.iron);
    m.box(.176,.0,0,.143,.066,.133,C.iron,M.enamel)
  });
  m.lathe(0,0,[[-.128,0],[-.091,.156],[-.05,.199],[.024,.199],[.056,.142],[.057,0]],0x595e56,M.iron,12);
}
function bin(m,x,z,c){
  m.at(x,0,z,0,()=>{
    m.lathe(0,0,[[.018,.201],[.063,.217],[.599,.24],[.725,.251],[.732,.248],
      [.742,.217,0x252525],[.678,.217,0x292626],[.305,.175,0x2c2926],[.301,0,C.iron]],c,M.enamel,16);
    m.cyl(0,.023,0,.202,.043,C.iron,M.rubber,12);
    for(let j=0;j<22;j++){
      const r=tau/22;
      const point=(i,y,d)=>[d*Math.sin(i*r),y,d*Math.cos(i*r)];
      const lip=k=>.656+hash(k%22,3)*.042;
      const a=point(j,lip(j),.255),b=point(j+1,lip(j+1),.255);
      const u=point(j,.744,.252),v=point(j+1,.744,.252);
      m.quad(a,b,v,u,shade(0x242222,.82+.576*hash(j)),M.hide);
      m.quad(u,v,point(j+1,.728,.209),point(j,.728,.209),0x222321,M.hide)
    }
    m.lathe(0,0,[[.735,.267],[.762,.272],[.789,.266],[.805,.225],
      [.808,.151],[.786,.139],[.742,.154]],0x343a3e,M.enamel,18);
    for(const s of signs){
      const u=pi*.5+s*.81;
      m.side(0,0,u,()=>{
        m.box(0,.437,.232,.189,.169,.016,0xe2e5d7,M.enamel,2);
        art(m,c===0x4a514e?'trash':'water',0,.439,.242,.142,.157)
      })
    }
    m.post(0,0,.276)
  })
}
function rack(m,x,z){
  m.side(x,z,pi*.5,()=>{
    const h=1.327,w=.914;
    m.box(0,.116,0,w,.215,.447,0x855434,M.walnut,32);
    for(const s of signs){
      m.box(s*.429,h*.5,-.067,.048,h,.358,0xbd8448,M.oakY);
      m.box(s*.421,h+.017,-.055,.059,.051,.354,C.oak,M.oak);
    }
    m.box(0,.728,-.166,w,1.25,.09,0x6a3f2a,M.oakY,2);
    for(let i=0;i<3;i++){
      const y=.204+i*.343;
      m.box(0,y,.024,w,.041,.368,C.oak,M.oak);
      m.box(0,y+.061,.159,w,.103,.037,C.panel,M.walnut);
      for(let j=0;j<3;j++){
        const u=(j-1)*.268;
        const length=.036+.066*hash(i,j);
        m.box(u,y+.157,-.052,.205,.28,length,C.paper,M.plaster);
        art(m,['study','make','light','meet','visit','event','notepad','welcome','sheet'][i*3+j],u,y+.161,length*.5-.05,.212,.271)
      }
    }
    m.box(0,1.286,.054,w,.207,.078,0xa26539,M.oak);
    art(m,'letters',0,1.288,.097,.439,.173,M.paper);
    m.block(0,0,w,.491)
  })
}
function outlet(m,x,z,y=.37){
  m.box(x,y,z,.097,.128,.022,0xb8b3a3,M.enamel,2);
  for(const j of signs){
    m.face(x,y+j*.029,z+.014,.043,.039,0xe4dfcd,M.enamel);
    for(const k of signs)m.face(x+.011*k,y+j*.029+.007,z+.016,.005,.016,C.iron,M.iron)
  }
}

function hardware(m){
  const c=0x979b89;
  for(const s of signs){
    // Restraint plates and round conduit beside the light under the sash.
    const x=s*(R-.524);
    m.rod([x,.18,.068],[x,2.913,.068],.015,c,M.iron,6);
    for(const y of [.31,1.49,2.712])m.box(x,y,.078,.059,.031,.043,C.nickel,M.nickel,2);
    for(const [a,b]of [[x,2.753],[s*.071,2.513]])m.box(a,b,.124,.149,.117,.098,c,M.paint,2);
    outlet(m,x-s*.246,.068,.299);
    m.rod([x-s*.109,.099,.113],[s*2.36,.099,.113],.018,C.nickel,M.iron,5)
  }
}
function coat(m,x,z,a,c){
  // A closed soft daypack with canvas straps. Keep the bag against an
  // end panel so it never obstructs a door or interferes with a chair.
  m.side(x,z,a,()=>{
    m.box(0,.209,0,.294,.37,.145,c,M.fabric);
    m.lathe(0,0,[[.363,.077],[.422,.072],[.469,.018]],c,M.fabric,7);
    m.box(0,.146,.09,.241,.16,.065,shade(c,1.15),M.fabric);
    m.box(0,.211,.124,.242,.016,.016,0x302c24,M.hide);
    m.rod([-.038,.391,0],[-.024,.459,.003],.012,C.rail,M.hide,5);
    m.rod([-.024,.459,.003],[.043,.406,.001],.012,C.rail,M.hide,5);
    for(const s of signs){
      m.rod([s*.115,.367,.03],[s*.133,.224,.016],.019,0x403632,M.hide,5);
      m.box(s*.121,.127,.027,.016,.231,.046,C.rail,M.hide);
    }
    m.face(0,.268,.074,.066,.033,0xa6865e,M.hide);
    m.block(0,.027,.293,.239,.033)
  })
}

function cases(m){
  // A freestanding glazed showcase, set back along the gallery wall.
  // Lamps in the top rail provide a narrow local pool over the books.
  m.at(-2.935,0,-35.893,-pi*.5,()=>{
    const w=2.021;
    m.box(0,.453,0,w,.9,.619,0x6c432d,M.walnut,32);
    m.box(0,.062,0,w+.116,.127,.687,0x4c3026,M.walnut,32);
    for(let i=0;i<3;i++)field(m,(i-1)*.632,.498,.313,.622,.584,0x875634);
    cap(m,0,.951,0,w+.064,.711,.096,C.oak,M.oak,.017,true);
    for(const s of signs)for(const t of signs){
      m.box(s*.967,1.421,t*.285,.052,.968,.052,C.panel,M.oakY,48)
    }
    m.box(0,1.431,-.29,w,.956,.064,0xd2bf95,M.panel,2);
    m.pane(0,1.431,.279,w-.108,.943,0xb6b1a8);
    for(const s of signs)m.side(s*.965,0,s*pi*.5,()=>m.pane(0,1.436,0,.56,.934,0xaea296));
    cap(m,0,1.995,0,w+.111,.746,.098,C.panel,M.oak,.014,true);
    m.box(0,1.89,.109,w-.142,.029,.081,0xffe4a6,M.tube,16);
    m.lamp(0,1.852,.081,.74,0xffe1aa,.166,2,2.246);
    art(m,'armory',-.272,1.491,-.252,1.081,.713,M.art);
    plaque(m,'history',.548,1.477,-.251,.454,.253,C.panel);
    for(let j=0;j<3;j++){
      journal(m,(j-1)*.521,.951,.021,(j-1)*.183,['paper','visit','notepad'][j],false)
    }
    m.block(0,0,w+.133,.736)
  });
}

export function details(m){
  m.stage.deck=1;
  m.batch('Fittings');
  localRoom(m,()=>{
    bin(m,R-.346,L-1.334,0x225383);
    hardware(m);
  });
  m.at(0,rise,0,0,()=>{
    rack(m,right-.314,lounge.far-1.713);
    cases(m);
    coat(m,-9.13,-27.139,.162,0x385247);
    bin(m,left+.487,-40.382,0x28507c);
    bin(m,left+.487,-41.041,0x4a514e);
    for(const s of signs){
      m.side(s<0?left:right,0,s*pi*.5,()=>{
        for(const z of [-13.128,-15.754,-32.09,-39.124])outlet(m,s*z,.101);
        m.rod([s*hall,3.027,.124],[s*front,3.027,.124],.011,0xd1cabe,M.iron,6);
        for(const z of [-9.703,-12.917,-16.462])m.box(s*z,3.027,.124,.063,.144,.067,0xd1c6a6,M.enamel,2)
      })
    }
  });
  const {x,y,z}=fanAxis;
  m.cyl(x,(rise+10.3+y)*.5,z,.019,rise+10.3-y,C.iron,M.iron,7,false);
  m.cyl(x,y+.116,z,.122,.192,0x505957,M.enamel,12);
  m.cyl(x,y+.207,z,.145,.024,C.iron,M.iron,10);
  m.batch('Fan');
  m.at(x,y,z,0,()=>blades(m))
}
