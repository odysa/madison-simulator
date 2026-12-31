// State Street, looking north. The survey's small arc marks the revolving
// door at ground level. See tests/library-references.md.
import {memorialWall} from './building-langdon.js';
import {LIBRARY_EAVE,STACK_TOP} from './library-roof.js';
import {CIVIC_STONE} from './building-masonry.js';
import {arcade,entry,treeSeats} from './library-site.js';
import {shrubs} from './landmark-planting.js';
import {face,facade,shelf,belt,blade,glazing,recess} from './landmark-corridor-kit.js';
import {capitals,GLASS,ENAMEL,CUT_STONE,GRANITE,MILK_GLASS} from './landmark-surfaces.js';

const cream=0xe5dece,stone=0xd4cbb9,base=0xaaa9a3,bronze=0x25282f,
  seam=0x938a7a,smoke=0xb1bdce,towerHeight=STACK_TOP-3.45;

// Two horizontal incisions in the stone cladding, spaced at floor lines.
function courses(m,l,r,y,d=0){
  if(m.buildingLod)return;
  for(const v of [y,y+.31])face(m,l,r,v,v+.025,seam,0,d+.009)
}

// The half-round fascia, pale soffit and drum share a centreline. Keep
// the cylindrical silhouette even when the lock rails and pulls drop out.
function downlight(m,x,y,z,r,tint,tile){
  // Flush downlights only expose their underside. Leave their backs
  // and the sides embedded in the architrave out of the draw.
  const p=i=>[x+r*Math.sin(i*Math.PI/5),y,z+r*Math.cos(i*Math.PI/5)];
  for(let i=1;i<9;i++)m.tri(p(0),p(i+1),p(i),tint,tile)
}
function vestibule(m){
  const lod=m.buildingLod,n=[24,12,6][lod],top=2.79;
  function point(i,y,r){
    const t=Math.PI*(i/n-.5);
    return [Math.sin(t)*r,y,Math.cos(t)*r]
  }
  for(let i=0;i<n;i++){
    const band=(r,y,h,co,tile=ENAMEL)=>m.quad(point(i,y,r),point(i+1,y,r),
      point(i+1,h,r),point(i,h,r),co,tile);
    band(2.64,top,3.49,0x30333b);
    m.tri([0,top,0],point(i+1,top,2.64),point(i,top,2.64),0xded9c9);
    m.tri([0,3.49,0],point(i,3.49,2.64),point(i+1,3.49,2.64),0x393b42);
    band(entry.radius,.055,2.59,0xb6c3d1,GLASS);
    band(1.30,2.59,top,bronze);
    if(!lod){
      band(1.299,.053,.178,bronze);
      band(2.66,3.45,3.51,0x525560);
      band(2.65,top,top+.037,bronze);
      if(i%4===0){
        const [x,,z]=point(i,0,1.289);
        m.box(x,1.362,z,.07,2.45,.07,bronze,ENAMEL);
        m.tube(point(i,top,2.643),point(i,3.468,2.643),.011,.011,0x53555b,4)
      }
    }
  }
  if(!lod)for(let i=1;i<6;i++){
    const [x,y,z]=point(i*4,top,2.012);
    downlight(m,x,y-.021,z,.104,0x726d64,ENAMEL);
    downlight(m,x,y-.032,z,.077,0xffecbe,MILK_GLASS)
  }
  // Side doors are flush with the footway, with no stair or sill.
  for(const s of [-1,1]){
    const x=s*1.93;
    m.panel(x,1.406,.019,1.30,2.79,bronze,ENAMEL);
    m.panel(x,1.43,.036,1.065,2.18,0xb4c1cb,GLASS);
    if(lod)continue;
    m.box(x,1.022,.057,1.15,.129,.045,bronze,ENAMEL);
    m.box(s*1.484,1.078,.118,.043,.528,.063,0xb5afa2,ENAMEL);
    for(const y of [.87,1.29])m.box(s*1.484,y,.077,.046,.04,.081,0x928979,ENAMEL);
    m.panel(x,.215,.051,1.12,.16,0x525559,ENAMEL);
    m.panel(x,1.68,.05,.266,.184,0xdcd9cd);
    m.panel(x,1.7,.059,.218,.036,0x6d6661)
  }
  if(!lod){
    m.panel(1.77,1.25,.054,.155,.154,0x255c98);
    m.panel(1.77,1.25,.06,.095,.022,0xe7eae6)
  }
}

