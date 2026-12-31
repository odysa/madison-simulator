import * as T from 'three';
import {courtFurniture} from './white-site.js';
import {Batch,shade,rgb} from './mesh.js';
import {PI, TAU, RAD, bbox, clamp, closest, dist, Grid, inPolygon, random} from './geo.js';
import {lamp as mallLamp,planter as mallPlanter,furnishMall,shelter} from './mall-furniture.js';
import {car} from './life-motor.js';
import {finish} from './life-enamel.js';
import {ensign} from './flag.js';
import {StreetShadows} from './life-shadows.js';
import {tourer,parkBicycle} from './commuter.js';
import {completeSignals,crossing,setSignalClock} from './signals.js';

// Local +z is forward. The moving bikes share their geometry with the ones
// parked in racks. A rider rig assigns the rotating wheels and pedals to bones.
const black=0x212528, iron=0x314038, steel=0xa6adb0, cream=0xfff5d9;
const paint=[0xc4312b,0x174650,0xe5a348,0x333540,0x498478,0x859496,0x536889];
function rail(m,a,b,r,c=iron,n=5){m.tube(a,b,r,r,c,n,c===steel?-3:0)}
export function bicycle(m,color,detail,part=null){
  const close=detail===0,n=close?(part?10:8):4;
  const metal=part?-9:-3,frame=part?-12:-2,rubber=part?-10:-6;
  const tube=(m,a,b,r,c,k)=>m.tube(a,b,r,r,c,k,c===color?frame:c===steel?metal:rubber);
  const tire=(x,y,z,r,width,color,n,k,id)=>{
    const from=m.tile.length;
    m.ring(x,y,z,r,width,color,n,k,'zy');
    m.tile.fill(id,from)
  };
  const rear=[0,.343,-.524],front=[0,.343,.524],bracket=[0,.308,-.077];
  const post=[0,.81,-.19],stem=[0,.82,.395];
  for(const j of [-1,1]){
    const z=j*.524;
    if(part)part(j===-1?'rear':'front');
    const Y=part?0:.343,Z=part?0:z;
    tire(0,Y,Z,.324,.022,0x222325,close?(part?48:30):14,close&&part?8:4,rubber);
    if(close){
      tire(0,Y,Z,.302,.009,steel,part?42:24,4,metal);
      const spokes=part?20:14;
      for(let i=0;i<spokes;i++){
        const a=i*TAU/spokes;
        tube(m,[(i%2-.5)*.084,Y,Z],[0,Y+.3*Math.sin(a),Z+.3*Math.cos(a)],.00166,steel,3)
      }
      m.tube([-.05,Y,Z],[.05,Y,Z],.024,.024,steel,8,metal,0,true);
      if(part){
        tire(-.042,Y,Z,.072,.009,0x8c8985,15,3,metal);
        for(let i=0;i<5;i++){
          const a=i*TAU/5;
          tube(m,[-.042,Y,Z],[-.042,Y+.072*Math.sin(a),Z+.072*Math.cos(a)],.007,steel,3)
        }
        m.tube([0,Y+.215,Z],[-.002,Y+.245,Z],.01,.01,0xd59a3e,5,-12,0,true)
      }
    }
    if(part)part('base')
  }
  tube(m,rear,post,.013,color,n);tube(m,rear,bracket,.013,color,n);
  tube(m,bracket,post,.022,color,n);tube(m,post,stem,.018,color,n);
  tube(m,bracket,[0,.684,.432],.025,color,n);tube(m,[0,.66,.432],stem,.026,color,n);
  if(part)part('steer');
  for(const side of [-1,1])tube(m,[side*.038,front[1],front[2]],[side*.028,.703,.428],.014,color,n);
  if(part)part('base');
  tube(m,post,[0,.935,-.217],.016,steel,n);
  m.oval(0,.944,-.201,.082,.027,.108,black,close?10:6,4,rubber);
  if(close)m.oval(0,.941,-.119,.037,.021,.084,black,8,3,rubber);
  if(part)part('steer');
  tube(m,stem,[0,1.017,.35],.018,black,n);
  tube(m,[0,1.017,.35],[0,1.065,.467],.019,black,n);
  tube(m,[-.203,1.065,.467],[.203,1.065,.467],.014,steel,n);
  for(const side of [-1,1])tube(m,[side*.178,1.065,.467],[side*.303,1.064,.424],.021,black,n);
  if(close){
    if(part)part('base');
    tube(m,[0,.413,-.08],[0,.594,-.12],.037,cream,7);
    tube(m,[0,.595,-.12],[0,.627,-.126],.027,black,6);
    m.box(0,.862,-.229,.067,.044,.041,black,rubber);
    m.box(0,.862,-.252,.058,.031,.012,0xcd3027,frame);
    if(part){
      // Polished headset races, seat clamp and bottle cage.
      for(const y of [.681,.818])tube(m,[0,y,.431-.272*(y-.681)],[0,y+.012,.427-.272*(y-.681)],.028,steel,8);
      tube(m,[0,.811,-.19],[0,.839,-.197],.024,steel,8);
      for(const side of [-1,1]){
        const p=[.038*side,.445,-.086];
        tube(m,[0,.421,-.119],p,.004,black,4);
        tube(m,p,[.038*side,.552,-.092],.004,black,4)
      }
      part('steer');
      m.box(0,1.061,.45,.057,.047,.04,0x414246,metal);
      m.box(0,1.061,.473,.046,.041,.013,0xffedc2,frame)
    }
    for(const side of [-1,1]){
      tube(m,[side*.184,1.062,.469],[side*.246,1.037,.522],.009,steel,4);
      tube(m,[side*.246,1.037,.522],[side*.291,1.033,.508],.008,steel,4)
    }
    for(const side of [-1,1]){
      const a=[side*.163,1.051,.468],b=[side*.158,.936,.54],c=[side*.13,.858,.537];
      tube(m,a,b,.005,black,3);tube(m,b,c,.005,black,3);
      tube(m,c,[0,.753,.431],.005,black,3)
    }
    if(part)part('base');
    tire(.065,bracket[1],bracket[2],.079,.011,black,14,3,metal);
    for(const j of [-1,1])tube(m,[.065,.308+j*.079,-.077],[.043,.343+j*.043,-.524],.005,black,3)
  }
  if(part)part('pedal');
  const cy=part?0:.308,cz=part?0:-.077;
  for(const j of [-1,1]){
    tube(m,[j*.068,cy,cz],[j*.083,cy,cz+j*.165],.014,black,n);
    if(part)tube(m,[j*.079,cy,cz+j*.165],[j*.146,cy,cz+j*.165],.009,steel,5);
    else m.box(j*.138,cy,cz+j*.165,.104,.023,.071,black)
  }
  if(part)part('base')
}

