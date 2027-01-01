// State and Gorham. Upper storeys retain the sampled heights. Street studies:
// https://onwisconsin.uwalumni.com/content/uploads/2026/02/State-Street-2025-10-20JM_7924-600x0-c-default.jpg
// https://s5.localdatacdn.com/wi/madison/3754495/original/YrX5Q5YZCz.jpg
// https://www.visitmadison.com/listings/rethreads-state-street/180409/
// https://snworksceo.imgix.net/car/eef6c2b1-926a-4748-9822-0b56f97c6541.sized-1000x1000.jpg
import {streetBuilding,entrance,lettering,address} from './street-kit.js';
import {STREET_BRICK,SIDING,CUT_STONE,IRON_SASH,PAINTED_SASH,ENAMEL} from './landmark-surfaces.js';
import {facade,face,blade,belt,glazing,threshold} from './landmark-corridor-kit.js';

const black=0x272429,cream=0xefe6d8,gold=0xffc12c,stone=0xc7b391,
  gray=0xb5a789,red=0x942839,blue=0x263d72,glass=0xc1cfd6;

// The inset door stays on the surveyed line. Glazing and bulkheads project
// a little in front, leaving space for the side returns of the displays.
function door(m,wall,x,name,num,tint,top){
  const g=wall.level(x),l=x-.547,r=x+.547;
  entrance(m,name,x,g,0);
  face(m,l,r,g,top,tint,ENAMEL,.027);
  glazing(m,l+.068,r-.068,g+.182,g+2.12,.049,1,1,glass);
  if(m.buildingLod)return;
  for(const u of [l,r])blade(m,u,.083,g-.172,top,.269,tint,ENAMEL);
  if(num)address(m,num,x,g+2.267,.056,.127,tint===cream?black:cream);
  threshold(m,wall.level,l,r,-.037,.48,g);
  m.box(x+.358,g+1.063,.127,.042,.486,.048,stone,ENAMEL);
  for(const h of [.836,1.292])m.box(x+.358,g+h,.087,.042,.048,.073,stone,ENAMEL);
  m.panel(x,g+1.562,.059,.293,.192,cream);
  lettering(m,'OPEN',x,g+1.552,.068,.257,.066,black)
}

function display(m,wall,l,r,tint,top,n,low=.44){
  const sill=wall.level((l+r)/2)+low;
  face(m,l,r,wall.foot,sill,tint,ENAMEL,.198);
  glazing(m,l,r,sill,top,.178,n,1,glass,IRON_SASH);
  if(m.buildingLod)return;
  for(const x of [l+.036,r-.036])blade(m,x,.072,wall.foot,top,.239,tint,ENAMEL);
  belt(m,l,r,sill-.049,sill+.041,.254,tint,ENAMEL,.153);
  for(let i=1;i<n;i++)face(m,l+(r-l)*i/n-.026,l+(r-l)*i/n+.026,sill,top,tint,ENAMEL,.202)
}

// The two faces can be read coming from either end of State. A tipped
// bottle pours five outlined drops down the outer edge of the blade.
function liquorSign(m,b,lod){
  const [x,z]=b[6][0].slice(8,10),a=1.178;
  m.at(x,b[3],z,a);
  m.box(1.064,6.372,0,.914,5.627,.252,blue,ENAMEL);
  if(lod===2)return;
  m.cyl(.033,7.03,0,.048,5.278,black,6);
  for(const y of [4.344,8.53])m.box(.334,y,0,.862,.077,.083,black,ENAMEL);
  const pt=m.point(1.064,0,0);
  for(const s of [1,-1]){
    m.at(...pt,a+(s<0?Math.PI:0));
    for(const edge of [-.428,.428])m.panel(edge,6.372,.136,.018,5.576,cream);
    for(const [i,ch] of [...'LIQUOR'].entries()){
      const y=7.995-i*.675;
      lettering(m,ch,.015,y-.022,.143,.623,.556,0x68311c);
      lettering(m,ch,0,y,.158,.611,.54,[1.28,.875,.233])
    }
    lettering(m,'SHOP',0,4.047,.16,.814,.198,cream);
    for(let j=-1;j<=1;j++){
      const X=j*.478,Y=3.548+.054*j;
      m.quad([X-.294,Y-.143,.172],[X+.105,Y-.304,.172],[X+.299,Y+.154,.172],[X-.142,Y+.302,.172],cream)
    }
    lettering(m,'ICE CUBES',0,3.54,.192,1.392,.171,black);
    const p=(u,v)=>[u*s,8.713-u*.291+v,.182];
    m.quad(p(-1,-.182),p(.046,-.182),p(.046,.182),p(-1,.182),0xcf763b,ENAMEL);
    m.quad(p(.046,-.182),p(.688,-.068),p(.688,.068),p(.046,.182),0xeab580,ENAMEL);
    if(lod)continue;
    for(const [i,ch] of [...'BADGER'].entries()){
      const u=(i-2.5)*.153-.488*s;
      lettering(m,ch,u,8.709-u*s*.291,.193,.169,.163,cream)
    }
    for(let i=0;i<5;i++){
      const y=8.198-.748*i;
      const points=[[.486,.244],[.734,-.041],[.733,-.137],[.672,-.182],[.603,-.127],[.626,.029],[.743,.134]];
      for(let j=1;j<points.length;j++){
        const [u,v]=points[j-1],[U,V]=points[j];
        m.quad([s*u,y+v,.144],[s*U,y+V,.144],[s*(U+.019),y+V+.009,.144],[s*(u+.019),y+v+.009,.144],cream)
      }
    }
  }
  m.at()
}

