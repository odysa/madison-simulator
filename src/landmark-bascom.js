import {BASCOM_STONE,SEAM_ROOF} from './building-masonry.js';
import {cappedHip} from './building-roof.js';
import {PI} from './geo.js';
import {shade} from './mesh.js';
import {hipRoof,steps,handrail,pediment,flag,leafDoor,entrance} from './landmark-kit.js';
import {casement,shelf,balustrade,quoins,halfLight,paint} from './landmark-masonry.js';
import {GLASS,COLUMN,CUT_STONE,PAVING,VOLUTE,CARTOUCHE,DENTIL,BRONZE,ENAMEL,MILK_GLASS,capitals} from './landmark-surfaces.js';
import {shrubs} from './landmark-planting.js';
import {memorial} from './monuments.js';

// Bascom Hall on the east ridge. The column pairs are carried on three
// large sandstone arches. The recessed entrances sit below the balcony.
export const PORTICO={x:-317.33,z:184.48,angle:-1.423,columns:[1.72,5.177,6.659]};
const {x:X,z:Z,angle:A}=PORTICO,ivory=0xfffdf1,sand=0xd9bd96;
const trim=0xd5c19d,buff=0xf1e0cb,wood=0x635444,iron=0x382f28,slate=0xa1a5a6;

function capitalsIonic(m,x,z){
  const near=!m.buildingLod;
  m.tube([x,7.024,z],[x,14.448,z],.438,.361,ivory,near?18:9,COLUMN);
  m.box(x,7.136,z,1.12,.201,1.12,ivory,CUT_STONE);
  m.box(x,14.33,z,1.057,.21,1.121,ivory,CUT_STONE);
  if(!near)return;
  for(const [y,r,R,h] of [[7.316,.549,.484,.146],[7.463,.481,.444,.126],
    [13.856,.384,.39,.069],[14.047,.387,.503,.214],[14.18,.485,.519,.118]]){
    m.cyl(x,y,z,r,h,ivory,13,R,CUT_STONE,false)
  }
  for(const s of [-1,1]){
    const u=x+s*.399;
    m.tube([u,14.133,z-.442],[u,14.133,z+.451],.208,.193,ivory,9,CUT_STONE,1,true)
  }
  m.panel(x,14.007,z+.463,1.339,.994,ivory,VOLUTE)
}

function lintels(m,x,z){
  const near=!m.buildingLod;
  casement(m,x,3.012,z,1.259,1.656,3,4,paint);
  halfLight(m,x,4.667,z+.025,.629,trim,paint,3);
  casement(m,x,7.29,z,1.275,2.313,3,6,paint,near);
  casement(m,x,11.253,z,1.237,2.32,3,6,paint,near);
  if(!near)return;
  shelf(m,x,9.892,z+.207,1.869,.283,trim);
  m.panel(x,6.967,z+.052,1.759,.295,0xc5ac8e,DENTIL,4);
  for(const s of [-1,1]){
    m.panel(x+s*.706,3.829,z+.229,.149,1.712,trim,PAVING,1,2);
    m.box(x+s*.782,4.65,z+.153,.213,.123,.269,trim,CUT_STONE)
  }
}

