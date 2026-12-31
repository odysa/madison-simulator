// node tests/motorcycle-vfour.mjs
// What makes the red four-cylinder motorcycle recognisable, beside what motorcycle.mjs
// asks of every motorcycle. Sizes come from its data sheet and from its photos.
import assert from 'node:assert/strict';
import * as T from 'three';
import {Shape,paint,metal,steel,chrome,mirror,lamp,disc,tread,chain,rubber,visor,shellPaint} from '../src/motorcycle-shape.js';
import {bikeOf} from '../src/motorcycle-garage.js';
import {Engine} from '../src/motorcycle-engine.js';
import {drawn} from './motorcycle-dash-ink.mjs';

const V=T.Vector3,bike=bikeOf('vfour'),model=await bike.load(),{size,wheels,grips,engine,sound}=bike;
const near=(a,b,by,what)=>assert(Math.abs(a-b)<=by,`${what}: ${a}, not ${b}`);

// ---- Numbers of the data sheet
near(size.wheelbase,1.477,.001,'wheelbase');near(size.rake*180/Math.PI,24,.01,'rake');near(bike.trail,.098,.001,'trail');near(size.seat,.857,.005,'seat height');
near(size.length,2.11,.015,'length');near(size.body,.75,.004,'width over the bar ends');near(size.width,.82,.015,'width over the mirrors');near(size.height,1.188,.006,'top of the screen');
near(wheels.front.r,.2995,.001,'front tire 120/70 on 17 inches');near(wheels.rear.r,.336,.001,'rear tire 200/60 on 17 inches');
near(2*wheels.front.w,.124,.004,'front tire width');near(2*wheels.rear.w,.198,.004,'rear tire width');
// Low bars that fall away and back, below the top of the tank. Feet high and behind the hips' middle.
assert(grips.every(([,y])=>y<.90)&&grips[0][1]-grips[1][1]>.03&&grips[0][2]-grips[1][2]>.045,'clip-on bars');
assert(bike.pose.lean>.75&&bike.pose.foot[1]>.5&&bike.pose.foot[2]<-.3,'the rider leans far forward');

