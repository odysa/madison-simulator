/**
 * A visiting cyclist's commuter on its kickstand beside a Terrace planter.
 * Original geometry. Dimensions in metres, +z toward the front wheel.
 */
import {Batch,plus,vec,unit,rgb} from './mesh.js';
import {TAU} from './geo.js';
export const parked={x:38.52,z:27.16,a:-Math.PI/2+.113};
export function parkBicycle(tiles,w){
  const {x,z,a}=parked;
  // Keep the wheels on the same level, to the side of the connecting
  // stairs. Each disc belongs to the steel frame or to a wheel.
  const y=w.floor(x,z),points=[-.712,-.35,0,.355,.704].map(u=>[x-u*Math.sin(a),z+u*Math.cos(a)]);
  if(points.some(([u,v])=>w.collide(u,v,.198)||Math.abs(w.floor(u,v)-y)>.008))return false;
  for(const [u,v] of points)w.circle(u,v,.182,'furniture');
  tiles.insert({kind:'touring',x,y,z,a},x,z);
  return true
}
const red=0xc62228,rim=0xc4c4c3,steel=0x898482,leather=0x8b4525,wall=0x916445;
const black=0x1e1c1b,dark=0x343334,white=0xf8eacb,brass=0xebbb65;
const frame=-2,polish=-3,matte=-6,h=.347;
const color=c=>c===rim||c===steel||c===brass?polish:c===red||c===white?frame:matte;
const add=(m,p,q,r,c,n=7,cap=false)=>m.tube(p,q,r,r,c,n,color(c),1,cap);
function band(m,x,y,z,r,w,c,n,k){
  const base=m.tile.length;m.ring(x,y,z,r,w,c,n,k,'zy');
  m.tile.fill(color(c),base)
}
function wire(m,p,q,r,s,w,c,n=7){
  let prev=p;
  for(let j=1;j<=n;j++){
    const t=j/n,u=1.-t;
    const a=p.map((x,i)=>x*u*u*u+3.*q[i]*t*u*u+3.*r[i]*t*t*u+s[i]*t*t*t);
    add(m,prev,a,w,c,4);prev=a
  }
}
// A curved fender and its rolled edges catch separate highlights.
function fender(m,z,front){
  const start=front?.926:.234,end=front?3.287:3.468,steps=front?21:25;
  const base=m.tile.length;
  for(let i=0;i<=steps;i++){
    const t=start+(end-start)*i/steps,C=Math.cos(t),S=Math.sin(t);
    for(let j=0;j<5;j++){
      const phi=(j-2)*.584,w=Math.cos(phi),v=Math.sin(phi),d=.344+.024*w;
      m.v([.028*v,h+d*S,z+d*C],[v,w*S,w*C],rgb(j===0||j===4?rim:0x585653),i/steps,j/4,polish);
      if(i&&j){const p=base+i*5+j;m.idx.push(p-6,p-5,p,p-6,p,p-1)}
    }
  }
  for(const side of [-1,1]){
    const a=front?2.928:2.815;
    add(m,[side*.054,h,z],[side*.024,h+.357*Math.sin(a),z+.357*Math.cos(a)],.0026,rim,4)
  }
}

