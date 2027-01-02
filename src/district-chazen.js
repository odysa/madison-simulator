import {shade} from './mesh.js';
import {elevations,soffit,lobbyDoor,curtain,blade} from './district-kit.js';
import {galleryGrade} from './district-ground.js';
import {streetWindows} from './building-reveals.js';
import {ENAMEL,CUT_STONE,IRON_SASH,GLASS,BRONZE,LOUVRES,capitals} from './landmark-surfaces.js';

// East Campus Mall, looking south. The Mall passes beneath the third
// floor gallery connecting two buildings. Keep all three mapped routes
// open. Ground plan, section and elevations from Machado Silvetti,
// measured against the 2017 Dane County roof returns.
const stone=0xf1e1c8,bronze=0x895f49,cast=0x4a3c32,iron=0x484744,ivory=0xe0d7c7;
const base=7.127,rim=13.736;
// Reflected daylight on the fritted connector differs from the clear,
// full-height entrance panes and bronze-tinted glass in the shop.
const connectorGlass=[1.091,1.208,1.231],atrium=[1.204,1.317,1.24];
function cladding(m,l,r,b,t,d,lod){
  m.panel((l+r)/2,(b+t)/2,d,r-l,t-b,bronze,BRONZE);
  if(lod)return;
  const n=Math.max(1,Math.round((r-l)/.944));
  for(let i=1;i<n;i++)m.panel(l+(r-l)*i/n,(b+t)/2,d+.036,.027,t-b,0x654b3a,ENAMEL);
  for(let i=1;i<4;i++)m.panel((l+r)/2,b+(t-b)*i/4,d+.037,r-l,.027,0x644536,ENAMEL)
}

function emblem(m,x,lod){
  // The circular, square and triangular metal relief faces University Ave.
  if(lod)return;
  const y=5.395,r=.716;
  for(const [d,col,drop] of [[.044,cast,-.044],[.133,ivory,0]]){
    const h=y+drop;
    m.panel(x,h,d,r*1.98,r*2,col,ENAMEL);
    m.tri([x+1.059*r,h-r,d],[x+3.15*r,h-r,d],[x+2.11*r,h+r,d],col,ENAMEL);
    for(let j=0;j<20;j++){
      const p=t=>[x-2.079*r+r*Math.cos(t*Math.PI/10),h+r*Math.sin(t*Math.PI/10),d];
      m.tri([x-2.079*r,h,d],p(j),p(j+1),col,ENAMEL)
    }
  }
  capitals(m,'CHAZEN MUSEUM OF ART',x,4.306,.131,4.424,.273,0xe0d7c4)
}

function upper(m,a,i,lod){
  const connector=i===21,west=i===1||i===3||i===4||i===6;
  const alt=i===8||i===9||i===10;
  const mid=a/2;
  if(alt)return;
  if(connector){
    if(!lod)curtain(m,0,a,base+.785,rim-.576,10,2,0,.001,connectorGlass);
    else m.panel(mid,10.536,0,a,5.059,connectorGlass,IRON_SASH,10,2);
    m.panel(mid,base+.443,.017,a,.889,iron,ENAMEL);
    m.panel(mid,rim-.314,.017,a,.643,iron,ENAMEL);
    if(!lod)m.box(mid,base+.264,.113,a+.204,.321,.566,cast,ENAMEL);
    return
  }
  const h=rim-base;
  if(west&&!lod){
    // Slightly battered courses and a narrow horizontal shadow line.
    for(let i=0;i<15;i++){
      const y=base+h*i/15;
      m.quad([0,y,.144],[a,y,.144],[a,y+h/15,.011],[0,y+h/15,.011],
        stone,CUT_STONE,a/3.32,.136);
      // A viewer walking beneath the eaves sees the lower bed of
      // each block. Leaving it out shows the roof through the joints.
      m.quad([0,y,.011],[a,y,.011],[a,y,.144],[0,y,.144],0xd9c9b5,CUT_STONE,a/3.32,.04);
      m.tri([0,y,.011],[0,y,.144],[0,y+h/15,.011],stone,CUT_STONE);
      m.tri([a,y,.144],[a,y,.011],[a,y+h/15,.011],stone,CUT_STONE);
      m.panel(mid,y+.011,.149,a,.023,0xaa9a85)
    }
    m.box(mid,base+.07,.022,a,.14,.351,ivory,ENAMEL);
    if(i===3){
      m.box(6.795,9.663,.332,2.638,3.724,.596,iron,ENAMEL);
      m.panel(6.795,9.663,.646,2.443,3.543,0xabbec6,IRON_SASH,2,3)
    }
  }else{
    m.panel(mid,(base+rim)/2,0,a,h,stone,9,a/3.024,2.199);
    if(i===17&&!lod){
      const t=h/15;
      for(let k=0;k<15;k++){
        m.panel(mid,base+t*k,.039,a,.017,0x918576);
        for(let j=(k*17%13)*.918;j<a-1.645;j+=10.184){
          const v=(k+Math.round(j))%7;
          blade(m,j+.771,base+t*k+.007,base+t*(k+1)-.007,1.362,.111+.0035*v,
            shade(stone,.92+.017*v),CUT_STONE)
        }
      }
    }
  }
  if(lod<2&&a>1.477)m.panel(mid,rim-.048,.067,a,.109,0x846f5b,ENAMEL)
}

