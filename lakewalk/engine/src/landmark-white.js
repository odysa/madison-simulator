// Helen C. White Hall. The two low roof levels, cutaway court and
// seven-storey west wing use the perimeter and 2017 3DEP returns.
// See docs/college-visit.md for the sources and estimated details.
import {courtPoint,whiteAngle,whiteFloor,piers,stair} from './white-site.js';
import {elevations,plantRoom} from './district-kit.js';
import {face,blade,belt,shelf,glazing} from './landmark-corridor-kit.js';
import {CUT_STONE,COLUMN,GLASS,ENAMEL,STAIR,FAR_STRIP,capitals} from './landmark-surfaces.js';

const stone=0xe4d4b9,buff=0xd4c3a6,ash=0xb9af9d,pearl=0xefe5d1;
const trim=0x706b62,iron=0x443f37,silver=0xada99e,glass=[.834,.846,.827];
const shape=(...points)=>points.flatMap(([x,z])=>courtPoint(x,z));
const rect=(l,r,n,s)=>shape([l,n],[r,n],[r,s],[l,s]);
function local(m,x=0,z=0,a=0){
  const [X,Z]=courtPoint(x,z);
  m.at(X,whiteFloor,Z,whiteAngle+a)
}

// Dark window ribbons behind deep piers. The wall rests on a concrete
// base that is exposed along the sloping garage drive below Park Street.
function bank(m,len,b,t,rows,count,lod,lower=false,corner=.79){
  if(!count||len<3.68){
    face(m,0,len,b,t,buff,CUT_STONE);
    if(!lod&&len>1.22){
      for(let i=0;i<rows;i++){
        const y=b+(t-b)*i/rows;
        face(m,0,len,y+.063,y+.105,ash,0,.014)
      }
    }
    return
  }
  const step=(t-b)/rows;
  const w=lower?1.06:.91;
  const gap=(len-2*corner-(count-1)*w)/count;
  const cols=Math.max(2,Math.round(gap/1.249));
  const off=lod?0:.738;
  const bay=(left,right)=>blade(m,(left+right)*.5,right-left,b,t,0,stone,CUT_STONE,-off);
  bay(0,corner);
  bay(len-corner,len);
  for(let i=1;i<count;i++){
    const x=corner-w/2+(w+gap)*i;
    bay(x-w/2,x+w/2)
  }
  if(lod===2){
    for(let i=0;i<count;i++){
      const x=corner+gap/2+(gap+w)*i;
      m.panel(x,(b+t)/2,0,gap,t-b,stone,FAR_STRIP,cols,rows)
    }
    return
  }
  for(let k=0;k<rows;k++){
    const base=b+k*step;
    const lo=base+(k===0&&b===0?.186:.783);
    const hi=base+step-(k===rows-1?1.081:.691);
    for(let i=0;i<count;i++){
      const l=corner+(gap+w)*i,r=l+gap;
      belt(m,l,r,base,lo,0,stone,CUT_STONE,-off);
      belt(m,l,r,hi,base+step,0,k===rows-1?stone:buff,CUT_STONE,-off);
      glazing(m,l,r,lo,hi,-off,cols,1,glass);
      if(!lod){
        face(m,l,r,lo,lo+.139,iron,ENAMEL,-off+.027);
        face(m,l,r,hi-.126,hi,iron,ENAMEL,-off+.02);
        face(m,l,r,lo-.071,lo,ash,CUT_STONE,.042);
        shelf(m,l,r,lo,-.16,.043,pearl);
        if(!k&&lower)face(m,l,r,lo+2.14,lo+2.212,iron,ENAMEL,-off+.055)
      }
    }
  }
  if(!lod){
    face(m,0,len,t-.102,t+.011,silver,ENAMEL,.033);
    for(let i=1;i<count;i++){
      const x=corner-w/2+(w+gap)*i;
      for(let j=0;j<rows;j++){
        const y=b+j*step+.271;
        face(m,x-w*.499,x+w*.499,y,y+.538,buff,CUT_STONE,.024);
        face(m,x-w*.499,x+w*.499,y,y+.016,ash,0,.037)
      }
    }
  }
}
function complex(m,p,lod){
  // The eastern wing shares vertices 23 and 26 with the podium. Avoid
  // building either of the invisible common walls below its roof.
  const podium=p.slice(0,48).concat(p.slice(52)),wing=p.slice(46,54);
  const high=16.59,low=12.53,roof=0xa9a69d;
  const frame=(a,b,c=0)=>face(m,0,a,b,c,ash,CUT_STONE);
  elevations(m,podium,whiteFloor,(len,i)=>{
    if(i===3||i===4)return;
    if(i===24){
      bank(m,len,low,high,1,5,lod,true);
      return
    }
    const bays=({0:1,1:4,2:1,5:3,8:3,11:1,15:3,19:1,22:8})[i]||0;
    const basement=i===22||i===19||i===1;
    frame(len,-8.422,basement?-3.592:0);
    if(basement)bank(m,len,-3.592,0,1,bays,lod,false,1.05);
    bank(m,len,0,high,4,bays,lod,true,i===22?1.382:.724);
    if(lod<2&&len>4.3)belt(m,0,len,high-.043,high+.227,.058,pearl)
  });
  m.flat([podium],whiteFloor+high,roof,10,3.89);
  elevations(m,wing,whiteFloor,(len,i)=>{
    if(!i)return;
    frame(len,-8.422,-3.87);
    bank(m,len,-3.87,0,1,i===2?5:1,lod,true,1.383);
    bank(m,len,0,low,3,i===2?5:1,lod,true,1.058);
    if(!lod)belt(m,0,len,low-.049,low+.16,.069,pearl)
  });
  m.flat([wing],whiteFloor+low,0xbebbb1,10,3.73);
  // Three upper levels above the library. The masonry caps project in
  // front of the return bays on both ends of the long classroom wing.
  const west=p.slice(10,44).concat(courtPoint(-14.671,-33.006),
    courtPoint(-14.625,-29.418),courtPoint(-9.543,-29.416));
  elevations(m,west,whiteFloor,(len,i)=>{
    const n=({0:6,3:3,6:1,10:2,14:1,17:3})[i]||0;
    bank(m,len,high,28.033,3,n,lod,false,n===6?2.618:n===3?1.08:.882);
    face(m,0,len,28.033,28.47,stone,CUT_STONE);
    if(lod!==2)belt(m,0,len,28.37,28.512,.086,0xcac6b7,ENAMEL)
  });
  m.flat([west],whiteFloor+28.032,roof,10,3.316);
  // Return the inside edge of the parapet to the flat roof.
  if(lod<2)elevations(m,west,whiteFloor,len=>{
    shelf(m,0,len,28.512,-.231,.086,silver,true,ENAMEL);
    m.panel(len/2,28.271,-.23,len,.49,trim,ENAMEL)
  });
  plantRoom(m,rect(-33.47,-20.36,-20.909,20.537),whiteFloor+28,whiteFloor+33.607,lod,0xd9cbb3);
  for(const v of [-14.68,12.694])
    plantRoom(m,rect(-48.45,-41.08,v-1.62,v+1.62),whiteFloor+28.007,whiteFloor+30.935,lod,ash)
}