function wheel(m,front,near){
  const z=front?.54:-.539;
  band(m,0,h,z,.326,.0206,black,near?52:20,near?8:4);
  band(m,0,h,z,.301,.0095,rim,near?48:20,near?6:3);
  const spokeCount=near?32:10;
  for(let i=0;i<spokeCount;i++){
    const t=TAU*i/spokeCount;
    const side=i%2===0?-1:1;
    const a=t+((i>>1)%2?.752:-.752);
    const p=[side*.036,h+.021*Math.sin(a),z+.021*Math.cos(a)];
    const q=[0,h+.301*Math.sin(t),z+.301*Math.cos(t)];
    add(m,p,q,near?.00112:.0018,rim,3)
  }
  add(m,[-.067,h,z],[.067,h,z],.018,steel,near?12:5,true);
  if(!near)return;
  for(const side of [-1,1]){
    band(m,side*.016,h,z,.315,.0045,wall,47,5);
    add(m,[side*.035,h,z],[side*.044,h,z],.025,rim,12,true);
    add(m,[side*.063,h,z],[side*.074,h,z],.009,rim,6,true)
  }
  const offset=front?.7:2.19;
  const a=[0,h+.197*Math.sin(offset),z+.197*Math.cos(offset)];
  add(m,a,plus(a,unit(vec([0,h,z],a)),.066),.008,0xe99a16,6,true);
  fender(m,z,front)
}
const hub=[0,.302,-.079],heel=[0,.809,-.204],down=[0,.707,.421],top=[0,.856,.383];
function drive(m,near){
  const y=hub[1],z=hub[2],legs=.171,theta=.634;
  add(m,[-.086,y,z],[.086,y,z],.023,steel,near?12:5,true);
  // Chain runs between the rear cog and the front chainring.
  band(m,-.057,y,z,.089,.007,steel,near?30:12,4);
  band(m,-.057,h,-.539,.043,.006,dark,near?18:10,4);
  for(const side of [-1,1]){
    const v=y+Math.sin(theta)*legs*side,u=z+Math.cos(theta)*legs*side;
    add(m,[-.057,y+side*.094,z],[-.057,h+side*.046,-.539],.0038,dark,4);
    add(m,[.079*side,y,z],[.086*side,v,u],.0136,dark,near?9:4,true);
    m.box(.129*side,v,u,.098,.019,.079,black,matte);
    if(!near)continue;
    m.box(.129*side,v,u+side*.041,.075,.009,.004,0xe79a22,frame);
    add(m,[.074*side,v,u],[.174*side,v,u],.011,rim,7,true);
    for(const d of [-.032,.032])add(m,[.087*side,v+.011,u+d],[.174*side,v+.011,u+d],.0039,steel,5)
  }
  for(let j=0;j<5;j++){
    const a=TAU*j/5;
    add(m,[-.057,y,z],[-.057,y+.091*Math.sin(a),z+.091*Math.cos(a)],.008,steel,5)
  }
  if(near){
    band(m,-.059,y,z,.076,.004,black,25,4);
    for(let j=0;j<6;j++)add(m,[-.041-j*.004,h,-.539],[-.044-j*.004,h,-.539],.064-.005*j,steel,16,true)
  }
}

function steelwork(m,near){
  const sides=near?12:6;
  add(m,hub,down,.021,red,sides);
  add(m,heel,hub,.018,red,sides);
  add(m,heel,top,.0168,red,sides);
  add(m,top,down,.024,red,sides,true);
  for(const side of [-1,1]){
    add(m,[side*.06,h,-.539],[side*.014,heel[1],heel[2]],.0105,red,sides);
    add(m,[side*.06,h,-.539],[side*.019,hub[1],hub[2]],.0115,red,sides);
    const arch=[side*.041,.699,.421];
    add(m,[side*.06,h,.54],arch,.013,red,sides);
    add(m,arch,down,.019,rim,sides);
    if(near){
      // Rear carrier, light, mudguard stays and a pair of brake calipers.
      const x=side*.071;
      add(m,[x,.741,-.742],[x,.741,-.342],.007,steel,7,true);
      add(m,[x,.741,-.342],[side*.017,.767,-.217],.005,steel,5);
      for(const z of [-.695,-.411])add(m,[x,.741,z],[side*.057,h,-.539],.005,steel,6);
      for(const z of [-.539,.54]){
        const k=z<0?.178:-.105;
        add(m,[side*.04,.598,z+k],[side*.033,.679,z+k],.007,steel,6);
        add(m,[side*.037,.668,z+k],[0,.686,z+k],.006,dark,6);
        m.box(side*.027,.598,z+k,.012,.032,.028,dark,matte)
      }
    }
  }
  // Seatpost with a stitched leather saddle.
  add(m,heel,[0,.944,-.238],.0145,rim,sides);
  m.oval(0,.943,-.246,.088,.031,.092,leather,sides,5,matte);
  m.oval(0,.946,-.165,.041,.019,.091,leather,sides,5,matte);
  const kick=[-.29,.0396,-.247];
  add(m,[-.048,hub[1],-.146],kick,.0095,steel,6);
  m.box(...kick,.028,.016,.041,dark,matte);
  if(!near)return;
  for(let i=0;i<5;i++){
    const z=-.737+i*.098;
    add(m,[-.071,.741,z],[.071,.741,z],.005,steel,6)
  }
  for(const x of [-.034,.034]){
    add(m,[x,.741,-.742],[x,.741,-.342],.005,black,5);
    add(m,[x,.914,-.294],[x,.914,-.152],.0044,steel,5);
    add(m,[x,.914,-.227],[0,.921,-.23],.007,dark,5)
  }
  m.box(0,.722,-.739,.083,.043,.029,dark,matte);
  m.box(0,.722,-.755,.069,.031,.011,0xc3181c,frame);
  const stripe=(p,q,t,w,r,c)=>add(m,plus(p,vec(p,q),t),plus(p,vec(p,q),t+w),r,c,12);
  for(const t of [.145,.771]){
    stripe(hub,down,t,.044,.0217,white);stripe(hub,down,t+.052,.007,.022,brass);
    stripe(heel,top,t,.018,.0173,white)
  }
  stripe(heel,hub,0,.036,.021,rim);stripe(top,down,.23,.163,.0246,brass)
}

