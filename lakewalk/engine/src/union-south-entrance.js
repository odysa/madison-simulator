// The northeast entrance wraps the West Johnson Street and North Orchard
// corner. Entrance and plaza studies from the Wisconsin Union.
// https://union.wisc.edu/visit/union-south
import {shade} from './mesh.js';
import {capitals,GLASS,ENAMEL,IRON_SASH,MILK_GLASS,BRONZE,PAVING} from './landmark-surfaces.js';
import {facade} from './union-south-roof.js';

const bronze=0x564537,sash=0x968375,copper=0x745840,cap=0x493f40;
const sandstone=0xe4d2af,brick=0xe8c6a6,glass=0xe6ebec;
const eave=9.391,cover=8.81,inside=-1.538,corner=.974;

export function field(m,l,r,b,t,z,color,mat=0,size=1){
  m.panel((l+r)*.5,(t+b)*.5,z,r-l,t-b,color,mat,(r-l)/size,(t-b)/size)
}

export function panes(m,l,r,b,t,z,n,transom=0,co=glass,metal=bronze,omitLeft=false){
  const w=(r-l)/n,h=t-b;
  if(m.buildingLod){
    m.panel((l+r)*.5,(t+b)*.5,z,r-l,t-b,co,IRON_SASH,n,transom?2:1);
    return
  }
  for(let i=0;i<n;i++){
    const x=l+i*w;
    m.panel(x+w/2,b+h/2,z,w,h,shade(co,1+.063*Math.sin(x*6.966)),GLASS);
    if(i||!omitLeft)m.box(x,b+h/2,z+.037,.061,h,.115,metal,ENAMEL)
  }
  m.box(r,b+h/2,z+.037,.061,h,.115,metal,ENAMEL);
  for(const y of (transom?[b,transom,t]:[b,t]))
    m.box((l+r)/2,y,z+.037,r-l,.083,.127,metal,ENAMEL)
}

export function southDoors(m,l,r,z,n,y=.034){
  const step=(r-l)/n,h=2.455,x=(l+r)/2;
  if(m.buildingLod){
    m.panel(x,y+1.23,z,r-l,h,0xe1dbd0,IRON_SASH,n,1);
    return
  }
  m.panel(x,y+h/2,z,r-l,h,0x40362d,ENAMEL);
  m.box(x,y+.026,z+.101,r-l+.098,.051,.295,0x997c55,BRONZE);
  const anodized=0xc0b6a6;
  for(let i=0;i<n;i++){
    const a=l+(i+.5)*step;
    m.box(a,y+h/2,z+.047,step-.012,h-.033,.088,anodized,ENAMEL);
    // A narrow glazing bead around each leaf. Keeping the opaque backing
    // out of the pane avoids flickering dark corners at an oblique angle.
    const pane=step-.221,height=h-.427,face=z+.117;
    for(const sign of [-1,1]){
      m.panel(a+sign*(pane+.027)/2,y+1.305,face,.027,height,0x4a4335);
      m.panel(a,y+1.305+sign*(height+.023)/2,face,pane+.054,.023,0x4a4335)
    }
    m.panel(a,y+1.305,face,pane,height,0xf3e6d1,GLASS);
    m.box(a,y+.111,z+.116,step-.056,.136,.037,0xa8a395,ENAMEL);
    m.box(a,y+1.095,z+.127,step-.134,.034,.057,0x70655c,ENAMEL);
    const u=a+(i%2?-1:1)*(step*.5-.078);
    m.box(u,y+1.208,z+.188,.033,.572,.041,0xc7b997,ENAMEL);
    for(const t of [.963,1.455])m.box(u,y+t,z+.143,.052,.051,.096,sash,ENAMEL);
  }
  m.box(x,y+h+.018,z+.084,r-l+.101,.087,.157,anodized,ENAMEL)
}

