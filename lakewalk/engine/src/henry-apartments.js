// N Henry and the two adjoining blocks of Gorham and Johnson. Frontage
// indices follow the clockwise OSM outlines. Door offsets are metres from
// the left corner, with the local pavement height relative to the building.
import {entrance,railing} from './street-kit.js';
import {doors,canopy} from './landmark-corridor-kit.js';
import {archedEntry,hipRoof,gable,leafDoor} from './landmark-kit.js';
import {capitals,ENAMEL,CUT_STONE,IRON_SASH,PAINTED_SASH,STREET_BRICK,PANELS} from './landmark-surfaces.js';

const buff=0xe0c699,cream=0xf7ebcc,iron=0x343337,slate=0x49474b;
const brick=tint=>[STREET_BRICK,tint];
const bay=(p,w,h=1.63,y=.74,o)=>({p,w,h,y,...o});
const cornice=tint=>({type:'cornice',tint,d:.42});
const cap=tint=>({type:'coping',tint,d:.14,h:.27,tile:CUT_STONE});
function wall(m,b,plan,i){
  const e=plan.walls[i];
  m.at(e.x,b[3],e.z,e.angle);
  return e.len
}
function panel(m,l,r,base,top,color){
  const w=r-l;
  m.panel((l+r)/2,(base+top)*.5,.043,w,top-base,color,IRON_SASH,Math.max(1,Math.round(w/1.54)),1);
  if(!m.buildingLod)m.box((l+r)/2,base-.075,.078,w+.15,.15,.18,buff,CUT_STONE)
}
function sign(m,text,l,r,y,h,background,ink=cream){
  const x=(l+r)/2;
  m.panel(x,y,.122,r-l,h,background,ENAMEL);
  if(m.buildingLod===2)return;
  capitals(m,text,x,y,.154,(r-l)*.94,h*.58,ink);
  if(!m.buildingLod)for(const s of [-1,1])m.box(x,y+s*h*.5,.107,r-l,.061,.181,iron,ENAMEL)
}
function entry(m,name,x,y,wood=false){
  entrance(m,name,x,y,0);
  if(wood)leafDoor(m,x,y,.02,1.65,2.32,2,0x674034);
  else doors(m,x,y,.019,1,iron)
}
// Blank ground bays give the hand-placed shop doors their own clear wall.
function shops(edges,h,wall,upper,crown,extra){
  const base={h,wall,n:1,belt:buff,beltHeight:.16};
  return {pick:e=>edges.includes(e.index)?1:0,
    zones:[[{...base,bays:[bay(3.74,1.67,1.83,.79)]},upper],[base,upper]],crown,extra}
}

// https://www.travelwisconsin.com/food-drink/bars-taverns/plaza-tavern
// The long sign and two panes belong to the bar only. The pair of narrow
// doors farther along the block serve the neighbouring addresses.
function plaza(m,b,plan,lod){
  const len=wall(m,b,plan,2);
  entry(m,'Plaza Tavern',2.82,-.5);
  panel(m,.38,1.61,.3,2.31,0x778a96);
  panel(m,4.01,9.15,.15,2.31,0x677c85);
  panel(m,9.39,14.42,.15,2.31,0x677c85);
  sign(m,'PLAZA TAVERN',.25,7.4,2.91,1.03,0x234887);
  sign(m,'HOME OF THE PLAZABURGER',7.4,14.56,2.91,1.03,0xeeead5,0x234887);
  if(!lod){
    for(const [x,co] of [[5.45,0xff755a],[11.8,0xffd259]]){
      m.ring(x,1.42,.094,.47,.025,co,18,4);
      capitals(m,x<8?'OPEN':'PLAZA',x,1.42,.103,.78,.135,cream)
    }
    for(const x of [.16,3.91,9.27,14.67])m.box(x,1.16,.079,.184,3.83,.182,iron,ENAMEL)
  }
  panel(m,15.18,18.35,-.27,1.65,0xabb3ae);
  panel(m,21.23,len-.45,-.27,1.65,0xabb3ae);
  for(const x of [19.32,20.22]){
    entrance(m,'',x,-1.14,0);
    leafDoor(m,x,-1.14,.024,.855,2.31,1,0x613e2c)
  }
  canopy(m,18.55,21,1.47,0,.91,iron,buff,.18);
  // Masonry piers and paired stone bands across the apartments.
  if(lod<2)for(const h of [3.62,15.86])m.box(len/2,h,.094,len,.156,.247,buff,CUT_STONE)
}