// Two curved faces keep the lettering correct from either direction.
function banner(m,side){
  const near=.135*side,far=.983*side,bottom=2.46,top=4.12;
  for(const y of [top+.024,bottom-.024]){
    rail(m,[0,y,0],[far*1.06,y,0],.023);
    m.cyl(0,y,0,.097,.09,black,8)
  }
  const count=6;
  const point=(u,h,s)=>[Math.min(near,far)+u*Math.abs(far-near),h,.058*Math.sin(PI*u)+s*.008];
  for(let i=0;i<count;i++){
    const u=i/count,v=(i+1)/count;
    m.quad(point(u,bottom,1),point(v,bottom,1),point(v,top,1),point(u,top,1),
      0xffffff,20,1/count,1,u);
    m.quad(point(v,bottom,-1),point(u,bottom,-1),point(u,top,-1),point(v,top,-1),
      0xffffff,20,1/count,1,1-v);
  }
}
function lantern(m,level,side){
  const close=level===0,n=close?15:7;
  m.cyl(0,2.13,0,.083,4.61,iron,n,.052);
  if(level<2){
    m.cyl(0,.364,0,.169,1.08,iron,n,.127);
    for(const [y,r,h,R] of [[.11,.206,.133,.206],[.19,.21,.068,.162],[.92,.14,.101,.139],
      [1.03,.14,.144,.074],[4.287,.069,.116,.147],[4.37,.159,.075,.155]]){
      m.cyl(0,y,0,r,h,iron,n,R,0,false)
    }
  }
  m.cyl(0,4.639,0,.138,.475,0xc8c5b6,8,.247,-11);
  m.cyl(0,4.95,0,.309,.162,iron,8,.036);
  if(level<2){
    m.cyl(0,4.88,0,.263,.058,iron,8);
    m.oval(0,5.074,0,.055,.087,.055,iron,6,3);
    for(let i=0;i<8;i+=2){
      const u=Math.cos(i*TAU/8),v=Math.sin(i*TAU/8);
      rail(m,[.144*u,4.394,.144*v],[.25*u,4.89,.25*v],.015,iron,4)
    }
  }
  if(close){
    m.cyl(0,4.854,0,.256,.017,0x87745a,8,.258,-3,false);
    m.cyl(0,4.411,0,.157,.023,0x87745a,8,.158,-3,false);
    m.cyl(0,.224,0,.162,.028,0x475449,14,.153);
    m.cyl(0,.969,0,.139,.024,0x455146,14,.141);
    for(let j=0;j<10;j++){
      const c=Math.cos(j*TAU/10),s=Math.sin(j*TAU/10);
      rail(m,[c*.165,.235,s*.165],[c*.127,.873,s*.127],.008,0x405045,3)
    }
  }
  if(side)banner(m,side)
}

