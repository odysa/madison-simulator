// node tests/motorcycle-tourer.mjs
// What makes the red touring motorcycle recognisable, beside what motorcycle.mjs asks of
// every motorcycle. The numbers here were read from drawings, photos and data sheets of
// the real machine, not from its files. Meters, +z forward, +y up, +x the rider's left.
import assert from 'node:assert/strict';
import * as T from 'three';
import {bikeOf} from '../src/motorcycle-garage.js';
import {Engine} from '../src/motorcycle-engine.js';
import {Shape,steering,paint,plastic,metal,steel,lamp,amber,chain,disc,tread,mirror,visor,chrome} from '../src/motorcycle-shape.js';

const near=(a,b,by,what)=>assert(Math.abs(a-b)<=by,`${what}: ${a}, not ${b}`);
const bike=bikeOf('tourer'),model=await bike.load();

// Corners and triangles of a part, with its surface and color.
function read({position,tint,tile,joint},index,scale=1){
  const all=Array.from({length:index.length/3},(_,k)=>{
    const i=index[3*k],p=[0,1,2].map(e=>[0,1,2].map(a=>position[3*index[3*k+e]+a]));
    return {p,id:tile[i],joint:joint?.[i]??0,color:[0,1,2].map(a=>tint[3*i+a]/scale)}
  });
  all.points=all.flatMap(t=>t.p);return all
}
const parts=test=>{const list=solid.filter(test);list.points=list.flatMap(t=>t.p);return list};
const span=(points,axis)=>{const v=points.map(p=>p[axis]);return [Math.min(...v),Math.max(...v)]};
const g=model.machine(2),a=g.attributes;
const solid=read({position:a.position.array,tint:a.tint.array,tile:a.tile.array,joint:a.joint.array},g.index.array,255);
const pane=model.glazing(2),glass=read({position:pane.attributes.position.array,tint:pane.attributes.tint.array,tile:pane.attributes.tile.array},pane.index.array,255);
// Where a plane across one axis meets the surface.
function cut(list,axis,at){
  const hits=[];
  for(const {p} of list)for(let k=0;k<3;k++){
    const u=p[k],v=p[(k+1)%3];if((u[axis]-at)*(v[axis]-at)>0||u[axis]===v[axis])continue;
    const t=(at-u[axis])/(v[axis]-u[axis]);hits.push(u.map((q,i)=>q+(v[i]-q)*t))
  }
  return hits
}
const top=z=>Math.max(...cut(body,2,z).map(p=>p[1])),half=(z,low,high,list=body)=>Math.max(...cut(list,2,z).filter(p=>p[1]>low&&p[1]<high).map(p=>p[0]));
const body=parts(t=>t.joint===0),red=parts(t=>t.id===paint&&t.color[0]>.3&&t.color[0]>3*t.color[1]);

