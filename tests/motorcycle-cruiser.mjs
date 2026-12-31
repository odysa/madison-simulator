// node tests/motorcycle-cruiser.mjs
// What makes the chrome cruiser recognisable, beside what motorcycle.mjs asks of
// every motorcycle: its outline, wheels, lamps, engine and mufflers, the gauge on
// its tank, its mirrors, its beat and its gears.
import assert from 'node:assert/strict';
import * as T from 'three';
import {Shape,joints,paint,plastic,rubber,lamp,brake,amber,vinyl,disc,mirror,clear,visor,tread,chrome} from '../src/motorcycle-shape.js';
import {cruiser} from '../src/motorcycle-cruiser.js';
import {paint as livery} from '../src/motorcycle-cruiser-paint.js';
import {Engine} from '../src/motorcycle-engine.js';
import {drawn} from './motorcycle-dash-ink.mjs';

const V=T.Vector3,RAD=Math.PI/180,{size,wheels,grips,sound,engine}=cruiser,near=(a,b,by,what)=>assert(Math.abs(a-b)<=by,`${what}: ${a}, not ${b}`);
near(size.wheelbase,1.651,.002,'wheelbase');near(size.length,2.288,.001,'length');near(size.height,1.165,.001,'height');near(size.seat,.658,.001,'height of the seat');
near(size.rake,30*RAD,1e-9,'rake');near(cruiser.trail,.104,1e-9,'trail');
// A wide bar, and a stretched rider whose feet are ahead of the hips.
assert(size.width>.95&&size.width<1.02&&grips[1][0]>.42,'a wide bar');
assert(cruiser.pose.foot[2]-cruiser.pose.hips[2]>.5&&cruiser.pose.lean<.25,'feet forward, back upright');
const model=await cruiser.load();
assert(!model.screen,'it has no windscreen');

const close=model.machine(2),corner=[new V(),new V(),new V()],hit=new V();
const {index:ix,attributes:{position:p,tile,joint,tint}}=close,ids=[...Array(tile.count).keys()],at=i=>new V().fromBufferAttribute(p,i);
// What is met first from a place outside in a direction: surface, color, point.
const seen=(from,way)=>{
  const ray=new T.Ray(new V(...from),new V(...way));let least=9,found;
  for(let i=0;i<ix.count;i+=3){
    corner.forEach((c,k)=>c.fromBufferAttribute(p,ix.getX(i+k)));
    if(!ray.intersectTriangle(...corner,true,hit)||hit.distanceTo(ray.origin)>=least)continue;
    const a=ix.getX(i);least=hit.distanceTo(ray.origin);found={id:tile.getX(a),x:hit.x,y:hit.y,z:hit.z,red:tint.getX(a)>2*tint.getY(a),dark:tint.getY(a)<.05}
  }
  return found
};
const side=(s,z,y)=>seen([s*2,y,z],[-s,0,0]),front=(x,y)=>seen([x,y,3],[0,0,-1]),back=(x,y)=>seen([x,y,-3],[0,0,1]);