// ---- What is met first from a place outside: surface, color, point
const close=model.machine(2),{index,attributes:{position,tile,tint}}=close,corner=[new V(),new V(),new V()],hit=new V();
const seen=(from,way)=>{
  const ray=new T.Ray(new V(...from),new V(...way));let least=9,found;
  for(let i=0;i<index.count;i+=3){
    corner.forEach((c,k)=>c.fromBufferAttribute(position,index.getX(i+k)));
    if(!ray.intersectTriangle(...corner,true,hit)||hit.distanceTo(ray.origin)>=least)continue;
    const a=index.getX(i),[r,g,b]=[tint.getX(a),tint.getY(a),tint.getZ(a)];least=hit.distanceTo(ray.origin);
    found={id:tile.getX(a),x:hit.x,y:hit.y,z:hit.z,red:r>2.5*Math.max(g,b)&&r>.3,gold:r>1.8*b&&g>1.3*b&&r>.3,pale:Math.min(r,g,b)>.5&&Math.max(r,g,b)<1.1*Math.min(r,g,b),dark:Math.max(r,g,b)<.26}
  }
  return found
};
const from={top:(z,x=.002)=>seen([x,2,z],[0,-1,0]),front:(x,y)=>seen([x,y,3],[0,0,-1]),back:(x,y)=>seen([x,y,-3],[0,0,1])};
const part=(id,keep=()=>true)=>{const box=new T.Box3();for(let i=0;i<tile.count;i++){const p=new V().fromBufferAttribute(position,i);if(tile.getX(i)===id&&keep(p))box.expandByPoint(p)}return box};
// The outline: a long low tank, a deep seat, a high pointed tail.
for(const [z,y,what] of [[.15,.990,'red cover of the tank'],[.06,1.003,'filler cap'],[-.05,.980,'back of the tank'],[-.29,.859,'seat'],[-.60,1.036,'hump behind the seat']])near(from.top(z).y,y,.012,what);
assert(from.top(.15).red&&from.top(.06).id===steel&&from.top(-.05).dark,'red cover, silver cap, black stripe');
// The nose climbs to two ears beside the screen.
for(const [z,y] of [[.77,.846],[.68,.949],[.60,1.007],[.50,1.079]])near(from.top(z,.13).y,y,.012,'edge of the nose at '+z);
assert(from.front(.002,.84).red&&from.front(.002,.84).z>.79,'red between the lamps');
// Half the width of the bare metal at a height.
const widest=(s,y)=>Math.max(...[.13,.11,.09,.07,.05,.03].map(z=>{const at=seen([s*2,y,z],[-s,0,0]);return at.id===chrome?s*at.x:0}));
for(const s of [1,-1]){
  const side=(z,y)=>seen([s*2,y,z],[-s,0,0]),what=s>0?'left ':'right ';
  for(const [z,y,x,name] of [[.45,.75,.261,'shoulder'],[.35,.65,.231,'upper panel'],[.30,.40,.197,'lower panel'],[.30,.28,.167,'belly'],[-.60,.95,.159,'tail']]){
    const at=side(z,y);assert(at.id===paint&&at.red,what+name+' is not red');near(s*at.x,x,.015,what+name)
  }
  for(const [z,y] of [[-.05,.90],[.20,.95]])assert(side(z,y).id===chrome&&side(z,y).pale,what+'brushed aluminum tank');
  // The metal is widest at a shoulder high up. The knees go in below it.
  near(widest(s,.92),.195,.008,what+'shoulder of the tank');assert(widest(s,.92)-widest(s,.86)>.02,what+'no room for the knees');
  assert(side(-.20,.24).dark&&side(-.20,.24).id===metal,what+'low silencer under the engine');
  // Slim lamps low in the nose under a light brow, and a black mouth between them.
  for(const [x,y] of [[.10,.775],[.15,.80]])assert.equal(from.front(s*x,y).id,lamp,what+'lamp');
  assert(from.front(s*.10,.72).id!==lamp&&from.front(s*.10,.84).red,what+'lamp is not slim');
  assert(from.front(s*.06,.71).dark,what+'side of the air intake');
  // No road shows between the radiator and the fairing.
  for(let y=.56;y<.72;y+=.02)for(let x=.10;x<.215;x+=.0025)assert(from.front(s*x,y)?.z>.2,what+`gap beside the radiator at ${x.toFixed(3)},${y.toFixed(2)}`);
  // Two wing planes with air between them, closed by a plate at the outside.
  const planes=[];for(let y=.62;y<.78;y+=.001){const at=from.front(s*.30,y);if(at?.red&&at.z>.6&&planes.at(-1)!==true)planes.push(true);else if(!(at?.red&&at.z>.6)&&planes.at(-1))planes.push(false)}
  assert.equal(planes.filter(Boolean).length,2,what+'wings: two planes');
  assert(from.front(s*.343,.68).red,what+'end plate');
  // Gold fork, two big discs in front, and an open outlet at the back of the silencer.
  assert(from.front(s*.111,.60).gold,what+'gold fork leg');
  const axle=side(wheels.front.z,wheels.front.y+.016);assert(axle.id===steel&&axle.pale&&s*axle.x>.13,what+'bright ring of the front axle');
  const plate=part(disc,p=>p.z>0&&p.x*s>0);near((plate.max.z-plate.min.z)/2,.165,.003,what+'front disc');
  const out=from.back(s*.12,.20);assert(out.dark&&out.z<-.33&&out.z>-.43,what+'outlet of the silencer');
  // A black arm on both sides of the rear wheel, each with a long opening.
  const arm=side(-.41,.34),open=side(-.60,.375);
  assert(arm.id===shellPaint&&arm.dark&&s*arm.x>.16,what+'swingarm');assert(!open||s*open.x<.14,what+'swingarm has no opening');
  // The tail lamp is a tall band round an opening.
  const band=part(lamp,p=>p.z<0&&p.x*s>0),through=from.back(s*.07,.98);
  assert(band.max.y-band.min.y>.09&&band.max.y>1.01,what+'tall tail lamp');
  assert(!through||through.z>-.6,what+'opening in the tail')
}
near((part(disc,p=>p.z<0).max.z-part(disc,p=>p.z<0).min.z)/2,.1225,.004,'rear disc');
assert(part(disc,p=>p.z<0).max.x<0&&part(chain).min.x>0,'rear disc on the right, chain on the left');
assert(part(chain).max.z-part(chain).min.z>.7,'a chain from the engine to the wheel');
near(part(tread).max.x,wheels.rear.w,.004,'the rear tire is the widest');
// The model name, large and low and small above, lies whole on red paint on both sides
// and climbs toward the back.
{
  const [big,small]=model.paint.match(/size=low\?([\d.]+):([\d.]+)/).slice(1).map(Number);
  const spots=model.paint.match(/at=low\?vec2\((.*?)\):vec2\((.*?)\),q=/).slice(1).map(v=>v.match(/\?([\d.]+):([\d.]+)/g).map(w=>w.slice(1).split(':').map(Number)));
  for(const [k,high] of [big,small].entries())for(const s of [1,-1])for(const v of [0,.5,1]){
    const [z,y]=spots[k].map(v=>v[s>0?0:1]);let last;
    for(let u=.2*v;u<=2.65;u+=.2){
      const at=[z-.955*s*u*high+.296*v*high,y+.296*s*u*high+.955*v*high],met=seen([s*2,at[1],at[0]],[-s,0,0]);
      assert(met?.id===paint&&met.red,`the name runs off the paint at ${at.map(n=>n.toFixed(3))} on side ${s}`);
      // A bent panel is fine, the edge of the duct's bulge under a letter is not.
      assert(!last||Math.abs(met.x-last)<.4*.2*high,`the name crosses an edge at ${at.map(n=>n.toFixed(3))} on side ${s}`);last=met.x
    }
  }
}
// An olive cover on the left, an open clutch with a red hub on the right.
{
  const left=seen([2,.441,.111],[-1,0,0]),right=seen([-2,.42,.002],[1,0,0]);
  assert(left.id===metal&&!left.red&&!left.dark,'engine cover on the left');near(left.x,.206,.012,'engine cover');
  assert(right.dark&&right.x<-.19,'clutch on the right');
  near(-part(shellPaint,p=>p.x<0&&p.y>.52&&p.y<.64&&p.z<-.24&&p.z>-.40).min.x,.182,.006,'black cover over the exhaust on the right');
  let hub=0;for(let i=0;i<tile.count;i++)if(position.getX(i)<-.12&&Math.hypot(position.getY(i)-.42,position.getZ(i)-.002)<.05&&tint.getX(i)>2.5*tint.getY(i))hub++;
  assert(hub>5,'red hub of the clutch')
}