// Three original lake studies in a recessed display bay. The outside pane
// shader is opaque, so keep its mullions and build the reveal behind them.
function lakeStudies(m,a,n,lod){
  const step=a/n,l=4*step,r=(n-4)*step,top=3.54;
  curtain(m,0,l,.038,top,4,1,lod,0,atrium);
  curtain(m,r,a,.038,top,4,1,lod,0,atrium);
  curtain(m,0,a,top,base,n,1,lod,0,atrium);
  m.panel(a/2,1.78,-1.32,r-l,3.58,0xf0e6d0,ENAMEL);
  for(const y of [.038,top]){
    const [front,back]=y===top?[-1.32,0]:[0,-1.32];
    m.quad([l,y,front],[r,y,front],[r,y,back],[l,y,back],cast,BRONZE)
  }
  for(const x of [l,r]){
    const [front,back]=x===l?[0,-1.32]:[-1.32,0];
    m.quad([x,0,front],[x,0,back],[x,top,back],[x,top,front],iron,ENAMEL)
  }
  const palettes=[
    [0x24415a,0xffbe61,0x4b7275,0x93baba],
    [0xe69260,0xffdd90,0x773d39,0x364e62],
    [0xa6cace,0xf8edc5,0x305758,0x247d8c]
  ];
  for(let i=0;i<3;i++){
    const x=l+(i*2+1)*step,[sky,sun,ridge,lake]=palettes[i];
    m.panel(x,1.87,-1.155,2.16,2.24,0x453124,BRONZE);
    m.panel(x,1.87,-1.15,2.09,2.17,0xfff7e6,ENAMEL);
    m.panel(x,1.87,-1.14,1.86,1.94,sky,ENAMEL);
    const sx=x-.47+i*.45,sy=2.36-.16*i;
    const segments=lod?8:22;
    const edge=k=>[sx+.27*Math.cos(k*2*Math.PI/segments),sy+.27*Math.sin(k*2*Math.PI/segments),-1.12];
    for(let j=0;j<segments;j++)m.tri([sx,sy,-1.12],edge(j),edge(j+1),sun,ENAMEL);
    m.tri([x-.93,1.57,-1.11],[x+.93,1.57,-1.11],[x+.66-i*.62,2.09,-1.11],ridge,ENAMEL);
    m.panel(x,1.26,-1.10,1.86,.72,lake,ENAMEL);
    for(let j=0;j<(lod?1:8);j++){
      m.panel(sx+.08*Math.sin(4*j),1.55-j*.073,-1.08,.46-.037*j,.026,sun,ENAMEL)
    }
    if(!lod)m.panel(x+.84,.57,-1.29,.38,.18,ivory,ENAMEL);
    if(!lod){
      m.box(x,3.44,-.47,.54,.08,.18,iron,ENAMEL);
      m.panel(x,3.39,-.37,.44,.046,0xffecc5,ENAMEL)
    }
  }
  for(let j=6;j<n-4;j+=2)m.panel(step*j,1.78,.067,.064,3.54,iron,ENAMEL)
}

