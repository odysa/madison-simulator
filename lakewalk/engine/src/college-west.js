import {C,mat,half,pi,sides} from './college-frame.js';
import {study,bistro,whiteboard,pinup,greenery,lounge} from './college-study.js';
import {computers,copier,studyNook,stacksEnd,overhead,dropPoint,outlet} from './college-fixtures.js';
import {shelf,cart} from './college-stacks.js';

function reading(m){
  const room='ethnic-studies';
  m.section('west','1193 · Ethnic Studies Reading Room');
  // Blue and burgundy study chairs, alternating stone and maple tops.
  study(m,-30.51,2.473,0,room,5,{pair:true});
  study(m,-26.129,2.718,0,room,12);
  bistro(m,-21.68,2.59,5,{r:.731,a:-.193});
  greenery(m,-32.32,1.422,26);
  greenery(m,-24.43,1.313,36);
  whiteboard(m,-32.752,4.965,-half+.076);
  study(m,-22.227,5.758,0,room,3,{surface:'stone'});
  // The short maple cases are low enough to see the lake standing up.
  shelf(m,-27.936,6.878,0,6,{bays:6,tiers:4,head:'ethnic'});
  shelf(m,-20.054,9.986,half,7,{bays:5,tiers:4,display:true,one:true});
  shelf(m,-28.166,16.044,pi,8,{bays:6,tiers:3,one:true});
  overhead(m,-28.142,7.117,0,2.689,'ethnicTitle',.416,2.478);
  // The reserved instruction room ends at its wood door. High dark
  // borrowed lights face the reading room above a maple kick panel.
  m.side(-33.09,9.886,-half,()=>{
    for(let i=0;i<4;i++){
      const x=i*1.31-1.965;
      m.box(x,1.676,0,1.32,3.009,.055,C.frame,mat.gloss);
      m.box(x,.488,.031,1.242,.554,.019,C.top,mat.ash);
      m.face(x,1.684,.029,1.251,1.692,0x364348,mat.gloss);
      m.face(x,2.877,.029,1.251,.512,0x42565d,mat.gloss)
    }
  });
  study(m,-30.088,10.992,half,room,33,{surface:'stone',n:3,w:2.527,d:1.186});
  study(m,-26.273,11.164,half,room,18,{surface:'stone'});
  study(m,-22.652,10.545,half,room,40,{surface:'stone'});
  whiteboard(m,-29.553,13.557,.105,'notesBoard');
  whiteboard(m,-21.608,13.719,-.289,'studyBoard');
  pinup(m,-19.771,4.085,half,'voices',1.29,.873);
  pinup(m,-19.772,13.784,half,'advice');
  pinup(m,-29.661,16.287,pi,'literature',.866,.854,2.093);
  pinup(m,-27.487,16.287,pi,'literature2',.866,.854,2.093);
  outlet(m,-19.782,.319,6.095,half)
}

function main(m){
  m.section('west','1191 · Main Collection');
  pinup(m,-28.231,16.574,0,'shelfGuide',1.459,.897);
  overhead(m,-28.221,20.06,0,2.384,'mainTitle',.434,2.604);
  overhead(m,-36.207,20.06,0,2.019,'collections',.434,2.604);
  computers(m,-35.239,17.067,0,3,'main');
  copier(m,-40.687,17.074,0);
  cart(m,-39.846,19.386,-.247);
  stacksEnd(m,-42.299,19.338,-half);
  stacksEnd(m,-42.302,21.411,-half,'voices');
  greenery(m,-26.371,17.253,24);
  greenery(m,-41.576,22.693,28);
  dropPoint(m,-24.773,25.25,half);
  outlet(m,-24.381,.418,26.567,half);
  pinup(m,-24.371,22.053,half,'map',1.374,.921);
  overhead(m,-41.993,29.427,half,1.763,'studyNooks',.347,2.52);
  overhead(m,-36.953,33.381,0,2.104,'collections',.327,2.572);
  pinup(m,-26.304,33.307,pi,'lake');
  pinup(m,-31.02,33.306,pi,'read');
  // Keep a cross aisle to both collection offices and follow the
  // indentation in the outside wall beside the west reading carrels.
  for(const [i,z] of [25.788,29.629,33.531,37.479].entries()){
    studyNook(m,-45.612,z,-half,'main');
    if(!(i%2))greenery(m,-45.754,z+1.906,i+14)
  }
  lounge(m,-42.842,26.927,.027,2,1);
  greenery(m,-44.717,39.046,17);
  cart(m,-42.108,38.261,half+.08,15);
  for(const x of [-38.67,-34.969]){
    m.side(x,49.81,pi,()=>studyNook(m,0,0,0,'main'))
  }
}

function longAisle(m){
  m.section('west','1191 · South study');
  whiteboard(m,-41.858,50.516,-half+.039,'notesBoard');
  greenery(m,-44.047,52.523,3);
  study(m,-43.697,55.442,-half,'main',46,{surface:'stone',w:2.38,n:3});
  lounge(m,-44.524,58.616,0,4);
  pinup(m,-43.92,59.14,pi,'learn');
  pinup(m,-44.212,52.003,0,'advice');
  bistro(m,-36.76,54.093,2,{a:.247,r:.713,chairs:4,room:'main'});
  study(m,-37.579,57.637,0,'main',3,{surface:'stone',pair:true});
  studyNook(m,-36.728,61.484,pi,'main');
  greenery(m,-40.889,61.562,22);
  greenery(m,-33.881,61.591,41);
  whiteboard(m,-33.741,59.189,half);
  shelf(m,-41.899,60.706,-half,11,{bays:2,tiers:3,wood:true,display:true,one:true});
  pinup(m,-33.221,52.521,half,'literature2');
  pinup(m,-33.221,58.016,half,'literature')
}

function steel(m,id,x,z,a,bays,head){
  m.section('west','Stacks · '+head);
  shelf(m,x,z,a,51+id,{bays,tiers:6,wood:false,head})
}

// Seven, five and six bay ranges, with label breaks instead of a
// continuous wall. Row centres leave room to turn between the end panels.
const ranges=[];
for(const [i,z] of [21.629,24.107,26.585,29.063,31.541].entries()){
  ranges.push(m=>steel(m,i,-36.104,z,0,7,['ac','de','fh','hj','kl'][i]));
  if(i<4)ranges.push(m=>steel(m,7+i,-27.946,z,0,5,['mn','pq','pr','ps'][i]))
}
for(const [i,z] of [36.741,44.85].entries()){
  for(const s of sides)ranges.push(m=>steel(m,21+i*3+s,-36.781+s*1.48,z,half,i?6:5,
    (i?['tu','vz']:['qs','rs'])[s<0?0:1]))
}

export const west=[reading,main,...ranges,longAisle];
