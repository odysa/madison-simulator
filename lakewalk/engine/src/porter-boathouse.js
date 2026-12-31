// Porter Boathouse. Original model based on the six-sided building ring,
// USGS roof returns, and the two architects' elevations and photos.
// https://keearch.com/civiccultural/uw-madison-porter-boathouse
// https://www.vjaa.com/porter-boathouse/
// https://uwbadgers.com/sports/2015/8/21/GEN_2014010131
import {PI} from './geo.js';
import {shade} from './mesh.js';
import {capitals,GLASS,PAINTED_SASH,CUT_STONE,PAVING,ENAMEL,LOUVRES,MILK_GLASS} from './landmark-surfaces.js';
import {monitors} from './porter-monitors.js';
import {boatRoom} from './porter-bay.js';

const deck=6.33,band=1.887,plinth=-3.52;
const cream=0xeee3cd,cast=0xbab3a6,metal=0xb9c2c7,dark=0x474f52,frame=0xe5e5dd;
const north=21.75,west=19.51,east=19.46,south=21.74,notch=14.4,entry=15.45;
const bayStep=6.269;

// Thin, sawn courses upstairs, continuous through window jambs and corners.
function ashlar(m,l,r,b,t,z){
  const color=m.buildingLod?0xd3c8af:cream;
  m.quad([l,b,z],[r,b,z],[r,t,z],[l,t,z],color,PAVING,(r-l)/1.179,
    (t-b)/.554,l/1.179,(b-band)/.554)
}

// The boat floor is cast concrete with quite visible shutter-board lines.
// Leave the joints flush so a bike coming right up to the face cannot clip.
function formed(m,l,r,b,t,z,count){
  if(m.buildingLod){
    m.panel((l+r)*.5,(b+t)*.5,z,r-l,t-b,cast,CUT_STONE);
    return
  }
  const n=count||Math.max(1,Math.round((r-l)/1.053)),span=(r-l)/n;
  for(let j=0;j<n;j++){
    const x=l+(j+.5)*span;
    const co=shade(cast,.964+.059*(.5+.5*Math.cos(x*8.74+z)));
    m.panel(x+.007,(b+t)*.5,z,span-.014,t-b,co,CUT_STONE);
    m.panel(x-span*.5+.007,(b+t)*.5,z,.014,t-b,0x837c71,CUT_STONE);
    if(span<.465||z===south||z===notch)continue;
    const bolts=z===north?[-1.89,-.405,.925]:[.931];
    for(const level of bolts)if(level>b+.13&&level<t-.14)
      m.panel(x+span*.267,level,z+.006,.027,.027,0x756e61)
  }
}

// Open-sided reveal. Unlike a solid box it can frame the views down a bay.
function reveal(m,l,r,b,t,z,d,color,mat=CUT_STONE){
  const v=z-d;
  m.quad([l,b,z],[l,b,v],[l,t,v],[l,t,z],color,mat);
  m.quad([r,b,v],[r,b,z],[r,t,z],[r,t,v],color,mat);
  m.quad([l,t,v],[r,t,v],[r,t,z],[l,t,z],shade(color,.76),mat);
  m.quad([l,b,z],[r,b,z],[r,b,v],[l,b,v],color,mat)
}

function name(m,x,y,z,w){
  if(m.buildingLod===2)return;
  const glyphs=(dx,dy,dz,color)=>capitals(m,'PORTER BOATHOUSE',x+dx,y+dy,z+dz,w,.504,color);
  glyphs(-.032,-.039,.021,0x534e41);
  if(!m.buildingLod)glyphs(-.01,-.017,.055,0x8b8e88);
  glyphs(0,0,.093,0xf2f3f2)
}

function ribbon(m,l,r,b,t,z,columns){
  const lod=m.buildingLod,x=(l+r)*.5,y=(b+t)*.5;
  reveal(m,l,r,b,t,z,.162,0xbcb19c);
  if(lod)m.panel(x,y,z-.158,r-l,t-b,0xe1eef1,PAINTED_SASH,columns,1);
  else{
    for(let j=0;j<columns;j++){
      const width=(r-l)/columns,u=l+(j+.5)*width;
      const tint=shade(0xe4ece8,1.032+.087*Math.sin(j*2.872));
      m.panel(u,y,z-.156,width,t-b,tint,GLASS);
      if(j)m.box(u-width*.5,y,z-.126,.036,t-b,.092,0x949b9a,ENAMEL)
    }
  }
  if(lod===2)return;
  for(const py of [b,t])m.box(x,py,z-.045,r-l+.121,.076,.296,metal,ENAMEL);
  for(const px of [l,r])m.box(px,y,z-.074,.088,t-b,.217,metal,ENAMEL);
  if(!lod){
    m.panel(x,b-.063,z+.009,r-l,.043,0x93876f,CUT_STONE);
    m.box(x,b+.018,z+.093,r-l+.16,.044,.069,edgeLight,ENAMEL)
  }
}
const edgeLight=0xdde2e0;