function lobby(m,a,i,lod){
  const mid=a/2;
  m.panel(mid,-.967,0,a,2.03,cast,ENAMEL);
  if(i===1||i===3||i===20||i===0){
    const divide=i===3;
    const n=Math.max(2,Math.round(a/1.398));
    if(i===1&&lod<2)lakeStudies(m,a,n,lod);
    else curtain(m,0,a,.038,divide?3.246:base,n,divide?1:2,lod,0,divide?[.991,1.109,1.019]:atrium);
    if(!lod&&!divide&&i===1){
      // Stainless-steel shoes behind the full-height fins on the
      // lobby wall, with a narrower channel at the sill.
      for(let j=1;j<n;j++){
        const x=j*a/n;
        for(const t of [.255,3.406,3.758,6.892]){
          if(t<3.54&&j>4&&j<n-4&&j%2)continue;
          m.panel(x,t,.08,.119,.073,0x969693,ENAMEL)
        }
      }
    }
    if(divide){
      curtain(m,0,a,3.246,base,n,2,lod,.059,[1.253,1.224,1.162]);
      if(!lod)m.box(mid,3.156,.448,a+.017,.263,1.139,cast,BRONZE);
      lobbyDoor(m,11.353,.007,.081,2,lod)
    }
    if(!lod){
      m.panel(mid,.103,.043,a,.108,cast,ENAMEL);
      for(const s of [.046,a-.046])m.box(s,base*.5,.051,.092,base,.19,iron,ENAMEL)
    }
  }else if(i===17||i===18||i===19||i===21||i===4||i===6||i===7||i===5){
    cladding(m,0,a,.03,base,0,lod);
    if(i===17)emblem(m,3.464,lod);
    if(i===19&&lod<2){
      lobbyDoor(m,mid,.028,.04,3,lod);
      m.box(mid,3.053,.896,4.262,.176,2.371,iron,ENAMEL);
      if(!lod)for(const s of [-1,1])m.panel(mid+s*1.761,1.491,.074,.648,2.936,0x8babb6,GLASS)
    }
  }else m.panel(mid,base*.5,0,a,base,stone,9,a/3,2.3)
}

export function chazen(m,b,w,lod){
  const y=b[3],p=b[6][0],g=galleryGrade(p);
  // The north auditorium is a lower volume. The monitor boxes and
  // galleries stop just short of its outer face.
  const lid=[...p.slice(0,16),...p.slice(20)];
  m.flat([lid],y+rim,0xadaaa3,10);
  if(lod<2)soffit(m,lid,y+base,0xd9cbbc,ENAMEL);
  elevations(m,p,y,(a,i)=>upper(m,a,i,lod));
  m.at(127.2,y,319.7,-Math.PI+.02198);
  m.panel(13.65,10.43,0,27.3,6.61,stone,9,8.93,2.14);
  const east={12:4,14:4,16:9};
  elevations(m,g,y,(a,i)=>{
    if(east[i]){
      // The ancillary space on the service side is broken up by the
      // projecting loading bay. Hall and return proportions approximate.
      m.panel(a/2,-1.248,0,a,2.516,0xa39d90,CUT_STONE);
      if(lod)m.panel(a/2,base/2,0,a,base,stone,138,east[i],3);
      else streetWindows(m,m.x,m.z,Math.atan2(m.sin,m.cos),a,y,y+base,stone,9,2,east[i],3,3,false);
    }else lobby(m,a,i,lod)
  });
  m.at(67.821,y,315.986,.0188);
  m.box(45.736,7.019,1.269,27.441,.26,2.697,0x817f77,ENAMEL,0,true);
  if(!lod){
    // Recessed lights and joint lines on the underside of the bridge.
    for(let j=1;j<8;j++){
      const x=j*2.914;
      m.quad([x-.009,base-.016,40.326],[x+.009,base-.016,40.326],
        [x+.009,base-.016,54.275],[x-.009,base-.016,54.275],0x95897b)
    }
    for(let z=40.875;z<54;z+=2.851)for(let x=1.449;x<21.24;x+=2.922){
      m.box(x,base-.036,z,.221,.083,.221,iron,ENAMEL);
      m.quad([x-.069,base-.084,z-.066],[x+.069,base-.084,z-.066],
        [x+.069,base-.084,z+.066],[x-.069,base-.084,z+.066],0xffeddc)
    }
  }
  for(let k=0;k<7;k++){
    const z=7.021+6.669*k;
    m.box(42.292,16.267,z,35.744,5.198,3.512,0x8f796e,BRONZE,0,true);
    if(lod!==2){
      m.panel(42.292,16.496,z+1.777,33.85,4.078,0x909c9e,IRON_SASH,15,2);
      if(!lod){
        m.box(42.292,18.895,z,35.941,.117,3.721,0x605a56,ENAMEL,0,true);
        m.panel(42.292,14.243,z+1.806,34.111,.712,0x5f5850,LOUVRES)
      }
    }
  }
  m.at()
}

