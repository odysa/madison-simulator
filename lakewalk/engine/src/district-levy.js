import {shade} from './mesh.js';
import {CUT_STONE,TERRACOTTA,ENAMEL,GLASS,IRON_SASH,capitals} from './landmark-surfaces.js';
import {curtain,elevations,lobbyDoor,plantRoom,soffit} from './district-kit.js';
import {levyBase,levyPiers,johnsonRing} from './district-ground.js';

// The West Johnson front steps down from the office floors to the west
// span. At North Park a cutout two storeys high shelters the entrance.
// The 2025 UW drone view shows a south court between two projecting wings.
const south=[101.83,46.1,65.92,46.1,65.92,41.08,36.8,41.08,36.8,46.1,24.8,46.1];
const west=johnsonRing(0,0,24.8,0,24.8,10,0,10);
const north=levyBase;
const bridge=johnsonRing(24.8,3.55,47.6,3.55,47.6,0,103.88,0,101.83,13.12,...south);
const upper=johnsonRing(24.8,3.55,101.83,3.55,101.83,46.1,
  65.92,46.1,65.92,30.83,36.8,30.83,36.8,46.1,24.8,46.1);
const screen=johnsonRing(37.52,10.53,90.68,10.53,90.68,22.64,37.52,22.64);
const frame=0x3a3a37,stone=0xe2cfb8,clay=0xc67557,profile=0x623e35;

// Broad orange-red fins alternate with narrow inset windows. Their
// reveals and top lights face the street rather than sharing a flat tile.
function redCourse(m,l,r,b,t,n,lod,unit=.376){
  const bay=(r-l)/n,h=t-b,w=bay*unit;
  const a=b+h*.207,c=t-h*.175;
  if(lod===2){
    m.panel((l+r)/2,(b+t)/2,0,r-l,h,0xffefdf,128,n,1);
    return
  }
  m.panel((l+r)/2,(b+a)/2,0,r-l,a-b,clay,TERRACOTTA);
  m.panel((l+r)/2,(c+t)/2,0,r-l,t-c,clay,TERRACOTTA);
  m.panel((l+r)/2,t-.054,.02,r-l,.108,profile,ENAMEL);
  let prev=l;
  for(let i=0;i<n;i++){
    const x=l+bay*(i+.5),L=x-w*.5,R=x+w*.5;
    const tint=shade(clay,.948+.023*((i*11)%5));
    m.panel((prev+L)/2,(a+c)/2,0,L-prev,c-a,tint,TERRACOTTA);
    if(lod){
      m.panel(x,(a+c)/2,0,w,c-a,0xb8c2c7,IRON_SASH,1,1)
    }else{
      m.panel(x,(a+c)/2,-.185,w,c-a,[.998,1.046,1.156],GLASS);
      m.quad([L,a,0],[L,a,-.185],[L,c,-.185],[L,c,0],profile,TERRACOTTA);
      m.quad([R,a,-.185],[R,a,0],[R,c,0],[R,c,-.185],profile,TERRACOTTA);
      m.quad([L,c,-.185],[R,c,-.185],[R,c,0],[L,c,0],0x553e36,ENAMEL);
      m.quad([L,a,.025],[R,a,.025],[R,a,-.185],[L,a,-.185],0x89817a,ENAMEL);
      m.panel(x,c-.485,-.134,w,.088,frame,ENAMEL);
      m.panel(x,c-.052,-.095,w,.103,frame,ENAMEL);
      const j=l+i*bay;
      m.panel(j+.014,(b+t)/2,.014,.027,h,profile,TERRACOTTA);
      for(const v of [L-.22,R+.22])m.panel(v,(b+t)/2,.011,.019,h,0x9d5941,TERRACOTTA)
    }
    prev=R
  }
  m.panel((prev+r)/2,(a+c)/2,0,r-prev,c-a,clay,TERRACOTTA)
}