// ---- Outline from the side: nose, screen, the dip of the seat, the block of luggage
near(span(solid.points,2)[1]-span(solid.points,2)[0],2.615,.02,'length');near(span(solid.points,2)[1],1.165,.015,'the front tire ends');
near(span(red.points.filter(p=>p[1]>.78),2)[1],.885,.02,'tip of the nose, behind the front of the wheel');
near(span(glass.points,1)[1],1.44,.012,'edge of the lowered screen');
{ // It lies back at about 45 degrees.
  const mid=glass.points.filter(p=>Math.abs(p[0])<.02).sort((p,q)=>p[1]-q[1]),[low,high]=[mid[0],mid.at(-1)];
  near(Math.atan2(high[1]-low[1],low[2]-high[2])*180/Math.PI,45,6,'slope of the screen');near(low[2],.735,.04,'foot of the screen')
}
for(const [z,y,by,what] of [[-.38,.750,.02,'seat'],[-.20,.800,.03,'front of the seat'],[-.58,.875,.04,'step to the passenger'],[-1.06,1.27,.012,'backrest'],[-1.25,1.115,.02,'trunk'],[-1.35,1.075,.03,'end of the trunk'],[.0,.925,.02,'tank']])near(top(z),y,by,what+' at z '+z);
near(span(solid.points,2)[0],-1.45,.02,'end of the trunk');
assert(top(-.38)<top(-1.06)-.45&&top(-.38)<top(.43)-.4,'a low armchair between dash and trunk');
// Widths: fairing, narrow at the knees, engine, cases, trunk, mirrors.
near(half(.40,.70,.90),.36,.03,'fairing');near(half(-.10,.62,.80),.215,.03,'at the knees');
near(half(.30,.38,.48),.365,.012,'engine cover');near(half(-.95,.45,.72),.425,.02,'side case');near(half(-1.05,.85,1.05),.375,.02,'trunk');
near(span(solid.points,0)[1],.537,.012,'tip of the mirror');
// All the luggage is painted: two cases and a trunk behind the rider, on both sides.
for(const s of [-1,1]){
  assert(red.points.some(p=>p[0]*s>.40&&p[2]<-.8&&p[1]>.4&&p[1]<.75),'a side case is missing');
  assert(red.points.some(p=>p[0]*s>.33&&p[2]<-.8&&p[1]>.85),'the trunk is missing')
}
{ // Deep red, not pink and not purple.
  const [r,q,b]=red.reduce((s,t)=>s.map((v,k)=>v+t.color[k]/red.length),[0,0,0]);
  assert(r>.34&&r<.60&&q<.12&&b<.16&&b>=q*.8,`red paint ${[r,q,b].map(v=>v.toFixed(2))}`)
}

// ---- Wheels: 130/70-18 and 200/55-16, two discs in front and one behind, no chain
for(const [joint,r,w,z,many,large] of [[1,.319,.065,.8475,2,.160],[2,.314,.100,-.8475,1,.158]]){
  const tire=parts(t=>t.joint===joint&&t.id===tread).points,[x0,x1]=span(tire,0),[y0,y1]=span(tire,1),[z0,z1]=span(tire,2);
  near((y1-y0)/2,r,.003,'tire radius');near((x1-x0)/2,w,.003,'tire width');near((z0+z1)/2,z,.004,'axle');
  const plates=parts(t=>t.joint===joint&&t.id===disc).points,places=new Set(plates.map(p=>Math.round(p[0]*20)));
  assert.equal(places.size,many,'brake discs on one wheel');
  near(Math.max(...plates.map(p=>Math.hypot(p[1]-(y0+y1)/2,p[2]-(z0+z1)/2))),large,.003,'brake disc')
}
assert(!solid.some(t=>t.id===chain),'a shaft turns the rear wheel');
near(span(parts(t=>t.joint===2&&t.id===disc).points,0)[1],-.10,.015,'the rear disc is on the right');
{ // One broad cast arm beside the wheel with a long amber reflector, in place of fork tubes.
  const arm=parts(t=>t.id===amber).points,left=arm.filter(p=>p[0]>0);
  assert(left.length&&left.length*2===arm.length,'reflectors on both arms');
  const [y0,y1]=span(left,1);near(y0,.394,.02,'reflector, lower end');near(y1,.543,.02,'reflector, upper end')
}

