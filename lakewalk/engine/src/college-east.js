import {C,mat,half,pi} from './college-frame.js';
import {bistro,greenery,lounge,pinup,study,whiteboard} from './college-study.js';
import {computers,copier,dropPoint,overhead,studyNook} from './college-fixtures.js';
import {shelf,cart} from './college-stacks.js';

function openBook(m){
  m.section('east','1250 · Open Book Collection');
  overhead(m,29.469,15.894,pi,3.964,'openBook',.427,2.559);
  pinup(m,28.476,13.692,0,'teaBoard',.645,.637,1.34);
  pinup(m,30.378,13.692,0,'drinks',.642,.637,1.34);
  pinup(m,32.117,13.692,0,'bakes',.645,.637,1.34);
  greenery(m,25.392,14.211,2);
  greenery(m,35.132,12.06,8);
  lounge(m,28.034,14.279,pi,5);
  lounge(m,28.034,15.727,0,3,1,true);
  dropPoint(m,20.147,23.041,-half);
  pinup(m,19.749,23.071,-half,'read');
  copier(m,21.669,21.757);
  overhead(m,22.238,23.182,0,1.343,'print',.315,2.516);
  computers(m,21.473,26.604,-half,3,'open-book',2);
  shelf(m,26.998,22.297,0,4,{bays:4,tiers:3,display:true,head:'openShelf'});
  shelf(m,29.244,25.446,0,1,{bays:5,tiers:4,head:'openShelf'});
  shelf(m,29.244,28.623,0,17,{bays:5,tiers:4,head:'openShelf'});
  shelf(m,21.791,32.41,half,8,{bays:5,tiers:4,display:true,head:'career'});
  shelf(m,25.569,33.178,half,12,{bays:5,tiers:4,head:'career'});
  shelf(m,31.201,32.351,half,91,{bays:4,tiers:3,display:true,head:'openShelf'});
  cart(m,22.698,32.457,.83,6);
  overhead(m,22.541,30.247,0,2.691,'careerTitle',.402,2.513);
  overhead(m,28.133,22.127,pi,2.523,'openTitle',.401,2.521);
  pinup(m,19.751,31.624,-half,'learn');
  pinup(m,19.754,34.966,-half,'gallery');
  pinup(m,19.761,26.197,-half,'advice',.622,.824);
  greenery(m,20.57,35.185,36);
  greenery(m,26.094,27.293,31);
  greenery(m,30.116,22.222,51);
  greenery(m,31.394,35.126,57)
}

function collaboration(m){
  m.section('east','1250 · Park Street windows');
  const room='open-book';
  studyNook(m,40.654,17.033,half,room);
  studyNook(m,40.654,20.714,half,room);
  studyNook(m,40.654,25.617,half,room);
  studyNook(m,40.654,29.148,half,room);
  studyNook(m,40.654,33.747,half,room);
  studyNook(m,40.654,37.414,half,room);
  const long={surface:'dark',n:3,w:2.62,d:1.234};
  for(const [j,z] of [15.767,21.036,26.535,32.419,37.488].entries()){
    study(m,36.129,z,j%2?half:0,room,51+j,{...long,pair:j===1});
    if(j===1||j===3)whiteboard(m,33.514,z+.31,half+.242,j===1?'studyBoard':'math')
  }
  bistro(m,32.929,17.17,10,{a:.042,r:.56,cafe:true});
  study(m,28.474,32.177,half,room,25,{surface:'stone',w:1.844,d:.973});
  study(m,23.574,37.243,0,room,1,long);
  study(m,29.953,37.469,0,room,12,{surface:'dark',pair:true});
  greenery(m,38.799,39.978,84);
  greenery(m,33.121,27.997,22);
  whiteboard(m,26.132,39.941,pi-.094,'notesBoard')
}

function vending(m,x,z,i){
  m.side(x,z,0,()=>{
    const co=[0x37353a,0x293e52,0x62282a][i%3];
    m.block(0,0,1.16,.872);
    m.box(0,1.003,0,1.145,1.959,.848,co,mat.gloss,32);
    m.box(0,.146,.413,1.144,.25,.039,C.ink,mat.cap);
    m.box(0,1.859,.427,1.082,.189,.057,C.band,mat.gloss);
    m.ink(i%2?'cold':'snacks',0,1.864,.459,1.034,.157,mat.lit);
    m.box(-.104,1.117,.438,.853,1.214,.045,C.dark,mat.gloss);
    m.ink(i%2?'cooler':'vending',-.104,1.123,.464,.802,1.154,mat.lit);
    m.pane(-.104,1.128,.48,.814,1.164);
    m.box(.43,1.118,.448,.182,1.199,.043,0x7f7871,mat.nickel);
    m.ink('pay',.43,1.371,.479,.134,.229,mat.screen);
    m.box(.43,1.167,.478,.139,.079,.03,0x15181d,mat.poly);
    m.box(.432,.689,.478,.089,.131,.039,C.iron,mat.poly);
    m.box(-.04,.331,.446,.89,.188,.062,0x1b1b1e,mat.rubber);
    m.pitch(-.04,.393,.472,.854,.135,.032,.111,C.band,mat.poly);
    m.lamp(0,1.476,.555,.183,0xd9eafe,.404,1,2.594,[0,0,1])
  })
}

function vendingArea(m){
  m.section('east','1250A · vending');
  overhead(m,29.723,40.776,pi,2.124,'vendingTitle',.331,2.56);
  for(const [i,key] of ['lake','advice','hours','learn'].entries())
    pinup(m,28.921+i*1.927,40.913,pi,key,.749,1.112);
  for(let i=0;i<5;i++)vending(m,28.064+1.413*i,41.658,i);
  greenery(m,35.668,41.95,38);
  study(m,31.567,46.846,.07,'vending',16,{surface:'dark',w:1.473,d:.948});
  bistro(m,38.437,46.59,2,{a:-.163,r:.577,cafe:true,room:'vending'});
  lounge(m,34.173,49.537,0,4);
  pinup(m,34.174,50.14,pi,'gallery',1.643,1.07);
  pinup(m,38.842,50.14,pi,'voices',1.166,.765);
  greenery(m,40.676,49.286,95);
  dropPoint(m,41.112,43.449,half);
  pinup(m,41.42,43.448,half,'read');
  pinup(m,25.126,46.399,-pi*.75,'literature')
}

export const east=[openBook,collaboration,vendingArea];