function wing(m,w,side){
  const s=side,near=!m.buildingLod,far=m.buildingLod===2;
  const out=s>0?36.901:-36.633,z=s>0?-5.973:-6.199;
  const inner=s>0?21.742:-21.452;
  for(const [x,width,face,count] of [[out,13.181,z,3],[inner,17.314,-11.031,7]]){
    const d=face+12.394;
    m.box(x,7.028,face-d*.5,width,17.383,d,buff,BASCOM_STONE,3.271);
    m.box(x,15.707,face-d*.5,width+.111,1.092,d+.188,ivory,CUT_STONE);
    m.box(x,16.243,face-d*.5,width+.471,.183,d+.591,ivory,CUT_STONE);
    m.box(x,6.09,face-.017,width+.105,.389,.517,0xb69775,CUT_STONE);
    const unit=count===3?3.391:2.313;
    if(far){
      m.panel(x,8.439,face+.04,width-.761,12.71,0xf6e2cd,16,count,3);continue
    }
    for(let j=0;j<count;j++){
      const u=x+(j-(count-1)*.5)*unit;
      if(count===7&&j===3){
        for(const y of [7.292,11.249])casement(m,u,y,face+.026,1.26,2.328,3,6,paint,near);
      }else lintels(m,u,face+.023)
    }
    shelf(m,x,15.05,face+.086,width+.157,.519,ivory,1);
    shelf(m,x,16.431,face+.14,width+.321,.578,ivory);
    balustrade(m,x,16.582,face-.071,width-.225,count===3?4:5);
    if(count===3){
      quoins(m,x-6.012,1.089,face,13.764,1.138);
      quoins(m,x+6.012,1.089,face,13.764,1.138)
    }
    if(near)for(const y of [2.542,6.368]){
      m.box(x,y,face+.084,width+.058,.135,.273,trim,CUT_STONE)
    }
  }
  if(far)return;
  // Small matching classical porches frame the entries on the end wings.
  const y=s>0?2.528:2.663;
  entrance(m,inner,y,-10.517,1.776,2.708,2,ivory);
  m.box(inner,3.953,-10.757,3.136,3.391,.431,trim,PAVING,1.051);
  for(let j of [-1,1]){
    const u=inner+j*1.249;
    m.box(u,y+1.495,-9.706,.331,3.013,.958,ivory,CUT_STONE);
    m.box(u,y+.222,-9.712,.432,.498,1.112,trim,CUT_STONE);
    m.box(u,y+2.871,-9.691,.511,.212,1.164,ivory,CUT_STONE);
  }
  m.box(inner,y+3.117,-9.874,3.231,.298,1.594,ivory,CUT_STONE);
  pediment(m,inner,y+3.262,-9.064,3.144,.637,ivory);
  m.box(inner,y-.171,-9.954,3.309,.338,1.541,trim,PAVING,1.107);
  steps(m,inner,y-.043,-9.202,3.212,2,1.13,.245,false,trim);
  shrubs(m,w,inner+s*5.593,-9.28,6.704,5,1.174,257+s);
  shrubs(m,w,inner-s*4.73,-9.68,4.283,4,.985,523+s);
  shrubs(m,w,out,z+.911,11.429,9,1.31,913+s);
  shrubs(m,w,s*10.391,-6.193,5.907,4,1.341,314+s)
}

const bay=3.579;
const spring=4.783;
const opening=1.098;
function archRun(m,u,y,z,back){
  const near=!m.buildingLod,n=near?17:9;
  const r=opening,outer=r+.369;
  const p=(a,d,Z)=>[u+d*Math.cos(a),y+d*Math.sin(a),Z];
  for(let i=0;i<n;i++){
    const a=i*PI/n,b=(i+1)*PI/n,L=p(a,outer,z),R=p(b,outer,z);
    m.quad(R,L,[L[0],6.54,z],[R[0],6.54,z],sand,CUT_STONE);
    const c=shade(sand,1.027-.067*(i%2));
    m.quad(p(a,r,z+.038),p(a,outer,z+.038),p(b,outer,z+.038),p(b,r,z+.038),c,CUT_STONE);
    m.quad(p(a,r,back),p(b,r,back),p(b,r,z+.038),p(a,r,z+.038),shade(trim,.823),PAVING,1,2);
    if(!near)continue;
    m.quad(p(a,outer,z+.039),p(a,r,z+.039),p(a+.008,r,z+.039),p(a+.008,outer,z+.039),0x93795e);
  }
  for(const s of [-1,1]){
    const a=u+s*(r+outer)*.5;
    m.box(a,3.643,(z+back)*.5,outer-r,2.303,z-back,sand,PAVING,.864);
    if(near)m.box(a,y-.054,z+.064,outer-r+.08,.123,.182,trim,CUT_STONE)
  }
}

