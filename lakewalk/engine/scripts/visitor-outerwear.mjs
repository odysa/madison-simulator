// Individual cuts for the clothes over the original MIT-licensed rigs.
// Coordinates are in bind-space millimetres. Keep the inside of the cuff
// thin near a resting wrist, and keep all shoe and hand vertices intact.
import {tau,clip,ease,mix,tint,weave,curve} from './visitor-shape.mjs';

import {trainers} from './visitor-trainers.mjs';
import {eyewear} from './visitor-frames.mjs';
import {cut,partition,coverage,easeShoulder} from './visitor-cut.mjs';

const {cos,sin,max,min,abs,hypot,round}=Math;
const easeInChest={f04:8,f05:19,f07:13,f09:21,f14:7,
  m04:7,m06:8,m07:15,m09:9,m11:5,m16:11,m17:10,m20:15};
const easeInSleeve={f04:6.5,f05:13,f07:9,f09:15,f14:5,
  m04:5,m06:4,m07:11,m09:5.7,m11:2,m16:7,m17:8,m20:9};
const front=[
  [720,121],[915,122],[1050,115],[1138,111],[1230,122],[1290,115],
  [1350,91],[1410,58],[1440,36],[1510,18]
];

// A-pose arms follow the two measured limb directions. Use the same
// displacement for coincident vertices even across a hard UV seam.
function sleeve(v,model,amount){
  const shoulder=model.J['L UpperArm'],elbow=model.J['L Forearm'],wrist=model.J['L Hand'];
  const [x,y,z]=v.original,a=abs(x);
  const sign=x<0?-1:1;
  const distal=a>elbow[0];
  const start=distal?elbow:shoulder,end=distal?wrist:elbow;
  const dx=end[0]-start[0],dy=end[1]-start[1],dz=end[2]-start[2];
  const axis=hypot(dx,dy,dz);
  const distance=((a-start[0])*dx+(y-start[1])*dy+(z-start[2])*dz)/axis;
  const t=distance/axis;
  const u=a-start[0]-dx*t,b=y-start[1]-dy*t,c=z-start[2]-dz*t;
  const span=hypot(u,b,c);
  if(span<1)return;
  const cuff=distal?ease(15,109,axis-distance):1;
  const height=distance+(distal?277:0);
  const folds=.61*sin(height*.068+.027*u)+.43*cos(height*.121-.038*b);
  // Compress the underside of the forearm where the fabric bears on a
  // tabletop. Preserve the original cup and fingertip clearances.
  const contact=distal?ease(0,72,distance)*ease(.16,.81,-.7071*(b+c)/span):0;
  const bulge=amount*(.81+.17*folds)*mix(.19,1,cuff)*(1-.849*contact)/span;
  v.p[0]+=sign*u*bulge;v.p[1]+=b*bulge;v.p[2]+=c*bulge
}

export function quilt(id,x,y,z){
  const scale=id==='f09'?86:id==='f05'?71:91;
  const fall=(.015-.057*ease(52,159,abs(x)))*abs(x)+.038*z;
  return (y-983+fall+2.83*sin(.017*x+.031*z)+2.14*cos(.012*x+.027*y))/scale
}

// The former tailored fronts become the lining of a softer silhouette.
// Keep a little of the underlying depth where a front panel folds back.
function jacket(v,model,weight){
  const {id,female}=model;
  const [x,y,z]=v.original,a=abs(x),p=v.p;
  const highWaist=female?1120:1152;
  const side=clip((a-34)/92);
  const hip=ease(276,35,abs(highWaist-y));
  let fullness=easeInChest[id]*weight;
  if(!fullness)return;
  const filled=id==='f09'||id==='f05';
  if(filled){
    const cell=quilt(id,x,y,z);
    fullness*=.94-.23*cos(cell*tau)
  }
  const center=female?-29:9;
  const shear=.153*sin(.039*y+.022*x+.012*z)+.08*sin(.069*y-.033*x);
  const r=max(1,hypot(x,z-center));
  const width=(.61+.73*side*hip+shear)*fullness;
  const depth=(.84+.16*hip+shear)*fullness;
  p[0]+=x*width/r;
  p[2]+=(z-center)*depth/r;
  if(filled||id==='f07'){
    const restore=curve(front,y)-.00231*x*x;
    const frontWeight=weight*(1.-ease(48,133,a))*ease(-1,54,z+max(0,y-1320)*.26);
    const shell=restore+(1.05+shear)*fullness;
    p[2]=mix(p[2],shell,(filled?.793:.584)*frontWeight);
    const topY=curve(front,y+4)-curve(front,y-4);
    const frontPanel=filled?ease(1150,1241,y)*ease(150,93,a):0;
    const shade=frontWeight*(filled?mix(.72,.989,frontPanel):.398);
    v.n[0]=mix(v.n[0],.00462*x,shade);
    v.n[1]=mix(v.n[1],-topY*.125,shade);
    v.n[2]=mix(v.n[2],1,shade)
  }
}