function badger(m,b,w,lod){
  streetBuilding(m,b,w,lod,{zones:[
    {h:3.569,wall:[STREET_BRICK,0x9e634b],belt:stone,beltHeight:.19},
    {wall:[SIDING,0xb4304a],sash:PAINTED_SASH,sill:stone,margin:.25,
      bays:[{p:2.21,w:.979,h:1.624,y:.409,c:1,r:2}]}],
    crown:{type:'cornice',tint:0xe3b679,d:.286}});
  for(const i of [0,4,3]){
    const wall=facade(m,b,w,i),L=i===3?2.273:wall.len;
    const words=i===0?'WINE    SPIRITS    BEER':i===4?'LIQUOR':'WINE';
    if(i===0){
      display(m,wall,.153,2.054,black,2.89,1);
      door(m,wall,2.601,'Badger Liquor Shop','402',black,2.89)
    }
    const start=i===0?3.148:0;
    display(m,wall,start,L,black,2.89,i===3?1:3);
    const l=i===0?.017:-.403,r=i===3?L:L+.403;
    m.quad([l,2.53,1.016],[r,2.53,1.016],[L,3.384,.021],[0,3.384,.021],red,ENAMEL);
    face(m,l,r,2.221,2.532,red,ENAMEL,1.016);
    if(lod===2)continue;
    lettering(m,i===0?"MADISON'S HAPPIEST CORNER":i===4?'DIVINE WINES':'SPIRITS',
      (l+r)/2,2.369,1.031,(r-l)*.794,.169,cream);
    if(!lod){
      const first=m.tile.length,level=2.928+b[3],{sin,cos}=m;
      lettering(m,words,L/2,2.928,.595,L*.881,.324,cream);
      const lean=(m,end)=>{
        for(let j=3*first;j<3*end;j+=3){
          const dz=(level-m.pos[j+1])*1.166;
          m.pos[j]-=sin*dz;m.pos[j+2]+=cos*dz
        }
      };
      if(m.editVertices)m.editVertices(first,'lean',[level,1.166,sin,cos],lean);
      else lean(m,m.tile.length);
      for(let k=0;k<3;k++){
        const x=start+(k+.5)*(L-start)/3;
        m.panel(x,.481,.225,(L-start)/3-.086,.662,[0x966044,0x34758a,0x305673][k]);
        lettering(m,['CRAFT','COLD','BEER'][k],x,.573,.247,.612,.129,cream)
      }
    }
  }
  liquorSign(m,b,lod)
}