// Grain follows the full length of each slat and wraps around its perimeter.
// Offsets and tint come from the prop seed so streaming never moves a knot.
function board(m,y,z,w,h,d,r,fine){
  const tint=shade(0xb88252,.88+.24*r()),u=r()*24;
  let v=r()*24;
  const b=y-h/2,t=y+h/2,n=z-d/2,f=z+d/2,k=.006;
  const profile=fine?[[b,f-k],[b+k,f],[t-k,f],[t,f-k],[t,n+k],[t-k,n],[b+k,n],[b,n+k]]:
    [[b,f],[t,f],[t,n],[b,n]];
  for(let i=0;i<profile.length;i++){
    const [a,c]=profile[i],[A,C]=profile[(i+1)%profile.length];
    const length=Math.hypot(A-a,C-c);
    m.quad([-w/2,a,c],[w/2,a,c],[w/2,A,C],[-w/2,A,C],tint,12,w,length,u,v);
    v+=length
  }
  for(const side of [-1,1]){
    const start=m.tile.length,cap=shade(tint,.84);
    for(let i=0;i<profile.length;i++){
      const [Y,Z]=profile[i];
      m.v([side*w/2,Y,Z],[side,0,0],cap,Z-z,Y-y,-13);
      if(i>1)m.idx.push(start,start+i-(side===1?0:1),start+i-(side===1?1:0))
    }
  }
}

