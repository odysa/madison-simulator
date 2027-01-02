// 1401–1403 University Avenue. See tests/university-1401.md for street views.
// On the north wall local x runs west from the polygonal corner at Randall.
import {elevations} from './district-kit.js';
import {course,entrance,lettering,address} from './street-kit.js';
import {face,blade,belt,glazing,recess} from './landmark-corridor-kit.js';
import {BUFF_BRICK,ENAMEL,GLASS,SIDING,CUT_STONE,MILK_GLASS} from './landmark-surfaces.js';

const cream=0xe9ca86,black=0x211f20,red=0x962c20,green=0x075836,yellow=0xffcc24;
const base=-1,second=4.54;

function sash(m,x,y,w,h){
  const l=x-w/2,r=x+w/2,d=m.buildingLod?0:-.075;
  recess(m,l,r,y,y+h,-d,black,ENAMEL);
  face(m,l,r,y,y+h,black,ENAMEL,d);
  glazing(m,l+.063,r-.063,y+.067,y+h-.067,d+.014,1,2,0x9dabad,GLASS);
  if(!m.buildingLod){
    belt(m,l-.073,r+.073,y-.075,y+.032,.105,black,ENAMEL);
    belt(m,l-.053,r+.053,y+h-.033,y+h+.086,.084,black,ENAMEL);
    face(m,l,r,y+h*.49,y+h*.51,0xc3baa0,ENAMEL,d+.021)
  }
}

function upstairs(m,a,h,centers,corner=false){
  const fill=(l,r,y,t)=>face(m,l,r,y,t,corner?0x977556:cream,corner?SIDING:BUFF_BRICK);
  let last=0;
  for(const x of centers){
    const w=corner?.88:1.01,l=x-w/2,r=x+w/2;
    fill(last,l,second,h);
    fill(l,r,second,4.86);
    sash(m,x,4.86,w,1.91);
    fill(l,r,6.77,h);
    last=r
  }
  fill(last,a,second,h)
}

function display(m,a){
  face(m,0,a,base,.72,cream,BUFF_BRICK);
  face(m,0,a,2.89,second,cream,BUFF_BRICK);
  face(m,0,a,.72,2.89,black,ENAMEL);
  for(const x of [.25,.75]){
    const c=a*x;
    glazing(m,c-a*.25+.09,c+a*.25-.09,.88,2.78,.02,1,1,0x89978b,GLASS);
    if(m.buildingLod)continue;
    // Printed menu cards hang inside the dark frames.
    const p=c+.23;
    m.panel(p,1.95,.044,.71,.94,0xf2e9c9,ENAMEL);
    lettering(m,'FRESH',p,2.26,.053,.61,.105,green);
    for(let j=0;j<3;j++)m.panel(p,1.61+j*.065,.053,.48,.032,green);
    m.panel(p,1.99,.053,.53,.19,yellow);
    m.panel(p,1.96,.06,.58,.049,green)
  }
  belt(m,0,a,3.93,4.18,.145,black,ENAMEL);
  if(!m.buildingLod){
    blade(m,a*.5,.088,.03,3.93,.11,red,ENAMEL);
    lettering(m,'OPEN',.69,2.51,.045,.75,.157,0x8affad)
  }
}

function door(m,l,r,y,head,depth,name){
  const x=(l+r)/2,d=m.buildingLod?0:-depth;
  if(name)entrance(m,name,x,y,d);
  face(m,l,r,base,y,0x857b6c,CUT_STONE);
  recess(m,l,r,y,head,-d,cream,BUFF_BRICK);
  face(m,l,r,y,head,black,ENAMEL,d);
  glazing(m,l+.084,r-.084,y+.19,Math.min(head-.08,y+2.17),d+.014,r-l>1.9?2:1,1,0x746b5c,GLASS);
  if(!m.buildingLod){
    m.box(r-.19,y+1.16,d+.06,.033,.53,.073,0xc8c5ab,ENAMEL);
    if(name==='SUBWAY')lettering(m,'OPEN',x,y+1.57,d+.034,.43,.11,0xffd048)
  }
}

