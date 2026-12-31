// The survey puts 309 and 311 N Henry under one roof. The small diner
// projects in front of the two-storey house. Its entrance faces southwest.
// https://static.goto-where.com/35382-albums-1.jpg
// https://madisoncommons.org/restaurant-brings-global-community-to-madison/
// https://offcampushousing.madisoncollege.edu/311-n-henry-street-madison-wi-house
import {face,facade,belt,recess,blade} from './landmark-corridor-kit.js';
import {capitals,GLASS,ENAMEL,CUT_STONE,STREET_BRICK,STAIR,OAK,MILK_GLASS,TERRACOTTA} from './landmark-surfaces.js';
import {address,entrance} from './street-kit.js';

const white=0xf6f3e9,red=0x973b32,buff=0xdbc6a3,trim=0x684535,iron=0x302e2c;
const door=1.204,half=.456,frame=0xb5b9b8; // OSM node 14278618883, measured from the left jamb of the facade.

// The house shares the party wall behind the diner. Both keep their own
// parapet height, including on the little return visible above the awning.
function house(m,b,w,top){
  const {len,level}=facade(m,b,w,13),lod=m.buildingLod;
  const y=b[3]+level(5.87);
  m.y=y;
  const h=top-y,depth=lod?0:.18;
  const posts=[1.21,3.55,5.87];
  function row(low,high,down){
    let edge=0;
    for(const x of posts){
      const entry=down&&x===posts[2],l=x-.622,r=x+.622;
      const sill=entry?.294:low;
      face(m,edge,l,down?-1:4,down?4:h,buff,STREET_BRICK);
      face(m,l,r,down?-1:4,sill,buff,STREET_BRICK);
      face(m,l,r,high,down?4:h,buff,STREET_BRICK);
      recess(m,l,r,sill,high,depth,trim);
      face(m,l,r,sill,high,entry?0x757a76:trim,ENAMEL,-depth);
      if(entry){
        if(!lod){
          m.box(x,.106,.29,1.39,.376,.623,0xa9a79d,STAIR);
          m.box(x,.037,.75,1.39,.218,.36,0xb3b0a8,STAIR);
          address(m,'311',x,1.87,-depth+.023,.124,white);
          m.box(x+.449,1.36,-depth+.06,.071,.137,.093,0xbeaa80,ENAMEL)
        }
        face(m,l+.084,r-.084,2.44,high-.06,0xb7bec4,GLASS,.017-depth)
      }else{
        face(m,l+.077,r-.077,sill+.084,high-.083,0xb9c1c9,GLASS,.021-depth);
        face(m,l+.06,r-.06,(high+sill)/2-.04,(high+sill)/2+.04,trim,ENAMEL,.037-depth);
        if(!lod)m.box(x,sill-.058,.044,1.5,.123,.179,0xc0b396,CUT_STONE)
      }
      if(!lod)belt(m,l-.088,r+.088,high,high+.183,.054,0xb59c81,CUT_STONE);
      edge=r
    }
    face(m,edge,len,down?-1:4,down?4:h,buff,STREET_BRICK)
  }
  row(1.006,3.004,true);
  row(4.609,6.606,false);
  belt(m,0,len,h-.227,h,.218,trim,ENAMEL);
  if(!lod){
    belt(m,0,len,h-.53,h-.42,.13,trim);
    for(let u=.16;u<len;u+=.284)m.box(u,h-.327,.075,.145,.204,.142,0x967154,CUT_STONE)
  }
}

function awning(m,l,r){
  const black=0x242429,y=2.43,d=1.027;
  m.quad([l,y,d],[r,y,d],[r,3.069,0],[l,3.069,0],black);
  m.panel((l+r)/2,y-.084,d,r-l,.168,0x232227);
  m.tri([l,y,0],[l,y,d],[l,3.069,0],black);
  m.tri([r,y,d],[r,y,0],[r,3.069,0],black);
  if(m.buildingLod)return;
  // Sewn hem, frame and narrow highlights on the seams in the cloth.
  const hem=i=>[l+(r-l)*i/80,y-.168-.062*Math.sin(Math.PI*(i%5)/5),d];
  for(let i=0;i<80;i++){
    const a=hem(i),b=hem(i+1);
    const A=[a[0],y-.168,d],B=[b[0],y-.168,d];
    if(i%5===0)m.tri(a,b,B,0x232227);
    else if(i%5===4)m.tri(a,b,A,0x232227);
    else m.quad(a,b,B,A,0x232227)
  }
  for(let i=1;i<5;i++){
    const x=l+(r-l)*i/5;
    m.quad([x,y,d+.006],[x+.009,y,d+.006],[x+.009,3.069,.006],[x,3.069,.006],0x373638)
  }
  for(const x of [l+.024,(l+r)*.5,r-.024]){
    m.tube([x,y-.02,0],[x,y-.02,d],.018,.018,iron,6,ENAMEL);
    m.tube([x,3.04,0],[x,y-.02,d],.018,.018,iron,6,ENAMEL)
  }
}