function story(m,l,r,z,windowLeft,windowRight,bottom,top,columns){
  ashlar(m,l,r,band,bottom,z);
  ashlar(m,l,r,top,deck,z);
  ashlar(m,l,windowLeft,bottom,top,z);
  ashlar(m,windowRight,r,bottom,top,z);
  ribbon(m,windowLeft,windowRight,bottom,top,z,columns);
  if(m.buildingLod!==2){
    m.panel((r+l)*.5,band,z+.009,r-l,.038,0x8a7f70,CUT_STONE);
    m.box((r+l)*.5,deck-.016,z-.021,r-l,.052,.095,metal,ENAMEL);
  }
}

function pull(m,x,y,z){
  m.panel(x,y,z,.061,.189,0x626b6a,ENAMEL);
  m.box(x,y,z+.04,.031,.057,.079,dark,ENAMEL);
  m.box(x,y+.043,z+.078,.026,.18,.029,metal,ENAMEL);
  m.box(x,y+.113,z+.043,.029,.028,.069,metal,ENAMEL)
}
function lamp(m,x,y,z){
  m.box(x,y,z+.053,.344,.146,.121,0x747672,ENAMEL);
  m.box(x,y+.027,z+.137,.314,.093,.221,dark,ENAMEL);
  m.box(x,y-.033,z+.171,.273,.053,.128,0xf3e2be,MILK_GLASS)
}

function service(m,x,b,t,z,width,style){
  const split=style==='double',l=x-width/2,r=x+width/2;
  const y=(b+t)/2,h=t-b;
  reveal(m,l,r,b,t,z,.107,0x988f7e);
  m.panel(x,y,z-.106,width,h,dark,ENAMEL);
  m.panel(x,y,z-.095,width-.029,h-.041,split?0xaca695:0xd4d3c6,ENAMEL);
  if(m.buildingLod)return;
  const vent=style==='vent';
  const bar=split?t-.024:t-.68;
  if(!split){
    m.panel(x,bar,z-.084,width,.027,metal,ENAMEL);
    if(vent)m.panel(x,t-.344,z-.076,width-.073,.593,0x6f746e,LOUVRES);
  }else m.panel(x,y,z-.083,.015,h,0x5b5340);
  for(const s of (split?[-1,1]:[1])){
    const latch=split?x+s*.089:x-width*.394;
    pull(m,latch,b+1.03,z-.08);
    for(const py of [b+.287,bar-.237])m.box(x+s*(width*.5-.039),py,z-.069,.038,.104,.04,metal,ENAMEL);
  }
  m.box(x,b+.048,z-.031,width,.117,.129,metal,ENAMEL)
}

function shutter(m,x,z,min){
  const w=3.09,t=.337,h=t-min,y=(min+t)*.5;
  const v=z-.235;
  m.panel(x,y,v,w,h,[1.385,1.48,1.569],PAINTED_SASH,3,5);
  if(m.buildingLod)return;
  // Keep the front edge fixed but bed the profiles through the glazing.
  // A shallow rear cap can quantize to the same depth as the window.
  for(let i=0;i<=5;i++){
    const py=min+i*h/5;
    m.box(x,py,v+.025,w,.073,.082,edgeLight,ENAMEL);
    m.panel(x,py-.033,v+.072,w,.011,0x747d80,ENAMEL)
  }
  for(const s of [-1,1]){
    m.box(x+s*w/6,y,v+.011,.071,h,.053,edgeLight,ENAMEL);
    m.box(x+s*(w*.5-.027),y,v+.012,.065,h,.053,metal,ENAMEL);
    m.panel(x+s*(w*.5-.064),y,v+.052,.011,h,dark,ENAMEL);
  }
  m.box(x,min+.027,v+.051,w,.066,.109,0x454744);
  m.panel(x,min+.092,v+.074,w-.036,.038,metal,ENAMEL)
}