function arcade(m,w){
  const near=!m.buildingLod;
  m.box(0,1.536,-3.248,13.94,1.872,8.179,trim,PAVING,1.037);
  steps(m,0,2.406,.835,13.867,4,3.167,.851,false,trim);
  m.box(0,6.605,-3.797,14.123,.317,8.481,sand,CUT_STONE);
  shelf(m,0,6.829,.269,14.642,.631,trim);
  const f=.152,b=-1.607;
  for(let i=-1;i<=1;i++){
    const x=i*bay;
    archRun(m,x,spring,f,b);
    leafDoor(m,x,2.463,-7.839,2.211,2.551,2,wood);
    if(!near)continue;
    m.panel(x,5.089,-7.726,2.29,.456,0x303638,GLASS);
    m.cyl(x,6.031,-3.224,.029,.862,iron,6);
    m.oval(x,5.572,-3.224,.186,.245,.186,ivory,8,4,MILK_GLASS)
  }
  const gap=bay-2*(opening+.369),end=6.935-bay-opening-.369;
  for(const s of [-1,1]){
    m.box(s*bay*.5,4.466,(f+b)*.5,gap+.014,4.126,f-b,sand,PAVING,.861);
    m.box(s*(6.935-end*.5),4.466,(f+b)*.5,end+.018,4.124,f-b,sand,PAVING,.861);
    m.box(s*6.596,4.481,-4.638,.711,4.151,6.109,sand,PAVING,.893);
    if(!near)continue;
    for(const x of [s*bay*.5,s*6.107]){
      m.box(x,2.637,-.214,Math.abs(x)>3?1.554:.728,.334,.911,trim,CUT_STONE);
      m.panel(x,4.02,.18,.411,.761,0x655437,BRONZE);
      for(let j=0;j<8;j++)m.panel(x,4.251-j*.068,.196,.323,.012,0xe1c881,BRONZE)
    }
    // Globe lights flank the main stair. Two handrails mark the
    // approaches, leaving a wide clear run in the center.
    const x=5.491*s;
    m.box(x,2.713,.656,.491,.519,.431,iron,ENAMEL);
    m.cyl(x,4.055,.656,.126,2.51,iron,10,.089,ENAMEL);
    m.cyl(x,5.323,.656,.105,.243,iron,9,.224,ENAMEL);
    m.oval(x,5.663,.656,.248,.278,.248,ivory,10,6,MILK_GLASS);
    for(const y of [3.174,4.929])m.cyl(x,y,.656,.149,.061,0x806141,8,.149,BRONZE);
    handrail(m,s*1.767,2.415,.849,4,3.136,.863);
    shrubs(m,w,9.004*s,.941,3.206,6,1.076,328+s);
    m.box(s*7.073,2.036,2.445,.314,.784,3.182,trim,PAVING,1.011)
  }
}

function portico(m,w){
  const far=m.buildingLod===2,near=!m.buildingLod;
  if(!far)arcade(m,w);
  else{
    m.box(0,4.128,-3.779,14.019,5.331,7.662,sand,PAVING,1.184);
    m.panel(0,4.197,.103,10.808,4.669,0xeedec3,19,3)
  }
  for(const s of [-1,1]){
    for(const u of PORTICO.columns)capitalsIonic(m,s*u,-.137);
    if(!far){
      for(const z of [-3.356,-6.595])capitalsIonic(m,s*6.659,z);
      m.box(s*6.849,6.883,-3.922,.779,.231,8.626,ivory,CUT_STONE)
    }
  }
  m.box(0,14.801,-3.668,14.766,.994,8.587,ivory,CUT_STONE);
  m.box(0,14.385,-3.572,14.864,.171,8.619,ivory,CUT_STONE);
  shelf(m,0,15.353,.667,15.229,.758,ivory,1);
  shelf(m,0,14.416,.626,14.788,.594,ivory);
  if(!far){
    capitals(m,'BASCOM HALL',0,14.862,.698,8.118,.468,0x463b33);
    balustrade(m,0,6.993,-.058,13.181,4);
    for(const s of [-1,1]){
      const [x,y,z]=m.point(s*6.66,0,-4.226);
      m.at(x,y,z,A-s*PI*.5);
      balustrade(m,0,7.016,-.086,7.436,2);
      shelf(m,0,15.368,.802,8.828,.403,ivory,1);
      m.at(X,y,Z,A)
    }
  }
  if(near){
    for(let j=-2;j<=2;j++){
      const x=j*2.769;
      m.box(x,14.273,-3.891,.182,.187,7.774,0xe4ded0,CUT_STONE);
      m.box(x,6.36,-4.699,.192,.162,6.37,0xc0a887,CUT_STONE)
    }
    for(const d of [-.164,-3.363,-6.67])m.box(0,14.293,d,13.987,.283,.261,0xe4dccc,CUT_STONE)
  }
  // The oval oculus sits between curved foliage and a dentilled rake.
  pediment(m,0,15.577,1.092,15.414,3.307,ivory);
  for(const s of [-1,1]){
    const u=[s*7.853,15.706,1.138],v=[0,19.074,1.138],a=[0,19.074,-8.535],b=[s*7.853,15.706,-8.535];
    if(s<0)m.quad(u,v,a,b,slate,SEAM_ROOF,3,4);else m.quad(b,a,v,u,slate,SEAM_ROOF,3,4);
    if(!near)continue;
    for(let j=0;j<21;j++){
      const d=.269+j*.338;
      m.box(s*d,18.591-d*.428,1.158,.171,.164,.147,ivory,CUT_STONE)
    }
    m.panel(s*1.457,16.827,1.111,1.439,.77,ivory,CARTOUCHE)
  }
  if(far)return;
  const n=near?28:12;
  const p=(i,scale)=>[scale*.826*Math.cos(i*2*PI/n),16.875+scale*.459*Math.sin(i*2*PI/n),1.193];
  for(let j=0;j<n;j++){
    m.tri([0,16.875,1.188],p(j,1),p(j+1,1),0x394447,CUT_STONE);
    m.quad(p(j,1),p(j,1.226),p(j+1,1.226),p(j+1,1),ivory,CUT_STONE)
  }
  m.panel(0,16.875,1.222,1.673,.06,ivory);
  m.panel(0,16.875,1.222,.061,.941,ivory)
}

