import {C,M,pi,signs,beam,cap,hash} from './redgym-kit.js';
import {rise,west,east,back,hall,bays,lounge,portal,stair} from './redgym-plan.js';
import {soffit} from './redgym-iron.js';
import {windows} from './redgym-sash.js';
import {door} from './redgym-doors.js';
import {exitSign} from './redgym-print.js';
import {batten,pendant,cloud} from './redgym-fixtures.js';

export const left=-3.458,right=lounge.x,front=-17.653,rear=-43.194;
const deck=4.237,sill=2.915;
const corridor=(right-left);
const oak=0x8b5433,red=0x843b36;
const carpet=0x9c8e7d;
const archSpan=2.633;

// Three pairs of intermediate openings are bracketed by single windows
// at the ends. The west stair wing interrupts the middle pair. These are
// the paired *interior* lights in photographs 3, 5 and 9 of NPS 93001618.
function flank(m,side){
  const holes=[];
  for(let j=0;j<5;j++){
    const centre=(bays[j]+bays[j+1])*.5;
    const offsets=j===0||j===4?[0]:[-2.102,2.102];
    if(side<0&&j===2)continue;
    for(const d of offsets){
      const lowered=side<0&&j===3&&d<0;
      const blind=side>0&&j===1?1:lowered?2:j%2===1?3:0;
      holes.push([side*(centre+d),sill,archSpan,3.225,.563,blind])
    }
  }
  m.side(side*east,0,side*pi*.5,()=>{
    const a=side>0?back:-hall,b=side>0?hall:-back;
    windows(m,a,b,soffit,holes.sort((l,r)=>l[0]-r[0]),0xeadfc7,M.wash);
    for(const [x]of holes){
      const lit=(x*side>lounge.far&&x*side<lounge.near);
      m.box(x,sill-.268,.061,archSpan+1.6,.447,.096,lit?0xe4dcc8:0xd7ceb8,M.fin,2);
      m.box(x,sill-.025,.1,archSpan+1.636,.043,.125,C.lime,M.enamel,2);
      m.box(x,sill-.511,.084,archSpan+1.601,.037,.105,0xcac4ae,M.enamel,2)
    }
    const length=b-a;
    m.box((a+b)*.5,.076,.036,length,.154,.091,0x8d8066,M.paint,34);
    m.box((a+b)*.5,8.072,.057,length,.093,.124,0xc5b99e,M.stone,2);
    for(const y of [7.791,7.865])m.rod([a,y,.143],[b,y,.143],.019,C.deck,M.iron,6);
    if(side<0){
      for(let i=-1;i<=1;i++)door(m,32.747+i*2.216,.017,1.863,2.418,true,null,true);
      exitSign(m,32.747,2.88,.197)
    }
  })
}

function shell(m){
  m.batch('High windows');
  m.stage.deck=1;
  m.at(0,rise,0,0,()=>{
    const w=east-west;
    for(const s of signs)flank(m,s);
    m.side(0,back,0,()=>{
      const holes=Array.from({length:4},(_,i)=>[(i-1.5)*4.269,3.131,2.217,3.235,.617]);
      windows(m,west,east,soffit,holes,C.lime,M.wash);
      for(let i=-1;i<=1;i++){
        const x=i*8.832;
        m.box(x,soffit*.5,.116,.799,soffit,.258,C.lime,M.wash,2)
      }
    });
    m.side(0,hall,pi,()=>{
      // The middle section belongs to the timber portal in the headhouse.
      const top=9.792-rise;
      m.face(0,(top+soffit)*.5,0,w,soffit-top,C.lime,M.wash);
      m.face((west-stair.wall)*.5,top*.5,0,east-stair.wall,top,C.lime,M.wash);
      m.face((east+4.192)*.5,top*.5,0,east-4.192,top,C.lime,M.wash);
      for(const [l,r]of [[left,portal-1.344],[portal+1.344,right]])m.block(-(l+r)*.5,-.021,r-l,.148)
    });
    // Adjacent floor finishes meet at brass strips. Never layer the full
    // texture over a second floor plane at the same elevation.
    m.flat(0,0,(hall+front)*.5,w,hall-front,0xd6a368,M.wood);
    m.flat(0,0,(rear+front)*.5,w,front-rear,carpet,M.carpet);
    m.flat(0,0,(rear+back)*.5,w,rear-back,0xd6a368,M.wood);
    for(const z of [rear,front])m.box(0,.001,z,w,.004,.039,C.brass,M.brass,32)
  });
  m.stage.area(left,rear,right,hall);
  m.stage.area(west,lounge.far,left,lounge.near);
  m.stage.area(right,lounge.far,east,lounge.near);
  m.block((left+right)*.5,rear-.031,corridor,.112);
  for(const side of signs){
    m.block(side*east,lounge.z,.329,lounge.near-lounge.far+.179)
  }
}