function waterfront(m){
  const lod=m.buildingLod;
  story(m,-east,west,north,-17.26,17.36,2.669,4.19,17);
  name(m,.035,5.319,north,7.394);
  const head=.337;
  formed(m,-east,west,head,band,north,37);
  let l=-east;
  const openings=[];
  // The surveyed ground rises at both ends of the apron. Seat each
  // threshold just above the highest corner of its recessed reveal.
  const sill=[-2.252,-2.688,-2.736,-2.764,-2.713,-2.507];
  for(let i=0;i<6;i++){
    const x=(i-2.5)*bayStep;
    openings.push([x,3.09,i===1?'open':'glass',sill[i]])
  }
  openings.push([-13.147,1.043,'door',-2.593],[13.208,1.028,'vent',-2.66]);
  openings.sort((a,b)=>a[0]-b[0]);
  for(const [x,width,style,min] of openings){
    const u=x-width*.5,r=x+width*.5;
    formed(m,l,u,plinth,head,north);
    m.panel(x,(min+plinth)*.5,north,width,min-plinth,cast,CUT_STONE);
    if(style==='glass'||style==='open'){
      const open=style==='open';
      reveal(m,u,r,min,head,north,open?.465:.247,0xa49c8f);
      if(open)boatRoom(m,x,min,head,north-.465,lod);
      else shutter(m,x,north,min);
      if(lod===0){
        // The short return of the track protects both lower corners.
        for(const side of [-1,1]){
          const px=x+side*(width*.5-.026);
          m.box(px,(head+min)/2,north-.223,.043,head-min,.074,metal,ENAMEL);
          m.box(px,min+.168,north-.119,.058,.326,.174,0x82807b,ENAMEL);
        }
        m.panel(x,(head+.019),north+.009,width,.028,0x777369);
        const key=u-.335;
        m.box(key,-1.436,north+.024,.133,.193,.047,0x8d908d,ENAMEL);
        m.panel(key,-1.415,north+.053,.091,.057,dark,ENAMEL);
        m.panel(key,-1.47,north+.054,.04,.032,0x8c3530);
      }
    }else service(m,x,min,head,north,width,style);
    l=r
  }
  formed(m,l,west,plinth,head,north);
  if(lod===0){
    for(const x of [-13.134,.044,13.208])lamp(m,x,.711,north);
    for(const x of [-15.57,10.433])m.box(x,deck-.019,north+.038,.314,.089,.177,metal,ENAMEL);
    m.box(.617,.635,north+.045,.142,.152,.121,metal,ENAMEL);
    m.panel(.617,.628,north+.116,.086,.086,dark,ENAMEL)
  }
}

function sidewall(m,l,r,z,from,to,serviceX){
  const lod=m.buildingLod;
  // Long limestone returns are deliberately blind. The narrow mechanical
  // intakes line up with the clear space between two upper roof monitors.
  if(serviceX!==null){
    const width=2.121,x=serviceX;
    formed(m,l,x-width/2,plinth,band,z);
    formed(m,x+width/2,r,plinth,band,z);
    m.panel(x,(plinth-.262)*.5,z,width,-.262-plinth,cast,CUT_STONE);
    service(m,x,-.262,band,z,width,'double')
  }else formed(m,l,r,plinth,band,z);
  ashlar(m,l,r,band,4.998,z);
  ashlar(m,l,from,4.998,deck,z);
  ashlar(m,to,r,4.998,deck,z);
  const x=(from+to)*.5,span=to-from;
  reveal(m,from,to,4.998,deck,z,.099,0x555f5e,ENAMEL);
  m.panel(x,5.664,z-.094,span,1.332,0x677574,LOUVRES);
  if(lod===2)return;
  m.panel((l+r)*.5,band,z+.008,r-l,.032,0x998976,CUT_STONE);
  m.box((l+r)*.5,deck-.024,z-.033,r-l,.067,.113,dark,ENAMEL);
  if(lod===0){
    for(let i=0;i<11;i++)m.box(x,5.031+i*.122,z-.023,span,.027,.085,0x929c9e,ENAMEL);
    for(let i=0;i<5;i++)m.box(from+span*i/4,5.664,z-.021,.046,1.332,.076,metal,ENAMEL);
    for(const height of [5.009,6.278])m.box(x,height,z-.028,span+.114,.057,.132,0x818b8b,ENAMEL);
    for(const [a,b] of [[l,serviceX-1.061],[serviceX+1.061,r]])
      m.panel((a+b)/2,.083,z+.009,b-a,.015,0x958e82,CUT_STONE)
  }
}

