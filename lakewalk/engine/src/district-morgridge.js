import {shade} from './mesh.js';
import {CUT_STONE,ENAMEL,IRON_SASH,LOUVRES} from './landmark-surfaces.js';
import {elevations,curtain,blade,soffit,plantRoom,lobbyDoor} from './district-kit.js';
import {morgridgeBase,morgridgePiers} from './district-ground.js';

// University Avenue. The laboratory block at Charter clears two ground
// levels. Its short, angled face runs back towards Brogden Psychology.
// Each successive north band steps back, while the diagonal prow stays
// aligned. The white louvred penthouse is a separate volume.
const podium=[-586.87,421.46,-519.18,421.56,-519.18,426.5,-510.6,432.37,
  -510.64,439.23,-506.89,447.9,-520.1,459.1,-542.2,475.5,-542.2,516.3,-585.9,516.1];
const east=[-519.18,423.87,-508.91,423.89,-495.09,441.93,-506.89,447.9,
  -510.64,439.23,-510.6,432.37,-519.18,426.5];
const stepped=[
  [-585.07,423.77,-508.91,423.89,-495.09,441.93,-542.2,475.5,-542.2,514.68,-585.9,514.49],
  [-582.1,425.64,-540.1,425.7,-539.87,423.84,-508.91,423.89,-495.09,441.93,
    -542.2,475.5,-542.2,511.89,-582.86,511.72],
  [-579.35,427.26,-532.16,427.33,-510.32,423.88,-508.91,423.89,-495.09,441.93,
    -542.2,475.5,-542.2,506.21,-580,506.03]
];
const gold=0xd2b88e,cap=0xcfc6b8,frame=0x3d4140,stone=0x9e9e9b;
const bands=[6.468,14.366,23.16,27.42,32.484];
const y=7.47;
function base(m,l,r,b,lod){
  if(r-l<.03)return;
  m.panel((l+r)*.5,b*.5-.701,0,r-l,b+1.402,stone,CUT_STONE);
  if(!lod){
    m.panel((l+r)*.5,b-.058,.045,r-l,.106,0xbbbcb8,CUT_STONE);
    for(let x=l+1.6;x<r;x+=1.63)m.panel(x,b-.188,.017,.019,.366,0x575650,ENAMEL)
  }
}

function glazing(m,l,r,b,t,lod){
  base(m,l,r,b,lod);
  curtain(m,l,r,b,t,Math.max(1,Math.round((r-l)/1.846)),3,lod,0,[1.084,1.199,1.206])
}
function lobby(m,l,r,x,b,lod){
  const w=5.958,u=x-w*.5,v=x+w*.5;
  glazing(m,l,u,b+.422,6.468,lod);
  glazing(m,v,r,b+.422,6.468,lod);
  base(m,u,v,b+.052,lod);
  lobbyDoor(m,x,b,.034,6,lod,'MORGRIDGE HALL',w/6);
  curtain(m,u,v,b+2.521,6.468,5,3,lod,0,[1.034,1.172,1.129]);
  if(lod)return;
  for(const a of [u-.066,v+.066])blade(m,a,b,6.468,.123,.166,frame,ENAMEL);
  m.box(x,b+3.646,.193,w+.39,.122,.55,frame,ENAMEL)
}

function plinth(m,a,i,lod){
  if(i===0){
    // The measured west entrance lies along the Orchard approach.
    glazing(m,0,39.137,.551,6.468,lod);
    lobby(m,39.137,60.8,51.563,-.043,lod);
    glazing(m,60.8,a,.398,6.468,lod)
  }else if(i===1){
    glazing(m,0,42.511,1.013,6.468,lod);
    m.panel(50.41,2.732,0,15.798,7.472,stone,10);
    if(!lod){
      m.panel(48.88,2.942,.036,.979,4.173,0x494948,LOUVRES);
      for(let j=0;j<6;j++)m.panel(50.41,1.16+.91*j,.019,15.798,.018,0x67676a)
    }
    glazing(m,58.309,a,.917,6.468,lod)
  }else if(i===3){
    lobby(m,0,a,a*.5,.906,lod)
  }else if(i===8){
    m.panel(a/2,2.59,0,a,7.756,0xbcb6aa,10);
    curtain(m,3.26,a-3.41,1.56,5.87,16,2,lod,.025)
  }else glazing(m,0,a,i===4||i===5||i===6?1.345:.779,6.468,lod)
}

