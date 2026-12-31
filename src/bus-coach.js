// The shapes of the two buses of Madison: the 60 ft electric one that bends
// and the 40 ft one. Local +z is forward and +x is left, so the doors at the
// curb are on the negative x side. All lengths are metres behind the front
// bumper (d); z = nose - d puts the middle of the front body at zero.
import * as T from 'three';
import {PI,TAU} from './geo.js';
import {Batch,rgb,shade,unit,cross} from './mesh.js';
import {HALF as W,vehicles} from './bus-chassis.js';

export const HUB=.48,LEAF=.54;
const sides=[-1,1],LO=.28,SILL=1.25,TOP=2.4,EAVE=2.95;
// What the paint in bus-paint.js does with a face.
const PAINT=-2,METAL=-3,RUBBER=-6,LED=-11,GLASS=-13,INSIDE=-14,LAMP=-15;
const HEAD=-16,TIRE=-17,PANE=-19,LIVERY=-20,DIGITS=-22,LABEL=-23;
const trim=0x17191c,dark=0x20262a,black=0x0e1013,alloy=0xa3a6a4;
const white=0xffffff,yellow=0xe6b32c,navy=0x112d5c;

const measure=k=>{
  const end=k.front+k.base+(k.tail?k.joint:k.rear);
  return {length:k.length,nose:end/2,joint:k.tail?end:0,
    axles:[k.front,k.front+k.base,...k.tail?[end+k.tail]:[]]}
};
export const coaches={
  long:{...measure(vehicles.long),long:true,fold:[9.1,10.7],
    doors:[[-1,.47,1.55,'front'],[-1,4.84,6.2,'slide'],[1,4.84,6.2,'slide'],
      [-1,12.4,13.76,'slide'],[1,12.4,13.76,'slide']],
    panes:[[.47,9.1],[10.7,17.5]],dome:1.75,back:.5,side:[2.72,4.14],
    roof:[[W,EAVE],[1.25,2.99],[1.19,3.2],[1.1,3.31],[.6,3.35],[0,3.36]]},
  short:{...measure(vehicles.short),
    doors:[[-1,.47,1.55,'front'],[-1,6.3,7.4,'fold']],
    panes:[[.47,11.5]],dome:.5,back:.2,side:[1.75,3.05],
    roof:[[W,EAVE],[1.27,2.99],[1.2,3.04],[1.1,3.07],[.6,3.1],[0,3.11]]}
};

const spread=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
const bar=(m,a,b,r,color=trim,id=RUBBER,n=5)=>m.tube(a,b,r,r,color,n,id);

// A panel of the side s from a to b. Painted panels carry their place on the
// bus as uv, so the shader can draw the slanted colours across all of them.
function wall(m,c,s,a,b,y,h,color,id,pad=0,uv=[1,1,0,0]){
  const x=(W+pad)*s,[p,q]=s>0?[a,b]:[b,a],A=c.nose-p,B=c.nose-q;
  if(id===LIVERY)uv=[q-p,h-y,p,y];
  m.quad([x,y,A],[x,y,B],[x,h,B],[x,h,A],color,id,...uv,[s,0,0])
}
function plate(m,z,x,w,y,h,color,id,uv=[1,1,0,0]){
  const k=Math.sign(z)*w*.5;
  m.quad([x-k,y,z],[x+k,y,z],[x+k,y+h,z],[x-k,y+h,z],color,id,...uv,[0,0,Math.sign(z)])
}
// A curved surface with smooth normals. hint gives the outward direction.
function sheet(m,f,us,vs,color,id,hint,uv=()=>[0,0]){
  const co=rgb(color),n=us.length,first=m.tile.length,e=.004;
  for(const [j,v] of vs.entries())for(const [i,u] of us.entries()){
    const p=f(u,v),a=f(u+e,v),b=f(u-e,v),c=f(u,v+e),d=f(u,v-e),h=hint(p);
    let N=unit(cross([a[0]-b[0],a[1]-b[1],a[2]-b[2]],[c[0]-d[0],c[1]-d[1],c[2]-d[2]]));
    if(N[0]*h[0]+N[1]*h[1]+N[2]*h[2]<0)N=N.map(k=>-k);
    m.v(p,N,co,...uv(p,i/(n-1),j/(vs.length-1)),id);
    if(i&&j){const k=first+j*n+i;m.idx.push(k-n-1,k-n,k,k-n-1,k,k-1)}
  }
}

