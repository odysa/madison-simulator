import {C,M,pi,signs,shade,cap,archField,ring} from './redgym-kit.js';
import {stair as S,rise,entry,head,hall,portal} from './redgym-plan.js';
import {entrance} from './redgym-sash.js';
import {openPair,door} from './redgym-doors.js';
import {plaque,hang,exitSign} from './redgym-print.js';
import {pendant,batten,wallLight} from './redgym-fixtures.js';

const wall=-4.192,outer=-9.312,ceiling=9.792,slab=rise-.247;
const high=S.split+.272;
const half=1.253,passage=1.473,end=-16.212;

function baseboard(m,a,b,c=C.panel){
  const x=(a+b)*.5;
  m.box(x,.111,.026,b-a,.222,.063,c,M.walnut,2);
  m.box(x,.232,.031,b-a,.038,.078,shade(c,1.128),M.oak,2);
  m.box(x,.041,.056,b-a,.083,.069,shade(c,.718),M.walnut,2)
}
function groundWall(m){
  const h=2.173;
  for(const [a,b]of [[outer,portal-half],[portal+half,S.wall]]){
    m.side(0,head,0,()=>{
      m.face((a+b)*.5,slab*.5,0,b-a,slab,C.lime,M.wash);
      baseboard(m,a,b)
    });
    m.block((a+b)*.5,head,b-a,.121)
  }
  m.side(portal,head,0,()=>{
    archField(m,0,h,0,half,slab,C.lime,M.wash);
    ring(m,0,h,.041,half,.116,head-hall+.044,C.brick,M.bond,24);
    for(const j of signs){
      // The inner arris of each 132 mm jamb meets the arch intrados.
      const x=j*(half+.066),d=head-hall+.089;
      m.box(x,h*.5,.043-d*.5,.132,h,d,C.brick,M.bond,48);
      m.box(x,h-.072,.063,.21,.169,.181,C.sill,M.sill,2);
      m.box(x,.176,.063,.21,.352,.181,C.sill,M.sill,2);
      m.block(x,.048-d*.5,.16,d)
    }
  });
  // Brass building directory and the first original historical panel.
  m.side(entry,head,0,()=>{
    hang(m,'armory',-.21,2.177,.007,2.239,1.475,C.panel,.123);
    plaque(m,'history',1.413,1.645,.009,.474,.274);
    plaque(m,'stair',-.184,.987,.015,1.418,.421);
    wallLight(m,-.2,3.227,.021,2.181,1.18)
  });
  // The broad lobby retains the stained-wood transition up to the
  // tower doors on the west. Keep the landing outside the walking mesh.
  m.at(outer,0,(head+S.south)*.5,-pi*.5,()=>{
    const w=S.south-head;
    m.face(0,slab*.5,0,w,slab,C.lime,M.wash);
    baseboard(m,-w*.5,w*.5);
    m.at(.177,.496,0,0,()=>door(m,0,0,1.593,2.353,true,null,true));
    m.block(.177,.766,2.179,1.564);
    for(let j=0;j<3;j++)cap(m,.177,.496-j*.165, .435+j*.312,2.137,.872,.267,C.stair,M.oak,.018);
    for(const s of signs){
      const x=.177+1.003*s;
      m.cyl(x,.547,1.266,.024,.99,C.iron,M.iron,7);
      m.rod([x,1.003,1.367],[x,1.395,.495],.031,C.iron,M.iron,7,true);
      m.rod([x,1.395,.495],[x,1.395,.033],.031,C.iron,M.iron,7,true)
    }
    m.block(0,0,w,.142)
  });
  // Enclosure under the return flight. The slim butt at its north end
  // is the timber post seen beside the first riser.
  m.at(S.start,0,(S.south+high)*.5,pi*.5,()=>{
    const w=S.south-high;
    m.face(0,slab*.5,0,w,slab,C.lime,M.wash);
    m.face(0,slab+.133,0,w,.287,C.panel,M.oak);
    baseboard(m,-w*.5,w*.5);
    plaque(m,'entry',0,1.647,.02,1.796,.985);
    m.box(-w*.5,.5*slab,.049,.17,slab,.114,C.panel,M.walnutY,2);
    m.block(0,0,w,.194)
  });
  m.block(-.122,S.south,2.348,.094)
}

function canopy(m){
  const w=wall-outer;
  m.quad([outer,slab,head],[wall,slab,head],[wall,slab,S.south],[outer,slab,S.south],C.chalk,M.planks);
  for(let i=0;i<6;i++){
    const x=outer+.854+i*1.63;
    m.box(x,slab-.134,(head+S.south)*.5,.143,.272,S.south-head,0x864c2f,M.oakY,16);
    m.box(x,slab-.225,(head+S.south)*.5,.198,.082,S.south-head,0x6b3c26,M.oakY,16)
  }
  // Counter-brick returns around the deep round-arched entrance reveal.
  m.side(entry,S.south,pi,()=>{
    const r=2.314,depth=1.233;
    for(const [l,h]of [[entry-S.start,-r],[r,entry-outer]]){
      m.face((l+h)*.5,rise*.5,0,h-l,rise,C.lime,M.wash);
      baseboard(m,l,h);
      m.block((l+h)*.5,0,h-l,.105)
    }
    for(const s of signs){
      m.box(s*(r+.058),slab*.5,depth*.5,.121,slab,depth,C.brick,M.bond,16);
      m.block(s*(r+.061),.779,.134,1.566)
    }
    m.block(0,.664,2*r,1.074);
    entrance(m)
  });
  m.box(entry,4.554,S.south-.742,4.852,.163,1.564,C.lime,M.wash,16);
  m.block(entry,head+.091,3.946,.157);
  pendant(m,-5.624,3.667,-4.073,slab,.225,7.251);
  pendant(m,-1.804,3.671,-4.795,slab,.236,7.517);
  m.lamp(.29,3.697,-5.997,1.327,0xffd499,.367,2,5.37)
}