function entrance(m,b){
  const lod=m.buildingLod,top=LIBRARY_EAVE,a=entry.angle;
  m.at(entry.x,b[3],entry.z,a);
  const left=-27.4/Math.cos(a),right=21.1/Math.cos(a);
  // The tall narrow returns of the original library give way to the
  // inset glazing and projecting limestone cheeks of the main entrance.
  const [[west],[,east]]=entry.recesses;
  for(const [l,r] of [[left,west],[-3.25,3.25],[east,right]]){
    face(m,l,r,-1,.74,base,GRANITE,-.12);
    face(m,l,r,.74,4.02,cream,GRANITE,-.12);
    courses(m,l,r,.69,-.12)
  }
  face(m,left,right,4.02,top,cream,CIVIC_STONE,-.12);
  for(const u of [left,right])m.box(u,.5*top-.5,-.066,.035,top+1,.16,cream,CUT_STONE);
  for(const [l,r,d] of entry.recesses){
    const back=lod?-.12:-d;
    recess(m,l,r,-.33,4.02,d-.12,stone,CUT_STONE,-.12);
    face(m,l,r,-.33,4.02,0x524f47,0,back);
    glazing(m,l+.11,r-.11,.31,3.58,back+.035,l<0?2:6,1,0x818689);
    if(!lod){
      belt(m,l,r,1.04,1.19,back+.1,bronze,ENAMEL,back);
      m.cyl((l+r)/2,4.008,back/2,.095,.03,0xffefcc,10,.095,MILK_GLASS)
    }
  }
  for(const [l,r] of [[left,-3.17],[3.17,right]]){
    for(const y of [4.78,8.92,13.06,16.62,19.17])courses(m,l,r,y,-.12);
    if(!lod)for(let u=l+2;u<r;u+=2.03)face(m,u,u+.017,4.02,top,0xb9af9f,0,-.108)
  }
  // Southwest corner and clerestory above the entrance.
  for(let j=0;j<3;j++){
    const x=left+3.55+j*1.98;
    glazing(m,x-.6,x+.6,5.41,top-1.99,-.094,1,6,smoke);
    if(!lod)for(const s of [-1,1])blade(m,x+s*.68,.16,5.37,top-1.92,.092,stone,CUT_STONE,-.12)
  }
  for(const [l,r] of [[-18.1,-4.16],[4,18.22]]){
    glazing(m,l,r,top-3.52,top-1.32,-.081,12,1,smoke);
    belt(m,l-.22,r+.22,top-3.67,top-3.53,.136,stone,CUT_STONE,-.12)
  }
  for(const side of [-1,1]){
    const x=side*2.92;
    m.box(x,(top+.75)/2,.025,.66,top-.75,.5,cream,CUT_STONE);
    m.box(x,.025,.025,.66,1.45,.5,base,GRANITE);
    for(const y of [4.78,8.92,13.06,16.62,19.17])courses(m,x-.33,x+.33,y,.275)
  }
  for(let j=0;j<2;j++){
    const y=5.31+4.14*j;
    glazing(m,-2.59,2.59,y,y+2.89,-.076,5,1,0xd5dde5);
    glazing(m,west,-3.25,y,y+2.89,-.076,2,1,smoke);
    if(j===1)glazing(m,3.25,right-.91,y,y+2.89,-.076,16,1,smoke);
    if(!lod){
      belt(m,-2.59,2.59,y+2.22,y+2.272,-.004,bronze,ENAMEL,-.084);
      for(let k=1;k<5;k++)blade(m,(k-2.5)*1.036,.052,y,y+2.89,-.006,bronze,ENAMEL,-.083)
    }
  }
  belt(m,3.25,right,4.02,4.78,.101,cream,CUT_STONE,-.12);
  m.box(0,4.353,-.062,5.19,1.49,.284,cream,CUT_STONE);
  courses(m,-2.59,2.59,4.745,.08);
  if(lod<2)capitals(m,'MEMORIAL LIBRARY',0,4.401,.103,4.58,.316,0x21242a);
  belt(m,left,right,top-.156,top,.307,stone,CUT_STONE,-.12);
  vestibule(m)
}