// The palette mask follows the cloth, never the skin under a rolled
// sleeve. Normalized masks are smooth across the edge of a ribbed cuff.
export function outfit(model){
  const {id}=model;
  partition(model);
  for(const v of model.v){
    if(v.r!==0)continue;
    const {cloth,exposed,arm,torso}=coverage(model,v);
    const hand=v.j[0]>=13;
    // Byte 1 is an offline seam tag. The engine needs only the actual
    // dye and skin weights, plus a flag distinguishing old archives.
    // Some cuffs are carried by the hand joint. Keep dye on the fabric
    // through that joint, while leaving the actual hands uncoloured.
    const baseLayer=v.cut===cut.crew||v.cut===cut.lining&&(id==='f07'||id==='m04');
    const dyed=baseLayer?0:cloth;
    v.m=[round(dyed*255),v.cut,255,round(exposed*96)];
    if(!cloth||hand)continue;
    sleeve(v,model,easeInSleeve[id]*arm*(v.cut===cut.thermal?.74:1));
    jacket(v,model,torso);
    easeShoulder(model,v);
    const n=hypot(...v.n);
    if(!n)throw Error('Garment normal '+id);
    v.n=v.n.map(c=>c/n)
  }
  // Sweep a narrow lock out of the right eye and towards the temple.
  if(id==='f05')for(const v of model.v){
    if(v.r!==2)continue;
    const [x,y,z]=v.original;
    const weight=ease(1698,1614,y)*ease(49,31,x)*ease(-17,3,x)*ease(48,58,z);
    v.p[0]+=weight*34.412;
    v.p[1]+=weight*16.058;
    v.p[2]-=weight*(11.33+.19*x)
  }
}

// A merino watch cap with a folded welt, a slightly asymmetric crown
// and six gathers. The welt sits just above the brows at the front and
// drops behind the ears. The original curls are retained under the edge.
function watchCap(m,palette){
  const [,eyeY,eyeZ]=m.J.REye;
  const small=m.female;
  const half=small?101:110,depth=small?112:122;
  const center=eyeZ-(small?83:95),top=small?151:154;
  const rows=[
    [-.027,.887,.44],[0,.991,.77],[.026,1.024,.969],[.099,1.035,1.023],
    [.264,1.039,1.012],[.302,1.026,.984],[.317,.969,.607],
    [.341,.961,.761],[.465,.948,1.016],[.614,.864,.976],
    [.753,.781,.939],[.889,.569,.959],[.966,.336,.948],[1.006,.141,.821],[.984,.004,.623]
  ];
  if(!small)rows.splice(4,0,[.164,1.038,1.032],[.191,1.04,.988]);
  // Compress the hair under the cloth before baking. Below the folded
  // welt, the curls and the short fringe stay loose.
  for(const v of m.v){
    if(!v.r)continue;
    const [x,y,z]=v.original;
    const h=y-eyeY;
    if(h< -25)continue;
    const s=x/half,c=(z-center)/depth;
    const radius=max(.001,hypot(s,c)),cosine=c/radius;
    const hem=22+23*cosine+3.6*s/radius;
    const weight=ease(-21,-.778,h-hem);
    if(weight<=0)continue;
    const rise=clip((h-hem)/(top-hem));
    const tuck=ease(.17,.81,rise);
    const a=ease(.37,.89,rise);
    const lean=tuck*tuck;
    const keep=min(1,(curve(rows,min(.835,rise))-.086-.058*lean)/radius);
    v.p[0]=mix(x,x*keep-10.61*lean,weight);
    v.p[1]-=a*12.83*weight;
    v.p[2]=mix(z,center+(z-center)*keep-17.318*lean,weight)
  }
  function shell(a,rise,scale,lift=0){
    const c=cos(a),s=sin(a);
    const tuck=ease(.24,.81,rise);
    const lean=tuck*tuck;
    const ripple=(.74*cos(6*a+.26*rise)+.47*sin(12*a-.83*rise))*tuck*(small?5.76:3.82);
    const hem=22+23*c+3.6*s+1.29*cos(3*a);
    const h=rise*top+(1.-rise)*hem+scale*(1.27*sin(a*2)+2.27*s);
    const rx=(half+ripple)*scale+lift;
    const rz=(depth+ripple)*scale+lift;
    return [s*rx-lean*10.61,eyeY+h,center+c*rz-lean*17.318]
  }
  m.loft(25,rows.length,(u,row)=>{
    const [rise,scale,light]=rows[row];
    const a=(u-.5)*tau;
    const slub=1.+.044*cos(a*7+.223*row)-.022*sin(a*3.01-.296*row);
    const stripe=!small&&rise>=.16&&rise<.2;
    return {p:shell(a,rise,scale),kind:weave.knit,
      color:tint(stripe?0x716c61:palette,light*slub),bone:2,
      uv:[u*.652,rise*.169]}
  });
  // A folded leather tab tucked over the turn-up.
  m.loft(3,4,(u,row)=>{
    const h=[-.021,.004,.112,.141][row],a=.667+.222*u;
    const inset=row===0?.927:1.047;
    return {p:shell(a,h,inset,1.48),kind:weave.trim,color:tint(0xaa6c40,row===0?.51:.981),bone:2,
      uv:[u*.0214,h*.15]}
  },{closed:false})
}