// A short public passage beneath the upper landing. The flanking doors
// stop at the thresholds of the suites. No private rooms are represented.
function lowerHall(m){
  m.batch('Passage');
  const L=end,H=3.816,d=hall-L,z=(hall+L)*.5;
  const a=portal-passage,b=portal+passage;
  m.stage.area(a,L,b,head);
  m.flat(portal,0,z,2*passage,d,0xc68850,M.wood);
  m.flat(portal,0,(head+hall)*.5,half*2,head-hall,0xbf875a,M.wood);
  m.box(portal,.003,head,half*2,.009,.081,C.brass,M.brass,32);
  for(const j of signs){
    m.at(portal+j*passage,0,z,j*pi*.5,()=>{
      m.face(0,H*.5,0,d,H,j<0?C.brick:C.lime,j<0?M.bond:M.wash);
      baseboard(m,-d*.5,d*.5);
      door(m,-1.167*j,.014,1.883,2.358,true);
      m.block(0,0,d,.174);
      m.block(-1.167*j,.094,1.928,.208);
      for(const i of [0,1]){
        hang(m,i?j>0?'spring':'autumn':j>0?'dance':'current',j*(1.043+i*1.479),1.64,.023,.88,1.111,C.rail,.066)
      }
      plaque(m,'small',-2.638*j,1.579,.012,.261,.236)
    });
    m.block(portal+j*(passage+half)*.5,hall,passage-half,.088);
    m.side(portal+j*(passage+half)*.5,hall,pi,()=>m.face(0,H*.5,0,passage-half,H,C.lime,M.wash))
  }
  m.side(portal,hall,pi,()=>{
    archField(m,0,2.173,0,half,H,C.lime,M.wash,24);
    ring(m,0,2.173,.026,half,.069,.055,C.brick,M.bond,24);
    exitSign(m,0,3.659,.108)
  });
  m.side(portal,L,0,()=>{
    m.face(0,H*.5,0,passage*2,H,C.brick,M.bond);
    baseboard(m,-passage,passage);
    hang(m,'lake',0,1.873,.017,2.172,1.429,C.oak,.12);
    plaque(m,'small',.68,.855,.029,.306,.268);
    wallLight(m,0,2.898,.087,1.612,.83);
    m.block(0,0,2*passage,.269)
  });
  m.quad([a,H,L],[b,H,L],[b,H,hall],[a,H,hall],C.chalk,M.plaster);
  for(let i=0;i<3;i++){
    const q=hall-(i+.5)*d/3;
    m.box(portal,H-.115,q-1.175,2*passage,.21,.139,C.panel,M.oak,16);
    batten(m,portal,3.227,q,pi*.5,1.584,H,1.663,true)
  }
}

function landing(m){
  const roof=ceiling-rise,r=1.344,h=2.896;
  m.batch('Landing');
  m.stage.deck=1;
  m.stage.area(portal-r,hall,portal+r,head);
  m.side(0,head,0,()=>{
    for(const [a,b]of [[wall,portal-r],[portal+r,S.wall]]){
      m.face((a+b)*.5,(ceiling+rise)*.5,0,b-a,roof,C.lime,M.wash);
      m.at(0,rise,0,0,()=>baseboard(m,a,b));
      m.block((a+b)*.5,0,b-a,.166)
    }
    m.face(portal,rise+(h+roof)*.5,0,2*r,roof-h,C.lime,M.wash);
    plaque(m,'gallery',portal,rise+3.651,.036,1.646,.484);
    m.lamp(portal,rise+2.441,.424,1.166,0xffdda9,.325,0,3.5)
  });
  // The wall below the elevated balcony surrounds the ground-floor arch.
  // The inner edge is outside the circulation ring at the landing.
  m.side(0,head,0,()=>{
    m.face((S.start+S.wall)*.5,(rise+slab)*.5,0,S.wall-S.start,rise-slab,C.lime,M.wash);
    hang(m,'spring',3.06,rise+1.08,.026,1.226,1.543,C.panel,.081);
    hang(m,'autumn',5.202,rise+1.08,.026,1.226,1.543,C.panel,.081)
  });
  m.flat(portal,rise,(hall+head)*.5,r*2,head-hall,C.floor,M.wood);
  m.side(0,hall,pi,()=>{
    const l=-portal-r,q=-portal+r;
    for(const [a,b]of [[-S.wall,l],[q,-wall]])m.face((a+b)*.5,rise+roof*.5,0,b-a,roof,C.lime,M.wash);
    m.face(-portal,rise+(h+roof)*.5,0,2*r,roof-h,C.lime,M.wash);
    exitSign(m,-portal,rise+3.421,.172);
    plaque(m,'way',l-.641,rise+1.646,.042,.661,.192);
    for(const x of [l,q])m.block(x,(hall-head)*.5,.232,head-hall+.16)
  });
  openPair(m,r)
}

export function foyer(m){
  m.batch('Lobby');
  m.stage.deck=0;
  m.stage.area(outer,head,S.start,S.south);
  m.flat((S.end+outer)*.5,0,(head+S.south)*.5,S.end-outer,S.south-head,C.floor,M.wood);
  groundWall(m);canopy(m);lowerHall(m);landing(m)
}
