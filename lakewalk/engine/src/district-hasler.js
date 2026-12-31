import {CUT_STONE,ENAMEL,IRON_SASH,capitals} from './landmark-surfaces.js';
import {arcade,walkGrade,underLab} from './district-arcade.js';
import {blade,curtain,lobbyDoor} from './district-kit.js';

const {x,z,angle,deck,front,rail,length:L,width:W,ceiling:C,roof:R}=arcade;
const wall=0xb8aa93,rim=0xbdb19d,soffit=0x857a68,dark=0x494742,
  bright=0xdbd4c9,glass=0xb5c1ca;

// The 1963 lab has deeply cantilevered board-marked concrete bands.
// Both window ribbons are tucked behind the edges of the spandrels.
function highWall(m,d,n,lod){
  const sill=7.61,head=8.937;
  const offset=lod===2?0:.183;
  m.panel(d/2,(C+sill)/2,0,d,sill-C,wall,CUT_STONE);
  m.panel(d/2,(head+R)/2,.02,d,R-head,rim,CUT_STONE);
  m.panel(d/2,(sill+head)/2,-offset,d,head-sill,glass,IRON_SASH,n*4,1);
  if(lod===2)return;
  const w=d/n;
  m.quad([0,sill,.033],[d,sill,.033],[d,sill,-offset],[0,sill,-offset],bright,ENAMEL);
  m.quad([0,head,-offset],[d,head,-offset],[d,head,.31],[0,head,.31],soffit);
  m.panel(d/2,R-.088,.244,d+.127,.171,0x827f77,ENAMEL);
  m.panel(d/2,head+.098,.254,d+.125,.193,rim,CUT_STONE);
  m.panel(d/2,C+.061,.032,d,.122,soffit);
  for(let i=0;i<=n;i++){
    const u=i*w;
    if(lod)m.panel(u,7.933,.126,.345,2.24,wall,CUT_STONE);
    else{
      blade(m,u,7.272,8.98,.437,.492,wall,CUT_STONE,-offset);
      m.panel(u,8.12,.327,.241,1.564,rim,CUT_STONE);
      m.panel(u,7.15,.115,.271,.303,soffit);
      m.panel(u,C+.886,.019,.021,1.534,0x918675);
      if(i&&i<n)for(let j=1;j<=3;j++){
        m.panel(u+w*j/4,sill+.678,.039,.044,head-sill,0xc8c7bf,ENAMEL)
      }
    }
  }
  if(!lod){
    // Irregular board joins follow the divisions between poured bays.
    for(let j=0;j<n*4;j++){
      const u=w*(j+.483)/4;
      m.panel(u,head+.879,.044,.024,1.301,0x9a907e);
      if(j%4===1)m.panel(u,C+.968,.033,.013,1.325,0x978978)
    }
  }
}

// The short approach slabs sink gently into the terrain at each end.
// walkGrade and the two clearances are shared with the collision layer.
function passage(m,lod){
  m.at(x,0,z,angle);
  const slab=(l,r)=>{
    const a=walkGrade(l),b=walkGrade(r),n=.561,f=5.191;
    m.quad([l,a,f],[r,b,f],[r,b,n],[l,a,n],0xc1b7a4,10,(r-l)/3.2,1.5);
    m.quad([r,b-.252,n],[l,a-.252,n],[l,a,n],[r,b,n],rim,CUT_STONE);
    if(!lod){
      m.tube([l,a+1.006,rail],[r,b+1.006,rail],.037,.037,dark,6,ENAMEL);
      m.tube([l,a+.16,rail],[r,b+.16,rail],.026,.026,dark,5,ENAMEL);
      const n=Math.ceil((r-l)/.176);
      for(let i=0;i<n;i++){
        const u=l+(r-l)*i/n,y=walkGrade(u),w=i%8===0?.042:.022;
        // Narrow slats with two faces, visible from the path and lake.
        m.panel(u,y+.544,rail,w,.907,dark,ENAMEL);
        m.panel(u,y+.544,rail,-w,.907,dark,ENAMEL)
      }
    }else{
      const aa=[l,a+1.009,rail],bb=[r,b+1.009,rail],cc=[r,b+.913,rail],dd=[l,a+.913,rail];
      m.quad(aa,bb,cc,dd,dark);
      m.quad(dd,cc,bb,aa,dark)
    }
  };
  slab(-3.08,0);slab(0,L);slab(L,L+3.08);
  m.box(L/2,1.193,4.717,L-.132,2.688,1.327,0x89827a,CUT_STONE);
  for(const u of [6.55,20.833,30.064]){
    m.cyl(u,1.09,2.713,.782,2.931,0x998f7e,lod?6:12,.782,CUT_STONE,false)
  }
  if(lod)return;
  for(let i=0;i<=L;i+=2.685){
    const h=deck+.006;
    m.quad([i,h,front],[i+.019,h,front],[i+.019,h,.58],[i,h,.58],0x7b7568)
  }
  // Locations from the mapped Lake Mendota and What is Limnology?
  // interpretation boards (OSM 14332039877 and 14332039880).
  for(const [u,title] of [[15.72,'LAKE MENDOTA'],[23.82,'WHAT IS LIMNOLOGY']]){
    const h=deck+1.27;
    m.box(u,h,.786,1.438,.787,.088,dark,ENAMEL);
    m.panel(u,h,.839,1.372,.716,0xe5ddc8);
    m.panel(u,h+.231,.859,1.366,.224,0x4b605c);
    capitals(m,title,u,h+.235,.872,1.219,.068,0xf4f3eb);
    m.panel(u-.35,h-.103,.86,.553,.328,0x7b9b99);
    for(const j of [0,1,2,3,4,5]){
      m.panel(u+.312,h+.056-j*.051,.86,j===5?.41:.578,.014,0x949385)
    }
  }
}