// Each row of the rolled cut gives the side, front and rear heights,
// half-width, front and rear reach, and the light caught by that fold.
// The fleece sits under the field jacket, whereas the ecru scarf wraps
// over the shoulders of the short coat. A hood slumps at the back.
const collars={
  f05:{fabric:0xdbc597,kind:weave.knit,
    rows:[
      [1403,1348,1371,119,83,-145,.434],
      [1434,1368,1412,128,116,-174,.813],
      [1443,1382,1425,132,119,-177,.951],
      [1448,1392,1439,128,104,-171,.889],
      [1452,1397,1444,124,91,-163,.681],
      [1457,1404,1449,129,98,-168,1.],
      [1464,1417,1458,126,94,-159,.94],
      [1469,1427,1464,118,77,-151,.813],
      [1474,1439,1471,116,82,-152,.987],
      [1484,1459,1482,108,58,-146,1.034],
      [1480,1467,1488,92,43,-134,.939],
      [1471,1464,1484,72,26,-121,.784],
      [1442,1436,1455,59,11,-105,.428],
      [1407,1398,1383,45,4,-79,.213]
    ]},
  f07:{fabric:0xbf7d32,kind:weave.knit,
    rows:[
      [1352,1308,1339,56,103,-75,.671],
      [1404,1368,1386,67,66,-116,.947],
      [1421,1396,1411,71,58,-119,.912],
      [1431,1411,1422,73,49,-117,.817],
      [1437,1424,1432,74,51,-119,.896],
      [1448,1438,1441,74,44,-117,1.01],
      [1459,1457,1451,68,28,-115,1.],
      [1461,1462,1454,58,18,-104,.919],
      [1443,1447,1434,49,3,-91,.469],
      [1428,1431,1417,35,-17,-76,.418]
    ]},
  f09:{fabric:0x354654,kind:weave.canvas,
    rows:[
      [1411,1356,1391,126,75,-149,.446],
      [1429,1376,1408,134,113,-173,.943],
      [1444,1401,1416,135,104,-193,.877],
      [1452,1432,1427,140,91,-208,.834],
      [1464,1453,1456,134,74,-196,.982],
      [1469,1464,1476,128,62,-186,1.032],
      [1471,1467,1485,122,55,-176,.927],
      [1473,1462,1483,111,46,-163,.687],
      [1472,1456,1476,93,39,-148,.763],
      [1471,1441,1464,84,38,-134,.842],
      [1448,1412,1450,69,26,-122,.53],
      [1402,1365,1402,43,12,-91,.346]
    ]},
  m07:{fabric:0x635c55,kind:weave.canvas,
    rows:[
      [1446,1398,1403,127,94,-118,.487],
      [1492,1432,1374,144,129,-152,.792],
      [1505,1442,1353,144,144,-183,.904],
      [1513,1462,1369,147,141,-201,.933],
      [1521,1471,1406,143,129,-189,.667],
      [1527,1486,1452,145,131,-184,.974],
      [1536,1500,1494,137,119,-171,1.036],
      [1541,1505,1528,126,105,-159,.864],
      [1543,1511,1536,117,96,-148,.813],
      [1541,1509,1532,110,89,-144,.636],
      [1535,1500,1515,104,87,-126,.718],
      [1532,1475,1494,96,81,-107,.679],
      [1490,1457,1468,69,64,-93,.43],
      [1464,1426,1449,55,43,-69,.291]
    ]}
};