function wall(m,l,r,b,t,lod){
  if(r-l<.03)return;
  m.panel((l+r)*.5,(b+t)*.5,0,r-l,t-b,stone,CUT_STONE);
  if(lod)return;
  const n=Math.ceil((r-l)/1.094);
  for(let i=1;i<n;i++){
    const x=l+(r-l)*i/n;
    m.panel(x,(b+t)*.5,.031,.024,t-b,0xb19d86,CUT_STONE);
    if(i%3===1)m.panel(x+.028,(b+t)*.5,.032,.024,t-b,0xf1dfc8,CUT_STONE)
  }
  for(let y=b+2.84;y<t-.36;y+=2.84){
    m.panel((l+r)*.5,y,.032,r-l,.023,0xaa9c8d,CUT_STONE)
  }
}

function sign(m,x){
  // The shared alphabet has no ampersand.
  const amp=[[-.124,.018],[.111,-.144],[.152,-.091],[-.05,.067],[-.048,.12],
    [.016,.142],[.063,.117],[.05,.074],[-.098,-.037],[-.11,-.092],
    [-.06,-.134],[.013,-.132],[.073,-.066],[.123,.011]];
  const ink=0x302b28;
  capitals(m,'IRVING',x-1.55,3.535,.049,2.29,.35,ink);
  capitals(m,'DOROTHY',x+1.518,3.535,.049,2.642,.35,ink);
  capitals(m,'LEVY HALL',x,2.824,.052,3.478,.391,ink);
  for(let i=1;i<amp.length;i++){
    const [u,v]=amp[i-1],[U,V]=amp[i],h=Math.hypot(U-u,V-v);
    const dx=(V-v)*.019/h,dy=(u-U)*.019/h;
    m.quad([x+u+dx,3.535+v+dy,.052],[x+U+dx,3.535+V+dy,.052],
      [x+U-dx,3.535+V-dy,.052],[x+u-dx,3.535+v-dy,.052],ink,ENAMEL)
  }
}

const top=20.66,datum=7.46,clear=[1.182,1.336,1.29];
function street(m,a,i,lod){
  const base=-3.847;
  const curtainWall=(l,r,b,t,n,levels)=>curtain(m,l,r,b,t,n,levels,lod,0,clear);
  if(i===1){
    // North atrium. Carry the same mullion rhythm across the elevated
    // bridge without a second sheet of glazing under the cladding.
    curtainWall(0,15.83,.367,10.24,8,5);
    wall(m,0,15.83,base,.367,lod);
    for(const [l,r] of [[15.83,46.82],[46.82,a]]){
      const left=l+4.17,right=r-5.18;
      wall(m,l,r,base,.314,lod);
      wall(m,l,left,.314,4.053,lod);wall(m,right,r,.314,4.053,lod);
      curtainWall(left,right,.314,4.053,Math.round((right-left)/1.524),1);
      wall(m,l,r,4.053,4.928,lod)
    }
    curtainWall(15.83,46.82,4.928,10.24,16,3);
    redCourse(m,46.82,a,4.928,10.24,6,lod,.357)
  }else if(i===2){
    wall(m,0,a,base,.367,lod);curtainWall(0,a,.367,10.24,2,5)
  }else if(i===6){
    // Recessed lobby facing the walk on North Park Street.
    const x=4.389,w=4.02;
    const l=x-w/2,r=x+w/2;
    wall(m,0,a,base,.095,lod);
    curtainWall(0,l,.095,2.659,2,1);curtainWall(r,a,.095,2.659,2,1);
    lobbyDoor(m,x,.033,.024,4,lod,'',w/4);
    m.panel(x,2.576,.018,w,.175,frame,ENAMEL);
    curtainWall(0,a,2.659,10.24,6,4);
    if(!lod){
      m.box(x,3.157,.578,5.32,.159,1.36,frame,ENAMEL);
      m.panel(x,3.114,1.272,5.34,.079,0xb2afa5,ENAMEL)
    }
  }else if(i===7){
    wall(m,0,a,base,.254,lod);curtainWall(0,a,.254,10.24,3,5)
  }else if(i>=3&&i<=5){
    wall(m,0,a,base,10.24,lod);
    if(i===3){
      // Narrow limestone reveal at the north edge of the name wall.
      // Return it over the end of the street-side glazing.
      if(lod<2)m.box(.457,5.086,.168,.844,10.284,.479,stone,CUT_STONE);
      if(!lod)sign(m,a*.528)
    }

  }else if(i===11){
    const x=a*.5,w=3.968;
    wall(m,0,a,base,-2.983,lod);
    curtainWall(0,x-w*.5,-2.983,.204,5,1);
    curtainWall(x+w*.5,a,-2.983,.204,5,1);
    lobbyDoor(m,x,-2.973,.036,4,lod,'',w/4);
    m.panel(x,-.142,0,w,.711,frame,ENAMEL);
    curtainWall(0,a,.204,10.24,14,5)
  }else{
    const n=Math.max(1,Math.round(a/3.85));
    wall(m,0,a,base,.731,lod);
    if(a>9){
      wall(m,0,1.37,.731,3.71,lod);
      curtainWall(1.37,a-1.37,.731,3.71,Math.max(2,2*n-1),1);
      wall(m,a-1.37,a,.731,3.71,lod);
      wall(m,0,a,3.71,4.928,lod)
    }else wall(m,0,a,.731,4.928,lod);
    redCourse(m,0,a,4.928,10.24,n,lod,.362)
  }
}