// Both ends share one outline: a shallow bow with rounded corners. Above the
// eave it closes into the roof.
function outline(c,back){
  const flat=back?1.1:.96,corner=back?.24:.43,bow=back?.025:.06;
  const at=back?c.length-.07:.05,dir=back?-1:1;
  const end=c.nose-at-dir*(back?c.back:c.dome),peak=c.roof.at(-3);
  const plan=u=>{
    const a=Math.abs(u),t=(a-.72)/.28*PI/2;
    return a<=.72?[flat*u/.72,bow*(a/.72)**2,1]:
      [Math.sign(u)*(flat+(W-flat)*Math.sin(t)),bow+corner*(1-Math.cos(t)),Math.max(0,Math.cos(t))]
  };
  const z=(d,k,y,pad)=>c.nose-at-
    dir*(d-pad*k+(back?.03:.17)*k*Math.max(0,(y-1.2)/1.75)**1.25);
  return {
    dir,end,
    face:pad=>(u,y)=>{const [x,d,k]=plan(u);return [x,y,z(d,k,y,pad)]},
    dome:(u,v)=>{
      const [x,d,k]=plan(u),r=1-Math.cos(v*PI/2),q=x/W,edge=z(d,k,EAVE,0);
      const y=EAVE+(peak[1]+.05*(1-q*q)-EAVE)*Math.sin(v*PI/2);
      return [x+(q*peak[0]-x)*r,y,edge+(end-edge)*r]
    },
    // The shoulder between the side wall and the dome.
    flank:(side,v,i)=>{
      const [X,Y]=c.roof[i],r=1-Math.cos(v*PI/2),[,d,k]=plan(1),edge=z(d,k,EAVE,0);
      return [side*(W-(W-X)*r),EAVE+(Y-EAVE)*Math.sin(v*PI/2),edge+(end-edge)*r]
    }
  }
}
function wheel(m,axes,s,z,near){
  const start=m.tile.length,n=near?24:12,k=HUB/.491,o=.035;
  const point=(x,r,a)=>[s*(x+o),HUB+r*k*Math.cos(a),z+r*k*Math.sin(a)];
  // across the tread: x, radius, slope of the normal, shade
  const section=near?[[.882,.438,-1,.64],[.92,.491,-.35,.78],[1.152,.491,.31,.93],
    [1.196,.479,.77,1.07],[1.224,.443,2.2,1.12],[1.232,.369,7,1.07],[1.217,.306,6,.81]]:
    [[.899,.459,0,.73],[1.207,.491,.31,1],[1.22,.31,6,.917]];
  for(const [i,[x,r,t,col]] of section.entries())for(let j=0;j<=n;j++){
    const a=TAU*j/n,q=m.tile.length;
    m.v(point(x,r,a),unit([s*t,Math.cos(a),Math.sin(a)]),shade(0x25262a,col),j/n,r,TIRE);
    if(i&&j)m.idx.push(q-n-2,q-n-1,q,q-n-2,q,q-1)
  }
  const disc=(x,r,co,id=METAL,N=n,a=0,d=0)=>{
    const first=m.tile.length,P=point(x,d,a);
    for(let i=0;i<N;i++){
      const b=TAU*i/N;
      m.v([P[0],P[1]+r*k*Math.cos(b),P[2]+r*k*Math.sin(b)],[s,0,0],shade(co,1),i/N,0,id);
      if(i>1)m.idx.push(first,first+i-1,first+i)
    }
  };
  disc(1.215,.32,0x828686);
  if(near){
    bar(m,point(1.208,0,0),point(1.228,0,0),.3,alloy,METAL,n);
    disc(1.228,.307,alloy);disc(1.231,.281,0x757977);disc(1.235,.261,0xa2a59f);
    for(let i=0;i<10;i++){
      const t=i*TAU/10;
      disc(1.237,.037,0x22252a,RUBBER,7,t,.213);
      disc(1.241,.019,0xbebdb7,METAL,6,t+.314,.127)
    }
    bar(m,point(1.234,0,0),point(1.252,0,0),.096,alloy,METAL,12)
  }
  disc(1.253,.097,0x717577,METAL,10);
  axes.push([start,m.tile.length,z])
}

