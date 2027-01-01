// Shuttle flight and shot planning, in metres and seconds. The net stands at
// z=0 and y points up. Nothing here touches the screen.
export const G=9.81,STEP=1/240,RAD=Math.PI/180;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const mix=(a,b,t)=>a+(b-a)*t;

// Law 1 and diagram A. Lines belong to the court they bound, so these
// measure to the outer edge.
export const COURT={back:6.7,single:2.59,double:3.05,short:1.98,long:5.94,center:1.524,post:1.55};
export const LINE=.04;
// The cork touching a line is enough for a call of in.
export const CORK=.013;
export const FLOOR=.02;
// Keep every shot under the lights. The height of the hall is an estimate.
export const CEILING=7.5;
// Aerodynamic length, terminal speed squared over g. Measured feather
// shuttles range from 3.9 to 4.8 m. This value splits the error between
// slow net play and full smashes.
// Cohen et al. 2015, https://orbi.uliege.be/bitstream/2268/182286/1/1367-2630_17_6_063001.pdf
// Collet 2026, https://iopscience.iop.org/article/10.1088/1402-4896/ae5361/pdf
export const LENGTH=4.4;
const DRAG=1/LENGTH;
export const netTop=x=>COURT.center+(COURT.post-COURT.center)*Math.min(1,(x/COURT.double)**2);

// Midpoint method. Drag has no preferred direction, so the solver below can
// run the same step in a vertical plane.
export function advance(b,h=STEP){
  let k=DRAG*Math.sqrt(b.vx*b.vx+b.vy*b.vy+b.vz*b.vz);
  const mx=b.vx-.5*h*k*b.vx,my=b.vy-.5*h*(k*b.vy+G),mz=b.vz-.5*h*k*b.vz;
  k=DRAG*Math.sqrt(mx*mx+my*my+mz*mz);
  b.x+=mx*h;b.y+=my*h;b.z+=mz*h;
  b.vx-=h*k*mx;b.vy-=h*(k*my+G);b.vz-=h*k*mz;
  b.age+=h
}
// One stroke tries over a thousand arcs, so this version allocates nothing.
// The computer plans with a coarser step. Real shots always use the fine one.
let H=STEP;
export function rough(fn){
  H=STEP*3;
  try{return fn()}finally{H=STEP}
}
export function shoot(speed,elev,y0,net=-1,peakOnly=false){
  const h=H;
  let x=0,y=y0,u=speed*Math.cos(elev),v=speed*Math.sin(elev),px=0,py=y0,apex=y0,over=NaN,n=0;
  while(y>FLOOR&&n<2400){
    px=x;py=y;n++;
    let k=DRAG*Math.sqrt(u*u+v*v);
    const mu=u-.5*h*k*u,mv=v-.5*h*(k*v+G);
    k=DRAG*Math.sqrt(mu*mu+mv*mv);
    x+=mu*h;y+=mv*h;u-=h*k*mu;v-=h*(k*mv+G);
    if(y>apex)apex=y;
    else if(peakOnly)break;
    if(net>=0&&px<=net&&x>net)over=py+(y-py)*(net-px)/(x-px)
  }
  const f=clamp((py-FLOOR)/Math.max(1e-9,py-y));
  return {range:px+(x-px)*f,time:(n-1+f)*h,apex,over}
}
function find(lo,hi,n,ok){
  for(let i=0;i<n;i++){
    const m=(lo+hi)/2;
    if(ok(m))hi=m;
    else lo=m
  }
  return hi
}
// The fastest shot at this angle that stays under the lights.
export function capped(speed,elev,y0){
  if(elev<=.2||shoot(speed,elev,y0,-1,true).apex<=CEILING)return speed;
  return find(2,speed,16,v=>shoot(v,elev,y0,-1,true).apex>CEILING-.01)
}
export const speedFor=(elev,dist,y0)=>
  find(.5,130,H===STEP?18:12,v=>shoot(v,elev,y0).range>=dist);
// Fix the landing spot and find the lowest arc that clears the net by the
// margin. A low shuttle tight to the net needs a steep arc, which the ceiling
// cuts short. When nothing clears, play the steepest and let it hit the net.
export function arcOver(dist,y0,net,top,lo=-35,hi=78){
  const speed=e=>capped(speedFor(e,dist,y0),e,y0);
  const elev=find(lo*RAD,hi*RAD,H===STEP?12:9,e=>shoot(speed(e),e,y0,net).over>=top);
  return {elev,speed:speed(elev)}
}
// Fix the speed and aim at the landing spot, or just over the net if higher.
export function lineFor(speed,dist,y0,net,top){
  const from=-50*RAD,to=24*RAD;
  return Math.max(find(from,to,18,e=>shoot(speed,e,y0).range>=dist),
    find(from,to,18,e=>shoot(speed,e,y0,net).over>=top))
}