// ---- The mirrors: pointed leaves on the fairing, wider than the bars
const built=make=>{const m=new Shape();make(m);return {m,ids:m.tile.map((_,i)=>i),at:i=>new V(...m.pos.slice(3*i,3*i+3)),tint:i=>m.col.slice(3*i,3*i+3)}};
const still=built(m=>model.fixed(m)),turning=built(m=>model.steered(m));
assert(!turning.m.tile.includes(mirror),'the mirrors do not turn with the bars');
for(const s of [1,-1]){
  const glass=still.ids.filter(i=>still.m.tile[i]===mirror&&s*still.at(i).x>0),box=new T.Box3().setFromPoints(glass.map(still.at)),c=box.getCenter(new V());
  near(s*c.x,.34,.012,'middle of the mirror');near(c.y,1.054,.012,'height of the mirror');near(c.z,.56,.03,'depth of the mirror');
  // The same from outside.
  assert(part(mirror,p=>p.x*s>0).getCenter(new V()).distanceTo(c)<.012,'the mirror sits elsewhere from outside');
  // Slim at the inner end, broad outside.
  const tall=(a,b)=>{const y=glass.map(still.at).filter(p=>s*p.x>=a&&s*p.x<=b).map(p=>p.y);return Math.max(...y)-Math.min(...y)};
  assert(tall(.28,.295)<.6*tall(.31,.39),'the mirror is a leaf that points inward')
}

