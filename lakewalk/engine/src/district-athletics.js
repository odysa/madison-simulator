import {plaza,memorialDeck} from './district-climbs.js';
import {slope,handrail} from './district-steps.js';
import {elevations,blade,curtain,lobbyDoor} from './district-kit.js';
import {IRON_SASH,CUT_STONE,ENAMEL,BRONZE,PAVING,capitals} from './landmark-surfaces.js';

// Official Wisconsin Athletics site plan and street visualizations,
// checked against the December 2026 UW photo of the completed promenade.
// The new building replaced the former Shell after the lidar survey.
const limestone=0xe5d7bf,bronze=0x887257,beam=0x605044,metal=0x444549;
const eave=24.17,north=736.69,south=846.448,x0=-917.571,x1=-856.86;
const center=(x0+x1)/2,span=x1-x0;

function barrel(m,lod){
  const n=lod===2?14:28;
  const pt=i=>eave+.137+7.814*(1-(i/n*2-1)**2);
  for(let i=0;i<n;i++){
    const l=x0+span*i/n,r=x0+span*(i+1)/n,y=pt(i),Y=pt(i+1);
    const color=i%2?0xcbbca3:0x7e6c5d;
    const tile=i%2?ENAMEL:BRONZE;
    m.quad([l,y,south+.028],[r,Y,south+.028],[r,Y,north-.059],[l,y,north-.059],
      0xa39885,10,.658,26.56);
    m.quad([l,eave,south],[r,eave,south],[r,Y,south],[l,y,south],color,tile);
    m.quad([r,eave,north],[l,eave,north],[l,y,north],[r,Y,north],color,tile);
    if(lod<2){
      m.quad([l,y-.141,south+.347],[r,Y-.141,south+.347],
        [r,Y+.373,south+.347],[l,y+.373,south+.347],beam,ENAMEL);
      // The outer edge projects beyond the barrel. The underside is
      // visible between the fascia and end wall from the upper deck.
      m.quad([l,y-.141,south-.022],[r,Y-.141,south-.022],
        [r,Y-.141,south+.347],[l,y-.141,south+.347],beam,ENAMEL);
      m.quad([l,y+.373,south+.347],[r,Y+.373,south+.347],
        [r,Y+.373,south-.43],[l,y+.373,south-.43],0x8b8272,ENAMEL);
      if(!lod)m.box(l,y+.018,(north+south)/2,.059,.096,south-north,0x736b60,ENAMEL)
    }
  }
}

function grandFront(m,lod){
  m.at(center,0,south);
  const u=span/2;
  m.panel(0,6.198,0,span,6.243,limestone,9,19.63,2.42);
  const w=18.841;
  for(const s of [-1,1]){
    const x=s*(u+w)/2;
    m.panel(x,14.317,0,u-w,10.027,limestone,9,(u-w)/3.5,2.85);
    if(lod===0)for(let j=1;j<4;j++)m.panel(x,9.3+2.495*j,.02,u-w,.02,0x928675)
  }
  curtain(m,-w,w,9.304,19.336,25,3,lod,0,[1.198,1.292,1.328]);
  curtain(m,-u,u,19.31,22.798,40,2,lod,0,[1.213,1.307,1.356]);
  m.panel(0,23.474,.044,span,1.491,bronze,BRONZE);
  if(lod===2)return;
  m.box(0,18.856,.757,w*2+.677,1.086,1.747,bronze,BRONZE);
  m.box(0,22.869,.118,span+.832,.311,.685,beam,ENAMEL);
  if(!lod){
    for(let j=-11;j<=11;j++){
      const x=j*1.532;
      m.panel(x,16.327,.061,.053,3.954,beam,ENAMEL);
      m.panel(x,11.093,.061,.054,3.427,beam,ENAMEL)
    }
    for(const y of [12.881,15.241,17.739])m.panel(0,y,.07,w*2,.071,metal,ENAMEL);
    for(let i=-1;i<=1;i++)lobbyDoor(m,4.821*i,9.29,.075,2,lod);
    capitals(m,'KELLNER FAMILY ATHLETIC CENTER',0,18.885,1.649,15.331,.498,0xf8f3e9);
    capitals(m,'W',24.348,14.873,.069,4.227,3.398,0x592728);
    capitals(m,'W',24.241,14.986,.247,4.227,3.398,0xbd1429)
  }
}