function bench(m,level,seed){
  const fine=level===0,r=random(seed);
  for(const x of [-.704,.704]){
    for(const f of [-1,1])rail(m,[x,-.165,f*.217],[x,.43,f*.191],.034,iron);
    rail(m,[x,.39,-.235],[x,.39,.25],.041);
    rail(m,[x,.292,-.183],[x,.954,-.347],.032);
    if(fine){
      rail(m,[x,.319,.202],[x,.661,.205],.024);
      rail(m,[x,.668,.205],[x,.668,-.272],.024);
      m.oval(x,.662,.205,.025,.025,.025,iron,6,3);
      for(const i of [0,2,4]){
        m.tube([x,.565+i*.0944,-.201-i*.0246],[x,.565+i*.0944,-.19-i*.0246],.009,.009,0x676457,5,-3,0,true)
      }
      rail(m,[x,.669,-.079],[x,.389,-.019],.011)
    }
  }
  for(let i=0;i<5;i++){
    board(m,.462,.249-(i+.5)*.1,1.898,.058,.091,r,fine);
    board(m,.518+(i+.5)*.0944,-.222-i*.0246,1.898,.0874,.054,r,fine)
  }
  if(fine)rail(m,[-.72,.213,0],[.72,.213,0],.022)
}
function picnic(m,lod,seed){
  const fine=lod===0,r=random(seed),n=fine?7:4;
  for(const x of [-.62,.62]){
    for(const s of [-1,1])rail(m,[x,-.12,s*.66],[x,.72,s*.212],.063,iron,n);
    m.tube([x,.375,-.79],[x,.375,.79],.04,.04,iron,n,0,0,fine);
    if(lod<2)m.box(x,.716,0,.085,.054,.723,iron)
  }
  if(lod===2){
    board(m,.777,0,1.92,.068,.789,r,false);
    for(const s of [-1,1])board(m,.446,s*.683,1.92,.066,.284,r,false);
    return
  }
  function plank(y,z,h,d){
    board(m,y,z,1.92,h,d,r,fine);
    if(fine)for(const x of [-.62,.62]){
      // Flush carriage bolts above the two steel trestles.
      const start=m.tile.length,cap=shade(0x9e9b91,1),top=y+h/2;
      m.v([x,top+.004,z],[0,1,0],cap,.5,.5,-3);
      for(let i=0;i<6;i++){
        const a=i*TAU/6,u=Math.cos(a),v=Math.sin(a);
        m.v([x+.012*u,top+.0007,z+.012*v],[u*.28,.96,v*.28],cap,.5+.5*u,.5+.5*v,-3);
        m.idx.push(start,start+1+(i+1)%6,start+1+i)
      }
    }
  }
  for(let i=-2;i<=2;i++)plank(.777,i*.159,.068,.153);
  for(const s of [-1,1])for(const offset of [-.073,.073])plank(.446,s*.683+offset,.066,.138)
}
function basket(m,level){
  // Spun steel rim, dark liner and recessed mouth. Keep the same opening
  // at the next LOD so approaching the bin never reveals a floating cap.
  const n=level?10:18;
  const pt=(i,r,h)=>[r*Math.sin(i*TAU/n),h,r*Math.cos(i*TAU/n)];
  const profile=level?[[.275,-.07],[.313,.96],[.34,1.014],[.303,1.07],[.184,1.07],[.184,.79]]:
    [[.275,-.07],[.293,.116],[.309,.131],[.31,.161],[.283,.17],[.311,.932],
     [.336,.94],[.341,.979],[.335,1.01],[.302,1.063],[.289,1.072],[.194,1.072],
     [.18,1.061],[.18,1.024],[.191,1.012],[.213,.69]];
  const finish=[0x29312e,iron,0x475951,iron,0x202825,0x405149,0x32473e,0x465951,
    0x34473f,0x4b5a4b,0x43574e,0x536458,0x26312b,0x151c19,0x101411];
  for(let i=0;i<n;i++){
    for(let j=1;j<profile.length;j++){
      const a=profile[j-1],b=profile[j],color=level?(j===5?0x181e1c:iron):finish[j-1];
      // Smooth around the circumference, keeping profile creases sharp.
      const dy=b[1]-a[1],dr=b[0]-a[0],len=Math.hypot(dy,dr);
      const start=m.tile.length;
      for(const k of [i,i+1]){
        const normal=pt(k,dy/len,-dr/len);
        m.v(pt(k,...a),normal,rgb(color),k/n,a[1],0);
        m.v(pt(k,...b),normal,rgb(color),k/n,b[1],0)
      }
      m.idx.push(start,start+2,start+3,start,start+3,start+1)
    }
    const end=profile.at(-1);
    m.tri([0,end[1],0],pt(i,...end),pt(i+1,...end),0x090d0c);
    if(level)continue;
    const slat=(d,r,y)=>pt(i+d,r,y);
    // Rolled vertical ribs sit against the can, under the retaining rings.
    for(const [l,r,a,b] of [[-.22,-.15,0,.016],[-.15,.15,.016,.016],[.15,.22,.016,0]]){
      m.quad(slat(l,.281+a,.147),slat(r,.281+b,.147),slat(r,.312+b,.959),
        slat(l,.312+a,.959),0x45534a)
    }
    if(i%3===0)m.tube(pt(i,.335,.96),pt(i,.347,.96),.012,.009,0x918e7d,5,-3,0,true)
  }
}
function rack(m,o,lod,world){
  const {x,z,a,seed,rental}=o,r=random(seed);
  o.wheels=[];
  const n=rental?4:3,count=rental?3:r()>.42?2:1;
  for(let j=0;j<n;j++){
    const u=(j-(n-1)/2)*.813;
    if(rental)m.box(u,.431,.338,.155,.951,.16,0x40484b);
    else{
      const h=.721,w=.344,b=.109;
      for(const s of [-1,1]){
        rail(m,[u,-.128,w*s],[u,h-b,w*s],.024,steel);
        const steps=lod?1:4;
        const arc=k=>[u,h-b+b*Math.sin(k*PI/(2*steps)),s*(w-b+b*Math.cos(k*PI/(2*steps)))];
        for(let k=0;k<steps;k++)m.tube(arc(k),arc(k+1),.024,.024,steel,6,-3);
        if(!lod){
          const y=world.altitude(x+u*Math.cos(a)-w*s*Math.sin(a),z+u*Math.sin(a)+w*s*Math.cos(a))-o.y;
          m.cyl(u,y+.011,w*s,.059,.022,0x848b90,8,.059,-3)
        }
      }
      rail(m,[u,h,-w+b],[u,h,w-b],.024,steel)
    }
  }
  for(let j=0;j<count;j++){
    let v=(j*2%n-(n-1)/2)*.813+.113,f=(r()-.5)*.26;
    if(rental)v=(j-1.5)*.813+.094;
    const X=x+v*Math.cos(a)-f*Math.sin(a),Z=z+v*Math.sin(a)+f*Math.cos(a);
    const heading=a+(r()-.5)*.095+(r()>.58&&!rental?PI:0);
    const dx=-Math.sin(heading),dz=Math.cos(heading);
    if(!lod)for(const s of [-1,1])o.wheels.push({x:X+s*.524*dx,z:Z+s*.524*dz,a:heading});
    const rear=world.altitude(X-.524*dx,Z-.524*dz),front=world.altitude(X+.524*dx,Z+.524*dz);
    const begin=m.pos.length,grade=(front-rear)/1.048;
    m.at(X,(front+rear)*.5,Z,heading);
    bicycle(m,rental?0xca2433:paint[Math.floor(r()*paint.length)],lod);
    for(let i=begin;i<m.pos.length;i+=3)m.pos[i+1]+=grade*((m.pos[i]-X)*dx+(m.pos[i+2]-Z)*dz)
  }
}
function stopSign(m,level){
  m.cyl(0,1.27,-.044,.031,2.727,0x899089,5,.031,-3);
  for(const [r,z,c] of [[.388,0,0xf4ece2],[.359,.008,0xcc1925]]){
    const pt=i=>[r*Math.cos((i+.5)*PI/4),2.31+r*Math.sin((i+.5)*PI/4),z];
    for(let i=0;i<8;i++)m.tri([0,2.31,z],pt(i),pt(i+1),c)
  }
  if(level===0){
    const letters=[[[1,1.74],[.8,2],[.19,2],[0,1.8],[0,1.32],[1,.78],[1,.22],[.81,0],[.18,0],[0,.22]],
      [[0,2],[1,2],[.5,2],[.5,0]],[[.22,0],[.78,0],[1,.26],[1,1.74],[.78,2],[.22,2],[0,1.74],[0,.26],[.22,0]],
      [[0,0],[0,2],[.76,2],[1,1.75],[1,1.21],[.76,.95],[0,.95]]];
    letters.forEach((points,j)=>{
      let prev;
      for(const [x,y] of points){
        const pt=[-.229+j*.122+.088*x,2.227+y*.084,.021];
        if(prev)rail(m,prev,pt,.012,0xfff8e8,5);
        prev=pt
      }
    })
  }
}
function bus(m){
  m.cyl(0,1.33,0,.039,2.925,0x69757d,6,.039,-3);
  m.box(0,2.458,0,.491,.652,.042,0xf1ecdc);
  m.box(0,2.536,.025,.416,.388,.022,0x1f4267);
  m.box(0,2.573,.039,.286,.135,.015,0xeff2e9);
  for(const s of [-1,1])m.box(s*.106,2.427,.039,.045,.048,.014,0xfff2d6)
}
function pole(m,lod){
  const n=[14,9,6][lod];
  m.cyl(0,6.65,0,.093,13.77,0xbfc2bf,n,.051,-3);
  m.oval(0,13.586,0,.095,.095,.095,0xdab76c,lod?6:10,lod?3:5,-3);
  ensign(m,0,13.23,0,3.16,1.66,lod,-3);
  if(lod===2)return;
  m.cyl(0,.038,0,.221,.141,0x818480,n,.174,-3);
  m.cyl(0,.156,0,.158,.097,0x9ca09e,n,.105,-3);
  if(lod===0){
    m.cyl(0,13.418,0,.078,.13,0x87847b,10,.075,-3);
    m.box(0,1.27,.106,.044,.22,.045,0x868a87,-3);
    for(const j of [-1,1]){
      m.tube([j*.024,1.3,.124],[j*.02,13.43,.07],.006,.006,0xcac3b0,4);
      m.box(0,1.27+j*.117,.132,.057,.034,.062,0xb7bbb4,-3)
    }
  }
}
// Fit a few parked cars to the long, straight sides of mapped surface lots.
// Reject footprints that touch walks, drive aisles, buildings or uneven ground.
function lots(w,tiles){
  const rng=random(2189);
  for(const [type,poly] of w.areas){
    if(type!==2)continue;
    const p=poly[0],[x,z,X,Z]=bbox(p);
    if(x< -2050||X>185||z< -350||Z>930||X-x<10||Z-z<8)continue;
    const edges=[];
    for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
      const u=p[i]-p[j],v=p[i+1]-p[j+1],d=Math.hypot(u,v);
      if(d>11)edges.push({x:p[j],z:p[j+1],u:u/d,v:v/d,d})
    }
    let remaining=2+Math.floor(rng()*3);
    for(const e of edges.sort((a,b)=>b.d-a.d).slice(0,3)){
      if(remaining<=0)break;
      const {u,v}=e,edge=e.d*(.17+.5*rng());
      const sign=inPolygon(poly,e.x+u*edge-v,e.z+v*edge+u)?1:-1;
      spots:for(let n=0;n<9&&remaining>0;n++){
        const t=edge+(n%2?-1:1)*Math.ceil(n*.5)*3.31;
        if(t<1.71||t>e.d-1.71)continue;
        const x=e.x+u*t-v*sign*3.17,z=e.z+v*t+u*sign*3.17;
        const y=w.altitude(x,z),sx=w.altitude(x+.5,z)-w.altitude(x-.5,z);
        const sz=w.altitude(x,z+.5)-w.altitude(x,z-.5);
        if(Math.abs(sx)+Math.abs(sz)>.064||w.collide(x,z,1.18))continue;
        for(const a of [-1,1])for(const b of [-2.31,2.31]){
          const dx=a*u-b*v,dz=a*v+b*u;
          if(!inPolygon(poly,x+dx,z+dz)||Math.abs(w.altitude(x+dx,z+dz)-y-sx*dx-sz*dz)>.069)continue spots
        }
        for(const d of [-1.31,0,1.31]){
          const a=x-v*d,b=z+u*d;
          if(w.collide(a,b,1.14))continue spots;
          for(const [,width,,,p] of w.street.get(a,b))if(closest(p,a,b).dist<1.16+width*.5)continue spots
        }
        const a=Math.atan2(v,u)+(rng()>.68?PI:0)+(rng()-.5)*.036;
        tiles.insert({x,y,z,a,sx,sz,kind:'car',seed:Math.floor(rng()*3072)},x,z);
        for(const d of [-1.31,0,1.31])w.circle(x-v*d,z+u*d,.929,'furniture');
        remaining--
      }
    }
  }
}
function renderProps(group,surface,lod,world){
  const m=new Batch();
  let glass;
  for(const o of group){
    m.at(o.x,o.y,o.z,o.a);
    switch(o.kind){
      case 'mall-pot': mallPlanter(m,o,lod); break;
      case 'mall-light': mallLamp(m,lod); break;
      case 'bus_shelter': glass=shelter(m,o,lod,world); break;
      case 'touring': tourer(m,lod); break;
      case 'street_lamp': lantern(m,lod,o.side); break;
      case 'traffic_signals': crossing(m,o,lod); break;
      case 'stop': stopSign(m,lod); break;
      case 'bus_stop': bus(m); break;
      case 'flagpole': pole(m,lod); break;
      case 'car': if(lod<2)car(m,o,lod); break;
      case 'bench': if(lod<2)bench(m,lod,o.seed);break;
      case 'waste_basket': if(lod<2)basket(m,lod);break;
      case 'bicycle_parking': case 'bicycle_rental':
        if(lod<2)rack(m,o,lod,world);break;
      case 'picnic_table': picnic(m,lod,o.seed);break
    }
  }
  if(!m.idx.length)return null;
  const obj=m.mesh(surface,lod<2);
  if(glass){
    obj.add(glass);
    obj.geometry.addEventListener('dispose',()=>{
      glass.geometry.dispose();
      glass.material.dispose()
    })
  }
  obj.name='Campus furnishings';return obj
}

