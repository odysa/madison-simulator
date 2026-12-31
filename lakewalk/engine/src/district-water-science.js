import {CUT_STONE,ENAMEL,IRON_SASH,GLASS,LOUVRES,capitals} from './landmark-surfaces.js';
import {TILE_ROOF} from './building-masonry.js';
import {arch} from './landmark-kit.js';
import {blade,lobbyDoor} from './district-kit.js';

// North Park Street. The lower east bay and the long main shed have
// distinct ridges. Cross sections of the 2017 roof returns distinguish
// the two gables, the short transverse gable and the NW square tower.
const origin=[-192.898,-23.032],angle=.07023,c=Math.cos(angle),s=Math.sin(angle);
const brick=0xeecdc5,limestone=0xdfcbb0,steel=0x433836,sill=0xbdb4a8;
const tile=[1.247,.587,.468];
const z=16.248,joint=58.193,end=75.953;
function truss(m,l,r,h,t,lod,decoration=false){
  const roof=([v,a],[w,b])=>m.quad([l,a,v],[r,a,v],[r,b,w],[l,b,w],
    tile,TILE_ROOF,(r-l)/2.528,(t-h)*.55);
  roof([z+.044,h],[z/2,t]);roof([z/2,t],[-.043,h]);
  for(const edge of [l,r]){
    const a=edge===l?0:z,b=z-a;
    m.tri([edge,h,a],[edge,h,b],[edge,t,z/2],brick,7,7.33,2.23);
    if(lod===2)continue;
    const x=edge+(edge===r?.028:-.028);
    for(const k of [0,z]){
      const v=k===0?.117:z-.117;
      m.tube([x,h+.088,v],[x,t+.088,z/2],.119,.119,decoration?limestone:steel,5)
    }
  }
  if(lod!==2)m.tube([l,t+.042,z*.5],[r,t+.042,z*.5],.108,.108,0x9b5748,5)
}

function eaves(m,w,h,lod,base=-.461){
  m.panel(w/2,(base-3.7)*.5,0,w,base+3.7,0xb2a89b,CUT_STONE);
  if(!lod){
    m.panel(w/2,base-.17,.093,w,.164,0x756b62,CUT_STONE);
    m.panel(w/2,base-.018,.116,w,.111,limestone,CUT_STONE);
    m.panel(w/2,h-.051,.12,w,.114,steel,ENAMEL)
  }
}

// A high loading door, arched transom and shallow steps in the masonry
// on both sides of the gable facing Helen C. White Hall.
function archEnd(m,lod){
  const h=4.667,center=z*.5;
  eaves(m,z,h,lod);
  m.panel(center,(h-.461)*.5,0,z,h+.461,brick,7);
  m.panel(center,h+.017,.106,z,.129,sill,CUT_STONE);
  const width=4.34,top=3.789;
  m.panel(center,(top-1.45)*.5,.113,width,top+1.45,0x392321,ENAMEL);
  if(lod===2)return;
  const r=width*.489;const n=lod?8:16;
  for(let i=0;i<n;i++){
    const a=Math.PI*i/n,b=a+Math.PI/n;
    const p=t=>[center+r*Math.cos(t),top+r*Math.sin(t),.139];
    m.tri([center,top,.139],p(a),p(b),0x675f5d,GLASS)
  }
  arch(m,center,top,.12,r+.039,.264,0x884838,lod?9:17);
  for(const v of [1,-1]){
    const u=center+v*(width/2+.14);
    m.panel(u,(top-1.44)*.5,.19,.294,top+1.44,0x7e463e,ENAMEL);
    for(const [i,k]of [[.096,.754],[1.469,.709],[2.815,.449]]){
      const l=center+v*(center-i-.722);
      m.panel(l,h+i*.695+.257,.03,1.404,1.052+k,brick,7);
      m.box(l,h+i*.695+.817+k*.5,.031,1.521,.128,.285,sill,CUT_STONE)
    }
  }
  if(lod)return;
  m.panel(center,top+.011,.183,width,.153,steel,ENAMEL);
  for(let i=-2;i<=2;i++){
    const d=i*.731,H=Math.sqrt(r*r-d*d);
    m.panel(center+d,top+H/2,.188,.076,H,steel,ENAMEL)
  }
  // Round crest above the stepped parapet. The service door has a
  // glazed transom over the upper casing and a roll-up lower shutter.
  const paper=0xe9dfcf;
  for(let i=0;i<12;i++){
    const a=Math.PI*i/12,b=Math.PI*(i+1)/12;
    const pt=t=>[center+.633*Math.cos(t),9.742+.628*Math.sin(t),.151];
    m.tri([center,9.166,.151],pt(a),pt(b),brick,7);
    m.tube(pt(a),pt(b),.082,.082,sill,5)
  }
  m.panel(center,3.206,.186,width,.804,0x492f28,ENAMEL);
  m.panel(center,3.357,.214,.283,.133,0xd9ded6,ENAMEL);
  for(let j=0;j<11;j++)m.panel(center,2.749-.316*j,.139,width-.031,.028,0x231716,ENAMEL);
  m.panel(center-.607,1.544,.143,.253,.469,paper,ENAMEL);
  m.panel(center-2.947,.865,.123,.834,2.306,0x322527,ENAMEL);
  m.panel(center-2.947,1.991,.131,1.104,.126,sill,CUT_STONE);
  m.panel(center-2.683,.855,.143,.088,.118,0xacaa93,ENAMEL);
  const x=center+3.851;
  m.box(x,2.931,.081,1.821,.849,.185,0x2b221f,ENAMEL);
  m.panel(x,2.931,.194,1.703,.739,0x352a26,LOUVRES);
  m.box(x,1.472,.096,2.311,1.134,.162,0x292122,ENAMEL);
  capitals(m,'W',x,1.812,.19,.406,.34,paper);
  capitals(m,'WATER SCIENCE AND',x,1.514,.19,1.896,.124,paper);
  capitals(m,'ENGINEERING LABORATORY',x,1.308,.19,2.151,.117,paper)
}