// Eight glazed leaves across the recessed ground-floor entrance.
// The frame and pull bars are on the same side of the plane the
// player actually approaches, including when the sun is behind it.
function lobby(m,lod){
  local(m);
  const leaf=1.19;
  face(m,-10.507,12.515,-1.08,.056,ash,CUT_STONE);
  for(const [a,b] of [[-10.507,-4.762],[4.762,12.52]]){
    glazing(m,a,b,.053,3.279,.071,Math.round((b-a)/1.321),1,glass);
    face(m,a,b,2.277,2.362,iron,ENAMEL,.109);
    for(const x of [a+.154,b-.157])blade(m,x,.314,.021,3.294,.303,stone)
  }
  if(lod){
    glazing(m,-4.762,4.762,.05,3.269,.268,8,1,glass);
    face(m,-4.762,4.762,.037,.248,trim,ENAMEL,.291);
  }else{
    for(let j=0;j<8;j++){
      const x=leaf*(j-3.5),l=x-leaf/2,r=x+leaf/2;
      const dir=j%2?-1:1,h=x+.33*dir;
      face(m,l,r,.022,2.297,iron,ENAMEL,.21);
      m.panel(x,1.225,.27,leaf-.148,1.977,[.769,.842,.873],GLASS);
      for(const q of [l+.04,r-.04])blade(m,q,.078,.029,2.296,.297,trim,ENAMEL,.187);
      face(m,l+.065,r-.065,.057,.232,silver,ENAMEL,.296);
      face(m,l+.064,r-.064,2.214,2.286,silver,ENAMEL,.293);
      face(m,l+.068,r-.068,1.015,1.085,ash,ENAMEL,.298);
      m.cyl(h,1.077,.402,.018,.339,silver,6);
      for(const y of [.92,1.229])m.tube([h,y,.28],[h,y,.407],.019,.019,silver,6,ENAMEL);
      if(j===5){
        m.panel(x,1.522,.282,.208,.203,0x27569a,ENAMEL);
        m.panel(x,1.546,.286,.092,.022,pearl,ENAMEL);
        m.panel(x,1.495,.286,.125,.011,pearl,ENAMEL)
      }
    }
    belt(m,-4.771,4.77,2.296,2.376,.321,trim,ENAMEL,.118);
    glazing(m,-4.772,4.77,2.375,3.31,.258,8,1,glass);
    belt(m,-4.796,4.796,.018,.063,.396,ash,ENAMEL,-.15);
    for(const x of [-4.897,4.894]){
      m.box(x,1,.354,.138,.179,.126,trim,ENAMEL);
      face(m,x-.047,x+.047,.953,1.047,0x325783,ENAMEL,.421)
    }
  }
  // Two projecting floor plates and a balustrade open to the court.
  const l=-10.46,r=12.472;
  m.box(.991,3.983,.204,r-l+.025,1.469,1.118,stone,CUT_STONE,3.32);
  m.box(.991,4.073,2.507,r-l+.035,.499,5.624,ash,CUT_STONE,3.112);
  m.box(.991,8.428,2.726,r-l,.544,5.471,buff,CUT_STONE,3.112);
  m.box(.991,8.964,5.281,r-l,1.337,.349,stone,CUT_STONE,3.39);
  m.box(.991,9.644,5.288,r-l,.062,.432,silver,ENAMEL);
  m.box(.991,16.173,1.098,r-l,.834,2.417,stone,CUT_STONE,3.273);
  m.box(.991,4.827,5.194,r-l,1.197,.277,buff,CUT_STONE,3.274);
  m.box(.991,5.443,5.194,r-l,.071,.339,ash,ENAMEL);
  for(const [a,b] of [[l,-4.776],[-4.776,4.764],[4.764,r]]){
    const span=b-a,u=(a+b)/2,n=Math.round(span/1.329);
    glazing(m,a,b,4.691,8.235,.078,n,1,glass);
    belt(m,a,b,8.116,9.784,.566,stone);
    glazing(m,a,b,9.784,12.63,.074,n,1,glass);
    belt(m,a,b,12.63,13.51,.842,buff);
    glazing(m,a,b,13.511,15.79,.074,n,1,glass);
    if(lod)continue;
    m.box(a+.215,12.542,.743,.475,7.324,1.766,stone,CUT_STONE,3.37);
    m.box(u,8.071,2.829,.399,.203,5.138,buff,CUT_STONE,3.18);
    for(const x of [u-span/4,u+span/4]){
      for(const [z,y] of [[3.151,8.147],[2.904,3.815]]){
        m.cyl(x,y,z,.139,.041,trim,8,.139,ENAMEL);
        m.cyl(x,y-.027,z,.101,.017,0xfff6dc,8)
      }
    }
  }
  if(!lod){
    capitals(m,'COLLEGE LIBRARY',0,3.514,.782,5.127,.318,iron);
    capitals(m,'HELEN C WHITE HALL',.405,4.832,5.347,6.124,.349,iron);
    for(let i=-5;i<=6;i++){
      if(Math.abs(i)>1)face(m,i*1.922-.011,i*1.922+.012,4.238,5.391,ash,0,5.343);
      face(m,i*1.922-.007,i*1.922+.009,8.31,9.591,ash,0,5.46)
    }
  }
  for(const x of piers){
    m.cyl(x,3.92,3.681,.385,8.482,stone,lod?8:18,.386,COLUMN,false);
    if(lod)continue;
    for(const [y,r,h] of [[.049,.42,.173],[3.72,.402,.041],[5.53,.399,.037],[8.027,.416,.046]])
      m.cyl(x,y,3.681,r,h,ash,12,r,CUT_STONE,false);
    for(const side of [-1,1]){
      // Cantilevered triangular gussets support the gallery above
      // without closing the walking line between the round columns.
      const a=x+.275*side,b=x+1.831*side,y=3.041;
      if(b>12.29)continue;
      const A=[a,y,3.228],B=[b,3.832,3.228],C=[b,3.832,4.146],D=[a,y,4.146];
      if(side===1)m.quad(A,B,C,D,ash,CUT_STONE);
      else m.quad(D,C,B,A,ash,CUT_STONE);
      for(const [q,v,s] of [[A,B,-1],[D,C,1]]){
        const upper=[a,3.835,q[2]];
        if(s===side)m.tri(q,v,upper,buff,CUT_STONE);
        else m.tri(v,q,upper,buff,CUT_STONE)
      }
    }
  }
}

