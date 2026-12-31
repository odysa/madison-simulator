import {shade} from './mesh.js';
import {CUT_STONE,GLASS,IRON_SASH,ENAMEL,DENTIL,FRET,ROSETTE,capitals} from './landmark-surfaces.js';
import {TILE_ROOF} from './building-masonry.js';
import {hipRoof,arch,leafDoor} from './landmark-kit.js';
import {elevations,blade} from './district-kit.js';
import {upper} from './district-climbs.js';
import {lathropSteps} from './district-steps.js';

const stone=0xd8c4ab,light=0xf3dfc6,masonry=0xffecda,
  trim=0xc3ac8d,dark=0x6e5b48,metal=0x42443e,clay=[1.352,.619,.428];
const centre=18.684,ends=21.261;
const peak=23.927;

// The former gymnasium has seven soaring arches between the projecting
// stair towers. A deep plain band separates the tall windows from the
// smaller lights facing University Avenue.
function highLight(m,x,w,lod,wing){
  const h=9.439,r=1.649,a=13.321;
  if(lod===2){
    m.panel(x,11.884,0,w,10.818,masonry,139,1,1);
    return
  }
  m.panel(x,11.943,.022,4.267,8.244,0xc3ad91,CUT_STONE);
  m.panel(x,11.994,.039,4.052,7.987,stone,CUT_STONE);
  m.panel(x,(h+a)/2,.056,r*2,a-h,0xe5e3dd,IRON_SASH,3,3);
  // Segment the upper glass fan, with voussoirs and a keystone.
  const n=lod?7:13;
  const point=t=>[x+r*Math.cos(Math.PI*t/n),a+r*Math.sin(Math.PI*t/n),.063];
  for(let j=0;j<n;j++)m.tri([x,a,.063],point(j),point(j+1),0xc7c5bc,GLASS);
  m.panel(x,h-.101,.168,3.909,.231,trim,CUT_STONE);
  m.panel(x,a,.152,3.489,.175,light,CUT_STONE);
  if(lod)return;
  arch(m,x,a,.191,r,.312,stone,13);
  for(let j of [-1,1]){
    const u=x+j*(r+.157);
    blade(m,u,h,a,.314,.235,stone,CUT_STONE,.066);
    m.panel(u,a+.031,.354,.517,.184,trim,CUT_STONE);
    m.panel(u,a+.152,.357,.532,.059,light,CUT_STONE);
    m.panel(x+j*.551,11.349,.158,.131,3.816,light,ENAMEL);
    m.panel(x+j*.419,a+.733,.156,.076,1.624,light,ENAMEL)
  }
  for(const y of [10.793,12.098,14.155]){
    m.panel(x,y,.149,y>14?2.918:3.327,.103,light,ENAMEL)
  }
  m.panel(x,h-.242,.228,3.652,.061,dark,ENAMEL);
  m.panel(x,8.614,.079,3.374,.831,trim,CUT_STONE);
  m.panel(x,8.635,.098,3.146,.638,stone,CUT_STONE);
  m.panel(x,15.869,.252,4.318,.163,stone,CUT_STONE);
  if(!wing)return;
  for(let j of [-1,1]){
    const p=x+j*4.291;
    m.panel(p,13.068,.086,1.396,1.397,trim,ROSETTE)
  }
}

function bank(m,w,lod,wing,north){
  const n=wing?(w>19?3:1):north?2:7;
  const u=w/n,h=wing?ends:centre;
  const center=!wing&&!north;
  m.panel(w/2,.747,0,w,8.191,masonry,9);
  if(lod===2){
    for(let i=0;i<n;i++)highLight(m,(i+.5)*u,u,lod,wing);
    m.panel(w/2,5.699,0,w,1.717,stone,CUT_STONE);
    m.panel(w/2,(h+17.25)/2,0,w,h-17.25,masonry,9);
    return
  }
  m.panel(w/2,(4.843+h)/2,0,w,h-4.843,masonry,9);
  const count=wing?Math.floor(w/4.33):2*n;
  for(let j=0;j<count;j++){
    const x=(j+.5)*w/count;
    if(center&&Math.abs(x-w/2)<2.428)continue;
    m.panel(x,3.454,.063,1.421,2.345,0xd1cfc6,IRON_SASH,2,2);
    if(!lod){
      m.panel(x,2.223,.121,1.851,.182,stone,CUT_STONE);
      m.panel(x,4.698,.125,1.563,.159,trim,CUT_STONE);
      m.panel(x,3.391,.127,1.372,.062,0xd3c4b7,ENAMEL);
      m.panel(x,-.421,.051,1.274,1.471,0xaca797,IRON_SASH,2,1)
    }
  }
  for(let i=0;i<n;i++){
    highLight(m,(i+.5)*u,u,lod,wing&&n===1);
    if(!lod&&i)blade(m,i*u,6.942,16.985,.828,.163,stone,CUT_STONE)
  }
  m.panel(w/2,6.416,.157,w,.502,stone,CUT_STONE);
  m.panel(w/2,6.721,.246,w,.145,dark,CUT_STONE);
  if(wing){
    m.panel(w/2,18.924,.067,w-1.012,1.706,masonry,136,Math.max(3,Math.round(w/3.272)),1);
    m.panel(w/2,17.566,.099,w,.18,trim,CUT_STONE)
  }
  if(!lod){
    m.panel(w/2,1.324,.134,w,.195,stone,CUT_STONE);
    m.panel(w/2,6.105,.206,w,.103,light,CUT_STONE);
    m.panel(w/2,6.808,.313,w,.133,light,CUT_STONE)
  }
}