function collar(m,{fabric,kind,rows}){
  const side=m.J.Head[2]-4,hood=m.id==='m07'||m.id==='f09';
  const fall=hood?1.8:m.id==='f05'?2.34:.761;
  const pullover=m.id==='m07';
  m.loft(pullover?32:hood?30:26,rows.length,(u,row)=>{
    const [y,fy,by,width,fz,bz,key]=rows[row];
    const a=(u-.5)*tau,s=sin(a),c=cos(a);
    const crest=sin(3*a+.237*row),crease=sin(6*a-.333*row);
    const gain=hood&&c<0?1+.77*c*c:1.;
    // A loose hood falls open at the throat. The zipped collar instead
    // holds its shape above the placket and puckers into the front seam.
    const open=pullover?ease(.65,.022,abs(a))*ease(1.,7.66,row):0;
    const rib=hood?cos(.876*row+.46*crest+.72*s+.46*crease):0;
    const rx=width+(1.39*crest+1.371*crease)*fall+rib*3.24;
    const x=s*rx+ease(-.2,.734,c)*fall*sin(.291*row);
    const h=y+(c>0?fy-y:by-y)*c*c-42.38*open+1.87*rib+
      fall*gain*(3.461*s+1.318*crest+2.047*sin(2*a-.211*row));
    const z=side+abs(c)*((c>0?fz:bz)-side)+fall*gain*c*(.926*crease+1.027*crest)
      -open*32.49+3.93*c*rib;
    const tone=key*(1.+gain*(.046*crest-.049*crease+.023*cos(11*a+.551*row))
        +.092*rib-.328*open);
    const binding=pullover&&row>=9?0x867973:fabric;
    return {p:[x,h,z],kind,color:tint(binding,tone),uv:[u*.716,row*.0171]}
  })
}

// Measure the outside of the refitted coat along a line of stitching.
// Cords and hardware then sit on the garment, including its wrinkles.
function outer(m){
  const faces=[];
  const {tris,v}=m;
  for(let i=0;i<tris.length;i+=3){
    const a=v[tris[i]],b=v[tris[i+1]],c=v[tris[i+2]];
    if(a.r||a.p[1]<621||a.p[2]<-65)continue;
    const [x,y,z]=a.p;
    const dx=b.p[0]-x,dy=b.p[1]-y,dz=b.p[2]-z;
    const ex=c.p[0]-x,ey=c.p[1]-y,ez=c.p[2]-z;
    const determinant=dx*ey-dy*ex;
    if(abs(determinant)<.0001)continue;
    faces.push([x,y,z,ey/determinant,-ex/determinant,-dy/determinant,dx/determinant,dz,ez])
  }
  return (x,y)=>{
    let front=-1e6;
    for(const p of faces){
      const u=x-p[0],v=y-p[1],s=u*p[3]+v*p[4],t=u*p[5]+v*p[6];
      if(s>=-.001&&t>=-.001&&s+t<=1.001)front=max(front,p[2]+s*p[7]+t*p[8])
    }
    return front
  }
}