// Half the room between the wheel housings. Front wheels need more to steer.
const ARCH=.66,housing=(c,axle)=>axle===c.axles[0]?.5:.8;
/** Calls f(from,to,half width) for floors that leave the wheels free. */
function floors(c,a,b,wide,f){
  for(const axle of c.axles)if(axle>a&&axle<b){
    f(a,axle-ARCH,wide);f(axle-ARCH,axle+ARCH,housing(c,axle));a=axle+ARCH
  }
  f(a,b,wide)
}
// Lower side panels with round wheel openings.
function skirt(m,c,s,a,b,near){
  const x=s*W;
  const panel=(a,b,p=LO,q=p)=>{
    const i=m.tile.length;
    for(const [d,y] of [[a,p],[b,q],[b,SILL],[a,SILL]])
      m.v([x,y,c.nose-d],[s,0,0],[1,1,1],d,y,LIVERY);
    m.idx.push(i,i+1,i+2,i,i+2,i+3)
  };
  for(const axle of c.axles)if(axle>a&&axle<b){
    const r=.62,N=near?14:6,point=j=>[axle-r*Math.cos(j*PI/N),HUB+r*Math.sin(j*PI/N)];
    panel(a,axle-r);
    for(let j=0;j<N;j++){
      const [d,y]=point(j),[e,h]=point(j+1);
      panel(d,e,y,h);
      if(near)bar(m,[x*1.004,y,c.nose-d],[x*1.004,h,c.nose-e],.032)
    }
    wall(m,c,s,axle-r,axle+r,LO,HUB+r,0x101113,RUBBER,housing(c,axle)-W);
    for(const k of sides){
      wall(m,c,s,axle+k*r-.018,axle+k*r+.018,LO,HUB,trim,RUBBER,.004);
      // Mud flaps. The front wheels need the room to steer.
      if(axle>c.axles[0])m.box(s*1.085,LO+.12,c.nose-axle-k*r,.4,.26,.03,trim,RUBBER)
    }
    a=axle+r
  }
  panel(a,b)
}
// axis tells the shader which leaf a vertex belongs to: 100+z for the folding
// front door, 200+z and 300+z for the sliding doors right and left, negative
// for the rear leaf.
function doorway(m,c,axes,[s,a,b,kind],near){
  const mid=(a+b)/2,z=c.nose-mid,slide=kind==='slide';
  const frame=slide?0x23272b:c.long?navy:trim,id=slide||!c.long?RUBBER:PAINT;
  for(const lead of [1,-1]){
    const first=m.tile.length,A=lead>0?a:mid,B=lead>0?mid:b,pad=.004;
    const strip=(p,q,y,h)=>wall(m,c,s,p,q,y,h,frame,id,.007);
    if(slide){
      wall(m,c,s,A,B,LO+.09,1.22,white,LIVERY,pad);
      wall(m,c,s,A,B,1.22,2.34,dark,PANE,pad);
      strip(A,B,1.19,1.28)
    }else{
      wall(m,c,s,A,B,LO+.09,2.34,dark,PANE,pad);
      wall(m,c,s,A,B,LO+.09,.47,white,LIVERY,pad+.002)
    }
    strip(A,A+.05,LO+.08,2.36);strip(B-.05,B,LO+.08,2.36);strip(A,B,2.27,2.36);
    if(!near)continue;
    // Inside the leaf shows no paint.
    if(slide)wall(m,c,s,A,B,LO+.09,1.22,0x81858a,INSIDE,-.02);
    const inner=lead>0?mid-.1:mid+.1,outer=lead>0?A+.09:B-.09;
    if(slide){
      // The round button that lights up green.
      const ring=x=>[s*(W+x),1.5,c.nose-inner];
      m.tube(ring(.006),ring(.02),.05,.046,0xb9bdba,10,METAL,0,true);
      m.tube(ring(.02),ring(.026),.03,.027,0x3fae5a,8,LAMP,0,true)
    }else{
      const x=s*(W-.05);
      bar(m,[x,.62,c.nose-outer],[x,1.4,c.nose-inner],.018,yellow,INSIDE)
    }
    axes.push([first,m.tile.length,lead*((slide?s<0?200:300:100)+z)])
  }
  // Fixed frame, header and the yellow edge of the step.
  for(const d of [a,b])wall(m,c,s,d-.035,d+.035,LO,TOP+.02,frame,id,.012);
  wall(m,c,s,a,b,2.35,TOP+.03,frame,id,.012);
  if(!near)return;
  m.box(s*(W-.09),LO+.055,z,.2,.045,b-a,yellow,METAL);
  if(slide)wall(m,c,s,mid-.17,mid+.17,2.55,2.66,0xdfe6e6,LAMP,.012);
  for(const d of [a,b]){
    const q=c.nose-d-(d===a?.07:-.07),x=s*1.12;
    bar(m,[x,.4,q],[x,2.3,q],.02,yellow,INSIDE);
    if(slide)bar(m,[x,1.25,q],[s*.78,1.25,q],.02,yellow,INSIDE)
  }
}
// The stretches of one side that have no door in them.
function between(c,s,[a,b]){
  const result=[];
  for(const [side,p,q] of c.doors)if(side===s&&p<b&&q>a){
    if(p>a+.02)result.push([a,p]);
    a=q
  }
  if(b>a+.02)result.push([a,b]);
  return result
}
function flank(m,c,axes,s,near){
  const tail=c.length-.31;
  for(const body of c.long?[[.47,c.fold[0]],[c.fold[1],tail]]:[[.47,tail]]){
    for(const [a,b] of between(c,s,body))skirt(m,c,s,a,b,near);
    wall(m,c,s,...body,TOP,EAVE,white,LIVERY);
    wall(m,c,s,...body,TOP-.012,TOP+.03,trim,RUBBER,.005)
  }
  for(const band of c.panes)for(const [a,b] of between(c,s,band)){
    wall(m,c,s,a,b,SILL,TOP,dark,PANE);
    wall(m,c,s,a,b,SILL-.02,SILL+.06,trim,RUBBER,.005);
    const n=Math.max(1,Math.round((b-a)/1.5));
    for(let j=0;j<=n;j++){
      const d=a+(b-a)*j/n;
      wall(m,c,s,Math.max(a,d-.05),Math.min(b,d+.05),SILL,TOP,trim,RUBBER,.009);
      if(near&&j<n&&d>1.6)
        wall(m,c,s,d+.05,a+(b-a)*(j+1)/n-.05,2.03,2.065,trim,RUBBER,.009)
    }
  }
  if(c.long){
    // The last window ends in a slant, then plain paint to the corner.
    const end=c.panes[1][1],cut=(from,x,color,id)=>{
      const i=m.tile.length;
      for(const [d,y] of [[from,SILL-.03],[end+.06,SILL-.03],[end+.06,TOP]])
        m.v([s*(W+x),y,c.nose-d],[s,0,0],rgb(color),d,y,id);
      m.idx.push(i,i+1,i+2)
    };
    wall(m,c,s,end,tail,SILL-.03,TOP,white,LIVERY);
    cut(end-.78,.011,trim,RUBBER);cut(end-.68,.014,white,LIVERY)
  }else wall(m,c,s,11.5,tail,SILL,TOP,black,PAINT);
  if(near){
    for(const [d,back] of c.long?[[1.95],[8.9],[12.1],[18,1]]:[[1.7],[5.6],[11.75,1]]){
      const lamp=back?0xbb2b21:0xf89533;
      wall(m,c,s,d-.07,d+.07,2.62,2.67,lamp,LAMP,.012);
      wall(m,c,s,d-.06,d+.06,1.02,1.065,lamp,LAMP,.012)
    }
    wall(m,c,s,...c.long?[1.8,2.12]:[1.9,2.22],2.7,2.86,c.long?white:0xf4f4ee,DIGITS,.008,[4,1,0,0]);
    // Air slots beside the engine or the batteries.
    const [a,b,y,n]=c.long?[17.35,17.95,1.5,9]:[10.75,11.55,.5,8];
    for(let i=0;i<n;i++)
      wall(m,c,s,a,b,y+i*.065,y+.03+i*.065,c.long?0x0b1a35:0x777a7b,c.long?PAINT:METAL,.016)
  }
  if(s<0){
    const [a,b]=c.side,h=(b-a)/7;
    wall(m,c,s,a-.04,b+.04,2.335-h,2.375,black,PAINT,.012);
    wall(m,c,s,a,b,2.355-h,2.355,white,LED,.017)
  }
  for(const axle of c.axles)wheel(m,axes,s,c.nose-axle,near)
}
function front(m,c,near){
  const o=outline(c,false),all=spread(-1,1,near?20:8),hint=p=>[p[0]*.4,0,1];
  const paint=p=>[c.nose-p[2],p[1]],unitUv=(p,u,v)=>[u,v];
  const band=(a,b,color,id,uv,pad=0,us=all,steps=1)=>
    sheet(m,o.face(pad),us,spread(a,b,steps),color,id,hint,uv);
  band(.27,.62,trim,RUBBER,undefined,.085);
  band(.61,.63,0x34383b,RUBBER,undefined,.045);
  band(.6,1.17,white,LIVERY,paint);
  band(1.17,1.25,trim,RUBBER);
  // The windshield runs into the sign window above it.
  band(1.25,2.42,dark,GLASS,unitUv,0,spread(-.86,.86,near?14:5),near?3:1);
  for(const s of sides)
    band(1.25,2.42,black,PAINT,undefined,0,spread(s*.86,s,near?3:1));
  // The 40 ft bus wears a black mask up to the roof.
  band(2.42,c.long?2.84:EAVE,black,PAINT);
  if(c.long)band(2.84,EAVE,white,LIVERY,paint);
  sheet(m,o.face(.012),spread(-.66,.66,near?10:4),[2.485,2.74],white,LED,hint,unitUv);
  for(const s of sides){
    const lamp=(a,b,n,y,h,color,id)=>
      sheet(m,(u,v)=>o.face(.015)(s*u,y+v*h(u)),spread(a,b,n),[0,1],color,id,hint,unitUv);
    lamp(.5,.86,near?5:2,.74,u=>.08+.1*u,0xebebd5,HEAD);
    lamp(.87,.95,1,.76,()=>.11,0xf48a1a,LAMP)
  }
  if(!near)return;
  const at=(u,y,pad=.02)=>o.face(pad)(u,y);
  bar(m,at(0,1.25,.012),at(0,2.42,.012),.013);
  plate(m,at(-.45,.97,.012)[2],-.6,.31,.97,.155,c.long?white:0x20242a,DIGITS,[4,1,0,0]);
  for(const k of [-.86,-.24,0,.24,.86])
    plate(m,at(Math.abs(k)>.5?.55:0,2.9)[2],k,.09,2.875,.045,0xf4a046,LAMP);
  for(const s of sides){
    // Mirrors on long arms, and the parked wipers.
    const x=s*1.49,z=c.nose-.12,wipe=(u,y)=>at(s*u,y,.035);
    bar(m,[s*1.2,2.5,c.nose-.42],[x,2.44,z],.03);
    bar(m,[x,2.44,z],[x,2.2,z],.024);
    m.box(x,2,z,.17,.42,.1,black,PAINT);
    m.box(x,2,z-.055,.145,.38,.012,0x8d9291,METAL);
    bar(m,wipe(.09,1.2),wipe(.14,1.95),.013);
    bar(m,wipe(.12,1.35),wipe(.17,2.2),.008);
    bar(m,wipe(.09,1.2),wipe(.2,1.14),.016)
  }
  if(c.long)return;
  // Folded rack for two bikes.
  const z=c.nose+.12;
  for(const s of sides){
    bar(m,[s*.62,.62,z-.1],[s*.62,1.18,z],.022,alloy,METAL);
    bar(m,[s*.3,.66,z],[s*.3,1.12,z+.03],.014,alloy,METAL)
  }
  for(const y of [.7,.92,1.16])bar(m,[-.62,y,z],[.62,y,z],.02,alloy,METAL)
}
function rear(m,c,near){
  const o=outline(c,true),all=spread(-1,1,near?12:6),hint=p=>[p[0]*.4,0,-1];
  const Z=o.face(0)(0,2)[2],at=(u,y,pad=.012)=>o.face(pad)(u,y)[2];
  sheet(m,o.face(.09),all,[.34,.66],trim,RUBBER,hint);
  sheet(m,o.face(0),all,spread(.3,EAVE,near?3:1),white,LIVERY,hint,p=>[c.nose-p[2],p[1]]);
  if(c.long){
    plate(m,Z-.012,0,1.72,1.92,.94,0x0b1424,PAINT);
    const n=near?13:4;
    for(let i=0;i<n;i++){
      const y=1.96+i*.88/n;
      if(near)m.box(0,y+.018,Z-.03,1.68,.03,.045,0x1d4378,PAINT);
      else plate(m,Z-.016,0,1.68,y,.09,0x16345f,PAINT)
    }
    m.box(0,2.13,Z-.05,.46,.38,.07,black,RUBBER)
  }else{
    plate(m,Z-.012,0,2.04,1.32,1.56,black,PAINT);
    if(near)for(let i=0;i<7;i++)
      m.box(.3,2.25+i*.065,Z-.02,1.1,.022,.02,0x2b2f33,RUBBER);
    m.box(-.55,1.86,Z-.03,.5,.4,.04,black,RUBBER)
  }
  // Only the letter or number of the route.
  const [x,y,w]=c.long?[0,2,.4]:[-.55,1.73,.44];
  plate(m,Z-(c.long?.087:.055),x,w,y,w*.58,white,LABEL);
  for(const s of sides){
    const X=s*1.13,n=near?12:6;
    for(const [j,color] of [0xe2892c,0xb01a20,0xb01a20,0xd6d7d2].entries()){
      const y=1.66-j*.2,q=at(s*.76,y);
      m.tube([X,y,q],[X,y,q-.022],.08,.076,trim,n,RUBBER,0,near);
      m.tube([X,y,q-.023],[X,y,q-.03],.066,.05,color,n,LAMP,0,true)
    }
    plate(m,at(.6,2.9),s*.95,.12,2.87,.04,0xa22126,LAMP)
  }
  if(!near)return;
  for(const k of [-1,0,1])plate(m,at(0,2.9,.014),k*.17,.09,2.885,.04,0xab1825,LAMP);
  plate(m,Z-.02,.55,.31,c.long?.86:2.7,.155,white,DIGITS,[4,1,0,0]);
  plate(m,Z-.016,-.3,.32,.8,.17,0xc9ccc6,PAINT)
}
// Roof ends: the dome and its two shoulders.
function domes(m,c,near){
  const vs=spread(0,1,near?7:3),rows=c.roof.length-3,paint=p=>[c.nose-p[2],p[1]];
  for(const back of [false,true]){
    const o=outline(c,back),all=spread(-1,1,near?back?12:20:back?6:8);
    sheet(m,o.dome,all,vs,white,LIVERY,p=>[p[0]*.2,1,o.dir*.6],paint);
    for(const s of sides)sheet(m,(i,v)=>{
      const j=Math.max(0,Math.min(rows-1,Math.floor(i))),f=i-j;
      const a=o.flank(s,v,j),b=o.flank(s,v,j+1);
      return a.map((k,q)=>k+(b[q]-k)*f)
    },spread(0,rows,rows),vs,white,LIVERY,()=>[s,.5,0],paint)
  }
}
function roof(m,c,near){
  const ahead=c.nose-outline(c,false).end,behind=c.nose-outline(c,true).end;
  const cuts=c.long?[[ahead,c.fold[0]],[c.fold[1],behind]]:[[ahead,behind]];
  for(const [a,b] of cuts)for(const s of sides)for(let i=1;i<c.roof.length;i++){
    const [x,y]=c.roof[i-1],[X,Y]=c.roof[i],first=m.tile.length;
    const n=unit([s*(Y-y),x-X,0]);
    for(const [q,h,d] of [[x,y,a],[x,y,b],[X,Y,b],[X,Y,a]])
      m.v([s*q,h,c.nose-d],n,[1,1,1],d,h,LIVERY);
    m.idx.push(first,first+1,first+2,first,first+2,first+3)
  }
  if(!c.long)m.box(0,3.16,c.nose-9.9,1.9,.22,2.6,0xdad9d3,PAINT);
  if(!c.long||!near)return;
  // Charging rails on the front part and the seams of the battery cover.
  for(const s of sides){
    const x=s*.42;
    bar(m,[x,3.45,c.nose-2.7],[x,3.45,c.nose-4.5],.024,alloy,METAL);
    for(const d of [2.8,3.6,4.4])bar(m,[x,3.33,c.nose-d],[x,3.45,c.nose-d],.02,trim);
    for(const [a,b] of cuts)
      m.box(s*1.262,2.978,c.nose-(a+b)/2,.02,.014,b-a,0x14181e,RUBBER)
  }
  for(const d of [4.9,7,12.6,14.8])m.box(0,3.357,c.nose-d,1.2,.012,.03,0x2a2f36,RUBBER)
}
// The folding wall over the joint. The shader bends it with the rear body.
function bellows(m,c,near){
  const [a,b]=c.fold,pleats=near?13:4,rows=near?pleats*2:pleats;
  const co=near?0x9a9fa3:0x8d9296;
  // One outline up the right side, over the roof and down the left side.
  const half=[[1.27,.37],[1.27,1.2],[1.27,1.9],[1.27,2.6],[1.2,3.05],[1,3.25],[.5,3.3],[0,3.3]];
  const ring=[...half.map(([x,y])=>[-x,y]),...half.slice(0,-1).reverse()];
  const first=m.tile.length,n=ring.length;
  for(let j=0;j<=rows;j++)for(const [i,[x,y]] of ring.entries()){
    const p=ring[Math.max(0,i-1)],q=ring[Math.min(n-1,i+1)];
    const low=near&&j%2===0,k=low?.93:1,t=first+j*n+i;
    m.v([x*k,.37+(y-.37)*(low?.975:1),c.nose-a-(b-a)*j/rows],
      unit([p[1]-q[1],q[0]-p[0],0]),shade(co,near?low?.42:1.08:.9),0,0,RUBBER);
    if(i&&j)m.idx.push(t-n-1,t-n,t,t-n-1,t,t-1)
  }
  m.box(0,.38,c.nose-c.joint,2.4,.05,1.62,0x141517,RUBBER);
  for(const d of [a-.03,b+.03])for(const s of sides)
    wall(m,c,s,d-.05,d+.05,.4,3,trim,RUBBER,.006)
}
function person(m,x,y,z,coat,hair,skin=0xbc8264){
  m.tube([x,y-.74,z],[x,y-.27,z],.15,.2,coat,8,INSIDE);
  m.oval(x,y-.27,z,.215,.085,.115,coat,8,4,INSIDE);
  m.tube([x,y-.23,z],[x,y-.08,z],.045,.045,skin,6,INSIDE);
  m.oval(x,y,z,.075,.108,.092,skin,8,5,INSIDE);
  m.oval(x,y+.032,z-.02,.083,.09,.092,hair,8,4,INSIDE)
}
/** The seats of a bus, each with x to the left, d metres behind the front
 *  bumper, the height of its cushion and of the floor under the feet. The
 *  first one is at the curb, right behind the front wheel. Every third is
 *  `taken`. The wheel of the driver is measured from the seat and the feet. */