// Three buttons cover twelve strokes. The height of the shuttle and its
// distance from the net decide what each one turns into.
export function classify(kind,y,d){
  if(kind==='high')return y>=1.75?'clear':'lift';
  if(kind==='soft')return d<=2.3?'net':y>=1.75?'drop':'block';
  if(d<=1.5&&y>=1.6)return 'kill';
  return y>=2.1?'smash':y>=1.05?'drive':'push'
}
export const SERVES={high:'long',soft:'short',hard:'flick'};
const serving=new Set(Object.values(SERVES));
// Net shots get harder as the shuttle drops, and after a tight one.
export const fiddly=(type,y,tight)=>type==='net'?.3*clamp((1.35-y)/.95)+(tight?.16:0):
  type==='block'?.1*clamp((1.1-y)/.8):0;
export const gauss=random=>{
  let s=0;
  for(let i=0;i<4;i++)s+=random();
  return (s-2)*1.73
};
// Distance past the net, sideways reach, and how far aim moves the depth.
const targets={
  clear:[6,2.15,.4],lift:[5.95,2.1,.4],drop:[2,2.2,.4],net:[1,2.15,.3],block:[1.4,2.1,.4],
  smash:[4.5,2.25,1.1],kill:[3.4,2.1,.8],drive:[5.3,2.2,.8],push:[5.5,2.1,.6],
  long:[6.15,2.1,.3],short:[2.28,2.1,.15],flick:[5.7,2.1,.5]
};
const margins={drop:.22,net:.11,block:.22,drive:.24,push:.5,short:.14};
export function target(type,side,aim){
  const [deep,wide,span]=targets[type];
  return {x:aim.box??wide*clamp(aim.x,-1,1),z:-side*(deep+clamp(aim.d||0,-1,1)*span)}
}
// Power runs from 0 to 1. It flattens a clear, speeds up a smash and steadies
// a drop. Quality runs from 0 to 1 and spreads the direction, angle and speed.
// The flight alone then decides whether a poor shot lands in, out or in the net.
export function plan(kind,c,side,aim,quality,random,{power=.5,weak=1,tricky=0,float=0}={}){
  const d=Math.abs(c.z),type=serving.has(kind)?kind:classify(kind,c.y,d);
  const {x:tx,z:tz}=target(type,side,aim);
  const dx=tx-c.x,dz=tz-c.z,dist=Math.hypot(dx,dz);
  const net=dist*d/Math.abs(dz),x0=c.x+dx*d/Math.abs(dz),top=netTop(x0);
  let elev,speed,turn=null;
  const steep={
    clear:mix(35,21,power),lift:(d<2.6?56:mix(46,36,clamp((d-2.6)/3)))-11*power,long:50,flick:36
  }[type];
  if(steep){
    elev=steep*RAD;speed=capped(speedFor(elev,dist,c.y),elev,c.y);
    if(!(shoot(speed,elev,c.y,net).over>top+.3))({elev,speed}=arcOver(dist,c.y,net,top+.3,20))
  }else if(type==='smash'||type==='kill'){
    speed=(type==='kill'?mix(26,36,power):mix(41,60,power)*mix(.94,1.05,clamp((c.y-2.2)/.7)))*
      mix(.74,1,quality)*weak;
    const gap=top+.07+.012*net;
    elev=lineFor(speed,dist,c.y,net,gap);
    // Clearing the net can carry a smash past its target. Take off some pace,
    // then turn by the real range so it stays inside the sideline.
    while(speed>12&&shoot(speed,elev,c.y).range-net>6.1*dist/Math.abs(dz)){
      speed*=.88;elev=lineFor(speed,dist,c.y,net,gap)
    }
    turn=dx/Math.max(dist,shoot(speed,elev,c.y).range)
  }else ({elev,speed}=arcOver(dist,c.y,net,top+margins[type]+float));
  const spread=(1-quality+tricky*.42)*(serving.has(kind)?.7:type==='drop'||type==='net'?1-.3*power:1);
  const heading=turn===null?Math.atan2(dx,dz):dz<0?Math.PI-Math.asin(turn):Math.asin(turn);
  const azimuth=heading+gauss(random)*spread*5*RAD;
  elev+=gauss(random)*spread*4.2*RAD;speed*=1+gauss(random)*spread*.1;
  speed=capped(speed,elev,c.y);
  const h=speed*Math.cos(elev);
  return {type,speed,elev,vx:h*Math.sin(azimuth),vy:speed*Math.sin(elev),vz:h*Math.cos(azimuth)}
}
// A coarse arc for looking ahead.
export function trace(c,shot){
  const b={x:c.x,y:c.y,z:c.z,vx:shot.vx,vy:shot.vy,vz:shot.vz,age:0},path=[];
  let t=0;
  while(b.y>FLOOR&&t<4){
    advance(b,STEP*4);t+=STEP*4;
    path.push({t,x:b.x,y:b.y,z:b.z})
  }
  return path
}