function zip(m,bottom,top,tape){
  const height=outer(m);
  const center=y=>-.87+1.21*sin(y*.019)+.763*cos(y*.028);
  const rows=1+Math.ceil((top-bottom)/16.42);
  const edge=[];
  for(let j=0;j<rows;j++){
    const y=mix(bottom,top,j/(rows-1));
    const x=center(y);
    const expected=curve(front,y);
    let z=expected-15.;
    for(const t of [-18,-9,-4,0,4,9,18])z=max(z,height(x+t,y));
    edge.push([x,y,z])
  }
  // Test the entire tape between samples. A baffle crest can lie in
  // the middle of a triangle, where testing only both ends would leave
  // the zipper half buried in the filling.
  for(let j=1;j<edge.length;j++){
    const p=edge[j-1],q=edge[j];
    let lift=0;
    for(const u of [.166,.333,.5,.667,.834]){
      const x=mix(p[0],q[0],u),y=mix(p[1],q[1],u);
      const z=mix(p[2],q[2],u);
      for(const s of [-6,0,6])lift=max(lift,height(x+s,y)-z)
    }
    p[2]+=lift;q[2]+=lift
  }
  for(let k=1;k<edge.length-1;k++)
    edge[k][2]=max(edge[k][2],.5*(edge[k-1][2]+edge[k+1][2])-3.12);
  m.loft(3,rows,(u,j,i)=>{
    const [x,y,z]=edge[j];
    const tooth=i===1||i===2;
    return {p:[x+[-6.91,-2.11,2.11,6.91][i],y,z+(tooth?3.41:.819)],kind:weave.zip,
      color:tooth?0x626265:tape,uv:[u*.012,(y-bottom)*.001]}
  },{closed:false});
  const [x,y,z]=edge.at(-2);
  m.line([[x-2.81,y,z+1.82,1.65],[x-1.96,y-3.41,z+9.41,1.73],
    [x+1.64,y-3.51,z+9.36,1.78],[x+2.71,y,z+1.82,1.72]],
    0xb4afa3,{kind:weave.metal,sides:5});
  const next=edge.at(-3);
  const tip=max(z,next[2]);
  m.line([[x+.76,y-2.55,z+7.43,1.64],[x+.56,y-7.21,z+8.21,3.17],
    [x-1.21,y-18.12,tip+8.67,3.213],[x-1.23,y-21.51,tip+8.81,.964]],
    0x92908a,{kind:weave.metal,sides:5})
}

function drawcords(m,y0,spread,color){
  const height=outer(m);
  for(const side of [-1,1]){
    const path=[];
    const length=side<0?168:191;
    // Extra samples bring the lace out of the eyelet before it falls
    // in front of the curved fold. The lower end can hang freely.
    const stations=[0.,.022,.051,.106,.172,.249,.357,.491,.648,.813,1.];
    let previous=0;
    for(const t of stations){
      const y=y0-t*length;
      const x=side*(spread+13*t-4.31*sin(t*3.809+side*.61))+1.11*sin(t*6.84+side);
      const h=height(x,y);
      const z=max(h+mix(1.54,5.61,ease(0,.021,t)),previous-7.3)+1.32*t;
      path.push([x,y,z,2.267+.163*sin(t*4.1),.96+.04*sin(t*5.13)]);
      previous=z
    }
    for(let i=path.length-2;i>=1;i--)
      path[i][2]=max(path[i][2],path[i+1][2]-7.31);
    const [x,y,z]=path.at(-1);
    m.line(path,color,{kind:weave.cord,sides:5});
    m.line([[x,y+1,z,2.35],[x,y-1.2,z,2.73],[x-.41,y-13.23,z+.71,2.739],
      [x-.43,y-14.21,z+.87,.344]],0x877c67,{kind:weave.metal,sides:5});
    const [a,b,c]=path[0];
    m.line(Array.from({length:8},(_,i)=>{
      const u=tau*i/7;
      const x=a+cos(u)*3.741,y=b+sin(u)*3.743;
      return [x,y,max(c-4,height(x,y)+.904),.861]
    }),0xaba79c,{kind:weave.metal,sides:4})
  }
}
// Continue the shorter panel beside the left temple under the folded
// edge. The straight roots otherwise show as a horizontal seam across
// the lower scalp. Leave the loose ends along the jaw untouched.
function tuckLock(m){
  const [,eyeY,eyeZ]=m.J.REye;
  for(const v of m.v){
    if(v.r!==2)continue;
    const [x,y,z]=v.original,[u,w]=v.uv;
    const h=y-eyeY;
    if(h< -91||h>=0||x>=-76||u<.43||u>.71||w<.49||w>.71)continue;
    const c=(z-eyeZ+83)/112,s=-Math.sqrt(max(0,1.-c*c));
    const hem=22+23*c+3.6*s;
    const along=clip((h+91)/81);
    v.p[1]=y+along*along*(hem+16.5);
    v.p[0]=mix(x,98*s,ease(.37,.96,along));
    v.p[2]=z+2.11*sin(.073*z+.16*h)*along*along
  }
}
export function layers(m){
  const {id}=m;
  eyewear(m);
  if(id==='f05')trainers(m);
  if(id==='m06')watchCap(m,0x333b43);
  if(id==='f14'){watchCap(m,0xa63e33);tuckLock(m)}
  if(id==='f05')zip(m,994,1373,0x5d262e);
  if(collars[id])collar(m,collars[id]);
  if(id==='f09')zip(m,1127,1454,0x232930);
  if(id==='m07')drawcords(m,1456,31,0xbcbab0);
  if(id==='m20')drawcords(m,1469,42,0xddd4c1)
}