// Glazed shopfronts facing north. The 411 frontage also retains the
// original survey's dark brick piers and three-light apartment windows.
// https://pub-ba1a74be17d7442a9f2541946eb9510e.r2.dev/shops/7a3e07d8-5f47-4f5b-8c0c-e7789b2cc8c0/0.jpg
// https://0c82794688ea1006302d.cdn6.editmysite.com/uploads/b/0c82794688ea1006302d13efd412c56e858851a1c31582b058ce5bb66209e05a/EECB3B60-A922-4F24-99E2-67329437E2DF_1704911722.jpeg
function opposite(m,b,w,lod){
  const cafe=b[0]===875584142,h=cafe?4.298:3.659,top=cafe?3.188:2.813;
  streetBuilding(m,b,w,lod,{zones:[
    {h,wall:[STREET_BRICK,cafe?0x4a332b:gray],belt:cafe?stone:cream,beltHeight:.183},
    {wall:[STREET_BRICK,cafe?0x6f4436:0xa67559],pier:cafe?.18:0,n:2,
      sill:cafe?0xb9a585:stone,bays:[cafe?{p:4.2,w:2.9,h:2,y:.6,c:3,r:2}:
        {p:2.117,w:1.136,h:1.521,y:.362,c:1,r:2,frame:gray}]}],
    crown:{type:'cornice',tint:cafe?0x8a7660:gray,d:cafe?.75:.412}});
  const wall=facade(m,b,w,cafe?6:5),L=wall.len,x=cafe?5.503:3.998;
  const frame=cafe?cream:gray,sign=cafe?black:0x51375d;
  door(m,wall,x,cafe?"Le C's Patisserie & Tea House":'Mimosa Books & Gifts',cafe?'411':'409',frame,top);
  for(const [l,r] of [[.24,x-.548],[x+.548,L-.24]]){
    display(m,wall,l,r,cafe?black:gray,top,2,cafe?.553:.613);
    if(!lod){
      for(const u of [l+.042,(l+r)/2,r-.042])blade(m,u,.082,.512,top,.247,frame,ENAMEL,.141);
      if(cafe){
        belt(m,l,r,.54,.654,.242,cream,ENAMEL);
        m.panel(l+.536,1.32,.211,.48,.812,cream);
        for(let j=0;j<6;j++)m.panel(l+.536,1.613-j*.087,.218,.36,.018,black)
      }else{
        for(let j=0;j<12;j++){
          const height=.219+.18*Math.abs(Math.sin(j*3.92));
          m.panel(l+.337+j*.137,.752+height/2,.212,.125,height,[red,blue,gold,gray][j%4])
        }
        belt(m,l,r,.67,.75,.254,gray,ENAMEL)
      }
    }
  }
  belt(m,.187,L-.187,top,h-.179,.25,sign,ENAMEL);
  if(lod===2)return;
  if(cafe){
    lettering(m,"LE C'S",2.192,3.65,.282,2.427,.439,cream);
    lettering(m,'PATISSERIE AND TEA HOUSE',7.126,3.65,.281,6.875,.277,cream);
    for(const u of [.21,L/2,L-.21])blade(m,u,.392,h,b[4]-.574,.211,stone,CUT_STONE)
  }else{
    lettering(m,'MIMOSA',L/2,3.244,.286,2.044,.297,cream);
    lettering(m,'BOOKS AND GIFTS',L/2,2.957,.285,2.721,.13,cream);
    if(!lod){
      m.oval(2.167,2.237,.238,.379,.379,.052,sign,12,4);
      m.ring(2.167,2.237,.289,.375,.018,cream,16,4);
      lettering(m,'READINGS',2.167,2.238,.304,.617,.087,cream)
    }
  }
}

export const gorhamModels=new Map([
  [875584146,badger],[875584147,rethreads],[875584142,opposite],[875584143,opposite]
]);

function dome(m,x,r,y){
  const n=m.buildingLod?8:16,rows=m.buildingLod?3:5;
  const p=(i,j)=>{
    const a=Math.PI*i/n,t=Math.PI*j/(2*rows);
    return [x-r*Math.cos(a)*Math.cos(t),y+.972*Math.sin(t),.183+1.031*Math.sin(a)*Math.cos(t)]
  };
  for(let i=0;i<n;i++){
    for(let j=0;j<rows-1;j++)m.quad(p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1),gold,ENAMEL);
    m.tri(p(i,rows-1),p(i+1,rows-1),p(i,rows),gold,ENAMEL);
    const a=p(i,0),b=p(i+1,0),c=[a[0],y-.252,a[2]],d=[b[0],y-.252,b[2]];
    m.quad(c,d,b,a,gold,ENAMEL);
    if(!m.buildingLod)m.tri(c,[(c[0]+d[0])/2,y-.32,(c[2]+d[2])/2],d,gold,ENAMEL)
  }
  lettering(m,'RETHREADS',x,y-.128,1.243,1.121,.131,0x532433)
}

function rethreads(m,b,w,lod){
  streetBuilding(m,b,w,lod,{zones:[
    {h:3.371,wall:[CUT_STONE,gray]},
    {wall:[CUT_STONE,0xc4b69c],sash:PAINTED_SASH,sill:gray,
      bays:[{p:1.546,w:.999,h:1.789,y:.596,c:1,r:2}]}],crown:{type:'eave',tint:0x777771,d:.371}});
  const wall=facade(m,b,w,0);
  for(const x of [.604,2.303,8.077])door(m,wall,x,'','',cream,2.63);
  door(m,wall,5.103,'ReThreads','410',red,2.635);
  belt(m,2.847,7.543,2.63,2.913,.279,red,ENAMEL);
  for(const [l,r] of [[2.85,4.556],[5.65,7.53]]){
    const x=(l+r)/2;
    display(m,wall,l,r,red,2.636,1,.316);
    dome(m,x,(r-l)/2+.085,2.393);
    if(lod)continue;
    for(let k=0;k<3;k++)lettering(m,['BUY','SELL','TRADE'][k],x+(k-1)*.493,1.818,.245,.451,.113,[0x888cff,0x73c6e7,0x78cc87][k]);
    for(let k=0;k<4;k++){
      const u=x+(k-1.5)*.373;
      m.panel(u,-.089,.213,.334,.319,k%2?cream:gray);
      m.oval(u,.138,.226,.152,.078,.047,k%2?red:blue,6,3)
    }
  }
}