export function seatsOf(c){
  if(c.seats)return c.seats;
  const last=c.axles.at(-1)+ARCH,list=[];
  const free=(s,d)=>!c.doors.some(([side,a,b])=>side===s&&d>a-.35&&d<b+.35)&&
    !c.axles.some(k=>Math.abs(k-d)<ARCH+.3);
  for(const [rear,[a,b]] of rooms(c).entries())for(const s of sides)
    for(let d=a+(a<1?2.85:.5),i=0;d<b-.5;d+=.86,i++){
      if(!free(s,d))continue;
      // behind the last wheels, and first of all, they stand on a step
      const foot=d>last?.77:!rear&&!i?.65:.36;
      list.push({x:s*.8,d,rear,i,foot,cushion:foot+.4545,taken:list.length%3===1})
    }
  c.driver={x:.6,d:1.42,rear:0,foot:.478,cushion:1.07,wheel:{side:.19,up:.882,ahead:.42}};
  return c.seats=list
}
const rooms=c=>c.long?[[.6,c.fold[0]],[c.fold[1],c.length-1.1]]:[[.6,c.length-1]];
const riders=[[0x8b2f33,0x2a2120],[0x4f5a49,0x4d3926],[0x3b4a63,0x1f1b1a],[0x76695a,0x5e4432],
  [0x514157,0x2a2120],[0x9a7b3c,0x43352c],[0x3e5f5b,0x6d4e37]];