// ---- Flat six: a wide black box on each side with three bolts and three ribs
for(const s of [-1,1]){
  const box=parts(t=>t.joint===0&&t.p.every(p=>p[0]*s>.17&&p[2]>.08&&p[2]<.60&&p[1]>.28&&p[1]<.52)&&t.id===plastic).points;
  assert(box.length>60,'the engine is missing on one side');near(span(box,2)[1],.56,.02,'front of the engine');
}
{ // The right cylinders sit 28 mm further forward. Their silver covers and pipes show it.
  const head=s=>span(parts(t=>t.joint===0&&t.id===metal&&t.p.every(p=>p[0]*s>.19&&p[0]*s<.335&&p[1]>.500&&p[1]<.575&&p[2]>.1&&p[2]<.42)).points,2)[1];
  near(head(-1)-head(1),.028,.004,'offset of the cylinders')
}
{ // Three pipes run into one six-sided muffler per side with a slanted end.
  for(const s of [-1,1]){
    const pipe=parts(t=>t.joint===0&&t.id===chrome&&t.p.every(p=>p[0]*s>.13&&p[1]<.40)),mouth=span(pipe.points,2)[0];
    near(mouth,-1.31,.05,'end of the muffler');near(Math.max(...pipe.points.map(p=>p[0]*s)),.345,.03,'side of the muffler');
    const below=cut(parts(t=>t.joint===0&&t.p.every(p=>p[0]*s>.16&&p[0]*s<.30&&p[1]<.30&&p[2]>.10&&p[2]<.40)&&[chrome,steel].includes(t.id)),1,.230).map(p=>p[2]).sort((p,q)=>p-q);
    const groups=below.filter((z,i)=>!i||z-below[i-1]>.03).length;assert.equal(groups,3,'pipes on one side')
  }
}

// Triangles sorted from right to left, so that each one meets only its neighbors.
const list=({pos,idx,tile,col},m=new T.Matrix4())=>Array.from({length:idx.length/3},(_,k)=>{
  const i=idx[3*k],p=[0,1,2].map(e=>new T.Vector3().fromArray(pos,3*idx[3*k+e]).applyMatrix4(m));
  return {p,look:[tile[i],...[0,1,2].map(a=>col[3*i+a])],tri:new T.Triangle(...p),box:new T.Box3().setFromPoints(p)}
}).sort((a,b)=>a.box.min.x-b.box.min.x);
const beside=all=>{
  const wide=Math.max(...all.map(t=>t.box.max.x-t.box.min.x));
  return function*({box}){
    let low=0,high=all.length;while(low<high){const k=low+high>>1;if(all[k].box.min.x<box.min.x-wide)low=k+1;else high=k}
    for(;all[low]?.box.min.x<=box.max.x;low++)if(box.intersectsBox(all[low].box))yield all[low]
  }
};
const hit=new T.Vector3(),ray=new T.Ray();
// An edge of a goes through b.
const through=(a,b)=>[0,1,2].some(k=>{
  const from=a.p[k],to=a.p[(k+1)%3];ray.set(from,to.clone().sub(from).normalize());
  return ray.intersectTriangle(...b.p,false,hit)&&hit.distanceTo(from)<from.distanceTo(to)
});
{ // Nothing floats: each part touches another one or lies up to 4 mm above it.
  const mesh=({attributes:{position,tile,tint},index})=>list({pos:position.array,tile:tile.array,col:Array.from(tint.array,v=>v/255),idx:index.array});
  const all=[...mesh(g),...mesh(pane)].sort((a,b)=>a.box.min.x-b.box.min.x),around=beside(all),part=new Map(),end=k=>{while(part.get(k)!==k)k=part.get(k);return k};
  const key=v=>v.toArray().map(q=>Math.round(q*1e5)).join(),far=new Map();
  for(const t of all){const [a,b,c]=t.p.map(v=>{const k=key(v);if(!part.has(k))part.set(k,k);return end(k)});part.set(a,c);part.set(end(b),c)}
  for(const t of all)t.part=end(key(t.p[0]));
  const close=(a,b)=>a.p.some(v=>b.tri.closestPointToPoint(v,hit).distanceTo(v)<.004)||through(a,b);
  for(const t of all)if(far.get(t.part)!==false){
    far.set(t.part,t);for(const o of around({box:t.box.clone().expandByScalar(.004)}))if(o.part!==t.part&&(close(t,o)||close(o,t))){far.set(t.part,false);break}
  }
  for(const t of far.values())assert(!t,`a part floats at ${t&&t.p[0].toArray().map(v=>v.toFixed(3))}`);
  // Seen along `way`, nothing covers these triangles.
  const clear=(what,way,test)=>{
    const own=all.filter(t=>test(t,t.p.map(v=>v.toArray())));assert(own.length>7,`${what} is missing`);
    for(const t of own){t.tri.getMidpoint(ray.origin);ray.direction.set(...way(ray.origin));assert(!all.some(o=>o!==t&&ray.intersectTriangle(...o.p,false,hit)&&hit.distanceTo(ray.origin)<.1),`${what} is cut at ${ray.origin.toArray().map(v=>v.toFixed(3))}`)}
  };
  const light=t=>t.look[0]===plastic&&t.look[1]>.33;
  clear('the gray band under the back pad',()=>[0,.45,.9],(t,p)=>light(t)&&p.every(([x,y,z])=>Math.abs(x)<.20&&y>.97&&y<1.14&&z<-.88&&z>-1.02)&&t.tri.getNormal(hit).z>.3);
  clear('the bright welt of the seat',v=>[Math.sign(v.x),0,0],(t,p)=>light(t)&&p.every(([x,y,z])=>Math.abs(x)>.16&&y>.77&&y<.84&&z<-.55&&z>-.87));
  // From ahead the painted housing hides the glass of a mirror and its black rim.
  const back=all.filter(t=>[mirror,plastic].includes(t.look[0])&&t.p.every(v=>Math.abs(v.x)>.37&&v.y>1.03&&v.z>.41&&v.z<.47)),shell=all.filter(t=>t.look[0]===paint&&t.look[1]>.2&&t.p.every(v=>v.y>1));
  assert(back.length>40,'the mirrors are missing');
  for(const v of back.flatMap(t=>t.p)){ray.origin.set(v.x*.9995,v.y,2);ray.direction.set(0,0,-1);assert(shell.some(t=>ray.intersectTriangle(...t.p,false,hit)),`a mirror sticks out of its housing at ${v.toArray().map(q=>q.toFixed(3))}`)}
}

