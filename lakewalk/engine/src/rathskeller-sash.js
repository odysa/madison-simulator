import {sides} from './rathskeller-plan.js';
import {tints as t,plaster,oak,oakY,pewter,enamel,printedGlass,brass,steel,paint} from './rathskeller-frame.js';
import {ink} from './rathskeller-print.js';

const green=0x354438,bronze=0x705644,steelTrim=0xcacac2;
export function wayOut(m,x,y,z,w=.363){
  m.box(x,y,z,w,.166,.056,0x684732,steel,2);
  m.face(x,y,z+.03,w-.01,.151,0xffffff,printedGlass,ink('exit'));
  m.halo(x,y,z+.067,w*1.21,0xe53820,.062)
}

export function returnDoor(m,w,style='oak'){
  const frame=style==='oak'?0x684128:0x818785,wood=style==='oak'?oakY:steel;
  const bar=style==='oak'?brass:pewter,metal=style==='oak'?0xae8757:0xd2cfc5;
  const W=1.87,H=2.28,d=(w-W)*.5;
  // A low weather strip spans both leaves, including the central joint.
  m.box(0,.001,-.021,w,.013,.231,0xb49b77,bar,32);
  m.window(0,1.663,-.06,w,3.326);
  for(const s of sides){
    const x=s*W*.25,b=s*.075;
    m.box(x,.07,.017,W*.5-.009,.14,.122,0x918367,bar);
    m.box(x,.205,.01,W*.5-.008,.126,.087,frame,wood);
    for(const i of [b,s*(W*.5-.048)])m.box(i,H*.53,.015,.103,H*.945,.11,frame,wood);
    m.box(x,H-.071,.023,W*.5-.009,.129,.087,frame,wood);
    m.box(x,1.008,.013,W*.5-.009,.126,.084,frame,wood);
    m.box(x,1.008,.13,W*.5-.144,.071,.082,metal,bar);
    for(const t of sides){
      const u=x+t*(W*.25-.118);
      m.box(u,1.008,.088,.082,.131,.077,metal,bar)
    }
    for(const h of [.326,1.963])m.cyl(s*.887,h,.086,.02,.117,metal,bar,6);
    if(d>.12){
      const X=s*(W+d)*.5;
      m.box(X,.246,0,d,.492,.185,frame,wood);
      for(const k of [1.018,1.923,2.849])m.box(X,k,.036,d,.054,.067,metal,bar)
    }
    for(const a of [W*.5+.037,w*.5-.041])m.box(s*a,1.716,.026,.084,3.432,.129,frame,wood);
    m.box(s*.493,2.799,.027,.046,1.004,.062,frame,wood);
    m.box(s*.455,2.369,.089,.228,.065,.123,metal,bar)
  }
  m.box(0,2.313,.043,w,.123,.136,frame,wood);
  m.box(0,2.889,.043,W,.052,.071,bronze,bar);
  m.box(0,2.804,.048,.044,.915,.074,metal,bar);
  m.box(0,3.36,0,w,.121,.185,frame,wood);
  m.box(0,3.617,0,w,.444,.313,0xb49165,plaster);
  wayOut(m,0,3.491,.18)
}

// Nine four-by-five casements look over the Terrace. The projected
// length and individual chord angles also match the exterior sash.
export function bowWindow(m,W,side=0){
  const aperture=1.309,H=2.251,sill=.753,h=sill+H*.5;
  m.window(0,h,.048,aperture,H);
  m.block(0,.151,W,.363)
  const fill=(W-aperture)*.5;
  for(const s of sides){
    m.box(s*(aperture+fill)*.5,1.814,.109,fill+.005,3.638,.237,0xc39055,plaster,50);
    m.box(s*(aperture*.5-.019),h,.125,.067,H,.136,green,enamel,2);
    m.box(s*(aperture*.5+.044),h,.232,.066,H+.075,.083,t.frame,oakY,2);
    m.box(0,h+s*(H*.5-.018),.13,aperture,.062,.154,green,enamel,2)
  }
  m.box(0,sill*.5,.103,aperture+.02,sill,.255,0x873427,oakY,34);
  m.box(0,3.321,.112,aperture+.02,.653,.232,0xb17743,plaster,18);
  m.box(0,sill-.021,.178,W,.081,.32,t.golden,oak,2);
  m.box(0,sill-.091,.229,W,.074,.122,t.frame,oak,2);
  m.box(0,3.087,.189,W,.108,.173,t.frame,oak,2);
  for(let i=1;i<4;i++){
    const x=(i/4-.5)*aperture;
    m.box(x,h,.106,i===2?.049:.024,H,.068,green,enamel,2)
  }
  for(let i=1;i<5;i++){
    const y=sill+i*H/5;
    m.box(0,y,.084,aperture,.025,.057,green,enamel,2)
  }
  if(side){
    m.box(0,.303,.253,1.21,.447,.113,0x4b3931,steel,2);
    for(let i=-7;i<8;i++)m.box(i*.076,.301,.319,.027,.382,.054,0x6b523d,oakY,2)
  }
}

export function curtainBay(m,w,door,canExit=door) {
  const H=3.519,bar=2.693,kick=.447,span=door?4:3;
  m.window(0,H*.5,-.043,w,H);
  for(let j=0;j<=span;j++){
    const x=(j/span-.5)*w;
    if(j<span)m.box(x,H*.5,.017,j===0?.073:.055,H,.154,steelTrim,steel,2);
    if(j===span)break;
    const x1=x+w/(2*span),width=w/span;
    if(door&&(j===1||j===2)){
      const near=x1+(j===1?1:-1)*(width*.5-.113);
      m.box(x1,.092,.027,width,.173,.116,0x9ea7a7,steel,2);
      m.box(x1,1.031,.074,width,.069,.122,0xaaafb1,steel,2);
      m.box(x1,bar-.097,.041,width,.097,.147,0x91999a,steel,2);
      m.rod([near,.863,.147],[near,1.395,.147],.016,0xdacdb7,pewter,7);
      for(const y of [.874,1.383])m.rod([near,y,.023],[near,y,.149],.014,0xbfc0b3,pewter,6)
    }else{
      m.box(x1,kick*.5,.014,width,kick,.114,0xd8d6ca,enamel,34);
      m.box(x1,kick-.029,.045,width,.069,.085,steelTrim,steel,2)
    }
  }
  m.box(0,bar,.042,w,.073,.104,steelTrim,steel,2);
  for(const y of [.041,H-.043])m.box(0,y,.018,w,.09,.163,0x9b9f9c,steel);
  m.box(0,H-.074,.153,w,.176,.182,0xe4dfd1,paint);
  if(canExit)wayOut(m,0,3.284,.174,.412)
}
