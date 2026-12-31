import {mat,C,half,pi,sides} from './college-frame.js';
import {shelf,cart} from './college-stacks.js';
import {pinup,greenery,study,whiteboard,monitor,lounge,stackBook,drink} from './college-study.js';
import {computers,divider,gateDesk,dropPoint,register,overhead,outlet} from './college-fixtures.js';

// The courtyard entrance has two open passages on the east and three
// gated entrances on the west. Park the swing leaves against their posts.
function gates(m){
  m.section('center','Gate screens and first-floor signs');
  for(const s of sides){
    m.box(s*4.338,.612,23.714,.643,1.224,.113,C.wood,mat.ash);
    m.block(s*4.338,23.714,.653,.113)
  }
  const stations=[-4.084,-2.694,-1.304,.086,1.94,3.843];
  for(let i=0;i<stations.length;i++){
    const x=stations[i];
    m.side(x,23.714,0,()=>{
      m.block(0,0,.079,.813,.046);
      m.box(0,.052,0,.167,.102,.86,0x373940,mat.rubber,32);
      m.box(0,.552,.319,.084,1.026,.154,C.steel,mat.nickel);
      m.box(0,1.112,0,.102,.114,.816,0x353338,mat.poly);
      m.box(0,.594,-.367,.071,1.081,.071,C.iron,mat.gloss);
      m.box(0,1.127,.404,.067,.039,.007,i<3?0x9ed89a:0xa73523,mat.bulb);
      m.side(0,0,half,()=>m.pane(0,.623,0,.707,.917));
      if(i<3){
        m.side(.086,.239,half,()=>{
          m.box(-.348,.964,0,.733,.073,.054,C.satin,mat.nickel);
          m.box(-.709,.665,0,.043,.62,.052,C.steel,mat.nickel);
          m.box(-.346,.356,0,.741,.048,.044,C.satin,mat.nickel)
        });
        m.block(.071,-.224,.064,.937)
      }
    })
  }
  overhead(m,-1.756,23.62,0,2.871,['welcome','leave'],.44,2.644);
  overhead(m,2.116,23.615,0,2.509,['turnEast','leave'],.392,2.626);
  overhead(m,-11.848,19.247,-half,2.168,['westHall','lobby'],.332,2.536);
  overhead(m,12.78,19.032,half,2.104,['openEast','lobby'],.329,2.536);
  for(const [x,key] of [[6.014,'lake'],[7.402,'advice'],[8.791,'learn'],[13.674,'read']])
    pinup(m,x,22.807,pi,key,.823,1.139);
  pinup(m,4.603,30.471,half,'hours',.811,1.172);
  pinup(m,-4.603,30.471,-half,'map',1.464,.91);
  dropPoint(m,8.573,22.435,pi);
  greenery(m,6.373,22.357,64);
  outlet(m,8.197,.312,22.8,pi);
  gateDesk(m,-7.223,22.422,pi,'returns');
  overhead(m,-7.351,22.418,pi,2.283,'toolLibrary',.368,2.56);
  for(let i=0;i<3;i++)stackBook(m,-7.43, .925+i*.034,22.339,i*.16,0x866049,i?'cover':'text');
  // Small wall lockboxes near the elevator alcove.
  m.block(-16.778,20.247,2.412,.598);
  for(let i=0;i<6;i++){
    const x=-17.737+i*.386;
    m.box(x,.965,20.224,.383,1.927,.546,C.steel,mat.poly,32);
    for(let j=0;j<4;j++){
      const y=.291+.47*j;
      m.box(x,y,19.945,.371,.449,.033,0x7e8488,mat.gloss);
      m.box(x-.113,y,19.911,.061,.109,.039,C.dark,mat.poly);
      m.box(x+.015,y+.122,19.921,.124,.038,.025,0xe3d8b9,mat.page)
    }
  }
}

function information(m){
  m.section('center','Information and course reserves');
  m.block(-5.84,14.593,7.363,6.844);
  // Check-out island with a lowered, accessible section at the east end.
  m.side(-6.683,17.321,0,()=>{
    m.box(0,.482,0,5.17,.958,1.053,0xad773d,mat.grain,32);
    m.box(0,.992,0,5.25,.082,1.175,0x89847b,mat.speckle);
    m.box(0,.125,.534,5.167,.113,.027,C.iron,mat.rubber);
    for(let i=0;i<8;i++){
      m.box(-2.263+i*.647,.532,.551,.636,.694,.05,i%2?0xb97d47:0xbc8251,mat.grain)
    }
    m.ink('desk',.113,.654,.579,3.224,.416);
    for(const s of sides){
      monitor(m,s*1.527,1.034,-.063,pi+s*.24,'catalogue');
      register(m,s*1.311,1.036,.429,-s*.16);
      m.box(s*2.244,1.159,.063,.253,.254,.337,C.band,mat.poly);
      m.box(s*2.244,1.197,.234,.159,.027,.014,C.dark,mat.rubber)
    }
    greenery(m,-.359,.117,6,1.034);
    stackBook(m,.263,1.035,.263,.082,0x443227,'text');
    stackBook(m,.248,1.068,.263,-.108,0x59402d,'novel');
    m.box(.827,1.129,.237,.14,.197,.146,0x394a52,mat.poly);
    for(let j=0;j<6;j++)m.box(.827,1.261,.18+j*.015,.106,.202,.005,j%3?0xcebf97:0xb75b4e,mat.page)
  });
  m.box(-3.173,.366,17.376,1.847,.732,1.042,C.wood,mat.grain,32);
  m.box(-3.173,.751,17.376,1.906,.061,1.123,0xa99d8e,mat.speckle);
  monitor(m,-3.361,.783,17.136,-.062,'catalogue');
  m.side(-2.821,14.026,-half,()=>{
    m.box(0,.469,0,5.384,.938,.941,0xad773d,mat.grain,32);
    m.box(0,.979,0,5.502,.085,1.086,0x978979,mat.speckle);
    m.box(0,.351,.479,5.293,.326,.064,C.iron,mat.gloss);
    m.ink('toolLibrary',.272,.721,.48,2.124,.331);
    monitor(m,-1.399,1.025,.087,pi+.121,'paper',false);
    stackBook(m,.696,1.028,.137,.07,0xac6846,'mapbook');
    drink(m,.28,1.028,-.156);
    greenery(m,2.17,.127,47,1.023)
  });
  overhead(m,-5.994,17.31,0,3.522,'checkout',.466,2.512);
  // Reserve shelving and cataloguing carts behind the service line.
  shelf(m,-5.808,11.336,0,51,{bays:5,tiers:4,one:true});
  cart(m,-8.823,13.896,-half+.114);
  pinup(m,-9.516,13.867,-half,'advice');
  m.box(-6.062,.403,13.606,2.644,.805,.906,0x856344,mat.ash,32);
  m.box(-6.062,.826,13.606,2.664,.066,.929,0x9c9283,mat.speckle);
  monitor(m,-6.49,.861,13.561,.131);
  greenery(m,-8.93,18.659,5)
}