function brickArcade(m,w,h,n,lod,ridge){
  const base=ridge?-.36:-.503,bottom=base+.564,top=h-1.316;
  eaves(m,w,h,lod,base);
  if(lod===2){
    m.panel(w/2,(h+base)/2,0,w,h-base,brick,128,n,1);
    return
  }
  m.panel(w/2,(base+bottom)/2,0,w,bottom-base,brick,7);
  m.panel(w/2,(top+h)/2,0,w,h-top,brick,7);
  if(ridge)m.panel(w/2,(top+h)/2,.041,w-1.483,.614,0xbbcecc,IRON_SASH,n*3,1);
  const bay=w/n,W=Math.min(1.739,bay*.426),d=lod?0:.197;
  let last=0;
  for(let j=0;j<n;j++){
    const x=bay*(j+.5),l=x-W*.5,r=x+W*.5;
    m.panel((last+l)/2,(bottom+top)/2,0,l-last,top-bottom,brick,7);
    m.panel(x,(bottom+top)/2,-d,W,top-bottom,0xa4adac,IRON_SASH,2,ridge?3:2);
    if(!lod){
      for(const side of [1,-1]){
        blade(m,x+side*(W*.5+.101),bottom-.107,top+.107,.212,d+.063,limestone,CUT_STONE,-d)
      }
      m.box(x,bottom-.006,-.047,W+.34,.198,.328,sill,CUT_STONE);
      m.box(x,top+.057,-.014,W+.43,.233,.386,limestone,CUT_STONE);
      m.panel(x,top-.737,.032,W,.153,steel,ENAMEL)
    }
    last=r
  }
  m.panel((last+w)/2,(bottom+top)/2,0,w-last,top-bottom,brick,7)
}

export function waterScience(m,b,w,lod){
  const y=b[3],WEST=5.452;
  const face=(u,v,a=0)=>m.at(origin[0]+c*u-s*v,y,origin[1]+s*u+c*v,angle+a);
  face(0,0);
  truss(m,WEST,joint,7.565,12.381,lod);
  truss(m,joint,end,4.667,9.978,lod,true);
  // Small stair tower behind the west gable.
  m.box(2.73,4.916,2.984,5.497,14.694,5.982,brick,7,2.58,true);
  m.box(2.73,12.26,2.984,5.78,.295,6.285,sill,CUT_STONE);
  if(!lod){
    m.panel(2.735,7.246,5.99,1.839,6.24,0x755f53,LOUVRES);
    m.panel(2.735,11.457,6.01,4.846,.164,limestone,CUT_STONE)
  }
  // Long lake side.
  face(joint,0,Math.PI);brickArcade(m,joint-WEST,7.565,13,lod,true);
  face(end,0,Math.PI);brickArcade(m,end-joint,4.667,4,lod,false);
  face(end,z,-Math.PI/2);archEnd(m,lod);
  face(joint,z,-Math.PI/2);
  m.panel(z/2,6.116,0,z,2.898,brick,7);
  // Short south front on the service lane.
  face(joint,z);brickArcade(m,end-joint,4.667,4,lod,false);
  face(WEST,z);brickArcade(m,joint-WEST,7.565,13,lod,true);
  face(WEST,0,Math.PI/2);brickArcade(m,z,7.565,3,lod,true);

  // Transverse entrance at the stair from North Park Street. The
  // driveway and elevated sidewalk reach the south wall at +2.5 m.
  face(29.951,18.003);
  const width=9.206,h=7.637,peak=10.684,x=6.957;
  m.panel(width/2,3.498,0,width,8.278,brick,7);
  m.tri([0,h,0],[width,h,0],[width*.5,peak,0],brick,7);
  for(const u of [0,width]){
    const a=u?0:-6.584,b=u?-6.584:0;
    m.quad([u,-.7,a],[u,-.7,b],[u,h,b],[u,h,a],brick,7);
    m.quad([u,h,a],[u,h,b],[width*.5,peak,b],[width*.5,peak,a],tile,TILE_ROOF)
  }
  const doorY=w.altitude(-157.344,-2.471)-y;
  lobbyDoor(m,x,doorY,.091,2,lod);
  if(lod!==2){
    m.panel(width/2,h-.284,.083,width,.251,limestone,CUT_STONE);
    m.panel(2.513,4.777,.048,1.926,3.862,0xaab2af,IRON_SASH,2,3);
    m.box(x,doorY+2.781,.264,3.328,.22,1.194,0x574f46,ENAMEL);
    if(!lod){
      m.panel(x,doorY+2.646,.879,3.328,.064,0x382924,ENAMEL);
      m.panel(x-1.197,doorY+1.021,.042,.159,.319,0x463a31,ENAMEL);
      m.panel(x-1.197,doorY+1.068,.056,.113,.089,0xb3b88e,ENAMEL)
    }
  }
  m.at()
}