function mainBlock(m){
  const near=!m.buildingLod,far=m.buildingLod===2;
  const face=-7.901;
  m.box(0,8.908,-17.956,26.212,20.453,20.077,buff,BASCOM_STONE,3.257);
  m.box(0,15.756,-18.024,26.511,1.14,20.449,ivory,CUT_STONE);
  m.box(0,19.184,-18.025,26.703,.447,20.548,ivory,CUT_STONE);
  cappedHip(m,0,19.39,-17.989,26.921,21.056,4.253,0xdadcde,SEAM_ROOF,.91);
  m.box(0,17.506,-61.09,10.77,2.58,9.54,buff,BASCOM_STONE,3.44);
  hipRoof(m,0,18.71,-61.09,11.06,9.81,1.71);
  if(far)return;
  shelf(m,0,15.211,face+.036,26.682,.531,ivory,1);
  shelf(m,0,16.422,face+.112,26.716,.541,ivory);
  for(const s of [-1,1]){
    quoins(m,12.661*s,1.91,face,13.291,.946);
    for(let j=0;j<2;j++)lintels(m,s*(8.532+2.541*j),face);
    for(let j=0;j<3;j++)casement(m,s*(6.872+2.264*j),17.177,face,1.192,1.155,2,3,paint);
    for(const y of [2.71,6.516])m.box(s*9.817,y,face-.026,6.683,.212,.311,trim,CUT_STONE);
    // Two circular sheet-metal ventilators break the central roofline.
    const x=s*3.902,z=-11.74;
    m.cyl(x,21.147,z,.764,1.358,0x6e726f,13,.713,ENAMEL);
    m.cyl(x,21.857,z,.923,.359,0x919797,13,.914,ENAMEL);
    m.cyl(x,22.192,z,.944,.352,0x9aa3a7,13,.143,ENAMEL);
    if(near)for(let i=0;i<4;i++)m.cyl(x,21.183+.119*i,z,.791,.059,iron,13,.79,ENAMEL,false)
  }
  for(let j=-1;j<=1;j++){
    const x=j*3.635;
    casement(m,x,11.252,face,1.414,2.157,3,5,paint,true);
    casement(m,x,7.398,face,1.944,1.963,4,5,paint,true);
    if(!j)halfLight(m,x,9.411,face+.035,.987,ivory,paint,5)
  }
}

export function bascom(m,b,w,lod){
  m.at(X,b[3],Z,A);
  mainBlock(m);
  for(const s of [-1,1])wing(m,w,s);
  portico(m,w);
  flag(m,0,18.792,-5.521,11.281,lod);
  memorial(m,lod,w)
}