export function levy(m,b,w,lod){
  const y=datum;
  elevations(m,levyBase,y,(a,i)=>street(m,a,i,lod));
  elevations(m,west,y,(a,i)=>{
    if(i===2)return;
    if(i===1)redCourse(m,0,a,4.928,10.24,7,lod,.36);
    else m.panel(a*.5,7.584,0,a,5.312,clay,TERRACOTTA)
  });
  m.flat([west],y+10.24,0xb4b3a7,10,4.2);
  soffit(m,west,y+4.928,0xb3a28e);
  for(const [x,z] of levyPiers){
    m.at(x,y,z,.0184);
    m.box(0,1.182,0,.884,7.49,.684,stone,CUT_STONE)
  }
  m.at();
  m.flat([north],y+10.24,0x98978f,10,4.4);
  soffit(m,johnsonRing(94.42,0,103.88,0,101.83,13.12,96.03,13.12,96.03,3.01,
    103.33,3.01,103.33,2.51,94.42,2.51),y+10.24,0x82776a);
  elevations(m,bridge,y,(a,i)=>{
    if(i===3){
      redCourse(m,0,25.29,10.24,15.546,6,lod,.391);
      curtain(m,25.29,a,10.24,15.546,16,3,lod,0,clear)
    }else if(i===7||i===8||i===9){
      // Recessed upper terrace facing Clymer Place.
      curtain(m,0,a,10.24,15.546,Math.max(1,Math.round(a/2)),3,lod)
    }else redCourse(m,0,a,10.24,15.546,Math.max(1,Math.round(a/3.641)),lod)
  });
  m.flat([bridge],y+15.546,0xb7b7ad,10,3.72);
  elevations(m,upper,y,(a,i)=>{
    if(i===4||i===5||i===6)curtain(m,0,a,15.546,top,Math.round(a/1.95),2,lod);
    else redCourse(m,0,a,15.546,top,Math.max(1,Math.round(a/3.051)),lod,.373);
    if(lod!==2)m.panel(a/2,top-.055,.05,a,.16,0x716b66,ENAMEL)
  });
  m.flat([upper],y+top,0xbfbbb4,10,4.46);
  plantRoom(m,screen,y+top,y+23.78,lod,0xafaead);
  if(!lod){
    const canopy=johnsonRing(97.83,4,101.98,4);
    for(let i=0;i<2;i++)for(let k=0;k<4;k++){
      const x=canopy[2*i],z=canopy[2*i+1]+2.453*k;
      m.cyl(x,y+10.213,z,.123,.057,0x49423e,8,.123,ENAMEL);
      m.cyl(x,y+10.182,z,.082,.011,0xffebc8,8,.082)
    }
  }
  m.at()
}