// ---- Lamps: a V of two headlamps, one round lamp in each engine cover, signals in the mirrors, red wedges behind
{
  const lamps=parts(t=>t.id===lamp&&t.joint===0),where=(x0,x1,y0,y1,z0,z1)=>[-1,1].every(s=>lamps.points.some(([x,y,z])=>x*s>=x0&&x*s<=x1&&y>=y0&&y<=y1&&z>=z0&&z<=z1));
  assert(where(.26,.30,.97,1.02,.58,.68),'outer end of the headlamps');assert(where(0,.05,.78,.89,.85,.90),'both lamps meet at the nose');
  assert(where(.21,.29,.36,.43,.54,.58),'round lamps in the engine');
  assert(where(.47,.52,1.08,1.14,.44,.52)&&where(.34,.38,1.06,1.12,.54,.60),'signals across the front of the mirrors');
  assert(where(.34,.38,.66,.71,-1.25,-1.05)&&where(.07,.17,.59,.68,-1.27,-1.05),'red wedges on the cases');
  assert(!lamps.points.some(p=>p[2]>.91),'no lamp ahead of the nose')
}

// ---- What the rider has in front of him
const seat=new Shape();model.fixed(seat);
const near2=read({position:seat.pos,tint:seat.col,tile:seat.tile},seat.idx);
const only=test=>near2.filter(test).flatMap(t=>t.p);
{ // Mirrors: a kite with six corners in a wing that grows out of the fairing.
  assert.equal(bike.mirrorsOnBars,false,'the mirrors stay with the fairing');
  for(const s of [-1,1]){
    const kite=only(t=>t.id===mirror&&t.p[0][0]*s>0),corners=new Set(kite.map(p=>p.map(v=>v.toFixed(3)).join()));
    assert.equal(corners.size,6,'corners of a mirror');
    for(const [x,y] of [[.514,1.150],[.376,1.159],[.396,1.109],[.427,1.052],[.523,1.065],[.531,1.113]])
      assert(kite.some(p=>Math.hypot(p[0]*s-x,p[1]-y)<.012),`the mirror has no corner near ${x}, ${y}`);
    near(kite.reduce((n,p)=>n+p[2]/kite.length,0),.44,.03,'place of the mirror');
    assert(red.points.some(p=>p[0]*s>.50&&p[1]>1.10),'the mirror housing is painted')
  }
}
{ // A silver frame with six corners, .52 m wide, leaning back, and a screen of 154 mm.
  const band=only(t=>t.id===metal&&Math.min(...t.color)>.6&&t.p.every(p=>p[1]>1.055&&p[2]>.37&&p[2]<.50));
  near(span(band,0)[1],.258,.006,'half width of the dash');near(span(band,0)[0],-.258,.006,'half width of the dash');
  near(span(band,1)[1],1.232,.006,'top of the dash');near(span(band,1)[0],1.064,.008,'lowest corners of the dash');
  for(const s of [-1,1])for(const [x,y] of [[.135,1.220],[.248,1.135],[.258,1.096],[.120,1.064]])assert(band.some(p=>Math.hypot(p[0]*s-x,p[1]-y)<.012),`the dash has no corner near ${x}, ${y}`);
  assert(!band.some(p=>Math.abs(p[0])<.05&&p[1]<1.09),'the frame rises under the screen');
  const slope=Math.atan2(...[2,1].map(k=>{const [hi,lo]=[1,0].map(e=>band.filter(p=>Math.abs(p[1]-span(band,1)[e])<.004));return Math.abs(hi[0][k]-lo[0][k])}))*180/Math.PI;
  near(slope,20,5,'the dash leans back');
  const dials=only(t=>t.id===steel&&t.p.every(p=>p[1]>1.08&&p[2]>.38&&p[2]<.48));
  for(const s of [-1,1]){
    const ring=dials.filter(p=>p[0]*s>.04),[x0,x1]=span(ring,0),[y0,y1]=span(ring,1);
    near((y1+y0)/2,1.144,.012,'height of a clock');near((s>0?x1:-x0)-.05,.1155,.008,'place of a clock');near((y1-y0)/2,.049,.006,'size of a clock')
  }
  const pictures=near2.filter(t=>t.id===visor).flatMap(t=>t.p);
  near(span(pictures.filter(p=>Math.abs(p[0])<.0785),0)[1]*2,.154,.006,'width of the screen')
}
{ // The console below it: silver rails and one big round knob in the middle.
  const knob=only(t=>[metal,steel,chrome].includes(t.id)&&t.p.every(p=>Math.abs(p[0])<.045&&p[2]>.20&&p[2]<.31&&p[1]>1.03));
  assert(knob.length>60,'the big knob is missing');near(span(knob,0)[1],.037,.006,'size of the knob');near((span(knob,0)[1]+span(knob,0)[0]),0,.002,'the knob is in the middle')
}
const still=list(seat),around=beside(still);
{ // The bars turn to both stops without going through the dash or the console.
  const turning=new Shape();model.steered(turning,[]);
  for(const angle of [0,.25,-.25,bike.size.lock,-bike.size.lock]){
    const m=new T.Matrix4();steering(m,angle,bike);
    for(const t of list(turning,m))for(const other of around(t))
      assert(!through(t,other)&&!through(other,t),`turned by ${angle.toFixed(2)} the bars go through a fixed part at ${t.p[0].toArray().map(v=>v.toFixed(3))}`)
  }
}
{ // Two parts in one plane at one place would flicker.
  const facing=t=>t.normal??=t.tri.getNormal(new T.Vector3()),inside=(a,b)=>[[1,1,1],[4,1,1],[1,4,1],[1,1,4]].some(w=>{
    hit.set(0,0,0);a.p.forEach((v,k)=>hit.addScaledVector(v,w[k]/(w[0]+w[1]+w[2])));
    return Math.abs(hit.clone().sub(b.p[0]).dot(facing(b)))<.0002&&b.tri.containsPoint(hit)
  });
  for(const t of still)if(t.tri.getArea()>4e-6)for(const other of around(t))
    if(other.tri.getArea()>4e-6&&t.look.some((v,k)=>Math.abs(v-other.look[k])>.05)&&Math.abs(facing(t).dot(facing(other)))>.9999)
      assert(!inside(t,other),`two parts lie in the same place at ${t.p[0].toArray().map(v=>v.toFixed(3))}`)
}
{ // Nothing fixed stands before the glass of a mirror, up to its edge.
  for(const {p} of still.filter(t=>t.look[0]===mirror))for(const w of [[1,1,1],[18,1,1],[1,18,1],[1,1,18],[9,9,1],[1,9,9],[9,1,9]]){
    const at=new T.Vector3();p.forEach((v,k)=>at.addScaledVector(v,w[k]/(w[0]+w[1]+w[2])));
    ray.origin.set(0,bike.view.y,bike.view.z);ray.direction.copy(at).sub(ray.origin).normalize();const far=at.distanceTo(ray.origin)-.001;
    assert(!still.some(t=>ray.intersectTriangle(...t.p,false,hit)&&hit.distanceTo(ray.origin)<far),`a part covers a mirror at ${at.toArray().map(v=>v.toFixed(3))}`)
  }
}
{ // Full lean moves the head .09 m aside. From there no road shines through between
  // the black blade beside the knee and the mesh in front of it.
  for(const s of [-1,1])for(let y=.66;y<.72;y+=.004)for(let z=.26;z<.30;z+=.003){
    ray.origin.set(s*.089,1.491,bike.view.z);ray.direction.set(s*.325,y,z).sub(ray.origin).normalize();
    assert(still.some(t=>ray.intersectTriangle(...t.p,false,hit)),`a slit at ${s*.325}, ${y.toFixed(3)}, ${z.toFixed(3)}`)
  }
}