function door(m,x,y,lod,front){
  const width=2.113;
  leafDoor(m,x,y,.092,width,2.701,2,0xc1bcaa);
  m.panel(x,y+3.373,.085,width,1.343,0x9ba0a2,IRON_SASH,3,2);
  if(lod===2)return;
  m.box(x,y+4.447,.192,3.954,.312,.563,light,CUT_STONE);
  for(const i of [-1,1]){
    blade(m,x+i*1.291,y-.056,y+4.468,.487,.275,stone,CUT_STONE);
    m.panel(x+i*1.294,y+4.047,.312,.708,.169,trim,CUT_STONE)
  }
  m.panel(x,y+4.223,.126,3.011,.306,stone,CUT_STONE);
  if(lod)return;
  if(!front){
    m.panel(x+2.736,y+1.591,.06,1.663,.569,0x472e29,ENAMEL);
    capitals(m,'LATHROP HALL',x+2.736,y+1.603,.079,1.512,.131,0xf0e6d2);
    return
  }
  // The upper doorway opens onto a dark ironwork balcony.
  m.panel(x,8.013,.073,1.424,2.37,0xa49d8c,IRON_SASH,2,3);
  m.box(x,9.172,.271,2.337,.258,.571,stone,CUT_STONE);
  m.box(x,6.805,.513,6.367,.479,1.497,stone,CUT_STONE);
  m.box(x,6.512,.563,5.943,.232,1.251,trim,CUT_STONE);
  for(const j of [-1,1]){
    m.box(x+j*2.757,7.458,.905,.606,1.057,.634,light,CUT_STONE);
    m.box(x+j*2.757,8.013,.905,.765,.167,.709,stone,CUT_STONE);
    m.box(x+j*2.479,6.203,.345,.849,.797,.942,trim,CUT_STONE)
  }
  m.panel(x,7.522,1.136,5.124,.908,metal,FRET,6,1);
  m.box(x,7.988,1.145,5.129,.097,.172,metal,ENAMEL)
}

// Two transverse pavilion roofs stand higher than the central tiled
// slope. Round vents along the north plane follow the UW aerial view.
function roof(m,b,lod){
  m.at(-283.877,b[3],351.626,.01485);
  const l=10.884,r=66.128,z=15.722;
  m.quad([l,centre,27.035],[r,centre,27.035],[r,peak,z],[l,peak,z],clay,TILE_ROOF,17.82,3.91);
  m.quad([r,centre,4.423],[l,centre,4.423],[l,peak,z],[r,peak,z],clay,TILE_ROOF,17.82,3.91);
  // Exposed triangular shoulders between the two roof heights.
  for(const x of [16.473,60.528]){
    const a=x<30?26.396:5.013,b=x<30?5.013:26.396;
    m.quad([x,centre-.312,a],[x,centre-.312,b],[x,ends,b],[x,ends,a],masonry,9)
  }
  for(const x of [8.263,68.784]){
    hipRoof(m,x,ends,15.726,17.51,26.699,4.217,clay,TILE_ROOF,.964)
  }
  if(lod===2){m.at();return}
  if(!lod){
    for(const x of [11.134,18.979,27.096,36.807,47.121,56.893,66.389]){
      const h=x>15&&x<62?23.155:24.518;
      m.cyl(x,h,13.454,1.091,1.688,0xb47152,10,.979,ENAMEL,false);
      m.cyl(x,h+.894,13.454,1.269,.176,0x81472c,11,1.044,ENAMEL)
    }
    const stone=shade(masonry,.879);
    for(const x of [3.48,73.451]){
      m.box(x,23.458,17.753,.592,3.948,.571,stone,9);
      m.box(x,25.374,17.753,.762,.271,.764,trim,CUT_STONE)
    }
  }
  m.at()
}

export function lathrop(m,b,w,lod){
  const [,,,y,,,[p]]=b;
  m.flat([p],y+centre-.136,0xc7ab8f,10,3.794);
  elevations(m,p,y,(a,i)=>{
    const wing=i<=2||i>=8&&i<=12||i>=14;
    const h=wing?ends:centre;
    if(i===5){
      // Accessible north entrance, directly on the Lathrop Drive walk.
      m.panel(a/2,(h-1.271)/2,0,a,h+1.271,masonry,9);
      if(lod!==2){
        for(let j of [-1,1]){
          const x=a/2+j*4.571;
          m.panel(x,9.892,.031,3.237,13.7,masonry,136,1,3);
          if(!lod)blade(m,x+j*1.726,1.948,h-.42,.423,.206,stone,CUT_STONE)
        }
        m.panel(a/2,12.211,.031,3.862,9.117,masonry,139,1,1)
      }
      door(m,6.81,w.altitude(-245.31,352.203)-y,lod,false)
    }else if(a>8){
      bank(m,a,lod,wing,i===3||i===7);
      if(i===13)door(m,21.706,upper.h-y,lod,true)
    }else m.panel(a/2,(h-3.613)/2,0,a,h+3.613,masonry,9);
    if(lod!==2){
      m.panel(a/2,h-.596,.21,a,.374,trim,DENTIL,a*2.77);
      m.panel(a/2,h-.233,.367,a+.043,.322,light,CUT_STONE);
      m.panel(a/2,h-.031,.471,a+.124,.144,metal,ENAMEL);
      if(!lod)m.box(a/2,h-.121,.164,a,.219,.712,stone,CUT_STONE)
    }
  });
  roof(m,b,lod);
  lathropSteps(m,lod)
}