// https://www.tripadvisor.com/Restaurant_Review-g60859-d13433062-Reviews-Mad_Seafood_Boiler-Madison_Wisconsin.html
// The seafood restaurant turns the corner onto Henry. Two of the OSM
// entrance nodes sit in vestibules and are projected to the street wall.
function gorhamCorner(m,b,plan,lod){
  const red=0x8d2622,gold=0xffd34d;
  wall(m,b,plan,1);
  panel(m,.45,7.38,.71,2.92,0x969c9d);
  panel(m,9.83,20.97,.71,2.92,0x969c9d);
  entry(m,'Eat Xpress',8.6,.31);
  sign(m,'EAT XPRESS',2.5,14.8,3.408,.846,red);
  wall(m,b,plan,3);
  entry(m,'Mad Seafood Boiler',1.44,.42);
  panel(m,2.59,8.21,.81,2.94,0xa0b3b6);
  sign(m,'MAD SEAFOOD BOILER',.17,8.47,3.41,.85,iron,gold);
  wall(m,b,plan,4);
  panel(m,.26,8.23,.81,2.94,0xa0b3b6);
  m.panel(.97,3.41,.122,1.58,.85,iron,ENAMEL);
  sign(m,'SEAFOOD BOILER',1.76,8.39,3.41,.85,iron,gold);
  if(!lod){
    m.oval(1.09,3.43,.19,.405,.281,.073,red,9,4);
    for(const s of [-1,1])for(let j=0;j<3;j++)
      m.tube([1.09+s*.27,3.37+j*.08,.19],[1.09+s*.58,3.22+j*.204,.19],.042,.021,red,4);
    capitals(m,'MAD',1.09,3.43,.275,.576,.172,cream)
  }
  wall(m,b,plan,6);
  entry(m,'',2.4,-.64,true);
  entry(m,'Artist and Craftsman Supply',5.62,-.56);
  panel(m,6.85,15.38,.36,2.54,0x949da1);
  sign(m,'ARTIST AND CRAFTSMAN SUPPLY',4.28,15.46,3.03,.82,0x245444);
  if(!lod)for(let i=0;i<7;i++)
    m.panel(7.21+i*1.23,.64,.071,1.18,.53,[red,0xd17c37,gold,0x588b55,0x39829a,0x5266a0,0x7b507d][i])
}

// https://www.madisonproperty.com/tempuploads/openhouse_LumenHouse.pdf
// Former school. The centre bay carries the square belfry on the Johnson
// front. Both the pitched roof and lantern rise above the mapped eaves.
function lumen(m,b,plan,lod){
  const stone=0xd3ab6c,top=b[4],roof=0x48464a;
  wall(m,b,plan,10);
  entry(m,'',15.9,-.85,true);
  for(const x of [1.94,4.35,6.76,9.17,11.58,13.99,18.81,21.22,23.63,26.04]){
    m.panel(x,1.03,.043,1.32,2.04,0xa0adb4,IRON_SASH,2,2);
    if(!lod)m.box(x,-.069,.048,1.57,.15,.19,buff,CUT_STONE)
  }
  const c=wall(m,b,plan,13)/2;
  hipRoof(m,2.78,top+.11,-19.41,19.62,37.96,4.34,roof,13,.95);
  entrance(m,'Lumen House',c,-1.37,0);
  archedEntry(m,c,-1.37,.013,2.42,2.42,2,buff,0x543729);
  if(!lod)capitals(m,'LUMEN HOUSE',c,2.58,.09,2.65,.214,iron);
  m.box(c,top+2.01,-2.74,5.94,4.12,5.92,stone,STREET_BRICK,3.2);
  m.box(c,top+4.04,-2.74,6.35,.32,6.32,buff,CUT_STONE);
  hipRoof(m,c,top+4.2,-2.74,6.79,6.79,4.49,roof,13,1);
  for(let i=-2;i<=2;i++){
    const x=c+i*.995;
    m.panel(x,top+2.01,.241,.563,1.82,0x403f3d,IRON_SASH);
    if(!lod)for(let j=0;j<8;j++){
      const point=k=>[x+.282*Math.cos(k*Math.PI/8),top+2.91+.282*Math.sin(k*Math.PI/8),.242];
      m.tri([x,top+2.91,.242],point(j),point(j+1),iron)
    }
  }
}

// https://windsor.stevebrownapts.com/ — arched brick porch and iron escape.
function windsor(m,b,plan,lod){
  wall(m,b,plan,15);
  entrance(m,'Windsor',3.4,-1.15,0);
  archedEntry(m,3.4,-1.15,.019,1.66,2.21,2,0xb16944,0x663725);
  canopy(m,2.1,4.68,2.16,0,1.06,0x813e2d,buff,.389);
  if(lod<2)capitals(m,'WINDSOR',3.39,2.127,1.076,1.916,.206,cream);
  if(lod===2)return;
  wall(m,b,plan,1);
  for(let i=1;i<=4;i++){
    const y=i*2.85;
    m.box(5.7,y,.61,4.13,.143,1.22,iron,ENAMEL);
    railing(m,3.65,7.75,y,1.19,0,'picket',iron);
    if(!lod&&i>1){
      for(const d of [.27,.92])m.tube([4.3,y-2.85,d],[7.1,y,d],.062,.062,iron,4);
      for(let j=1;j<15;j++){
        const x=4.3+2.8*j/15,h=y-2.85+.19*j;
        m.quad([x-.098,h,.96],[x+.098,h,.96],[x+.098,h,.23],[x-.098,h,.23],iron,ENAMEL)
      }
    }
  }
}