// Original Elvehjem building. The limestone shell rests on a continuous
// ribbed soffit above dark strip lights. A gently sloping apron rises
// behind the coping to the mechanical core of the gallery.
export function elvehjem(m,b,w,lod){
  const p=b[6][0],y=b[3],stone=0xead9bf;
  const roof=[35.704,326.271,58.746,326.742,58.068,361.419,35.021,360.702];
  elevations(m,p,y,(a,i)=>{
    const x=a/2,n=i%2?13:10;
    const west=i===3,top=13.797,low=5.943;
    const c=i===0?19.208:x;
    const g=i===0?.683:west?.926:.094;
    m.panel(x,(low-1.979)/2,-.136,a,low+1.979,stone,9,a/3.101,2.514);
    m.panel(x,(top+low)*.5,0,a,top-low,stone,9,a/2.969,2.518);
    if(lod<2){
      m.quad([0,-1.979,-.136],[0,-1.979,0],[0,low,0],[0,low,-.136],stone,CUT_STONE);
      m.quad([a,-1.979,0],[a,-1.979,-.136],[a,low,-.136],[a,low,0],stone,CUT_STONE);
      m.quad([0,low,-.136],[a,low,-.136],[a,low,0],[0,low,0],0xc8b8a1,CUT_STONE)
    }
    m.panel(x,4.426,-.054,a-.627,1.133,0x938577,IRON_SASH,n,1);
    m.panel(x,1.621,-.051,a-.623,.997,0x888982,IRON_SASH,n,1);
    if(lod===2)return;
    m.panel(x,top-.066,.069,a,.146,0xc7af97,ENAMEL);
    m.panel(x,low+.238,.014,a,.057,0x8b795b);
    m.box(x,5.294,.469,a,.282,1.238,0xceba99,CUT_STONE);
    m.box(x,5.973,.491,a,.171,1.539,0xbba789,CUT_STONE);
    m.panel(x,5.627,.02,a,.546,0x786454,ENAMEL);
    for(let j=0;j<=n;j++){
      const u=j*a/n;
      if(Math.abs(u-c)<3.262&&i!==1)continue;
      if(lod)m.panel(u,3.09,.057,.22,4.313,0xc3ab8f,CUT_STONE);
      else {
        m.box(u,4.534,.017,.284,1.371,.452,stone,CUT_STONE);
        m.box(u,1.622,.031,.39,1.489,.41,0xcdbca4,CUT_STONE)
      }
    }
    if(!lod)for(let j=1;j<n*8;j++){
      const u=j*a/(n*8);
      const P=(d,t)=>[u-.066,t,d],Q=(d,t)=>[u+.066,t,d];
      m.quad(P(1.19,5.956),Q(1.19,5.956),Q(.067,5.357),P(.067,5.357),0xb9a787,CUT_STONE);
      m.tri(P(1.19,5.956),P(.067,5.357),P(.067,5.956),0xc9b898,CUT_STONE)
    }
    if(i===1)return;
    const width=i===0?7.78:6.347;
    m.panel(c,2.807,.012,width,4.99,cast,ENAMEL);
    curtain(m,c-width/2,c+width/2,g,5.094,6,2,lod,.042,[1.011,1.037,.981]);
    m.box(c,5.15,.368,width+.788,.183,1.054,stone,CUT_STONE);
    if(i===0){
      lobbyDoor(m,c,g-.038,.118,3,lod);
      if(!lod)capitals(m,'CONRAD A ELVEHJEM BUILDING',c,3.663,.108,width-.67,.23,ivory)
    }
  });
  for(let i=0,j=6;i<8;j=i,i+=2){
    const a=(p,i,y)=>[p[i],y,p[i+1]];
    m.quad(a(p,i,y+13.778),a(p,j,y+13.778),a(roof,j,y+17.408),a(roof,i,y+17.408),0xc0b49e,10,9,2)
  }
  elevations(m,roof,y,(a,i)=>{
    m.panel(a/2,18.738,0,a,2.766,0x78837f,LOUVRES);
    if(lod<2)m.panel(a/2,20.096,.081,a+.089,.179,0xc7c4b8,ENAMEL)
  });
  m.flat([roof],y+20.104,0xbeb7ac,10)
}
