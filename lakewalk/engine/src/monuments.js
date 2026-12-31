/** Original static bronze memorial and masonry of the Bascom terrace. */
import { TAU, PI } from './geo.js';
import { rgb, unit, cross, vec, shade } from './mesh.js';
import { plaza } from './landmark-plaza.js';
import { PATINA, GRANITE, capitals } from './landmark-surfaces.js';

const patina=0x4a4a3d, dark=0x36382f, coat=0x424638;
const plinth=0xc1b5a1, cap=0xd1c6b2;
const lincolnX=-300.52,lincolnZ=186.88,orientation=-1.423;

// Tapered cross sections allow a noncircular profile at the shoulders,
// waist, knees and shoes. Normals follow the actual surface between rings.
function loft(m,sections,color,sides,flutes=0){
  const p=sections.map(([x,y,z,w,d],k)=>Array.from({length:sides},(_,j)=>{
    const t=TAU*j/sides;
    const r=1+flutes*Math.sin(5*t+k*.52)+flutes*.5*Math.sin(9*t-k*.46);
    return [x+r*w*Math.sin(t), y, z+r*d*Math.cos(t)]
  }));
  shell(m,p,()=>color)
}
function shell(m,p,color){
  const sides=p[0].length,start=m.tile.length;
  for(let k=0;k<p.length;k++)for(let j=0;j<sides;j++){
    const next=(j+1)%sides,prev=(j+sides-1)%sides;
    const tangent=vec(p[k][prev],p[k][next]),axial=vec(p[Math.max(0,k-1)][j],p[Math.min(p.length-1,k+1)][j]);
    const normal=unit(cross(tangent,axial));
    m.v(p[k][j],normal,rgb(color(k,j)),0,0,0);
    if(k){
      const a=start+(k-1)*sides+j,b=start+(k-1)*sides+next;
      m.idx.push(a,b,b+sides,a,b+sides,a+sides)
    }
  }
}
function portrait(m){
  // The brow, sockets, cheekbones, long nose and chin are sculpted in
  // the same surface. Each row runs from the front around the cranium.
  loft(m,[[0,1.777,-.132,.129,.148],[0,1.921,-.1,.114,.125],[0,2.142,-.071,.11,.112]],patina,14);
  // height, center, width, depth, nasal bridge, brow, cheekbone
  const rows=[
    [1.963,.047,.025,.049,0,0,0],
    [1.979,.016,.079,.116,0,0,0],
    [2.001,-.012,.106,.158,0,0,0],
    [2.023,-.025,.114,.165,0,0,-.008],
    [2.051,-.038,.12,.164,0,0,-.012],
    [2.063,-.036,.121,.167,0,0,-.011],
    [2.069,-.038,.12,.162,0,0,-.009],
    [2.077,-.037,.12,.168,0,0,-.009],
    [2.092,-.041,.12,.165,.002,-.004,-.009],
    [2.103,-.044,.123,.163,.014,-.008,.002],
    [2.116,-.046,.129,.164,.073,-.008,.013],
    [2.128,-.048,.134,.164,.067,-.005,.024],
    [2.164,-.052,.14,.169,.041,-.018,.012],
    [2.182,-.053,.139,.165,.027,-.018,.007],
    [2.199,-.055,.14,.171,.018,.017,.002],
    [2.213,-.055,.145,.17,.008,.016,0],
    [2.23,-.059,.145,.172,0,.002,0],
    [2.276,-.067,.15,.168,0,0,0],
    [2.316,-.073,.141,.157,0,0,0],
    [2.361,-.082,.106,.119,0,0,0],
    [2.394,-.082,.021,.029,0,0,0]
  ];
  const n=32,points=[],colors=[];
  for(const [h,cz,w,d,nose,brow,cheek] of rows){
    const row=[],tints=[];
    for(let j=0;j<n;j++){
      const t=j*TAU/n,front=Math.cos(t),x=w*Math.sin(t),u=Math.abs(x);
      const bell=(c,a)=>Math.exp(-(((u-c)/a)**2));
      const feature=nose*bell(0,.024)+brow*bell(.062,.041)+cheek*bell(.092,.038);
      const beard=h<2.037+Math.max(0,u-.057)*1.037&&front>-.36;
      const shadow=h>=2.163&&h<2.19&&u>.027&&u<.108;
      const y=h-.026*x+(beard?.003*Math.sin(12*t):0);
      const z=cz+d*front+(front>0?feature:0)+(beard?.008*Math.sin(11*t+h*8):0);
      row.push([x,y,z]);
      const albedo=beard?dark:shadow?0x484638:0x605b49;
      tints.push(shade(albedo,.91+.11*front+.073*Math.sin(t*7+h*18)))
    }
    points.push(row);colors.push(tints)
  }
  shell(m,points,(i,j)=>colors[i][j]);
  m.oval(0,2.069,.129,.051,.003,.005,dark,7,3);
  for(const sign of [-1,1]){
    m.oval(sign*.139,2.123,-.05,.031,.061,.036,0x595645,8,4);
    m.oval(sign*.063,2.177,.09,.029,.008,.009,0x37372e,7,3);
    m.tube([sign*.027,2.199,.13],[sign*.108,2.209,.069],.009,.006,patina,6);
    m.oval(sign*.021,2.108,.148,.013,.005,.012,dark,6,3)
  }
  // Asymmetric, swept locks with a high hairline and longer sides.
  const hair=Array.from({length:9},(_,k)=>Array.from({length:n},(_,j)=>{
    const t=j*TAU/n,u=Math.sin(t),v=Math.cos(t),f=k/8;
    const line=2.124+.171*v+.021*Math.sin(t*4);
    const y=line+(2.429-line)*f;
    const r=1+.055*Math.sin(9*t+f*4);
    const s=Math.sqrt(Math.max(.0001,1-(Math.max(0,y-2.273)/.156)**2));
    return [.161*u*s*r-.018*f*f,y+.021*u*Math.sin(f*PI),-.078+.191*v*s*r-.01*f]
  }));
  shell(m,hair,()=>dark)
}
function drapedLeg(m,u,v,side){
  // Distinct creases at each ankle run into the pressed trouser front.
  // One foot projects beyond the chair, the other folds underneath it.
  const rows=[
    [.277,v,.136,.154,.014],[.297,v,.153,.175,.021],[.333,v,.157,.165,.023],
    [.355,v,.132,.132,.026],[.377,v-.011,.153,.147,.018],[.405,v,.15,.137,.008],
    [.476,v*.83+.057,.142,.142,.016],[.571,v*.65+.125,.141,.15,.009],
    [.713,v*.329+.253,.147,.153,.012],[.757,.38,.157,.148,.024],
    [.786,.385,.176,.169,.011],[.827,.392,.162,.159,.013],
    [.895,.39,.176,.173,.011],[.957,.379,.155,.155,.009],
    [1.034,.368,.122,.136,.006],[1.062,.361,.042,.05,.002]
  ];
  const sides=20;
  const surface=rows.map(([y,z,w,d,wrinkle],k)=>Array.from({length:sides},(_,j)=>{
    const a=j*TAU/sides,front=Math.cos(a),x=Math.sin(a);
    const fold=Math.cos(a*5+y*3.23)*.051+Math.sin(a*3+k*.946)*.052;
    const pleat=.034*Math.max(0,front)**26*Math.sin((y-.214)*PI);
    const slope=side*(side<0?.142:.084)*Math.min(1,Math.max(0,(.892-y)/.562));
    return [u+w*x*(1+fold)*.907-slope,
      y+side*x*wrinkle*1.426+Math.cos(a*2.63+y*4)*wrinkle*.792,z+d*front*(1+fold)+pleat]
  }));
  shell(m,surface,(k,j)=>shade(patina,.927+.073*Math.cos(j*TAU/sides)*(k===3?-.721:1)))
}
function chairSide(m,side){
  const x=side*.493;
  // Curving cast supports, an upholstered rail, and the carved scroll
  // on the outward face of each arm are part of the bronze casting.
  const support=[[.117,-.686],[.188,-.617],[.307,-.553],[.535,-.493],
    [.823,-.524],[1.092,-.593],[1.351,-.582],[1.603,-.632]];
  for(let j=1;j<support.length;j++){
    const [h,z]=support[j-1],[H,Z]=support[j];
    m.tube([x,h,z],[x,H,Z],.068,.065,dark,7)
  }
  const front=[[.104,.243,.073],[.149,.267,.105],[.208,.208,.074],[.326,.181,.069],
    [.491,.195,.065],[.579,.256,.101],[.631,.231,.095],[.715,.155,.081],
    [.88,-.035,.051],[.946,-.082,.061],[1.085,-.118,.048]];
  loft(m,front.map(([h,z,r])=>[x,h,z,r,r]),patina,10,.062);
  m.box(x,1.114,-.206,.116,.091,.816,patina);
  m.tube([x-.081,1.109,.208],[x+.081,1.109,.208],.079,.079,patina,13,0,1,true);
  for(let j=0;j<13;j++){
    const p=k=>[x+side*.084,1.109+(.064-.0038*k)*Math.sin(.632*k),.208+(.064-.0038*k)*Math.cos(.632*k)];
    m.tube(p(j),p(j+1),.008,.008,0x62614a,4)
  }
  for(let j=-1;j<=1;j++)m.oval(x+j*.044,.141,.299,.028,.032,.065,0x59553e,6,4);
  m.ring(x+side*.086,.594,.225,.066,.009,0x555443,12,4,'zy')
}
function seatedFigure(m){
  const s=16;
  // Seat the casting 2 mm into the cap, preserving the boot contact plane.
  m.box(0,.061,.035,1.22,.126,1.74,dark);
  m.box(0,.756,-.215,1.03,.152,.878,patina);
  m.box(0,1.191,-.578,.946,.822,.137,dark);
  m.box(0,1.546,-.591,1.024,.118,.167,patina);
  m.box(0,.624,-.127,1.016,.154,.741,0x50513e);
  for(let j=-7;j<=7;j++){
    const x=j*.057;
    m.tube([x,.117,.136],[x+.014,.561,.125],.034,.029,shade(dark,.883+.022*(j+7)),5)
  }
  for(const side of [-1,1]){
    const X=side*.49;
    chairSide(m,side);
    const knee=side*.321,U=knee-side*(side<0?.142:.084),V=side<0?.504:.313;
    // Frock coat draped over the chair and trousers.
    loft(m,[[X*.8,.215,-.1,.071,.18],[X*.825,.32,-.179,.083,.36],
      [X*.77,.687,-.205,.103,.392],[X*.726,.916,-.21,.145,.382],[X*.67,1.133,-.179,.089,.33]],dark,s,.077);
    m.tube([side*.196,.906,-.193],[knee,.913,.388],.206,.151,patina,s);
    m.oval(knee,.916,.346,.163,.159,.174,patina,s,5);
    drapedLeg(m,knee,V,side);
    const ext=side<0?.07:0;
    const toe=V+.16+ext;
    loft(m,[[U,.121,toe-.063,.108,.252+ext],[U,.129,toe-.063,.133,.275+ext],
      [U,.161,toe-.063,.136,.276+ext],[U,.176,toe-.064,.124,.255+ext]],dark,s);
    m.oval(U,.233,V+.024,.113,.127,.214,coat,s,5);
    loft(m,[[U,.155,toe,.127,.198+ext],[U,.173,toe,.13,.213+ext],
      [U,.204,toe,.127,.214+ext],[U,.248,toe-.012,.106,.177+ext],
      [U,.262,toe-.021,.06,.141+ext],[U,.275,toe-.072,.018,.034]],
      side<0?0x947448:patina,s)
  }
  loft(m,[[0,.802,-.235,.329,.329],[0,.888,-.161,.41,.39],[0,1.068,-.19,.394,.371],
    [0,1.245,-.204,.344,.321],[0,1.458,-.208,.365,.293],[0,1.638,-.189,.425,.268],
    [0,1.76,-.17,.441,.253],[0,1.831,-.139,.35,.223],[0,1.893,-.111,.186,.164]],
    coat,s,.026);
  // Waistcoat, lapels, bow tie and shoulders.
  m.tri([-.193,1.84,.11],[.002,1.273,.155],[.193,1.84,.11],0x5c5b47);
  for(let i=0;i<4;i++)m.oval(.019,1.344+.088*i,.164,.014,.014,.013,0x796647,6,3);
  m.oval(.002,1.792,.167,.03,.024,.015,dark,7,3);
  for(const side of [-1,1]){
    const A=[side*.35,1.753,-.016],B=[side*.193,1.874,.09],C=[0,1.257,.179],D=[side*.21,1.586,.126];
    m.quad(A,D,C,B,0x515342);
    m.tri([side*.193,1.874,.096],[side*.304,1.707,.079],[side*.141,1.744,.166],0x61614c);
    m.tri([side*.104,1.878,.121],[side*.158,1.861,.092],[side*.088,1.748,.161],0x75715a);
    m.tube([side*.181,1.842,.134],[0,1.273,.173],.006,.008,0x333526,5);
    m.tri([0,1.786,.147],[side*.099,1.74,.153],[side*.086,1.813,.148],dark);
    const shoulder=[side*.377,1.683,-.151],elbow=[side*.504,1.205,-.133];
    const wrist=side<0?[-.46,1.199,.257]:[.237,1.196,.29];
    m.oval(...shoulder,.154,.148,.149,coat,s,6);
    loft(m,[[side*.502,1.179,-.133,.113,.115],[side*.498,1.233,-.133,.142,.128],
      [side*.484,1.265,-.133,.121,.114],[side*.481,1.301,-.131,.142,.143],
      [side*.472,1.344,-.139,.128,.122],[side*.445,1.469,-.138,.141,.136],
      [side*.412,1.583,-.136,.138,.151],[side*.38,1.69,-.151,.153,.143]],coat,s,.068);
    m.oval(...elbow,.133,.131,.133,coat,s,5);
    m.tube(elbow,wrist,.131,.086,coat,s);
    m.oval(...wrist,.101,.076,.095,patina,s,5);
    const x=side<0?-.457:.15;
    m.oval(x,1.165,.344,.094,.068,.097,0x635c42,s,5);
    m.tube([x-.021,1.201,.352],[x-.081,1.141,.438],.037,.029,0x635c42,7,0,0,true);
    m.tube([x-.113,1.213,.276],[x+.079,1.184,.308],.042,.028,0x696449,7);
    for(let j=-1;j<=2;j++)m.tube([x+j*.033,1.15,.361],[x+j*.037,1.066,.42],.021,.018,0x6f6346,6)
  }
  m.box(.041,1.083,.343,.458,.064,.349,dark);
  m.box(.041,1.104,.354,.412,.033,.341,0x88785d);
  m.box(.041,1.13,.343,.458,.02,.349,patina);
  portrait(m)
}
export function memorial(m,lod,w){
  if(lod!==2)plaza(m,w);
  m.at(lincolnX,31.219,lincolnZ,orientation);
  // The original memorial stands on a tapered, speckled granite block.
  // State names are incised on the risers at the foot of the pedestal.
  m.box(0,.041,0,2.879,.397,2.948,plinth,GRANITE);
  m.box(0,.376,0,2.207,.287,2.293,cap,GRANITE);
  m.box(0,.583,0,1.813,.174,1.986,plinth,GRANITE);
  const capY=2.135,capHeight=.109,lip=capY-capHeight*.5;
  const halfWidth=1.603*.5,halfDepth=1.822*.5;
  for(let k=0;k<4;k++){
    m.at(lincolnX,31.219,lincolnZ,orientation+k*PI*.5);
    const a=k%2?.961:.849,b=k%2?.849:.961;
    // Match the actual underside of the metal cap. The old 12 mm
    // overhang was smaller than a shadow texel, leaving a dotted seam.
    const u=k%2?halfDepth:halfWidth,v=k%2?halfWidth:halfDepth;
    m.quad([-a,.661,b],[a,.661,b],[u,lip,v],[-u,lip,v],cap,GRANITE);
    if(!lod)for(let j=0;j<3;j++){
      const u=(j-1)*.039,h=j===1?.031:.023;
      m.tube([-a-.04,.58+u,b+.039],[a+.04,.58+u,b+.039],h,h,cap,7,GRANITE)
    }
  }
  m.at(lincolnX,31.219,lincolnZ,orientation);
  m.box(0,capY,0,halfWidth*2,capHeight,halfDepth*2,patina,PATINA);
  if(!lod){
    for(const [words,y] of [['DELAWARE PENNSYLVANIA',.451],['NEW JERSEY GEORGIA',.375],['CONNECTICUT MASSACHUSETTS',.301]]){
      capitals(m,words,0,y,1.149,2.003,.061,0x837565)
    }
  }
  m.at(lincolnX,31.219+capY+capHeight*.5,lincolnZ,orientation);
  if(lod===0){
    const start=m.tile.length;
    seatedFigure(m);
    // The figure and chair form one continuous casting. This also gives
    // details like the buttons and worn boot tips a shared grazing glint.
    m.tile.fill(PATINA,start)
  }
  else{
    m.box(0,.531,0,1.064,1.066,1.06,dark);
    m.box(0,1.457,-.18,.927,.814,.68,dark);
    m.oval(0,2.119,-.048,.18,.3,.19,patina,6,4)
  }
  m.at()
}