function balcony(m,edge,far,side){
  const w=east-west,d=Math.abs(edge-far),z=(edge+far)*.5;
  cap(m,0,deck,z,w,d,.331,0x8a6a50,M.oak,.009,true);
  for(let i=0;i<d-1;i+=1.362){
    const q=edge-side*(i+.225);
    m.box(0,deck-.412,q,w,.226,.128,C.girder,M.truss,16);
    m.box(0,deck-.526,q,w,.032,.204,C.deck,M.paint,16)
  }
  // Dark red guard, steel shoe and clocked balusters. Wood and metal
  // stop at the same plane as the upper classroom glass partitions.
  m.at(0,0,edge,side===1?0:pi,()=>{
    const length=2*east;
    m.box(0,deck-.193,.085,length,.473,.201,red,M.paint,2);
    for(const y of [deck- .383,deck-.129,deck+.114,deck+.569,deck+1.009]){
      m.box(0,y,.198,length,.066,.075,red,M.paint,2)
    }
    m.box(0,deck+1.096,.174,length,.104,.177,oak,M.walnut);
    for(let i=0;i<=24;i++){
      const x=length*(i/24-.5);
      m.box(x,deck+.571,.163,.047,1.087,.048,red,M.paint,48)
    }
    for(let i=0;i<76;i++)m.box(length*((i+.5)/76-.5),deck+.553,.158,.014,.925,.022,red,M.paint,48);
    // The gallery was inserted below the older steel trusses. Show the
    // room fronts, keeping the office and classroom interiors sealed.
    const inset=-1.409;
    for(let i=0;i<14;i++){
      const a=length*(i/14-.5),b=length*((i+1)/14-.5),x=(a+b)*.5;
      const open=i===6||i===7;
      if(side<0||!open){
        m.face(x,deck+1.219,inset,b-a,2.444,0xcfc7b2,M.panel);
        m.face(x,deck+2.86,inset,b-a,.868,0x807062,M.reeding);
        m.box(a,deck+1.632,inset+.057,.069,3.271,.11,C.panel,M.oakY,50);
        m.box(x,deck+2.419,inset+.059,b-a,.074,.124,C.panel,M.oak,2);
      }else{
        m.pane(x,deck+1.287,inset,b-a,2.552);
        m.box(a,deck+1.621,inset+.05,.077,3.265,.115,red,M.paint,50)
      }
    }
    m.box(0,deck+3.294,inset+.072,length,.138,.216,C.panel,M.walnut,2);
    for(let i=-2;i<=2;i++){
      if(i!==0||side>0)pendant(m,i*4.239,deck+2.511,-.758,soffit,.186,2.941)
    }
    for(const s of signs){
      m.box(s*3.714,deck*.5,.019,.208,deck,.284,red,M.truss,48);
      m.box(s*3.714,.123,.04,.263,.247,.328,C.rail,M.oak,32);
      m.box(s*3.714,deck-.548,.054,.319,.176,.348,red,M.truss,16);
      beam(m,[s*3.714,deck-1.423,.032],[s*4.815,deck-.378,.032],.114,.126,red,M.truss);
      beam(m,[s*3.714,deck-1.423,.032],[s*2.736,deck-.378,.032],.114,.126,red,M.truss);
      m.post(s*3.714,.019,.179)
    }
  })
}

function ceilings(m){
  m.batch('Mezzanines');
  m.at(0,rise,0,0,()=>{
    balcony(m,front,hall,-1);
    balcony(m,rear,back,1);
    // Ventilation and conduit remain visible under the decks.
    for(const s of signs){
      const x=s*2.807;
      m.rod([x,3.461,front],[x,3.461,hall],.181,0xbebfae,M.enamel,10,true);
      for(let j=0;j<5;j++){
        const z=hall-.874-j*1.967;
        m.rod([x,3.461,z],[x,3.461,z-.036],.193,C.girder,M.truss,10);
        m.box(x,3.297,z,.289,.073,.616,0x88887c,M.fin,16)
      }
    }
    for(const z of [-9.378,-12.863,-16.214])pendant(m,-.22,2.946,z,deck-.319,.215,4.417);
    for(const s of signs){
      batten(m,s*8.12,3.174,-12,pi*.5,4.72,deck,.921,true);
      batten(m,s*7.291,3.467,-46.27,0,6.419,deck,.804,true)
    }
  })
}

export function roofLights(m){
  m.batch('Acoustics');
  m.at(0,rise,0,0,()=>{
    // The 2020 renovation added acoustic treatment to this largely
    // open floor. Keep the narrow linear lamps above the white baffles.
    for(const side of signs){
      for(let i=1;i<=3;i++){
        const z=(bays[i]+bays[i+1])*.5;
        batten(m,side*10.857,5.948,z,pi*.5,8.865,soffit,1.254);
        batten(m,side*5.261,6.119,z,pi*.5,8.456,soffit,1.338);
        for(let j=-1;j<=1;j++){
          const c=side*(8.087+.151*hash(i,j));
          if(side!==1||i!==1||j)cloud(m,c,5.871,z+j*3.038,2.312,1.242,soffit);
          cloud(m,side*12.089,5.547,z+j*3.038,1.394,1.221,soffit,0xe7e7d9)
        }
      }
    }
    for(const q of [-18.984,-23.112,-28.546,-33.037,-38.434,-41.489]){
      pendant(m,-.067,4.407,q,soffit,.245,4.7);
      for(const side of signs)cloud(m,side*2.363,5.64,q,1.113,2.246,soffit)
    }
  })
}

export function drillHall(m){
  shell(m);
  ceilings(m);
  roofLights(m)
}