// Three recessed stacks bays on State, four on Lake. Four short bands
// share each deep reveal. The last two storeys have shallower ribbons.
function stacks(m,len,south){
  const lod=m.buildingLod,n=south?3:4,first=south?8.65:.83,last=len-.84;
  const step=(last-first)/n,depth=lod?0:.96;
  const bottom=11.04,head=22.68;
  face(m,0,len,4.81,bottom,stone,GRANITE);
  face(m,0,first,bottom,head,stone,GRANITE);
  face(m,last,len,bottom,head,stone,GRANITE);
  face(m,0,len,head,towerHeight,stone,CIVIC_STONE);
  if(!south)glazing(m,first,last,7.01,8.12,.025,24,1,smoke);
  for(let i=0;i<n;i++){
    const l=first+step*i,r=l+step-.81;
    face(m,r,r+.81,bottom,head,stone,CUT_STONE);
    recess(m,l,r,bottom,head,depth,stone);
    face(m,l,r,bottom,head,0xbab2a1,CUT_STONE,-depth);
    for(let row=0;row<4;row++){
      const y=bottom+.23+row*3.377;
      glazing(m,l,r,y,y+1.242,.017-depth,5,1,smoke);
      if(!lod&&row!==3)courses(m,l,r,y+2.018,-depth)
    }
    glazing(m,l,r+.05,24.12,25.46,.022,5,1,smoke);
    if(!lod)for(let j=1;j<=3;j++)courses(m,r,r+.81,bottom+3.377*j-.8)
  }
  glazing(m,.99,len-1,29.91,31.23,.022,Math.round(len/1.48),1,smoke);
  glazing(m,.99,len-1,34.22,35.54,.022,Math.round(len/1.48),1,smoke);
  if(lod===2)return;
  belt(m,0,len,towerHeight-.14,towerHeight+.025,.074,0xa29d92);
  for(const y of [5.13,6.69,10.37,23.16,26.89,28.97,31.65])courses(m,0,len,y);
  if(south&&!lod){
    for(let x=.58;x<len;x+=1.995){
      face(m,x,x+.019,4.81,bottom,seam,0,.006);
      face(m,x,x+.019,head,towerHeight,seam,0,.006)
    }
    for(const y of [13.38,16.76,20.14])courses(m,0,first,y)
  }
}

// Black arched address plaque above the easternmost bay. The stock
// lettering atlas has capitals only, so draw the three small numerals.
function plaque(m,x){
  const y=5.26;
  for(let i=0;i<12;i++){
    const a=i/6-1,b=(i+1)/6-1;
    const p=(t,h)=>[x+1.25*t,y+h,.062];
    m.quad(p(a,0),p(b,0),p(b,1.11-.16*b*b),p(a,1.11-.16*a*a),0x20212a,ENAMEL)
  }
  m.panel(x,y+.055,.073,2.5,.068,0xb5424a);
  capitals(m,'MEMORIAL LIBRARY',x,y+.573,.08,2.154,.163,0xfffefa);
  capitals(m,'STATE STREET',x+.168,y+.272,.08,1.016,.084,0xfffefa);
  m.oval(x,y+.895,.079,.091,.12,.014,0xe6e1d9,9,5);
  capitals(m,'W',x,y+.889,.102,.119,.103,0xb43c3e);
  const paths=[[[0,0],[4,0],[1,6]],[[0,0],[4,0],[4,3],[0,3],[0,6],[4,6]],
    [[0,0],[4,0],[4,6],[0,6],[0,0],[0,3],[4,3]]];
  for(const [i,path] of paths.entries()){
    const line=path.map(([u,v])=>[x-.622+i*.092+u*.015,y+.316-v*.015,.091]);
    for(let j=1;j<line.length;j++)m.tube(line[j-1],line[j],.008,.008,0xfffefa,4)
  }
}

function colonnade(m){
  const {length,depth,width,posts}=arcade,lod=m.buildingLod,h=4.81;
  const rear=length+.85;
  face(m,0,rear,-1,1,0xa59f92,GRANITE,-depth);
  face(m,0,rear,1,h,0xc6bca9,GRANITE,-depth);
  shelf(m,0,length,h,-depth,0,0xc2b9ac,false,CUT_STONE);
  shelf(m,length,rear,h,-depth,-2.685,0xc2b9ac,false,CUT_STONE);
  for(const [i,u] of posts.entries()){
    m.box(u,0,-width/2,width,2.04,width,base,GRANITE);
    m.box(u,(h+1.02)/2,-width/2,width,h-1.02,width,cream,CUT_STONE);
    if(!i||lod===2)continue;
    const mid=(u+posts[i-1])/2,span=u-posts[i-1]-width;
    m.box(mid,3.397,-.646,span,.597,.36,0x885c4a,GRANITE);
    if(!lod){
      m.panel(mid,3.509,-.457,span,.051,cream);
      m.tri([mid-.186,3.482,-.456],[mid,3.303,-.456],[mid+.186,3.482,-.456],cream);
      face(m,u,u+.022,1,h,0x8e8174,0,-depth+.008);
      downlight(m,mid,h-.038,-2.14,.121,0xe8e3cc,MILK_GLASS)
    }
  }
  if(!lod)plaque(m,(posts.at(-1)+posts.at(-2))/2)
}