function north(m){
  m.section('center','North windows and drop-in advising');
  // Study services rooms A, B and C. The folding dividers are not doors.
  divider(m,5.347,1.053,5.347,4.512);
  divider(m,8.787,1.074,8.787,6.733);
  divider(m,8.787,6.733,10.286,6.733);
  divider(m,5.347,6.765,7.726,6.765);
  divider(m,7.789,8.066,7.789,11.537);
  divider(m,9.36,11.531,7.789,11.531,true);
  divider(m,9.32,8.013,11.75,8.013,true);
  overhead(m,7.05,6.91,0,1.328,'advising',.521,2.524);
  overhead(m,12.07,7.229,0,1.234,'tutoring',.476,2.527);
  overhead(m,7.719,10.337,half,1.133,'writing',.45,2.526);
  const area='student-services';
  let id=0;
  const one={n:1,w:1.18,d:.77,surface:'stone'};
  for(const z of [1.818,3.666,5.516])
    study(m,7.186,z,half,area,id++,one);
  // A clear cross-aisle behind the northern desks joins both side aisles.
  for(const x of [10.427,13.328])for(const z of [2,3.357,4.753,6.11])
    study(m,x,z,half,area,id++,{...one,w:.92,d:.711});
  for(const x of [9.479,12.974])
    study(m,x,9.994,0,area,id++,{surface:'stone',w:1.747,d:.987,pair:x<10});
  whiteboard(m,14.627,9.835,half+.058,'math');
  // A longitudinal aisle past the workstations reaches the lake view.
  computers(m,-4.384,4.458,-half,3,'first-floor');
  study(m,-2.301,2.136,0,'first-floor',1,{surface:'stone',pair:true});
  study(m,2.576,2.532,.038,'first-floor',2,{surface:'stone'});
  greenery(m,4.363,1.475,41);
  greenery(m,-4.449,1.245,66);
  study(m,2.56,5.928,half,'first-floor',6,{surface:'stone'});
  outlet(m,14.839,1.291,8.607,half);
  pinup(m,14.843,4.29,half,'lake');
  // Low maple and glass divider behind the sage and blue lounge seats.
  divider(m,.818,8.337,5.801,8.337,true);
  divider(m,-3.331,8.337,-1.943,8.337,true);
  lounge(m,2.655,8.897,pi,4);
  lounge(m,5.061,9.416,half,2,-1);
  lounge(m,2.163,10.313,0,2,1,true);
  whiteboard(m,1.913,7.806,pi+.077,'notesBoard')
}
function foyer(m){
  m.section('center','Study commons');
  // Face-to-face group tables sit beside the main north-south passage.
  lounge(m,5.824,13.177,0,5,-1);
  lounge(m,5.824,12.373,pi,5,1);
  lounge(m,6.746,14.696,.04,2,1,true);
  shelf(m,9.533,14.782,half,22,{bays:4,tiers:3,one:true,display:true});
  pinup(m,9.82,15.292,half,'gallery',.84,1.233,2.029);
  pinup(m,9.82,13.916,half,'learn',.84,1.233,2.029);
  greenery(m,3.103,12.536,18);
  greenery(m,8.591,16.529,22);
  whiteboard(m,1.949,16.84,-.29,'studyBoard');
  gateDesk(m,4.257,17.549,.019,'coloring');
  m.card('notes',4.491,.925,17.499,.212,.277);
  m.card('page',4.155,.926,17.621,.275,.206);
  for(let i=0;i<6;i++)m.rod([3.794,.932,17.423+.038*i],[3.971,.932,17.43+.038*i],.007,
    [0x5d894b,0x3165b2,0xb73947][i%3],mat.poly,6,true);
  dropPoint(m,-1.627,11.52,-half);
  overhead(m,.16,6.739,0,2.025,'services',.336,2.613)
}
export const center=[gates,information,north,foyer];