// https://www.wisconsinhistory.org/record/property/HI38613/202-208-w-gorham-st
// https://www.rentable.co/madison-wi/laurel-commons
function laurel(m,b,plan){
  wall(m,b,plan,3);
  entry(m,'Laurel Commons',3,-.9,true);
  sign(m,'LAUREL COMMONS',1.22,4.78,1.882,.48,iron);
  for(let i=0;i<4;i++){
    const l=5.11+5.29*i,r=l+4.94;
    panel(m,l,r,-.081,2.14,0x99acb4);
    m.quad([l,2.15,.96],[r,2.15,.96],[r,2.76,.055],[l,2.76,.055],0xaa3534,ENAMEL);
    m.panel((l+r)/2,2.04,.96,r-l,.22,0x862e29,ENAMEL)
  }
}

// The two smaller Johnson buildings have anonymous OSM footprints.
// The gables follow the two projecting wings. Finish and bays are estimates.
function johnson(m,b,plan){
  wall(m,b,plan,5);
  entry(m,'',3.57,-.18,true);
  canopy(m,2.15,5,2.35,0,1.25,slate,cream);
  const span=wall(m,b,plan,0);
  gable(m,span/2,b[4],.13,span+.11,2.43,30.25,cream,PANELS,slate);
  for(const n of [3,7]){
    const len=wall(m,b,plan,n);
    gable(m,len/2,b[4],.08,len+.11,2.38,12.19,cream,PANELS,slate);
    m.panel(len/2,b[4]+.791,.112,.76,.815,0x656768,PAINTED_SASH)
  }
}
function courts(m,b,plan){
  wall(m,b,plan,4);
  entry(m,'',3.25,.02);
  canopy(m,1.74,4.76,2.7,0,1.43,iron,cream);
  panel(m,.31,2.03,.56,2.45,0x899ca3);
  panel(m,4.47,6.15,.56,2.45,0x899ca3)
}

const sand=brick(0xc69c62),red=brick(0x9b503d),gold=brick(0xd4af72);
const dorm={wall:brick(0x9d6349),sash:PAINTED_SASH,n:3,bays:[bay(3.35,1.73),bay(2.55,1.11)]};
const court={wall:brick(0x81523e),n:4,bays:[bay(3.6,2.25,1.53,.94),bay(3.1,1.21,1.53,.94,{ac:true})]};
export const henryApartments=new Map([
  [425416193,shops([2],3.71,brick(0x71392b),
    {wall:brick(0x8c503a),n:4,sash:PAINTED_SASH,sill:buff,
      bays:[bay(2.74,1.28,1.88,.72),bay(3.39,1.92,1.88,.72)]},cornice(0x563b30),plaza)],
  [425416191,shops([1,3,4,6],3.96,red,
    {wall:red,n:2,sill:buff,bays:[bay(3.13,1.16,1.54,.43,{c:1}),bay(3.38,1.59,1.54,.43)]},cap(buff),gorhamCorner)],
  [102327500,shops([10,13],2.86,gold,
    {wall:gold,n:2,sill:buff,bays:[bay(2.39,1.32,2.04,.47,{r:2,arch:0xb5874d})]},
    {type:'eave',d:.33,tint:slate},lumen)],
  [102358534,shops([15],2.85,red,
    {wall:red,n:4,sash:PAINTED_SASH,sill:buff,lintel:0xbd8054,bays:[bay(2.65,1.15,1.66,.68),bay(3.68,2.21,1.66,.68)]},cornice(buff),windsor)],
  [102316438,shops([3],2.98,sand,
    {wall:sand,n:3,sill:buff,sash:PAINTED_SASH,bays:[bay(3.44,1.69,1.47,.67),bay(2.5,1.12,1.47,.67)]},cap(0xa68255),laurel)],
  [102371334,{pick:e=>e.index===5?1:0,zones:[[dorm],[{h:2.97,wall:dorm.wall},{...dorm,n:2}]],
    crown:{type:'eave',tint:cream,d:.25},extra:johnson}],
  [102757059,{pick:e=>e.index===4?2:[9,13,23,27].includes(e.index)?1:0,
    zones:[[court],[{...court,wall:[PANELS,0xcac1af],bays:[bay(3.41,2.25,2.43,.14,
      {balcony:{up:true,w:3.15,d:1.08,rail:'picket',tint:iron,slab:0xb5afa2}})]}],
      [{h:3.38,wall:court.wall},{...court,n:3}]],crown:cap(0xc5baab),extra:courts}]
]);