function avenue(m,a){
  display(m,5.82);
  if(m.buildingLod<2){
    // Lightbox above the University Avenue display, separate from the
    // green panel on the angled Randall corner.
    m.box(2.91,3.43,.091,3.84,.84,.18,black,ENAMEL);
    m.panel(2.91,3.43,.19,3.76,.76,0xfffcef,ENAMEL);
    lettering(m,'SUB',2.07,3.43,.206,1.63,.52,0xe8a508);
    lettering(m,'WAY',3.75,3.43,.206,1.63,.52,green)
  }
  // Subway's side door and the much narrower stair entrance are separate.
  door(m,5.82,7.06,.18,3.33,1.03,'SUBWAY');
  face(m,5.82,7.06,3.33,second,cream,BUFF_BRICK);
  face(m,7.06,8.19,base,second,cream,BUFF_BRICK);
  door(m,8.19,9.24,.209,2.64,.51,'QQ EXPRESS');
  face(m,8.19,9.24,2.64,second,cream,BUFF_BRICK);
  face(m,9.24,15.51,base,second,cream,BUFF_BRICK);
  face(m,15.51,18.24,base,1.32,cream,BUFF_BRICK);
  for(let j=0;j<3;j++)sash(m,15.965+j*.91,1.32,.91,1.58);
  face(m,15.51,18.24,2.9,second,cream,BUFF_BRICK);
  face(m,18.24,19.39,base,second,cream,BUFF_BRICK);
  door(m,19.39,22.12,.27,2.82,1.37);
  face(m,19.39,22.12,2.82,second,cream,BUFF_BRICK);
  face(m,22.12,a,base,second,cream,BUFF_BRICK);
  belt(m,19.39,22.12,2.82,2.94,.09,red,ENAMEL);
  for(const [l,r] of [[9.88,15.51],[18.24,19.39],[22.12,a]]){
    blade(m,(l+r)/2,r-l,base,4.82,.14,cream,BUFF_BRICK);
    belt(m,l,r,4.82,4.89,.16,black,ENAMEL)
  }
  const c=8.715;
  m.uaveMetrics?.push({kind:'sign',shop:'QQ EXPRESS',l:c-1.18,r:c+1.18,signBot:2.68,signTop:4.04});
  if(m.buildingLod===2)return;
  m.box(c,3.36,.14,2.36,1.36,.24,black,ENAMEL);
  lettering(m,'QQ EXPRESS',c,3.73,.27,2.19,.235,0xc9fff7);
  lettering(m,'CHINESE CUISINE',c,3.36,.27,1.96,.112,0x8deb55);
  lettering(m,'TAKE OUT',c,2.98,.27,1.46,.136,0xff5e42);
  if(m.buildingLod)return;
  for(const [j,digit] of [...'1403'].entries())address(m,digit,a-.38,3.64-.43*j,.173,.34,black);
  m.box(c,4.17,.21,.041,.25,.37,black,ENAMEL);
  m.box(c,4.09,.37,.20,.07,.22,black,ENAMEL);
  m.panel(c,4.06,.49,.14,.035,0xffe5a7,MILK_GLASS);
  m.panel(9.55,1.79,.034,.48,1.42,0xefbb58,ENAMEL);
  for(let j=0;j<4;j++)m.panel(9.55,1.36+.22*j,.049,.32,.047,red);
  m.box(c,.236,.26,1.17,.061,.55,0x264355,ENAMEL);
  // Small freestanding menu just west of the stair door.
  for(const side of [-1,1]){
    const x=10.31+side*.32;
    for(const k of [-1,1])m.tube([x,.21,.65+.27*k],[x,1.32,.65],.029,.029,black,5,ENAMEL)
  }
  m.quad([10,.34,.899],[10.62,.34,.899],[10.62,1.28,.68],[10,1.28,.68],black,ENAMEL);
  for(const [i,color] of [yellow,0xfffbde,red,0xfffbde].entries()){
    m.panel(10.31,1.11-i*.17,.73+i*.04,.44,.046,color)
  }
}

export function university1401(m,b,w,lod){
  const p=b[6][0],h=b[4],y=b[3];
  m.buildingLod=lod;
  elevations(m,p,y,(a,i)=>{
    const corner=i>=2&&i<=6;
    const centers=i===1?[.82,2.95,4.93,8.62,12.06,15.33,18.73,22.34,25.45,28.09]:
      corner?(i>=3&&i<=5?[a/2]:[]):a>4?Array.from({length:Math.floor(a/3.3)},(_,j)=>a*(j+.5)/Math.floor(a/3.3)):[];
    upstairs(m,a,h,centers,corner);
    if(i===1)avenue(m,a);
    else if(i===7)display(m,a);
    else if(i===4){
      door(m,0,a,.07,2.81,.46);
      face(m,0,a,2.81,second,cream,BUFF_BRICK);
      m.uaveMetrics?.push({kind:'sign',shop:'SUBWAY',l:-.46,r:a+.46,signBot:2.83,signTop:3.92});
      if(lod<2){
        m.box(a/2,3.375,.11,a+.92,1.09,.22,green,ENAMEL);
        lettering(m,'SUB',a/2-.52,3.375,.233,1.02,.35,yellow);
        lettering(m,'WAY',a/2+.52,3.375,.233,1.02,.35,0xffffff)
      }
    }else if(corner){
      face(m,0,a,base,.63,cream,BUFF_BRICK);
      glazing(m,0,a,.63,3.84,0,1,1,0x766e66,GLASS);
      face(m,0,a,3.84,second,black,ENAMEL)
    }else{
      face(m,0,a,base,second,cream,BUFF_BRICK);
      if(i===0&&lod<2)for(const x of [3,9.5,14.3])glazing(m,x-.62,x+.62,1.31,2.75,.059,2,2,0xa09b8e)
    }
  });
  m.at().flat([p],y+h,0x736557,10,4);
  course(m,p,y+7.26,y+7.54,.26,red,ENAMEL);
  if(!lod)course(m,p,y+7.54,y+7.61,.32,black,ENAMEL)
}