function promenade(m,b,w,lod){
  const p=b[6][0];
  const x=p[2],z=p[3],a=Math.hypot(x-p[0],z-p[1]);
  m.at(x,0,z,Math.atan2(p[1]-z,p[0]-x));
  m.panel(a/2,3.612,0,a,3.582,limestone,CUT_STONE);
  curtain(m,0,a,5.391,8.081,41,1,lod,0,[1.223,1.281,1.233]);
  m.panel(a/2,8.718,0,a,1.306,limestone,CUT_STONE);
  if(lod<2){
    m.box(a/2,7.993,.44,a+.032,.223,1.076,bronze,ENAMEL);
    m.box(a/2,9.347,.127,a+.19,.118,.404,beam,ENAMEL);
    if(!lod){
      for(let j=1;j<41;j++)blade(m,j*a/41,5.339,7.941,.087,.182,bronze,ENAMEL);
      capitals(m,'CAMP RANDALL VETERANS MEMORIAL PLAZA',a*.556,8.724,.068,17.883,.434,0x5b493b);
      for(const s of [-1,1])for(let i=0;i<3;i++){
        const u=a*.556+s*(10.961+2.331*i);
        m.tube([u,8.719,.017],[u,8.719,.101],.416,.369,0xb89950,14,BRONZE,0,true);
        m.tube([u,8.719,.094],[u,8.719,.119],.298,.298,i===1?0x8f2720:0x374255,14,ENAMEL,0,true)
      }
    }
  }
  m.at();
  m.flat([[...p.slice(0,4),-905.5,plaza.l,-901.324,plaza.l,-866.23,south]],plaza.h,0xc5b69f,10,3.16);
  m.flat([memorialDeck],plaza.h,0xcebea9,PAVING,1.33);
  slope(m,plaza,-908.056,5.112,lod);
  const finish=plaza.r+.72;
  m.quad([-910.612,w.altitude(-910.612,finish),finish],
    [-905.5,w.altitude(-905.5,finish),finish],
    [-905.5,plaza.g,plaza.r],[-910.612,plaza.g,plaza.r],0xc5b69f,PAVING);
  for(const x of [-910.612,-905.5]){
    const s=x< -908?1:-1;
    if(!lod)handrail(m,x+s*.148,plaza);
    const A=z=>[x,2.718,z],B=z=>[x,plaza.h+.041,z];
    const l=s===1?plaza.r:plaza.l,r=s===1?plaza.l:plaza.r;
    if(s===-1)m.quad(A(l),A(r),B(r),B(l),limestone,9,3.04,2.89)
  }
  const rails=[-905.5,plaza.l,-901.324,plaza.l,-866.23,south];
  for(let i=0;i<4;i+=2){
    const [x,z,X,Z]=rails.slice(i,i+4),a=Math.hypot(X-x,Z-z);
    m.at(x,plaza.h,z,Math.atan2(Z-z,X-x));
    m.box(a/2,.123,0,a+.09,.268,.258,limestone,CUT_STONE);
    m.box(a/2,1.069,0,a,.075,.086,metal,ENAMEL);
    const n=Math.round(a/(lod?3.:1.46));
    for(let j=0;j<=n;j++)m.box(a*j/n,.613,0,.056,.862,.057,metal,ENAMEL);
    if(!lod)for(let j=0;j<6;j++){
      const h=.327+j*.126;
      m.panel(a/2,h,0,a,.028,0x686c68,ENAMEL);
      m.panel(a/2,h,0,-a,.028,0x686c68,ENAMEL)
    }
  }
  m.at()
}

function frontage(m,lod){
  m.at(-930,0,888.6);
  m.panel(3.537,7.319,0,7.074,9.179,limestone,9);
  m.panel(13.236,3.865,0,12.328,2.271,limestone,9);
  m.panel(9.7,13.441,0,19.4,3.49,bronze,ENAMEL);
  curtain(m,7.073,19.4,4.979,11.712,10,4,lod,.014);
  if(lod===2)return;
  m.box(13.219,11.812,.715,12.32,.249,1.618,metal,ENAMEL);
  lobbyDoor(m,13.44,4.312,.093,2,lod);
  if(!lod){
    m.panel(13.288,8.039,.062,12.248,1.117,0xdbd6c8,ENAMEL);
    capitals(m,'ON WISCONSIN',13.292,8.052,.112,8.027,.937,0xb91325)
  }
}

export function athletic(m,b,w,lod){
  barrel(m,lod);
  grandFront(m,lod);
  const p=b[6][0];
  const wing=[...p.slice(6,12),-910.612,839.94];
  m.at();
  m.flat([wing],15.186,0xc9c2b7,10);
  // Trace the training wing from the fitness centre up the west wall.
  // The staggered bays and the northwest notch sit outside the barrel.
  const training=[x0,840,...p.slice(12),-856.95,north,x0,north];
  m.flat([training],19.328,0xc3c1b7,10);
  elevations(m,p,0,(a,i)=>{
    if(i>=1&&i<=4)return;
    const h=i===5?15.186:19.328;
    m.panel(a/2,h*.5+1.42,0,a,h-2.84,limestone,9,a/3.571,h/3.571);
    if(i===0){
      m.panel(54.883,(24.171+h)*.5,0,109.766,24.171-h,limestone,9);
      // The survey wall runs north from the Monroe corner. Group
      // the joining ribs and tall glazed lights along the park edge.
      if(lod===2)return;
      for(let j=0;j<11;j++){
        const x=5.291+j*9.811;
        m.panel(x,13.109,.037,3.618,13.516,0xb2bebc,IRON_SASH,3,5);
        if(!lod)blade(m,x-2.223,5.165,21.763,.735,.437,limestone,CUT_STONE)
      }
    }else if(a>9.5&&lod<2)m.panel(a/2,12.06,.046,a-.829,5.969,0x98a8ab,IRON_SASH,Math.round(a/1.358),2)
  });
  // The fitness wing provides the west side of the stairs.
  m.at(-910.598,0,888.61,-Math.PI/2);
  m.panel(24.332,9.001,0,48.667,12.393,limestone,9,13.188,3.479);
  m.panel(28.749,12.774,.063,23.203,4.683,0xbbd0d1,IRON_SASH,16,2);
  m.at();
  m.box(-924.286,19.689,790.456,13.425,8.788,111.913,0xb8afa0,10,3.6,true);
  frontage(m,lod);
  promenade(m,b,w,lod)
}