function bays(m,a,b,t,n,lod,pier=.47,court=false){
  const w=a/n;
  if(a<1.28){
    m.panel(a*.5,(b+t)*.5,0,a,t-b,gold,CUT_STONE);
    return
  }
  const depth=lod?.007:.274;
  const levels=t-b>6?2:1;
  if(lod===2){
    // Retain the vertical rhythm across the avenue. The northern bays
    // remain fairly large even beyond the full glass shader's range.
    m.panel(a*.5,(b+t)*.5,0,a,t-b,0xf7e5cc,132,n,levels);
    return
  }
  for(let i=0;i<n;i++){
    const l=i*w,pane=court&&i>=Math.round(n*.48)&&i<Math.round(n*.48)+2;
    const fin=pane?.148:Math.min(w*.73,w*pier);
    const dark=court&&i>=n-4;
    const co=shade(gold,.957+.011*((i*11)%8));
    if(lod)m.panel(l+fin/2,(b+t)/2,depth,fin,t-b,co,CUT_STONE);
    else blade(m,l+fin/2,b,t,fin,depth,co,CUT_STONE);
    const x=l+(w+fin)*.5,d=w-fin;
    const color=dark?0xb6c9d1:shade([1.104,1.172,1.242],1-.017*((i*7)%5));
    m.panel(x,(b+t)/2,0,d,t-b,color,IRON_SASH,1,levels);
    if(!lod&&!pane){
      // Closed spandrels alternate with clear panes, in vertical
      // stacks that continue behind the slab-edge trim.
      const high=(t-b)/levels;
      for(let k=0;k<levels;k++){
        m.panel(x,b+k*high+high*.221,.015,d,high*.426,dark?0x747472:0x88898e,ENAMEL);
        m.panel(x,b+k*high+high*.431,.037,d,.087,frame,ENAMEL)
      }
    }
  }
  m.panel(a*.5,t-.084,depth+.039,a+.02,.171,cap,ENAMEL);
  if(!lod){
    m.panel(a*.5,t-.194,depth+.023,a,.043,frame,ENAMEL);
    m.panel(a-.074,(b+t)/2,depth,.151,t-b,gold,CUT_STONE)
  }
}


export function morgridge(m,b,w,lod){
  const bridge=10.374;
  elevations(m,morgridgeBase,y,(a,i)=>plinth(m,a,i,lod));
  soffit(m,podium,y+bands[0],0x92795c);
  elevations(m,podium,y,(a,i)=>{
    if(i===2){
      curtain(m,0,a,bands[0],bridge,3,2,lod);
      m.panel(a-1.155,(bridge+bands[1])/2,0,2.31,bands[1]-bridge,gold,CUT_STONE);
      return
    }
    if(i===3||i===4||i===5){
      curtain(m,0,a,bands[0],bridge,Math.max(2,Math.round(a/1.921)),2,lod);
      return
    }
    const n=Math.max(1,Math.round(a/3.096));
    bays(m,a,bands[0],bands[1],n,lod)
  });
  m.flat([podium],y+bands[1],0xaeaca9,10,4.54);
  soffit(m,east,y+bridge,0xb09873);
  elevations(m,east,y,(a,i)=>{
    if(i===1||i===2||i===3)bays(m,a,bridge,bands[1],Math.max(1,Math.round(a/3.179)),lod,i===2?.31:.446)
  });
  m.flat([east],y+bands[1],0xabacab,10,4.37);
  for(const [x,z] of morgridgePiers){
    m.at(x,y,z,.922);
    m.box(0,4.65,0,.713,11.48,.729,0xb39b78,CUT_STONE)
  }
  m.at();
  for(let level=0;level<3;level++){
    const p=stepped[level],lo=bands[level+1],hi=bands[level+2];
    soffit(m,p,y+lo+.013,0x987d62);
    elevations(m,p,y,(a,i)=>{
      const prow=level===0?i===2:i===4;
      const long=i===1;
      const n=Math.max(1,Math.round(a/(prow?2.834:3.14)));
      bays(m,a,lo,hi,n,lod,prow?.254:.469,long&&level===0)
    });
    m.flat([p],y+hi,0xb7b7b1,10,4.1)
  }
  const top=y+bands.at(-1);
  plantRoom(m,[-569.4,438.6,-553.6,438.7,-553.8,484.1,-569.6,484],top,top+5.336,lod,0xaca8a3);
  plantRoom(m,[-553.7,436.7,-531.3,436.84,-531.38,450.13,-553.76,450],top,top+2.34,lod);
  if(lod===2)return;
  m.at(-533,top,438.61,.006);
  for(let i=0;i<6;i++){
    const x=i*2.84;
    m.cyl(x,1.879,0,.729,3.75,0xb4b3b2,lod?6:9,.873,ENAMEL);
    m.cyl(x,4.18,0,.668,1.16,0xc1bfbc,lod?6:9,.52,ENAMEL)
  }
  // South roof terrace on the setback below the seminar floor.
  m.at(-561.68,y+27.42,507.31,.006);
  m.box(0,3.296,0,22.19,.262,3.86,0x484a4a,ENAMEL);
  m.panel(0,1.06,3.888,39,.061,0x777779,ENAMEL);
  for(let j=-2;j<=2;j++)m.box(j*5.25,1.672,-1.37,.17,3.36,.177,frame,ENAMEL);
  if(!lod){
    for(let j=-10;j<=10;j++)m.panel(j*1.85,.513,3.885,.057,1.01,frame,ENAMEL)
  }
  m.at()
}