// ---- The dash: what is written where
const [W,H]=bike.dash;
function show(state){
  const words=[],boxes=[],c=new Proxy({},{get:(t,k)=>k in t?t[k]:()=>{},set:(t,k,v)=>{t[k]=v;return true}});
  let shift=[0,0],saved=[];
  c.save=()=>saved.push(shift);c.restore=()=>{shift=saved.pop()};c.translate=(x,y)=>{shift=[shift[0]+x,shift[1]+y]};
  model.face(c,state,{W,H,text:(t,x,y,size)=>words.push({t:String(t),x:x+shift[0],y:y+shift[1],size}),box:(...b)=>boxes.push(b)});
  return {words,boxes}
}
{
  const {words}=show({mph:37,gear:4,limit:35,time:'9:41',trip:12.3}),find=t=>words.filter(w=>w.t===t);
  const speed=find('37')[0],sign=find('LIMIT')[0],trip=find('12.3')[0],gear=find('4').sort((p,q)=>q.size-p.size)[0];
  assert(speed&&sign&&trip&&gear&&find('9:41').length,'speed, limit, trip, gear and time');
  assert.equal(speed.size,Math.max(...words.map(w=>w.size)),'the speed is the largest figure');
  // On the canvas the screen is above, the left cluster below left, the right one below right.
  assert(speed.y<290&&sign.y<290&&find('35').some(w=>w.y<290),'speed and limit on the color screen');
  assert(trip.y>290&&trip.x<256,'the trip in the left corner');assert(gear.y>290&&gear.x>256,'the gear in the rev counter');
  // Speedometer left: 0 straight down, 60 almost at the left, 130 at the upper right. Rev counter right: 0 to 8.
  const dial=words.filter(w=>w.y>290&&/^\d+$/.test(w.t)&&w!==gear),left=dial.filter(w=>w.x<256),right=dial.filter(w=>w.x>=256);
  assert.deepEqual(left.map(w=>+w.t),[0,10,20,30,40,50,60,70,80,90,100,110,120,130]);assert.deepEqual(right.map(w=>+w.t),[0,1,2,3,4,5,6,7,8]);
  const mean=(list,k)=>list.reduce((n,w)=>n+w[k],0)/list.length;
  const zero=left[0],sixty=left[6],end=left[13];
  assert(zero.y>sixty.y+30&&sixty.x<zero.x-30&&end.x>zero.x+10&&end.y<zero.y-60,'the speed runs clockwise from straight down');
  assert(right[0].x<right[8].x-60&&right.every(w=>w.y<right[8].y+20)&&right[4].y<right[0].y,'the revs go over the top');
  assert(Math.abs(mean(right,'x')-mean(left,'x'))>120,'two clocks far apart');
  // Both needles point at the printed figures: 1.58 degrees for one mph, 15 for a thousand revs.
  const [hubR,hubL]=[...model.gauge.matchAll(/vec2\(([\d.]+),([\d.]+)\)/g)].map(m=>[+m[1],+m[2]]);
  const [,zero2,step2]=model.gauge.match(/([\d.]+)\+([\d.]+)\*clamp\(revs/).map(Number),[,step1]=model.gauge.match(/([\d.]+)\*clamp\(pace/).map(Number);
  near(step1,1.58,.01,'speedometer');near(step2,15,.1,'rev counter');
  for(const [list,[x,y],at] of [[left,hubL,v=>step1*v],[right,hubR,v=>zero2+step2*v]])for(const w of list){
    const a=at(+w.t)*Math.PI/180,u=w.x-x,v=w.y-w.size*.33-y;
    assert(-Math.sin(a)*u+Math.cos(a)*v>.999*Math.hypot(u,v),`the needle misses the figure ${w.t}`)
  }
  // Nothing is written under the hub of a needle, 12.5 pixels wide.
  for(const w of words)for(const [x,y] of [hubL,hubR])
    assert(Math.abs(w.x-x)>12.5+w.t.length*w.size*.28||Math.abs(w.y-w.size*.35-y)>12.5+w.size*.36,`"${w.t}" is hidden under a needle`);
  assert(!show({mph:20,gear:2,limit:0,time:'1:00',trip:0}).words.some(w=>w.t==='LIMIT'),'no sign without a limit')
}
// ---- Six even beats, two quiet ones in a row, one main tone at a twentieth of the revs
{
  const {fire}=bike.sound,beats=fire.map(f=>f[0]),force=fire.map(f=>f[1]);
  assert.equal(fire.length,6);beats.forEach((b,i)=>near(b,i/6,1e-6,'an even beat every 120 degrees'));
  // Order 1-4-5-2-3-6: cylinders 2 and 3 have the narrow pipes.
  const quiet=[...force].sort((p,q)=>p-q).slice(0,2).map(v=>force.indexOf(v)).sort();assert.deepEqual(quiet,[3,4],'cylinders 2 and 3 are the quiet ones');
  const tone=k=>Math.hypot(...[Math.cos,Math.sin].map(f=>fire.reduce((n,[at,v])=>n+v*f(2*Math.PI*k*at),0)));
  for(const k of [1,2,3,4,5])assert(tone(k)<.12*tone(6),`tone ${k} breaks the hum`);
  near(6*bike.engine.idle/120,36.5,1.5,'hum at idle in Hz');
  assert.equal(bike.engine.redline,6000);assert(bike.sound.horn.every(f=>f<450),'two low tones of a horn')
}
{ // It rolls through town at very few revs. Third gear at 25 mph, fifth at 45.
  const motor=new Engine(bike),run=mph=>{for(let i=0;i<400;i++)motor.update({speed:mph*.44704,throttle:.3},.05);return motor};
  for(const [mph,gear,revs] of [[25,3,1640],[45,5,1900]]){const m=run(mph);assert.equal(m.gear,gear,`gear at ${mph} mph`);near(m.rpm,revs,90,`revs at ${mph} mph`)}
}
console.log('The touring motorcycle: outline, luggage, flat six, lamps, tires, mirrors, dash and firing order are its own')