function planters(m,w,lod){
  if(lod===2)return;
  for(const [i,[x,z]] of treeSeats.entries()){
    m.at(x,w.altitude(x,z),z);
    const n=lod?10:20;
    m.cyl(0,.062,0,1.17,.63,0xa29584,n,1.18,GRANITE,false);
    m.cyl(0,.382,0,1.29,.16,0xc6b8a4,n,1.27,GRANITE,false);
    // Construct only the exposed ring and soil, with a single top.
    const p=(i,y,r)=>[r*Math.sin(2*i*Math.PI/n),y,r*Math.cos(2*i*Math.PI/n)];
    for(let k=0;k<n;k++){
      const a=p(k,.462,.923),b=p(k+1,.462,.923);
      m.tri([0,.47,0],a,b,0x65503a);
      m.quad(a,p(k,.462,1.27),p(k+1,.462,1.27),b,0xc6b8a4,GRANITE)
    }
    if(!lod)for(const s of [-1,1])shrubs(m,w,0,s*.408,1.14,3,.54,972+i*3+s,.46)
  }
}

export function librarySouth(m,b,w,lod){
  const y=b[3],top=LIBRARY_EAVE,p=b[6][0];
  // From the Langdon Street side around to the Lake Street service court.
  // Keep the survey outline and the original tiled windows on these returns.
  m.at();
  m.flat([p.slice(0,60)],y+top,0xc6bdb3,10,4.25);
  for(let i=10;i<=24;i++){
    if(memorialWall(m,b,w,i))continue;
    const {len,foot}=facade(m,b,w,i);
    face(m,0,len,foot,.28,base,GRANITE);
    if(len>2.22)m.panel(len/2,(top+.28)/2,0,len,top-.28,0xfce8c9,137,Math.round(len/3.79),b[5]);
    else face(m,0,len,.28,top,stone,CUT_STONE)
  }
  entrance(m,b);
  const {x,z,angle,length,depth}=arcade;
  m.at(x,y,z,angle);
  stacks(m,length,true);
  colonnade(m);
  // The short west return meets the entrance wing. Stop the wall at
  // the back of the arcade so the mapped east-west walk stays open.
  const end=(u,v,V,lo,hi)=>m.quad([u,lo,v],[u,lo,V],[u,hi,V],[u,hi,v],stone,CUT_STONE);
  end(0,-5.34,-depth,-1,4.81);
  end(0,-5.34,0,4.81,top);
  end(0,-38.39,0,top,towerHeight);
  const northWest=m.point(0,0,-38.39),northEast=[p[48],y,p[49]];
  m.at();
  const at=(p,h)=>[p[0],y+h,p[2]];
  m.quad(at(northEast,top),at(northWest,top),at(northWest,towerHeight),
    at(northEast,towerHeight),stone,CUT_STONE);
  m.flat([[x,z,northWest[0],northWest[2],...p.slice(48,56)]],y+towerHeight,0xaaa59d,10,3.56);
  const {len}=facade(m,b,w,25);
  stacks(m,len,false);
  face(m,.8,len,-1,4.81,stone,CUT_STONE);
  if(lod<2)for(let u=1;u<len-3.5;u+=4.03){
    glazing(m,u+.21,u+3.15,.94,3.87,.032,3,1,smoke);
    blade(m,u,.66,-1,4.81,.144,cream)
  }
  for(const i of [26,27]){
    const {len}=facade(m,b,w,i);
    face(m,0,len,4.81,towerHeight,stone,CUT_STONE);
    for(const h of [5.13,6.69,10.37,23.16,26.89,28.97,31.65])courses(m,0,len,h)
  }
  planters(m,w,lod);
  m.at()
}