function oval(m,x,y,d,w,h,t,color,n=32){
  const p=(i,r)=>[x+(w+r)*Math.cos(2*Math.PI*i/n),y+(h+r)*Math.sin(2*Math.PI*i/n),d];
  for(let i=0;i<n;i++)m.quad(p(i,-t),p(i,t),p(i+1,t),p(i+1,-t),color)
}

function sign(m,c){
  m.box(c,3.651,.076,2.535,.887,.158,0x421821,ENAMEL);
  m.panel(c,3.651,.16,2.505,.855,0x731929);
  capitals(m,'THE',c-.805,3.866,.181,.32,.115,white);
  capitals(m,'GLOBE',c-.805,3.596,.181,.737,.203,white);
  capitals(m,'RESTAURANT',c+.758,3.644,.181,.952,.142,white);
  oval(m,c-.088,3.65,.184,.291,.239,.015,white,24);
  if(m.buildingLod)return;
  oval(m,c-.088,3.65,.186,.152,.233,.008,white,20);
  for(const offset of [-.106,0,.106])
    m.panel(c-.088,3.65+offset,.189,offset?.526:.572,.015,white);
  for(const x of [c-.91,c+.91]){
    m.tube([x,4.133,.019],[x,4.277,.51],.017,.017,iron,6);
    m.tube([x,4.286,.536],[x,4.158,.467],.072,.092,white,10,ENAMEL);
    m.tube([x,4.158,.467],[x,4.141,.458],.078,.078,0xffefdc,10,MILK_GLASS)
  }
}

function counter(m){
  // The reflective pane sits back from the window lettering. Leave a
  // shadow box between the sign and the pane for a little motion parallax.
  const l=1.96,r=4.725,depth=m.buildingLod?0:.462;
  recess(m,l,r,.571,2.6,depth,iron,ENAMEL);
  face(m,l,r,.571,2.6,0xb8cedf,GLASS,-depth);
  if(m.buildingLod)return;
  m.box((l+r)/2,.726,-.275,r-l,.064,.34,0xb08255,OAK);
  for(const x of [2.47,4.27]){
    m.box(x,.834,-.261,.267,.166,.104,0x3e3936,ENAMEL);
    m.panel(x,.854,-.207,.239,.141,0xefe6d0);
    for(const s of [-1,1]){
      const u=x+s*.182;
      m.cyl(u,.84,-.18,.029,.158,s>0?0xba4230:0xdec57b,8,.039);
      m.cyl(u,.945,-.18,.04,.052,white,6,.009);
    }
    m.cyl(x,2.317,-.36,.009,.564,iron,6);
    m.cyl(x,2.11,-.36,.159,.147,0x504338,12,.055,ENAMEL);
    m.cyl(x,2.031,-.36,.123,.027,0xffebc1,10,.123,MILK_GLASS)
  }
  const x=4.1;
  m.oval(x,1.882,-.147,.49,.237,.024,0x191c26,24,4);
  for(const a of [-.254,.254])m.panel(x+a,2.33,-.14,.009,.538,iron);
  oval(m,x,1.882,-.11,.46,.215,.014,[.09,.49,1.7]);
  capitals(m,'OPEN',x,1.882,-.096,.664,.179,[1.5,.113,.063]);
  capitals(m,'THE GLOBE',3.342,1.393,.006,1.439,.193,white);
  capitals(m,'FOOD FROM VARIOUS PARTS OF THE WORLD',3.342,1.143,.006,2.47,.077,white)
}

