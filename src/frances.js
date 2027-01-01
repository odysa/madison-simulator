// Door centres from OSM shop nodes 14484286831/3. The pins for the
// restaurants themselves are farther inside, on opposite sides of the doors.
// See docs/dining.md for the west elevations and the view along W Johnson.
import {grittyPatio} from './frances-patio.js';
import {face,facade,blade,belt,glazing} from './landmark-corridor-kit.js';
import {capitals,BRONZE,CUT_STONE,ENAMEL,GLASS,IRON_SASH,MILK_GLASS,
  SIDING,STREET_BRICK,TERRACOTTA} from './landmark-surfaces.js';
import {address,entrance} from './street-kit.js';

const brass=0xbf9653,gold=0xffdc89,cream=0xf7eee0,white=0xfefbf4,iron=0x292625;
const oxblood=0x802e2f,brick=0xa5533f,russet=0xaa4527,forest=0x20493b;
const sash=0x24372f,onyx=0x242631,putty=0xbdb5a2,paint=0xd8d1ba;

function shopDoor(m,name,number,x,y,frame,handle=0xd1cbb9){
  entrance(m,name,x,y,0);
  const l=x-.61,r=x+.61,h=y+2.45,d=m.buildingLod?.04:.07;
  face(m,l,r,y-.071,h,iron,ENAMEL,d);
  face(m,l+.041,r-.041,y,h-.054,frame,ENAMEL,d+.017);
  glazing(m,x-.442,x+.442,y+.236,h-.176,d+.04,1,1,cream,GLASS);
  if(m.buildingLod)return;
  for(const u of [l,r])blade(m,u,.082,y,h+.05,.16,frame,ENAMEL);
  belt(m,l-.049,r+.049,h-.035,h+.068,.17,frame,ENAMEL);
  face(m,l+.062,r-.062,y+.034,y+.194,handle,BRONZE,.098);
  m.panel(x,y+1.013,.134,1.038,.085,frame,ENAMEL);
  const u=x+.389;
  for(const i of [.889,1.29])m.box(u,y+i,.169,.034,.052,.136,handle,BRONZE);
  m.cyl(u,y+1.091,.234,.016,.536,handle,6,.016,BRONZE);
  m.panel(x,y+1.57,.127,.246,.214,cream,ENAMEL);
  for(let i=0;i<5;i++)m.panel(x,y+1.634-i*.026,.131,i===0?.132:.193,.011,i?iron:oxblood);
  address(m,number,x,y+2.018,.137,.124,white);
  belt(m,l,r,y-.038,y+.013,.227,0xb6a695,BRONZE);
}
function lamp(m,x,y,d){
  // Bent goosenecks carry a shallow metal cone, with a recessed bulb.
  if(m.buildingLod)return;
  const a=[x,y,d],b=[x,y+.108,d+.244],c=[x,y+.081,d+.445],e=[x,y-.06,d+.539];
  for(const [p,q] of [[a,b],[b,c],[c,e]])m.tube(p,q,.018,.019,iron,5,ENAMEL);
  m.cyl(x,y-.119,e[2],.148,.132,iron,9,.05,ENAMEL,false);
  m.cyl(x,y-.178,e[2],.136,.008,cream,8,.138,MILK_GLASS)
}
function plate(m,l,r,y,h,d,text,tint,ink,height){
  belt(m,l,r,y,h,d,tint,ENAMEL);
  if(m.buildingLod>1)return;
  const c=(l+r)/2,b=(y+h)/2;
  if(!m.buildingLod){
    for(const u of [l+.062,r-.062])m.panel(u,b,d+.006,.015,h-y-.086,ink,BRONZE);
    for(const v of [y+.045,h-.045])m.panel(c,v,d+.006,r-l-.123,.015,ink,BRONZE);
    capitals(m,text,c+.018,b-.012,d+.009,r-l-.305,height,0x1c1815)
  }
  capitals(m,text,c,b,d+.019,r-l-.305,height,ink)
}
function medallion(m,x,y,d,size){
  // A raised disc with a hand-built wedge above the lettering.
  const n=m.buildingLod?12:32;
  for(const [ink,r,z] of [[cream,1,d],[0xcd3028,.94,d+.007]]){
    for(let i=0;i<n;i++){
      const v=k=>[x+Math.cos(k*2*Math.PI/n)*r*size,y+Math.sin(k*2*Math.PI/n)*r*size,z];
      m.tri([x,y,z],v(i),v(i+1),ink,ENAMEL)
    }
  }
  if(m.buildingLod)return;
  const p=(u,v,z)=>[x+u*size,y+v*size,d+z];
  const tri=(u,v,w,color,z)=>m.tri(p(...u,z),p(...v,z),p(...w,z),color,ENAMEL);
  tri([-.597,.034],[.618,.034],[.411,.713],cream,.017);
  tri([-.395,.093],[.506,.093],[.364,.583],0xc83229,.025);
  capitals(m,"IAN'S",x,y-.237*size,d+.023,1.384*size,.276*size,white);
  capitals(m,'PIZZA BY THE SLICE',x,y-.563*size,d+.023,1.272*size,.087*size,white)
}
function slices(m,y,foot){
  const black=0x1e1c1c,x=9.22,l=.653,r=7.897;
  face(m,0,10.5,Math.min(foot,y-.53),4.095,russet,TERRACOTTA,.021);
  belt(m,0,10.5,y+.042,y+.187,.115,0x602a22,TERRACOTTA);
  face(m,l-.095,r+.095,y+.166,y+2.528,black,ENAMEL,.071);
  if(m.buildingLod<2){
    for(let i=0;i<3;i++){
      const u=l+(r-l)*(i+.5)/3;
      glazing(m,u-1.18,u+1.18,y+.253,y+2.438,.097,1,1,0xffece0,GLASS);
      if(!m.buildingLod)blade(m,u-1.204,.061,y+.193,y+2.471,.145,black,ENAMEL)
    }
    belt(m,l-.045,r+.049,y+.178,y+.243,.162,black,ENAMEL);
    belt(m,l-.054,r+.043,y+2.438,y+2.515,.165,black,ENAMEL);
    if(!m.buildingLod){
      belt(m,l,r,y+1.074,y+1.108,.124,0xb67b49,BRONZE,.083);
      capitals(m,"IAN'S",6.742,y+.811,.143,.609,.152,cream)
    }
  }
  shopDoor(m,'Ian’s Pizza','319',x,y,black);
  belt(m,.514,8.147,2.435,4.086,.248,0x201f1f,ENAMEL);
  medallion(m,7.229,3.257,.263,.805);
  if(!m.buildingLod){
    for(const u of [1.03,3.824,6.963])blade(m,u,.095,2.347,2.445,.218,iron,BRONZE);
    m.panel(x,y+2.759,.083,1.89,.412,black,ENAMEL);
    capitals(m,'PIZZA',x,y+2.762,.102,1.41,.232,cream)
  }
}
function dotty(m,y,len,foot){
  const x=11.72,l=12.835,r=len-.483;
  face(m,10.5,len,Math.min(foot,y-.674),4.095,brick,STREET_BRICK,.021);
  // Stop the green backing at the jambs. The cheaper door model is
  // shallower than the storefront and would disappear behind it.
  face(m,10.891,x-.61,y+.279,3.021,forest,ENAMEL,.067);
  face(m,x+.61,len-.286,y+.279,3.021,forest,ENAMEL,.067);
  face(m,x-.61,x+.61,y+2.45,3.021,forest,ENAMEL,.067);
  shopDoor(m,'Dotty Dumpling’s Dowry','317',x,y,0x603d2d,brass);
  const step=(r-l)/3;
  for(let i=0;i<3;i++){
    const a=l+step*i,b=a+step;
    glazing(m,a+.091,b-.091,y+.488,y+2.838,.085,5,5,0xfff6dc,IRON_SASH);
    if(m.buildingLod)continue;
    for(let j=1;j<5;j++){
      const u=a+.091+j*(step-.182)/5;
      face(m,u-.028,u+.028,y+.483,y+2.85,forest,ENAMEL,.117);
      const h=y+.488+j*.47;
      face(m,a+.063,b-.064,h-.033,h+.033,forest,ENAMEL,.127)
    }
    belt(m,a,b,y+1.791,y+1.98,.153,forest,ENAMEL,.079);
    belt(m,a,b,y+.305,y+.488,.162,sash,ENAMEL,.079)
  }
  for(let i=0;i<=3;i++)blade(m,l+i*step,.205,y+.244,2.883,.223,forest,ENAMEL);
  for(const a of [10.724,len-.153])blade(m,a,.328,y-.419,4.029,.149,brick,STREET_BRICK);
  belt(m,10.759,len-.142,2.503,2.751,.371,sash,ENAMEL);
  plate(m,10.723,len-.153,2.75,3.461,.321,"DOTTY DUMPLING'S DOWRY",0x302a24,gold,.325);
  if(m.buildingLod>1)return;
  belt(m,10.63,len,3.461,3.958,.143,0xb94a2b,TERRACOTTA);
  belt(m,10.63,len,3.951,4.126,.287,0xda682b,TERRACOTTA);
  for(const u of [11.51,14.468,17.405,20.375])lamp(m,u,3.759,.128)
}
// The low roof wraps around the taller, set-back apartment block.
// Return the upper block to the south party line without a seam in the cap.
function flats(m,b,w,lod){
  const depth=16.542,a=3.553,low=4.095,top=b[4];
  const {len}=facade(m,b,w,0),angle=Math.atan2(m.sin,m.cos);
  const contour=[a,-3.402,len,-3.402,len,-depth,a,-depth];
  m.flat([contour],top,0x8f8374,10,4.1);
  for(const i of [0,1,2,3]){
    const j=(i+1)%4;
    const [u,z]=contour.slice(i*2,i*2+2),[end,d]=contour.slice(j*2,j*2+2);
    const [x,y,Z]=m.point(u,0,z);
    m.at(x,y,Z,Math.atan2(d-z,end-u)+angle);
    const width=Math.hypot(end-u,d-z);
    face(m,0,width,low-.01,top,brick,STREET_BRICK);
    if(!lod)belt(m,0,width,top-.141,top,.126,0x9b8a74,CUT_STONE);
    if(lod<2){
      const n=i%2?3:5;
      for(let j=0;j<n;j++){
        const x=width*(j+.5)/n;
        face(m,x-1.033,x+1.033,5.568,7.739,0x513529,ENAMEL,.037);
        glazing(m,x-.962,x+.962,5.68,7.621,.052,2,2,0xe5d5bb);
        if(!lod)belt(m,x-1.108,x+1.108,5.55,5.695,.142,paint,CUT_STONE)
      }
    }
    facade(m,b,w,0)
  }
}
export function frances(m,b,w,lod){
  const first=m.tile.length;
  for(let i=1;i<b[6][0].length/2;i++){
    const {len,foot}=facade(m,b,w,i);
    face(m,0,len,foot,4.095,brick,STREET_BRICK);
    if(len<6||lod>1)continue;
    belt(m,0,len,3.965,4.095,.113,0x816f5d,TERRACOTTA);
    if(i===4||i===5)for(let j=2.63;j+1.23<len;j+=4.711)
      glazing(m,j-1,j+1,1.142,2.771,.044,3,2,0xb2ad9c)
  }
  m.at().flat(b[6],b[3]+4.095,0x796f65,10,4.255);
  flats(m,b,w,lod);
  const {foot,len,level}=facade(m,b,w,0);
  slices(m,level(9.22),foot);
  dotty(m,level(11.72),len,foot);
  belt(m,0,len,4.074,4.164,.188,0x854a32,TERRACOTTA);
  (m.street||=[]).push([first,m.tile.length])
}