function nearest(world,x,z,traffic){
  let best,score=Infinity;
  for(const [code,width,,,p] of world.street.get(x,z)){
    if(code===5||code===7)continue;
    const lane=code===1||code===2||code===3;
    const q=closest(p,x,z),s=q.dist-.5*width+(lane===traffic?0:7);
    if(s<score){score=s;best={...q,width,lane}}
  }
  return best
}

function clearOfTraffic(w,x,z,r,checkWalks=false){
  for(const [code,width,,,p] of w.street.get(x,z)){
    if(code===7)continue;
    const roadway=code===1||code===2||code===3;
    const space=roadway?.5*width+r:checkWalks?Math.min(.5*width,.76)+r:0;
    if(space&&closest(p,x,z).dist<space)return false
  }
  return true
}

// Stop and signal nodes commonly describe a controlled intersection or a
// stop line at road center. Find the curb on the driver's right, upstream.
function curb(w,x,z,p){
  if(!p?.lane)return;
  const c=Math.cos(p.angle),s=Math.sin(p.angle);
  const side=c*(z-p.z)-s*(x-p.x)<-.35?-1:1;
  for(const k of [side,-side])for(const setBack of [0,2,4.9,6.1,7.4,9.1,11]){
    for(const d of [.63,1.62,2.76]){
      const a=p.x-k*(s*(.5*p.width+d)+setBack*c);
      const b=p.z+k*(c*(.5*p.width+d)-setBack*s);
      if(!w.collide(a,b,.436)&&clearOfTraffic(w,a,b,.29,true))return [a,b,p.angle+k*PI/2]
    }
  }
}