function doorway(m){
  const l=door-half,r=door+half,depth=m.buildingLod?0:.154;
  entrance(m,'The Globe',door,0,0);
  recess(m,l,r,-.04,2.6,depth,iron,ENAMEL);
  face(m,l,r,-.04,2.6,frame,ENAMEL,-depth);
  face(m,l+.083,r-.083,.201,2.126,0xd0d6df,GLASS,.01-depth);
  face(m,l+.061,r-.061,2.245,2.57,0xd0d6df,GLASS,.01-depth);
  if(m.buildingLod)return;
  face(m,l+.05,r-.05,1.002,1.099,iron,ENAMEL,-.122);
  m.box(door+.366,1.121,-.056,.034,.46,.044,0xc1bcaf,ENAMEL);
  for(const h of [.928,1.312])m.box(door+.366,h,-.099,.035,.038,.111,0x999489,ENAMEL);
  m.box(door,.015,-.025,.927,.075,.27,0xbeb8a6,ENAMEL);
  m.panel(door,1.565,-.118,.31,.42,0xeee6d7);
  capitals(m,'HOURS',door,1.706,-.11,.22,.043,iron);
  for(let j=0;j<7;j++)for(const s of [-1,1])
    m.panel(door+s*.063,1.64-j*.038,-.109,.09,.009,iron);
  address(m,'309',.288,1.711,.025,.146,iron);
  capitals(m,'N',.584,1.711,.027,.141,.15,iron);
  capitals(m,'HENRY',.374,1.528,.026,.582,.133,iron)
}

function diner(m,len,top){
  const c=len/2;
  face(m,0,len,2.6,top,white,STREET_BRICK);
  face(m,0,door-half,-1,2.6,white,STREET_BRICK);
  face(m,door+half,1.96,-1,2.6,white,STREET_BRICK);
  face(m,1.96,4.725,-1,.571,white,STREET_BRICK);
  face(m,4.725,len,-1,2.6,white,STREET_BRICK);
  belt(m,0,len,top-.118,top+.013,.089,0x482c27,TERRACOTTA);
  belt(m,1.924,4.768,.496,.579,.107,red,TERRACOTTA);
  doorway(m);
  counter(m);
  awning(m,.221,len-.209);
  if(m.buildingLod===2)return;
  // Soldier courses above the base and immediately below the coping.
  for(const [l,r,y] of [[0,door-half,.066],[door+half,len,.066],[0,len,top-.315]]){
    const count=m.buildingLod?1:Math.round((r-l)/.091);
    for(let i=0;i<count;i++)
      face(m,l+(r-l)*i/count+.003,l+(r-l)*(i+1)/count-.003,y,y+.184,red,TERRACOTTA,.014)
  }
  for(const dir of [-1,1]){
    const x=c+dir*2.088,y=3.648;
    m.quad([x-.233,y,.026],[x,y-.233,.026],[x+.233,y,.026],[x,y+.233,.026],red,TERRACOTTA);
    m.quad([x-.094,y,.032],[x,y-.094,.032],[x+.094,y,.032],[x,y+.094,.032],white,TERRACOTTA)
  }
  sign(m,c);
  if(!m.buildingLod){
    for(const x of [door-half,door+half])blade(m,x,.055,.049,2.61,.043,frame,ENAMEL);
    for(const x of [1.96,4.725])blade(m,x,.055,.558,2.61,.043,iron,ENAMEL)
  }
}

export function globe(m,b,w,lod){
  m.buildingLod=lod;
  const p=b[6][0],high=b[3]+b[4];
  const {len,level}=facade(m,b,w,11);
  const y=b[3]+level(door),height=4.374,low=y+height;
  m.y=y;
  diner(m,len,height);
  house(m,b,w,high);
  // Split the shared survey at the jog in OSM way 1455361287.
  const a=[798.6,205.5],c=[799.4,206.4];
  const seam=[...p.slice(24,26),...a,...c,...p.slice(10,12)];
  m.at();
  m.flat([[...p.slice(12,24),...seam]],low,0x817b72,10);
  m.flat([[...p.slice(0,12),...c,...a,...p.slice(24)]],high,0xa39d94,10);
  for(let i=0;i<6;i+=2){
    const [x,z,X,Z]=seam.slice(i,i+4);
    m.quad([x,low,z],[X,low,Z],[X,high,Z],[x,high,z],buff,STREET_BRICK)
  }
  for(const i of [0,1,2,3,4,5,6,7,8,9,10,12]){
    const {len,foot}=facade(m,b,w,i);
    const upper=i<6;
    face(m,0,len,foot,(upper?high:low)-b[3],upper?buff:white,STREET_BRICK);
    if(i===12)belt(m,0,len,low-b[3]-.118,low-b[3]+.013,.072,0x482c27,TERRACOTTA)
  }
  m.at()
}