// The main roof is much higher at the chamfered corner. Three awning
// panels meet there. Extend their outer hems to the angle bisectors.
function awning(m,l,r,y,{left=0,right=0,name=false,depth=1.026}={}){
  if(m.buildingLod>1)return;
  const high=y+.705,d=depth+.043,h=y-.187;
  const top=k=>[l+k*(r-l),high,.051];
  const hem=k=>[l-left+k*(r+right-l+left),y,d];
  const n=m.buildingLod?1:Math.max(5,Math.round((r-l+left+right)/.108)|1);
  for(let i=0;i<n;i++){
    const a=i/n,b=(i+1)/n;
    m.quad(hem(a),hem(b),top(b),top(a),n===1?0x887e71:i%2?cream:onyx,ENAMEL);
    if(n===1)continue;
    const x=hem(a)[0],z=hem(b)[0];
    if(name)face(m,x,z,h,y,i%2?cream:onyx,ENAMEL,d)
  }
  if(!name||n===1)face(m,l-left,r+right,h,y,onyx,ENAMEL,d);
  if(m.buildingLod)return;
  // A lining sits 14 mm behind the canvas. Avoid coplanar reversed faces
  // on renderers that draw both sides of a static architectural mesh.
  const lining=p=>[p[0],p[1]-.014,p[2]];
  m.quad(...[hem(1),hem(0),top(0),top(1)].map(lining),0x463f37,ENAMEL);
  for(const [s,join] of [[0,left],[1,right]]){
    if(join)continue;
    const a=hem(s),b=top(s),c=[b[0],y,.058];
    if(s)m.tri(a,c,b,onyx,ENAMEL);
    else m.tri(c,a,b,onyx,ENAMEL)
  }
  if(name){
    // Mount letters in the sloping face by rotating just these vertices.
    // This avoids a second sign that hangs vertically over the windows.
    const i=m.tile.length,c=(l+r)/2,width=Math.min(4.12,(r-l)*.795);
    m.panel(c,.581,.012,width,.494,0xab222b,ENAMEL);
    capitals(m,'THE NITTY GRITTY',c,.581,.029,width-.14,.229,cream);
    const a=(high-y)/Math.hypot(high-y,d-.051),b=Math.sqrt(1-a*a);
    const {x,y:base,z:origin,cos,sin}=m;
    const pitch=(m,end)=>{
      for(let j=3*i;j<3*end;j+=3){
        const h=m.pos[j+1]-base,z=(m.pos[j+2]-origin)*cos-(m.pos[j]-x)*sin;
        const delta=d-b*h+(a-1)*z;
        m.pos[j]-=sin*delta;m.pos[j+1]=base+y+a*h+b*z;m.pos[j+2]+=cos*delta;
        m.ns[j]=-sin*a;m.ns[j+1]=b;m.ns[j+2]=cos*a;
      }
    };
    if(m.editVertices)m.editVertices(i,'pitch',[x,base,origin,cos,sin,d,y,a,b],pitch);
    else pitch(m,m.tile.length)
  }else if(r-l>1.4)capitals(m,'BURGERS   BIRTHDAYS   BEER',(l+r)/2,(y+h)/2,d+.015,r-l-.113,.089,cream)
}
function panes(m,l,r,y,h,n,rows=1){
  const step=(r-l)/n;
  face(m,l,r,y,h,putty,ENAMEL,.048);
  if(m.buildingLod){
    glazing(m,l+.109,r-.109,y+.127,h-.127,.068,n,rows,0xb0b1af);
    return
  }
  for(let i=0;i<n;i++){
    const a=l+i*step+.119,b=l+(i+1)*step-.119;
    face(m,a-.043,b+.043,y+.084,h-.084,white,ENAMEL,.081);
    glazing(m,a,b,y+.128,h-.128,.094,rows,rows,0xdedcce,GLASS);
    if(rows>1){
      face(m,(a+b)/2-.021,(a+b)/2+.021,y+.124,h-.124,white,ENAMEL,.122);
      face(m,a,b,(y+h)/2-.021,(y+h)/2+.021,white,ENAMEL,.122)
    }
  }
  belt(m,l-.039,r+.039,y-.08,y+.008,.128,paint,ENAMEL,.018)
}
function corner(m,len){
  panes(m,0,len,.929,2.877,1);
  panes(m,0,len,4.815,6.424,1);
  const c=len/2;
  awning(m,0,len,2.885,{left:.451,right:.451});
  if(m.buildingLod)return;
  const edge=(i,r)=>[c-r*Math.cos(i*Math.PI/16),6.41+.75*r*Math.sin(i*Math.PI/16),.057];
  for(let i=0;i<16;i++){
    const outer=edge(i,1.132),next=edge(i+1,1.132),p=edge(i,1.003),q=edge(i+1,1.003);
    m.quad(outer,p,q,next,paint,ENAMEL);
    m.tri([c,6.41,.057],q,p,0x6c8790,ENAMEL)
  }
  capitals(m,'OPEN',c,1.795,.163,1.088,.213,0xff6347);
  for(const y of [1.563,2.028])m.panel(c,y,.147,1.212,.025,0xcd331f,MILK_GLASS)
}
function sidewalk(m,len){
  const west=len>13,end=west?12.794:len-3.058;
  const l=west?2.73:end-3.625;
  if(west){
    panes(m,0,2.231,.913,2.874,1);
    panes(m,0,9.414,4.733,6.562,5);
    awning(m,0,2.274,2.885,{left:.451})
  }else{
    panes(m,len-2.502,len,.913,2.874,1);
    panes(m,len-2.38,len,4.774,6.589,1);
    awning(m,len-2.642,len,2.885,{right:.451});
    panes(m,l-.13,end+.13,4.674,6.611,2)
  }
  if(!m.buildingLod){
    face(m,l,end,.428,1.35,oxblood,ENAMEL,.059);
    belt(m,l,end,.391,.491,.112,onyx,ENAMEL);
    for(let x=l;x<end;x+=1.132)blade(m,x,.047,.481,1.353,.078,0x431e1c,ENAMEL)
  }
  panes(m,l,end,1.377,2.876,west?5:2);
  awning(m,l-.102,end+.102,2.884,{name:true});
  const steps=west?3:1;
  for(let i=0;i<steps;i++)lamp(m,l+(i+.5)*(end-l)/steps,4.062,.046)
}
function johnson(m,len,y){
  const u=2.14;
  face(m,.038,len-.038,y-.17,2.976,onyx,ENAMEL,.021);
  for(const x of [.176,len-.138])blade(m,x,.251,y,3.413,.218,onyx,ENAMEL);
  for(const [l,r] of [[.326,u-.743],[u+.743,len-.279]]){
    face(m,l,r,y+.246,2.742,oxblood,ENAMEL,.059);
    glazing(m,l+.059,r-.059,y+.671,y+2.353,.071,1,3,0xdbc2a7)
  }
  shopDoor(m,'Nitty Gritty','223',u,y,0x70201e,brass);
  plate(m,.017,len-.03,2.937,3.471,.153,'THE NITTY GRITTY',oxblood,paint,.194);
  awning(m,.203,len-.235,2.308,{depth:.634});
  panes(m,.852,len-.765,4.343,6.761,1,2)
}
export function gritty(m,b,w,lod){
  const first=m.tile.length,top=b[4];
  grittyPatio(m,w,lod);
  m.at().flat(b[6],b[3]+top,0x847c73,10,4.25);
  for(let i=0;i<b[6][0].length/2;i++){
    const {len,level,foot}=facade(m,b,w,i),short=i<10;
    if(short&&lod){
      face(m,0,len,foot,top,0x625752,STREET_BRICK);
      continue
    }
    if(lod===2){
      face(m,0,len,foot,3.725,putty,SIDING);
      face(m,0,len,3.725,top,onyx,SIDING);
      if(i===10||i===12){
        const l=i===10?0:3.2,r=i===10?12.8:len;
        glazing(m,l,r,1.277,2.882,.08,Math.round((r-l)/2),1,0xa68974);
        glazing(m,l,i===10?9.414:r,4.781,6.52,.08,i===10?5:3,1,0xb9b9ab)
      }else if(i===14){
        entrance(m,'Nitty Gritty',2.14,level(2.14),0);
        face(m,0,len,.02,3.46,oxblood,ENAMEL,.037)
      }
      continue
    }
    const high=short?3.82:top;
    face(m,0,len,foot,.317,0x8f8774,CUT_STONE);
    face(m,0,len,.317,3.713,putty,SIDING);
    face(m,0,len,3.713,high,onyx,SIDING);
    if(short){
      face(m,0,len,high,top,0x57463b,STREET_BRICK);
      continue
    }
    if(!lod)belt(m,0,len,.292,.491,.043,onyx,ENAMEL);
    belt(m,0,len,3.635,3.781,.166,paint,ENAMEL);
    belt(m,-.044,len+.044,top-.168,top+.011,.312,putty,ENAMEL);
    if(!lod){
      for(let u=1.05;u<len;u+=2.795)m.box(u,top-.309,.125,.093,.277,.322,0x584f43,ENAMEL)
    }
    if(i===11)corner(m,len);
    if(i===10||i===12)sidewalk(m,len);
    if(i===14)johnson(m,len,level(2.14));
    if(i===16){
      panes(m,1.795,3.543,4.768,6.496,1,2);
      panes(m,4.63,6.378,4.768,6.496,1,2);
      plate(m,2.71,len,2.954,3.479,.157,'BURGERS   BEER',oxblood,paint,.188);
      panes(m,3.01,6.716,.723,2.534,2,2);
      awning(m,2.917,6.81,2.243,{depth:.614})
    }
  }
  (m.street||=[]).push([first,m.tile.length])
}