// Set the southwest public entry and its stair inside the return of the
// surveyed wall. The adjoining ground already rises east to Babcock Drive.
function lobby(m){
  const l=-west,r=-notch,top=4.882,floor=1.845;
  const inside=entry-1.824,x=(l+r)/2;
  m.panel(x,(deck+top)*.5,entry,r-l,deck-top,cream,PAVING,4,2.65);
  m.quad([l,top,inside],[r,top,inside],[r,top,entry],[l,top,entry],0xc0b9a7,CUT_STONE);
  m.quad([l,plinth,entry],[l,plinth,inside],[l,top,inside],[l,top,entry],0xb9ae9c,CUT_STONE);
  m.quad([r,plinth,inside],[r,plinth,entry],[r,top,entry],[r,top,inside],0x9a9385,CUT_STONE);
  m.panel(x,(plinth+floor)*.5,inside,r-l,floor-plinth,cast,CUT_STONE);
  m.panel(x,(floor+top)*.5,inside,r-l,top-floor,0xb6c9d2,PAINTED_SASH,5,1);
  const lod=m.buildingLod;
  if(lod===0){
    const y=floor+2.281;
    m.box(x,y,inside+.042,r-l,.102,.117,metal,ENAMEL);
    m.box(x,(floor+y)*.5,inside+.04,.08,y-floor,.112,metal,ENAMEL);
    for(const s of [-1,1]){
      m.box(x+s*1.028,(floor+y)*.5,inside+.04,.08,y-floor,.112,metal,ENAMEL);
      m.box(x+s*.516,floor+.101,inside+.046,.987,.198,.082,metal,ENAMEL);
      m.box(x+s*.121,floor+1.192,inside+.101,.035,.499,.048,metal,ENAMEL)
    }
    m.box(x,top+.024,entry-.048,r-l+.118,.124,2.568,0xc3bda9,CUT_STONE);
    m.box(x,top+.073,entry+1.166,r-l+.184,.087,.144,dark,ENAMEL);
    for(const dx of [-1.936,1.937])m.box(x+dx,top-.012,entry-.1,.233,.051,.227,0xeee3cc,MILK_GLASS)
  }
  m.box(x,(floor+plinth)*.5,inside+.404,r-l,floor-plinth,.808,cast,CUT_STONE);
  if(lod){
    m.panel(x,(floor+plinth)/2,entry-.012,r-l,floor-plinth,cast,CUT_STONE);
    m.quad([l,floor,entry],[r,floor,entry],[r,floor,inside],[l,floor,inside],metal);
    return
  }
  const step=.301,rise=.164;
  for(let i=0;i<11;i++){
    const left=l+i*step,right=i===10?r:left+step,y=floor-(10-i)*rise;
    m.box((left+right)/2,(y+plinth)/2,entry-.509,right-left,y-plinth,1.022,cast,CUT_STONE,0,true);
    m.panel((left+right)/2,y-.035,entry+.009,right-left,.038,metal,ENAMEL);
  }
  for(let j=0;j<=3;j++){
    const f=j/3,x=l+step*(.5+10*f),y=floor-rise*(10-10*f);
    m.box(x,y+.488,entry-.078,.056,.976,.059,0x546470,ENAMEL)
  }
  const end=l+10.5*step,guard=0x526672;
  m.box(r-.15,floor+.488,entry-.078,.056,.976,.059,guard,ENAMEL);
  for(const level of [.262,.533,.803,.976]){
    const thick=level>.9?.036:.012;
    m.tube([l+.5*step,floor+level-rise*10,entry-.078],[end,floor+level,entry-.078],
      thick,thick,guard,level>.9?6:4,ENAMEL);
    m.box((end+r)*.5,floor+level,entry-.078,r-end,2*thick,2*thick,guard,ENAMEL);
  }
}

export function boathouse(m,b,w,lod){
  const X=-1017.2,Y=b[3],Z=-144.85,a=.006;
  m.at(X,Y,Z,a+PI);
  m.flat([[-east,north,west,north,west,-entry,notch,-entry,notch,-south,-east,-south]],deck,0xd5d0be,10,4.567);
  waterfront(m);
  monitors(m,X,Y,Z,a,lod);
  m.at(X,Y,Z,a-PI/2);
  sidewall(m,-south,north,east,-10.148,.301,-9.024);
  m.at(X,Y,Z,a+PI/2);
  sidewall(m,-north,entry,west,-10.184,.355,2.903);
  formed(m,entry,south,plinth,band,notch);
  ashlar(m,entry,south,band,deck,notch);
  m.at(X,Y,Z,a);
  formed(m,-notch,east,plinth,band,south);
  story(m,-notch,east,south,-13.31,15.54,band+.044,3.391,16);
  name(m,-9.055,5.237,south,8.208);
  if(lod===0){
    m.box(16.036,4.227,south+.047,.187,.258,.116,0xae4335,ENAMEL);
    m.panel(16.036,4.279,south+.11,.133,.091,0xf4edd8,MILK_GLASS)
  }
  lobby(m);
  m.at()
}