// Orient mapped furniture relative to the walkway. Reject objects on road
// centers or steep grades before registering any solid footprint.
function gather(w){
  const tiles=new Grid(52),banners=new Grid(38);
  let serial=482;
  const add=(kind,x,z,a,side=0)=>{
    const y=w.altitude(x,z),wide=kind==='bench'||kind==='picnic_table',
      rack=kind==='bicycle_parking'||kind==='bicycle_rental';
    const r=kind==='mall-pot'?.555:kind==='mall-light'?.167:rack?.436:kind==='picnic_table'?.64:wide?.277:kind==='waste_basket'?.287:.099;
    if(y<.35||w.collide(x,z,r+.05)||!clearOfTraffic(w,x,z,r))return;
    const extent=wide?.695:rack?.86:0;
    const c=Math.cos(a)*extent,s=Math.sin(a)*extent;
    if(extent){
      const maxSlope=rack?.18:.27;
      for(const j of [-1,1]){
        const u=x+c*j,v=z+s*j;
        if(w.collide(u,v,r)||Math.abs(y-w.altitude(u,v))>maxSlope||!clearOfTraffic(w,u,v,r))return;
        if(rack&&(Math.abs(w.altitude(u-.62*Math.sin(a),v+.62*Math.cos(a))-y)>.117||
            Math.abs(w.altitude(u+.62*Math.sin(a),v-.62*Math.cos(a))-y)>.117))return;
      }
    }
    const obj={kind,x,y,z,a,seed:serial++*977,side,rental:kind==='bicycle_rental'};
    tiles.insert(obj,x,z);
    if(side)banners.insert(obj,x,z);
    const isDecor=kind==='bus_stop'||kind==='stop'||kind==='flagpole';
    if(!isDecor){
      w.circle(x,z,r,'furniture');
      if(extent)for(const j of [-1,1])w.circle(x+c*j,z+s*j,r,'furniture');
    }
    return obj
  };
  const accents=[
    [24,22,0,0],[38,18,0,0],[51,22,0,0],[62,14,0,0],[31,7,0,0],[48,6,0,0],
    [-103,188,.14,-1],[-154,180,.15,-1],[-212,171,.16,-1],[-265,163,.16,-1],
    [-118,244,.15,1],[-175,235,.15,1],[-227,227,.15,1],[-277,219,.15,1],
    [74.3,9.3,.04,-1],[-2.9,1,.21,1],[-65.3,-13.4,.22,1],
    [-20,114,.02,1],[41,115,.02,1],
    [-1141,708,1.57,1],[-1141,770,1.57,1],[-1141,816,1.57,1],
    [-1141,855,1.57,1],[-1141,889,1.57,1],[-1125,844,1.57,-1],
    [-693,494,.05,-1],[-644,492,.05,1],
  ];
  for(const [x,z,a,side] of accents)add('street_lamp',x,z,a+PI/2,side);
  for(const [kind,x,z,direction] of w.props){
    if(kind==='picnic_table'&&x>-40&&x<90&&z<15)continue;
    const traffic=['traffic_signals','stop','bus_stop'].includes(kind);
    const p=nearest(w,x,z,traffic);
    if(kind==='stop'||kind==='traffic_signals'){
      const place=curb(w,x,z,p);
      if(place)add(kind,...place);
      continue
    }
    let a=direction<0?(p?.angle??0):PI-direction*RAD;
    if(p&&direction<0&&(-Math.sin(a)*(p.x-x)+Math.cos(a)*(p.z-z)<0))a+=PI;
    if(kind==='bench'&&z<0&&x<120)a=PI;
    let side=0;
    if(kind==='street_lamp'){
      const onCampus=x>-2020&&x<201&&z>-198&&z<871;
      const spaced=[...banners.near(x,z,36)].every(t=>dist(t.x,t.z,x,z)>36);
      if(onCampus&&spaced&&p){
        a+=PI/2;side=1;
      }
    }
    if(kind==='flagpole')a=-.42;
    if(p&&p.dist<.47)continue;
    add(kind,x,z,a,side)
  }
  lots(w,tiles);
  completeSignals(tiles,add);
  parkBicycle(tiles,w);
  furnishMall(w,tiles,add);
  courtFurniture(w,add);
  return tiles
}