// ---- The seat view: a machined yoke with blue nuts above the bars, a wide dash
{
  const blue=turning.ids.filter(i=>{const [r,g,b]=turning.tint(i);return b>2*r&&b>.3}).map(turning.at),gold=turning.ids.filter(i=>{const [r,g,b]=turning.tint(i);return r>1.8*b&&g>1.3*b&&r>.3}).map(turning.at);
  for(const s of [1,-1]){
    const cap=blue.filter(p=>Math.abs(s*p.x-.111)<.03);assert(cap.length>5,'a blue nut on each fork leg');
    assert(Math.min(...cap.map(p=>p.y))>grips[0][1]+.03,'the bars are clamped below the yoke');
    assert(gold.some(p=>Math.abs(s*p.x-.111)<.035),'gold fork legs below the yoke')
  }
  // In front of the rider: the red cover, the aluminum behind it, the glass of the dash, the
  // ears of the nose beside the screen, and the wings.
  const view=(id,keep=()=>true)=>new T.Box3().setFromPoints(still.ids.filter(i=>still.m.tile[i]===id&&keep(still.at(i))).map(still.at)),glass=view(visor);
  near(view(paint,p=>p.z<.38).max.y,.998,.004,'red cover before the rider');near(view(chrome).max.x,.195,.006,'aluminum tank before the rider');
  near(glass.max.x-glass.min.x,.181,.003,'width of the dash');near((glass.max.y+glass.min.y)/2,.98,.005,'height of the dash');
  near(view(paint,p=>p.z>.4).max.y,1.095,.006,'ears of the nose');near(view(paint,p=>p.y<.73&&p.z>.6).max.x,.352,.01,'wings before the rider');
  // Rubber is only where the hands are.
  for(const {m,ids,at} of [still,turning])for(const i of ids)if(m.tile[i]===rubber)assert(Math.abs(at(i).x)>.24,'rubber away from the grips');
  const [W,H]=bike.dash;near(W/H,2.2,.05,'a wide dash');
}
// Its layout: revs in thousands from 1 to 17, speed, gear, limit, clock, trip and rider aids.
{
  const show=values=>drawn(bike,{limit:25,time:'9:41',trip:3.2,...values}),calm=await show({mph:24,gear:3}),fast=await show({mph:31,gear:4}),idle=await show({mph:0,gear:0,limit:0});
  for(const t of ['24','mph','3','LIMIT','25','9:41','TRIP 3.2','9','16','17','ROAD','TC','ABS'])assert(calm.words.includes(t),'the dash does not show '+t);
  const word=t=>calm.texts.find(w=>w.text===t),[W]=bike.dash;
  assert(word('24').size>=130&&word('24').size>1.5*word('3').size,'the speed is the biggest number');
  // The numbers lie close together up to nine and wide above, up to the red ones.
  const step=(a,b)=>(word(b).x-word(a).x)/(b-a);
  assert(step('9','16')>1.5*step('1','7')&&word('17').x>.75*W,'a stretched rev band');
  assert(word('17').color!==word('16').color,'the last number is red');
  assert(idle.words.includes('N')&&!idle.words.includes('LIMIT'));
  assert(!calm.lines.includes('#f0a63a')&&fast.lines.includes('#f0a63a'),'amber when over the limit');
  assert(/\brevs\b/.test(model.gauge)&&/\bpace\b/.test(model.gauge),'revs and pace move something')
}

// ---- The engine: two quick pairs of beats in two turns, very tall gears
{
  near(engine.redline,16000,1,'limiter');near(engine.idle,1500,60,'idle');assert.equal(engine.ratios.length,6);
  assert.deepEqual(sound.fire.map(([t])=>Math.round(t*720)),[0,90,290,380],'firing order in degrees');
  // Even beats would leave only every fourth part of the tone. Here just that part is missing.
  const part=k=>Math.hypot(...[Math.cos,Math.sin].map(f=>sound.fire.reduce((n,[t,w])=>n+w*f(2*Math.PI*k*t),0)))*Math.exp(-((k/sound.width)**1.15));
  const loud=Array.from({length:16},(_,i)=>part(i+1)),most=Math.max(...loud);
  assert(loud[3]<.05*most,'the fourth part of the tone is missing');for(const k of [2,7,8])assert(loud[k-1]>.6*most,`part ${k} of the tone leads`);
  // First gear alone reaches 106 mph. In town it stays in the lower gears.
  near(engine.redline/bike.perMeter[1]/.44704,106,1.5,'mph in first gear');
  const e=new Engine(bike),mph=.44704;let v=0;
  const ride=(to,seconds)=>{for(let t=0;t<seconds;t+=1/60){v+=Math.max(-.05,Math.min(.05,to*mph-v));e.update({speed:v,throttle:v<to*mph-.2?1:.56},1/60)}};
  ride(25,12);assert.equal(e.gear,2);near(e.rpm,25*mph*bike.perMeter[2],20,'revs at 25 mph');ride(45,12);assert.equal(e.gear,4)
}
console.log('The red four-cylinder motorcycle: outline, mirrors, dash, beat and gears')