function flights(m,lod){
  const {west,east,w,h,start,run,n}=stair;
  const top=start-run,mid=(west+east)*.5,l=west-w/2,r=east+w/2;
  local(m);
  m.box(mid,h-.192,top-1.083,r-l+.316,.384,2.243,buff,CUT_STONE,2.3);
  m.box(mid,h+.342,top-2.052,r-l+.314,.712,.147,stone,CUT_STONE);
  m.box(mid,h-1.319,top-1.637,.411,2.124,1.071,ash,CUT_STONE);
  // A concrete landing carries the upper flight west over the entrance
  // to the lower flight. Follow the slab all the way to the closed doors.
  const wide=r+10.62,center=r-wide*.5,inner=east-w*.5;
  m.box(center,2*h-.206,start+.796,wide,.412,1.673,buff,CUT_STONE,3.163);
  for(const [x,z,width] of [[center,start+1.598,wide],[(inner-10.51)*.5,start,inner+10.56]]){
    m.box(x,2*h+.253,z,width,.921,.161,stone,CUT_STONE,3.18);
    m.box(x,2*h+.997,z,width,.054,.071,trim,ENAMEL);
    if(!lod)for(const f of [-.401,0,.399])m.cyl(x+width*f,2*h+.838,z,.027,.368,trim,5)
  }
  for(const x of [l,r]){
    m.box(x,h+.291,top-.985,.174,.852,2.133,stone,CUT_STONE);
    m.box(x,h+.997,top-1.009,.053,.067,2.212,trim,ENAMEL);
    if(!lod)m.cyl(x,h+.842,top-1.251,.043,.391,iron,6)
  }
  m.box(r,2*h+.256,start+.798,.164,.938,1.664,stone,CUT_STONE);
  m.box(r,2*h+.987,start+.815,.048,.069,1.676,trim,ENAMEL);
  if(!lod){
    m.box(mid,h+.991,top-2.054,r-l,.063,.074,trim,ENAMEL);
    for(const s of [-.418,0,.418])m.cyl(mid+s*(r-l),h+.83,top-2.054,.023,.382,iron,6);
    local(m,-9.987,start+.796,-Math.PI/2-.0225);
    m.box(0,2*h+1.175,-.079,1.934,2.417,.378,trim,CUT_STONE,3.6);
    glazing(m,-.852,.852,2*h+.063,2*h+2.296,.12,2,1,glass);
    face(m,-.828,.828,2*h+.921,2*h+1.001,silver,ENAMEL,.165);
    capitals(m,'EXIT',0,2*h+2.514,.132,.621,.205,pearl)
  }
  for(let k=0;k<2;k++){
    local(m,k?east:west,k?top:start,k*Math.PI);
    const y=k*h,u=w*.5;
    if(!lod){
      for(let i=0;i<n;i++){
        const z=-i*run/n,b=y+h*i/n,t=b+h/n;
        const lower=i?b-.021:b-.145;
        face(m,-u,u,lower,t,ash,STAIR,z);
        shelf(m,-u,u,t,z-run/n,z+.023,buff,true,STAIR);
        face(m,-u,u,t-.024,t,trim,ENAMEL,z+.024)
      }
    }else{
      m.quad([-u,y,0],[u,y,0],[u,y+h,-run],[-u,y+h,-run],buff,STAIR)
    }
    m.quad([-u,y-.407,0],[-u,y+h-.407,-run],[u,y+h-.407,-run],[u,y-.407,0],ash,CUT_STONE);
    face(m,-u,u,y-.409,y,buff,CUT_STONE);
    for(const s of [-1,1]){
      const x=u*s,L=x-.079,R=x+.079;
      const foot=(u,t)=>[u,y+t,0],peak=(u,t)=>[u,y+h+t,-run];
      const a=-.429,b=.686;
      m.quad(foot(L,a),foot(L,b),peak(L,b),peak(L,a),buff,CUT_STONE);
      m.quad(foot(R,b),foot(R,a),peak(R,a),peak(R,b),stone,CUT_STONE);
      m.quad(foot(L,b),foot(R,b),peak(R,b),peak(L,b),pearl,CUT_STONE);
      face(m,L,R,y+a,y+b,stone,CUT_STONE);
      if(!lod){
        m.tube(foot(x,1.007),peak(x,1.007),.034,.034,trim,7,ENAMEL);
        for(let j=0;j<4;j++)m.cyl(x,y+.846+h*j/3,-run*j/3,.024,.342,iron,6)
      }
    }
  }
}
export function whiteHall(m,b,w,lod){
  complex(m,b[6][0],lod);
  if(lod===2){
    local(m);
    face(m,-10.508,12.563,-.73,.145,ash,CUT_STONE);
    m.panel(.995,8.351,.038,23.104,16.51,stone,FAR_STRIP,4,4);
    m.box(1,8.866,2.632,22.264,1.631,5.464,buff,CUT_STONE);
    return
  }
  lobby(m,lod);
  flights(m,lod)
}