export class Street{
  constructor(scene,world,light){
    this.group=new T.Group();this.group.name='Street life';scene.add(this.group);
    this.surface=finish(light);this.world=world;
    this.contact=new StreetShadows(this.group,world);
    this.tiles=gather(world);
    this.visible=new Map();
    this.x=Infinity;this.z=Infinity;this.todo=[]
  }
  update(x,z,q,seconds){
    const {campusSignals,time}=this.surface.uniforms;
    setSignalClock(campusSignals.value,seconds??time?.value??0);
    const delta=dist(x,z,this.x,this.z),jump=delta>46;
    let shadows=false,rebatch=false;
    if(delta>8||this.q!==q){
      rebatch=true;
      const grid=this.tiles,s=grid.step,range=[110,176,215][q]||176;
      this.x=x;this.z=z;this.q=q;
      const keep=new Set();this.todo=[];
      for(let i=Math.floor((x-range)/s);i<=Math.floor((x+range)/s);i++){
        for(let j=Math.floor((z-range)/s);j<=Math.floor((z+range)/s);j++){
          const items=grid.get(i*s,j*s);if(!items.length)continue;
          const d=dist(x,z,clamp(x,i*s,i*s+s),clamp(z,j*s,j*s+s));
          if(d>range)continue;
          const key=grid.key(i*s,j*s),old=this.visible.get(key);
          const lod=d<(q===0?9:18)?0:d<(q===0?48:76)?1:2;
          keep.add(key);
          if(lod!==old?.lod)this.todo.push({key,items,lod,d})
        }
      }
      this.todo.sort((a,b)=>a.d-b.d);
      for(const [key,entry] of this.visible)if(!keep.has(key)){
        if(entry.mesh){this.group.remove(entry.mesh);entry.mesh.geometry.dispose()}
        this.visible.delete(key)
      }
    }
    const start=performance.now();
    while(this.todo.length&&(jump||performance.now()-start<1.75)){
      const {key,items,lod,d}=this.todo.shift();
      const old=this.visible.get(key)?.mesh;
      if(old){this.group.remove(old);old.geometry.dispose()}
      const mesh=renderProps(items,this.surface,lod,this.world);
      if(mesh)this.group.add(mesh);
      this.visible.set(key,{mesh,lod,items});
      if(!lod)rebatch=true;
      if(d<45)shadows=true
    }
    if(rebatch)this.contact.update(this.visible);
    return shadows
  }
}