function saloon(m,c){
  const at=d=>c.nose-d,box=(x,y,d,w,h,l,co,id=INSIDE)=>m.box(x,y,at(d),w,h,l,co,id);
  const grey=0x81858a;
  for(const [a,b] of rooms(c)){
    const mid=(a+b)/2,L=b-a;
    floors(c,a,b,1.25,(p,q,w)=>box(0,.33,(p+q)/2,2*w,.06,q-p,0x4b4d51));
    box(0,2.375,mid,2.5,.03,L,0xc3c5c3);
    for(const axle of c.axles)if(axle>a&&axle<b)for(const s of sides){
      const x=housing(c,axle),w=1.26-x;
      box(s*(x+w/2),1.13,axle,w,.03,2*ARCH,grey);box(s*x,.74,axle,.02,.78,2*ARCH,grey);
      for(const k of sides)box(s*(x+w/2),.74,axle+k*ARCH,w,.78,.02,grey)
    }
    for(const s of sides){
      box(s*.62,2.35,mid,.14,.025,L-.4,0xf2f4ee,LAMP);
      for(const [p,q] of between(c,s,[a,b]))floors(c,p,q,1,(p,q,w)=>{
        if(w===1)box(s*1.225,.8,(p+q)/2,.02,.88,q-p-.04,grey)
      });
      bar(m,[s*.6,2.2,at(a+1)],[s*.6,2.2,at(b-.3)],.018,yellow,INSIDE)
    }
  }
  for(const {x,d,i,foot,cushion:y} of seatsOf(c)){
    const s=Math.sign(x);
    if(foot>.36)box(s*.86,foot/2+.17,d,.8,foot-.34,.84,0x36393d);
    box(s*.83,y+.29,d+.2,.8,.66,.09,0x3b3f45);
    box(s*.83,y-.05,d-.03,.8,.1,.44,0x2f3338);
    if(i%3===1)bar(m,[s*.45,.36,at(d)-.2],[s*.45,2.36,at(d)-.2],.018,yellow,INSIDE)
  }
  // Dash and wheel, and the step and the seat of the driver.
  const {x,d}=c.driver,z=at(d),metal=0x1c1f22;
  box(.1,.9,.5,2.2,.55,.34,0x25292d);box(x,.72,1.54,.52,.7,.5,0x2b2f34);
  box(x,1.35,1.74,.5,.85,.12,0x24282c);box(x,.42,1.05,.8,.1,.8,0x2b2f34);
  m.ring(x,1.36,z+.42,.21,.016,metal,14,4,'xz');
  bar(m,[x,.9,z+.5],[x,1.36,z+.42],.04,metal,INSIDE)
}
// The driver and the passengers as one sees them through the windows. Close
// up, people with faces take these seats, see bus-riders.js.
function figures(m,c){
  const {x,d}=c.driver,z=c.nose-d,sleeve=0x7c93ad;
  person(m,x,1.84,z,sleeve,0x33261f);
  for(const k of sides)bar(m,[x+k*.2,1.55,z+.02],[x+k*.16,1.38,z+.36],.045,sleeve,INSIDE);
  for(const [n,o] of seatsOf(c).filter(o=>o.taken).entries())
    person(m,o.x,o.cushion+.77,c.nose-o.d-.02,...riders[n%7],n%4===2?0x8f5f43:0xc48f70)
}
// One buffer for a whole bus. The near one has its glass as a second group
// and the people in it as a third.
export function coachGeometry(kind,near){
  const c=coaches[kind],m=new Batch(),axes=[];
  const parts=c.long?[[.4,c.fold[0]],[c.fold[1],c.length-.4]]:[[.4,c.length-.4]];
  for(const [a,b] of parts){
    floors(c,a,b,.95,(p,q,w)=>
      m.box(0,.36,c.nose-(p+q)/2,2*w,.14,q-p,0x15161a,RUBBER));
    if(!near)m.box(0,1.8,c.nose-(a+b)/2,2.4,1.1,b-a-.1,0x1b1f22,INSIDE)
  }
  for(const s of sides)flank(m,c,axes,s,near);
  for(const d of c.doors)doorway(m,c,axes,d,near);
  front(m,c,near);rear(m,c,near);domes(m,c,near);roof(m,c,near);
  if(c.long)bellows(m,c,near);
  if(near)saloon(m,c);
  const empty=m.idx.length;
  if(near)figures(m,c);
  const axis=new Float32Array(m.tile.length);
  for(const [a,b,value] of axes)axis.fill(value,a,b);
  const glass=[],solid=[];
  for(let i=0;i<empty;i+=3){
    const id=m.tile[m.idx[i]],to=near&&(id===GLASS||id===PANE)?glass:solid;
    to.push(m.idx[i],m.idx[i+1],m.idx[i+2])
  }
  const people=m.idx.slice(empty);
  m.idx=solid.concat(glass,people);
  const g=m.geometry();
  g.setAttribute('axis',new T.BufferAttribute(axis,1));
  g.addGroup(0,solid.length,0);
  if(near){
    g.addGroup(solid.length,glass.length,1);
    g.addGroup(solid.length+glass.length,people.length,2)
  }
  // Room for a fully bent rear body.
  if(c.long)g.boundingSphere.radius+=3;
  g.userData.shared=true;
  return g
}