// Recessing the lower wall exposes the covered path all the way
// through. Keep both ends open, including in the coarsest mesh.
function lobby(m,w,lod){
  const a=L-.522;
  m.at(x,0,z,angle);
  const e=21.44;
  const lower=(span,low=2.364)=>{
    m.panel(span/2,(4.802+low)*.5,0,span,4.802-low,wall,CUT_STONE);
    m.panel(span/2,5.284,0,span,C-4.802,glass,IRON_SASH,Math.round(span/1.46),1);
    if(!lod)for(let i=0;i<span;i+=3.412)blade(m,i,low,C,.305,.202,wall,CUT_STONE)
  };
  const at=(u,v,r)=>{
    const [X,Z]=underLab(u,v);
    m.at(X,0,Z,angle+r)
  };
  at(a,front,Math.PI);lower(a-.063,1.277);
  if(!lod){
    m.panel(a/2-.01,deck+.166,.036,a-.08,.306,0x867d71,CUT_STONE);
    m.panel(a/2-.01,4.772,.109,a-.08,.101,bright,ENAMEL)
  }
  at(.063,e,0);lower(a-.063,1.943);
  at(.063,front,Math.PI/2);lower(e-front,1.646);
  at(a,e,-Math.PI/2);
  const d=e-front,center=9.712,l=center-1.434,r=center+1.434;
  const doorY=w.altitude(-225.716,-25.21);
  const edge=(l,r)=>{
    m.panel((l+r)/2,3.143,0,r-l,3.289,wall,CUT_STONE);
    m.panel((l+r)/2,5.275,0,r-l,.98,glass,IRON_SASH,Math.ceil((r-l)/1.346),1);
    if(!lod)for(let u=l+.2;u<r;u+=2.536)blade(m,u,1.723,C,.282,.163,wall,CUT_STONE)
  };
  edge(0,l);edge(r,d);
  curtain(m,l,r,doorY-.702,C,4,2,lod,.016);
  lobbyDoor(m,center,doorY-.032,.086,2,lod,'',.923);
  if(!lod){
    m.panel(center+3.106,doorY+1.16,.186,2.438,1.019,0x4d3830,ENAMEL);
    capitals(m,'ARTHUR D HASLER',center+3.106,doorY+1.312,.211,2.017,.145,0xfff0d0);
    capitals(m,'LABORATORY OF LIMNOLOGY',center+3.106,doorY+.995,.212,2.177,.103,0xfff0d0)
  }
}

export function hasler(m,b,w,lod){
  m.at(x,0,z,angle);
  m.box(L/2,R-.147,W/2,L+.864,.297,W+.815,0xbab6ae,10,3.418);
  m.box(L/2,C+.169,W/2,L+.125,.338,W+.137,soffit,CUT_STONE,3.09);
  const wallAt=(u,v,r,d,n)=>{
    const [X,Z]=underLab(u,v);m.at(X,0,Z,angle+r);
    highWall(m,d,n,lod)
  };
  wallAt(0,W,0,L,9);wallAt(L,W,-Math.PI/2,W,6);
  wallAt(L,0,Math.PI,L,9);wallAt(0,0,Math.PI/2,W,6);
  if(lod!==2){
    m.at(x,0,z,angle);
    for(let j=0;j<6;j++){
      m.box(2.673+5.2*j,C-.045,2.92,.418,.088,.244,0xcfcdc4,ENAMEL)
    }
  }
  lobby(m,w,lod);
  passage(m,lod);
  m.at()
}