// ---- The outline, measured in photos of the real machine
{
  for(const [z,y,id,what] of [[.14,.888,paint,'tank'],[-.31,.681,vinyl,'low seat'],[-.62,.806,vinyl,'pad behind it'],[-.90,.732,paint,'rear fender'],[.812,.660,paint,'front fender']]){
    const top=seen([id===paint&&z>0&&z<.5?.09:.045,2,z],[0,-1,0]);near(top.y,y,.012,'top of the '+what);assert.equal(top.id,id,what)
  }
  assert(Math.max(...ids.map(i=>p.getY(i)))<1.17&&!ids.some(i=>tile.getX(i)===clear),'nothing stands above the mirrors');
  for(const s of [1,-1])for(const [z,y,what] of [[.10,.80,'tank'],[.80,.60,'front fender'],[-.86,.69,'rear fender']]){const q=side(s,z,y);assert(q.id===paint&&q.red,'dark red '+what)}
  // The rear fender rests on a thick chrome strut with a red reflector.
  for(const s of [1,-1]){assert.equal(side(s,-.60,.630).id,chrome,'chrome strut');assert.equal(side(s,-.75,.619).id,brake,'reflector')}
}
// ---- Fat tires on solid plates with a ring of eleven webs
{
  for(const [own,r,half] of [['front',.318,.078],['rear',.318,.113]]){
    const {y,z}=wheels[own],tires=ids.filter(i=>tile.getX(i)===tread&&joint.getX(i)===joints[own]),wide=Math.max(...tires.map(i=>Math.abs(p.getX(i))));
    near(wheels[own].r,r,1e-9,own+' wheel');near(wide,half,.003,`half the width of the ${own} tire`);
    near(Math.max(...tires.map(i=>Math.hypot(p.getY(i)-y,p.getZ(i)-z))),r,.001,own+' tire');
    // Low sides: the bright rim begins at three quarters of the radius.
    near(Math.min(...tires.map(i=>Math.hypot(p.getY(i)-y,p.getZ(i)-z))),.2415,.004,own+' rim')
  }
  // The side without a disc of each wheel.
  const {y,z}=wheels.front,around=(r,n)=>Array.from({length:n},(_,k)=>{const a=(k+.5)*2*Math.PI/n,q=side(-1,z+r*Math.cos(a),y+r*Math.sin(a));return !!q&&q.x<.02});
  for(const r of [.10,.13,.16])assert(around(r,48).every(Boolean),'a hole in the front wheel at '+r);
  const ring=around(.195,330),webs=ring.filter((on,i)=>on&&!ring.at(i-1)).length;
  assert.equal(webs,11,'webs of the front wheel');assert(ring.filter(Boolean).length<.6*ring.length,'slots between the webs');
  // One disc on each wheel: on the left in front, on the right behind.
  const discs=(own,s)=>ids.some(i=>tile.getX(i)===disc&&joint.getX(i)===joints[own]&&s*p.getX(i)>0);
  assert(discs('front',1)&&!discs('front',-1)&&discs('rear',-1)&&!discs('rear',1),'brake discs')
}
// ---- The face: one big round lamp in a chrome shell between thick chrome fork covers
{
  assert.equal(front(0,.864).id,lamp);
  for(let k=0;k<12;k++){const a=k*Math.PI/6,q=front(.074*Math.cos(a),.864+.074*Math.sin(a));assert.equal(q.id,lamp,'a round lamp');const rim=front(.0885*Math.cos(a),.864+.086*Math.sin(a));assert.equal(rim.id,chrome,'chrome round the lamp')}
  for(const s of [1,-1]){
    for(const dx of [-.030,0,.030])assert.equal(front(s*(.139+dx),.850).id,chrome,'fork cover');
    assert(front(s*.139,.70).id===chrome&&front(s*.355,.990).id===lamp,'turn signal under the bar');
    assert.equal(side(s,.758,.427).id,amber,'reflector on the fork');
    // Both rear lamps are turn signals and stop lamps. There is none in the middle.
    assert.equal(back(s*.211,.618).id,lamp,'rear lamp')
  }
  const lamps=ids.filter(i=>tile.getX(i)===lamp&&p.getZ(i)<0);assert(lamps.every(i=>Math.abs(p.getX(i))>.17),'no lamp in the middle behind');
  assert.equal(back(0,.5895).id,brake,'reflector on the lip of the fender')
}
// ---- The big twin: black fins with 45 degrees between the cylinders, mufflers on the right
{
  // Where the finned block stands out to the left, across each cylinder at two heights above the crank.
  const lean=[1,-1].map(k=>{
    const a=k*22.5*RAD,[low,high]=[.22,.30].map(up=>{
      const place=d=>[.087+up*Math.sin(a)+d*Math.cos(a),.26+up*Math.cos(a)-d*Math.sin(a)],edge=way=>{let d=0;for(;d<.12;d+=.0025){const q=side(1,...place(way*d));if(!q||q.x<.068||q.x>.085)break}return way*d},from=edge(-1),to=edge(1);
      assert(to-from>.08&&to-from<.14,'a cylinder '+(to-from)+' wide');return place((from+to)/2)
    });
    return Math.atan2(high[0]-low[0],high[1]-low[1])/RAD
  });
  near(lean[0]-lean[1],45,5,'degrees between the cylinders');
  for(const s of [1,-1])for(const z of s>0?[.20,-.05]:[-.05])assert(side(s,z,.64).id===chrome,'chrome tops on the cylinders');
  // Dark behind them: the V stays open.
  assert(side(1,.083,.655)?.id!==chrome,'a gap between the tops');
  // Left: the chrome cover of the primary drive. Right: a chrome air cleaner.
  assert(side(1,0,.27).id===chrome&&side(-1,.15,.60).id===chrome,'chrome covers');
  const upper=side(-1,-.75,.345),low=side(-1,-.60,.2235);
  for(const [q,x] of [[upper,-.279],[low,-.2755]]){assert.equal(q.id,chrome,'a chrome muffler');near(q.x,x,.004,'a thick muffler')}
  assert(side(-1,-.93,.345).id===chrome&&!(side(-1,-.83,.2235)?.x<-.2),'the lower muffler is the shorter one');
  for(const y of [.345,.2225]){assert(back(-.235,y).dark&&back(-.235,y+.034).id===chrome,'a dark outlet');assert(!(back(.235,y)?.z<-.5),'both are on the right')}
}
// ---- From the seat: one round gauge on the tank behind a chrome bar, mirrors on the bar
{
  const built=make=>{const m=new Shape();make(m);return {m,ids:m.tile.map((_,i)=>i),at:i=>new V(...m.pos.slice(3*i,3*i+3))}};
  const still=built(m=>model.fixed(m)),turning=built(m=>model.steered(m,[]));
  const dial=still.ids.filter(i=>still.m.tile[i]===visor).map(still.at),middle=dial.reduce((a,q)=>a.add(q),new V()).divideScalar(dial.length);
  assert(dial.length>20&&!turning.m.tile.includes(visor),'the gauge does not turn with the bars');
  near(middle.x,0,.002,'gauge');near(middle.y,.970,.01,'gauge');near(middle.z,.195,.01,'gauge');
  for(const q of dial)near(q.distanceTo(middle),.0535,.0015,'a round gauge');
  // Its face is turned back and up to the rider.
  const face=new T.Plane().setFromCoplanarPoints(dial[0],dial[Math.floor(dial.length/3)],dial[Math.floor(dial.length*2/3)]).normal;near(Math.asin(Math.abs(face.y))/RAD,54,3,'the gauge looks up');
  // Filler cap on the right only. Paint left and right of the console.
  const down=(x,z)=>{const ray=new T.Ray(new V(x,2,z),new V(0,-1,0));let best;for(let i=0;i<still.m.idx.length;i+=3){const t=still.m.idx.slice(i,i+3);if(ray.intersectTriangle(...t.map(still.at),false,hit)&&(!best||hit.y>best.y))best={y:hit.y,id:still.m.tile[t[0]]}}return best};
  assert(down(-.112,.206).id===chrome&&down(.112,.206).id===paint,'filler cap');assert(down(0,.05).id===chrome&&down(.10,.05).id===paint&&down(-.10,.05).id===paint,'a chrome console');
  assert(cruiser.mirrorsOnBars&&!still.m.tile.includes(mirror));
  for(const s of [1,-1]){
    const glass=turning.ids.filter(i=>turning.m.tile[i]===mirror&&s*turning.at(i).x>0).map(turning.at),box=new T.Box3().setFromPoints(glass),n=glass.length,wide=box.getSize(new V()),mid=box.getCenter(new V());
    near(wide.x,.123,.006,'width of a mirror');near(wide.y,.080,.006,'height of a mirror');near(s*mid.x,.421,.006,'place of a mirror');near(mid.y,1.122,.006,'height of a mirror over the road');
    // Soft corners: no edge of its outline is long.
    const edges=glass.map((q,i)=>q.distanceTo(glass[(i+1)%n]));assert(Math.max(...edges)<.12*edges.reduce((a,b)=>a+b),'a mirror with soft corners');
    // Its rod comes from the bar and is chrome.
    assert(turning.ids.some(i=>turning.m.tile[i]===chrome&&turning.at(i).distanceTo(new V(s*.326,1.100,.256))<.008),'the rod of a mirror')
  }
  // The bar: chrome, swept back, with a clamp on each side of the middle.
  const bar=x=>turning.ids.filter(i=>turning.m.tile[i]===chrome).map(turning.at).filter(q=>q.distanceTo(new V(...x))<.02).length;
  for(const s of [1,-1])for(const q of [[.165,1.030,.352],[.213,1.064,.305]])assert(bar([s*q[0],q[1],q[2]])>5,'the bend of the bar');
  assert(turning.ids.filter(i=>turning.m.tile[i]===rubber).map(turning.at).every(q=>Math.abs(q.x)>.29),'rubber on the grips only');
  // Each clamp has a rear bolt with a dark socket. The yoke is narrow where it reaches back to its nut.
  const {tile,col}=turning.m,shine=i=>col[3*i+1],chromed=turning.ids.filter(i=>tile[i]===chrome);
  for(const s of [1,-1])assert(chromed.some(i=>shine(i)<.15&&turning.at(i).distanceTo(new V(s*.044,1.040,.358))<.01),'the socket of a rear bolt');
  assert(Math.max(...chromed.map(turning.at).filter(q=>q.y>.90&&q.y<.955&&q.z<.364&&q.z>.33&&Math.abs(q.x)<.10).map(q=>Math.abs(q.x)))<.04,'a narrow tongue');
  // White marks on the switches. The arrow on the lowest one points away from the middle:
  // one point is the farthest out, two are the farthest in.
  const [from,to]=grips.map(g=>new V(...g)),along=to.clone().sub(from).normalize(),up=new V(0,1,0).addScaledVector(along,-along.y).normalize();
  for(const s of [1,-1]){
    const marks=turning.ids.filter(i=>tile[i]===plastic&&shine(i)>.6&&s*turning.at(i).x>0).map(i=>{const q=turning.at(i);q.x*=s;q.sub(from);return [q.dot(along),q.dot(up)]});
    assert(marks.length>=15,'marks on the switches');
    const arrow=marks.filter(([,v])=>v<-.015).map(([u])=>u),out=Math.max(...arrow),into=Math.min(...arrow);
    assert.equal(arrow.length,7,'an arrow');assert(arrow.filter(u=>out-u<.001).length===1&&arrow.filter(u=>u-into<.001).length===2,'the arrow points outward')
  }
}
// ---- The red line on the tank bends softly in front of the seat
{
  const points=[...livery.matchAll(/vec2\((-?[\d.]+),(-?[\d.]+)\),vec2\((-?[\d.]+),(-?[\d.]+)\)/g)].map(q=>q.slice(1).map(Number)).filter(([z,,to])=>Math.abs(z)<.4&&Math.abs(to)<.4);
  assert(points.length>8,'the line on the tank');
  points.slice(1).forEach(([z,y,to,high],i)=>{const [a,b]=points[i],turn=Math.atan2(high-y,to-z)-Math.atan2(y-b,z-a);if(z<.1)assert(Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn)))<50*RAD,'a hard corner at '+z)})
}
// ---- Its dash: a dial from 0 to 130 mph with a needle, and a window with the numbers
{
  const show=values=>drawn(cruiser,{time:'9:41',trip:3.2,...values}),calm=await show({mph:24,gear:3,limit:25}),fast=await show({mph:31,gear:4,limit:25}),idle=await show({mph:0,gear:0,limit:0});
  for(const t of ['24','mph','3','25','9:41','3.2'])assert(calm.words.includes(t),'the dash does not show '+t);
  assert(!calm.lines.includes('#f0a63a')&&fast.lines.includes('#f0a63a'),'amber when over the limit');
  assert(!idle.words.includes('25')&&idle.texts.filter(t=>t.text==='N').every(t=>t.color==='#5fd28a')&&calm.texts.filter(t=>t.text==='N').every(t=>t.color!=='#5fd28a'),'the green N');
  // The numerals run clockwise from the lower left. The needle uses the same scale.
  const [,zero,step]=/\((\d+)\.\+([\d.]+)\*clamp\(pace/.exec(model.gauge).map(Number),[W,H]=cruiser.dash;assert.equal(W,H);
  for(let v=0;v<=130;v+=10){
    const all=idle.texts.filter(t=>t.text===String(v)&&t.size<40);assert.equal(all.length,1,'numeral '+v);
    const {x,y,size:tall}=all[0],a=Math.atan2(y-.35*tall-H/2,x-W/2)/RAD;near((a-zero-step*v+900)%360-180,0,1.5,'place of '+v)
  }
  near(zero,161,1e-9,'start of the scale');near(zero+130*step,375.5,.01,'end of the scale')
}
// ---- Its voice: 315 and 405 degrees between the beats, slow and heavy
{
  const [[a],[b,weak]]=sound.fire;assert.equal(sound.fire.length,2);near((b-a)*720,315,1e-9,'degrees to the second beat');near((1-b)*720,405,1e-9,'degrees to the next turn');assert(weak<.95,'one cylinder is the weaker one');
  assert.equal(engine.idle,850);assert.equal(engine.redline,5600);assert.deepEqual(engine.ratios,[9.311,6.454,4.793,3.882,3.307,2.790]);
  assert(sound.peaks.some(([hz,,db])=>hz<90&&db>4)&&sound.open[0]<250,'deep')
}
// ---- Its gears: up at 15, 25, 35, 45 and 55 mph, as its maker advises. Below 2500 a minute in town.
{
  const e=new Engine(cruiser),mph=.44704,ups=[];let v=0,last=0,most=0;
  for(let t=0;t<45;t+=1/60){v=Math.min(48*mph,v+.6/60);e.update({speed:v,throttle:.5},1/60);if(e.gear!==last){ups.push([last=e.gear,v/mph]);}most=Math.max(most,e.rpm)}
  assert.deepEqual(ups.map(([g])=>g),[1,2,3,4,5]);assert(most<2700,'revs in town: '+most);
  ups.slice(1).forEach(([,at],i)=>near(at,[15,25,35,45][i],2,'mph of a shift'))
}
console.log('The chrome cruiser: outline, wheels, lamps, twin, gauge, mirrors, beat and gears')