function sun(m,x,y,z){
  const lod=m.buildingLod;
  if(lod===2)return;
  // Individual bent metal rays, arranged around a small gold boss.
  const count=18;
  for(let i=0;i<count;i++){
    const a=(i+.35)*2*Math.PI/count,dx=Math.cos(a),dy=Math.sin(a);
    const p=(r,s,d)=>[x+r*dx-s*dy,y+r*dy+s*dx,z+d];
    const left=p(.473,-.042,.076),right=p(.473,.042,.076);
    const mid=p(1.232,.003,.154),tip=p(1.315,0,.078);
    if(!lod){
      m.quad(left,p(1.139,-.092,.071),tip,mid,0xc7b79f,ENAMEL);
      m.quad(mid,tip,p(1.139,.092,.071),right,0x918879,ENAMEL);
      m.quad(p(.455,-.034,.025),p(1.279,-.053,.026),p(1.298,.13,.026),
        p(.51,.098,.025),0x684331,ENAMEL);
    }
    m.quad(p(.518,-.026,.094),p(1.061,-.049,.166),p(1.264,.017,.159),p(.527,.031,.095),0xfff5dc,MILK_GLASS)
  }
  m.tube([x,y,z+.011],[x,y,z+.094],.469,.433,0x705334,20,BRONZE,1,true);
  m.tube([x,y,z+.095],[x,y,z+.132],.305,.285,0xffce5e,20,BRONZE,1,true);
  if(!lod)m.ring(x,y,z+.133,.31,.026,0x463a2e,22,4);
  for(const [offset,tint] of [[.033,0x371e16],[.125,0xfff7e5]])
    capitals(m,'UNION SOUTH',x,y-1.979-(offset<.1?.043:0),z+offset,3.561,.438,tint)
}

// The balcony fronts fit just inside the building line. The existing
// collision polygon stays in force at each door and each thin steel post.
function post(m,u,z=-.123){
  if(m.buildingLod){m.box(u,4.143,z,.229,9.413,.207,bronze);return}
  m.box(u,-.016,z,.604,.738,.541,0xbdb3a4,PAVING,.977);
  m.box(u,.354,z,.318,.047,.329,0x716757,ENAMEL);
  m.box(u,4.577,z,.061,8.427,.217,0x453933,ENAMEL);
  for(const s of [-1,1])m.box(u,4.579,z+s*.092,.197,8.428,.042,0x6e5948,ENAMEL);
  m.box(u,8.729,z,.227,.104,.389,copper,ENAMEL);
  m.box(u,8.599,z+.168,.136,.076,.141,0xe2c588,MILK_GLASS)
}
export function railing(m,l,r,z,y,count,simple=false){
  if(m.buildingLod===2)return;
  const x=(l+r)*.5,span=r-l;
  m.box(x,y+1.041,z,span,.053,.073,0x9e846a,ENAMEL);
  if(m.buildingLod)return;
  for(let i=0;i<=count;i++){
    const a=l+i*span/count;
    if(simple)m.panel(a,y+.494,z,.044,1.066,0x776454,ENAMEL);
    else m.box(a,y+.494,z,.047,1.066,.061,0x776454,ENAMEL);
  }
  for(let j=1;j<=6;j++)m.panel(x,y+j*.145,z+.014,span,.012,0xaba299,ENAMEL)
}

export function underside(m,l,r,z0,z1,y,t=.482){
  const w=r-l,d=z1-z0;
  m.box((l+r)*.5,y+t/2,(z0+z1)*.5,w,t,d,cap,ENAMEL);
  if(m.buildingLod!==0)return;
  m.quad([l,y-.019,z0],[r,y-.019,z0],[r,y-.019,z1],[l,y-.019,z1],
    0xe9c598,12,w/3.058,d/2.875);
  m.panel((l+r)/2,y+t-.102,z1+.016,w,.031,0x282123,ENAMEL);
  m.panel((l+r)/2,y+.024,z1+.018,w,.038,0x72604e,ENAMEL)
}

function gallery(m,l,r,edge,back,seatCount){
  const x=(l+r)*.5,w=r-l;
  underside(m,l,r,back,edge,4.303,.571);
  railing(m,l+.098,r-.103,edge-.069,4.852,Math.round(w/1.63));
  field(m,l,r,4.84,7.391,back,0xc6bdac,IRON_SASH,w/4);
  field(m,l,r,7.391,cover,back,brick,7,1.136);
  if(m.buildingLod)return;
  m.box(x,7.376,(back+edge)*.5,w,.167,edge-back+.061,copper,ENAMEL);
  for(let j=0;j<seatCount;j++){
    const u=l+w*(j+.5)/seatCount;
    m.box(u,4.275,edge-.267,.128,.043,.128,0xfbdda1,MILK_GLASS);
    if(j%2)continue;
    m.cyl(u,4.907,edge-.684,.146,.071,0x49392c,6,.116,ENAMEL,false);
    m.cyl(u,5.278,edge-.684,.031,.746,0x49392c,6,.032,ENAMEL,false);
    m.cyl(u,5.645,edge-.684,.277,.053,j%4?0x953325:0xb08328,9,.283,ENAMEL)
  }
}