function controls(m,near){
  const n=near?10:5;
  add(m,top,[0,1.044,.328],.018,rim,n);
  add(m,[0,1.044,.328],[0,1.071,.409],.018,rim,n);
  add(m,[-.121,1.071,.409],[.121,1.071,.409],.014,rim,n,true);
  for(const s of [-1,1]){
    const bend=[s*.173,1.124,.39],a=[s*.234,1.129,.335],b=[s*.297,1.132,.218];
    add(m,[s*.119,1.071,.409],bend,.014,rim,n);
    add(m,bend,a,.014,rim,n);
    add(m,a,b,.022,leather,n,true);
    if(!near)continue;
    add(m,[s*.219,1.128,.351],[s*.272,1.112,.348],.007,rim,6);
    add(m,[s*.272,1.112,.348],[s*.332,1.113,.262],.006,rim,6);
    add(m,a,plus(a,vec(a,b),.074),.023,steel,8);
    add(m,b,plus(b,vec(b,a),.053),.023,rim,8);
    for(let i=1;i<9;i++){
      const p=plus(a,vec(a,b),i*.101);
      add(m,p,plus(p,vec(a,b),.014),.0224,0x5c3528,8)
    }
    wire(m,[s*.237,1.111,.348],[s*.208,1.046,.635],[s*.072,.899,.567],[0,.691,.435],.0034,black)
  }
  if(near){
    m.oval(-.121,1.099,.402,.032,.023,.032,brass,12,5,polish);
    add(m,[0,1.056,.424],[0,1.068,.494],.038,dark,n,true);
    add(m,[0,1.068,.494],[0,1.069,.498],.034,rim,n,true);
    add(m,[0,1.069,.498],[0,1.069,.5],.026,white,n,true)
  }
}
const commuterModels=[];
function make(near){
  const b=new Batch();
  wheel(b,false,near);wheel(b,true,near);
  drive(b,near);steelwork(b,near);controls(b,near);
  // Lean around the tire contacts. Both wheels remain on the paving.
  const k=.103,c=Math.cos(k),s=Math.sin(k);
  for(const array of [b.pos,b.ns])for(let i=0;i<array.length;i+=3){
    const x=array[i],y=array[i+1];
    array[i]=c*x-s*y;array[i+1]=s*x+c*y
  }
  return b
}
export function tourer(m,level){
  if(level>1)return;
  const b=commuterModels[level]??=make(level===0);
  const offset=m.tile.length;
  for(let j=0;j<b.tile.length;j++){
    const pos=b.pos.slice(j*3,j*3+3),normal=b.ns.slice(j*3,j*3+3),tint=b.col.slice(j*3,j*3+3);
    m.v(pos,normal,tint,b.uv[j*2],b.uv[j*2+1],b.tile[j])
  }
  for(const i of b.idx)m.idx.push(offset+i)
}