function canopy(m,y){
  // A single continuous oak soffit wraps the obtuse corner. The two
  // perimeter runs share their end point so sunlight cannot leak through.
  const p=[-624.747,549.565,-612.082,555.572,-611.857,577.782,
    -620.81,577.655,-621.224,562.623,-628.136,558.645];
  m.at();
  m.flat([p],y+eave,0x958779,10,4.143);
  const start=m.tile.length;
  m.flat([p],y+cover,0xf6d1a3,12,2.916);
  for(let j=start;j<m.tile.length;j++)m.ns[j*3+1]=-1;
  for(let k=0;k<p.length/2;k++){
    const span=facade(m,p,k,y);
    m.panel(span/2,(cover+eave)/2,0,span,eave-cover,0x51494b,ENAMEL);
    if(m.buildingLod!==0)continue;
    m.panel(span/2,cover+.039,.015,span,.042,0x342e31,ENAMEL);
    m.panel(span/2,eave-.128,.015,span,.032,0x342e31,ENAMEL);
    for(let x=1.83;x<span;x+=2.814){
      m.panel(x,(cover+eave)/2,.012,.012,eave-cover,0x352b29);
      m.box(x,cover-.027,-.276,.083,.038,.082,0x74624e,ENAMEL)
    }
  }
}

export function entranceCorner(m,ring,y,lod){
  canopy(m,y);
  const span=facade(m,ring,4,y),pier=7.391,z=inside;
  field(m,pier,span,-.734,1.238,z,sandstone,9,2.266);
  field(m,pier,span,1.238,cover,z,brick,7,1.175);
  sun(m,(span+pier)/2,6.664,z);
  southDoors(m,corner,pier,z,6,.062);
  panes(m,corner,pier,2.541,4.342,z+.025,3,3.698,sandstone);
  gallery(m,corner,pier+.013,-.229,z-.014,6);
  m.box(span-.06,(cover-.591)/2,inside/2,.122,cover+.591,-inside,0xd8bf96,9,2.721);
  for(const x of [.285,pier+.076,span-.374])post(m,x);
  m.box((corner+span)/2,-.176,inside/2,span-corner,.471,-inside,0xcac1ad,10,2.173);
  m.box(corner,4.244,inside,.164,9.426,.183,sash,ENAMEL);
  if(lod===0){
    m.box(pier+.076,8.774,-.581,.111,.113,3.912,bronze,ENAMEL);
    m.box((corner+span)/2,8.745,-.138,span-corner,.162,.132,bronze,ENAMEL);
    m.box(.338,8.774,-.466,.093,.113,3.811,bronze,ENAMEL)
  }
  const run=facade(m,ring,5,y),right=run-corner,a=8.873;
  field(m,a,right,-.764,.618,z,sandstone,9,2.56);
  panes(m,a,right,.629,4.317,z,5,3.506,0xe9e1d2,sash);
  gallery(m,a,right,-.235,z-.012,7);
  field(m,0,a,-.746,1.12,z,sandstone,9,2.616);
  field(m,0,a,1.12,cover,z,brick,7,1.151);
  panes(m,.263,5.692,1.163,4.314,z+.033,3,3.511,glass,sash);
  m.box(.047,(cover-.635)*.5,z*.5,.117,cover+.635,-inside,creamStone,PAVING,1.351);
  for(let i=0;i<5;i++)post(m,.397+i*3.821);
  if(!lod){
    for(let i=0;i<5;i++)m.box(.39+i*3.821,8.734,-.384,.116,.155,4.743,bronze,ENAMEL);
    m.box(run/2,8.736,-.093,run,.148,.109,bronze,ENAMEL)
  }
  m.box(run*.5,-.235,inside*.5,run,.598,-inside,0xc9beaa,10,2.19)
}
const creamStone=0xe5dac5;
