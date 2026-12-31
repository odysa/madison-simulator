// node tests/motorcycle-garage.mjs   (BIKE=<id> for the numbers of one motorcycle)
// The list of motorcycles, the numbers and shapes that each of them needs, and
// changing from one to another: nothing stays behind and nothing old comes back.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {BIKES,bikeOf,isBike} from '../src/motorcycle-garage.js';
import {CHARACTERS} from '../src/characters.js';
import {decodeVisitors} from '../src/visitor-library.js';
import {People} from '../src/people.js';
import {Shape} from '../src/motorcycle-shape.js';
import {MotorcycleSeat} from '../src/motorcycle-seat.js';
import {MotorcyclePilot} from '../src/motorcycle-pilot.js';
import {DronePilot} from '../src/drone-pilot.js';
import {each} from './motorcycles.mjs';
import {drawn} from './motorcycle-dash-ink.mjs';

const read=path=>readFileSync(new URL('../'+path,import.meta.url)),ids=BIKES.map(b=>b.id),[first]=BIKES;
assert.equal(first.id,'sport');
for(const key of ['id','name','note','color'])assert.equal(new Set(BIKES.map(b=>b[key])).size,BIKES.length,'two with the same '+key);
for(const b of BIKES)assert(isBike(b.id)&&bikeOf(b.id)===b);
for(const id of [undefined,null,'','car','toString',3])assert(!isBike(id)&&bikeOf(id)===first,'an unknown choice: '+id);
assert.equal(read('index.html').toString().match(/\bbike:'([^']*)'/)[1],ids.join(' '),'the page knows the same ones');

// ---- What every motorcycle brings, and within which limits the game still works
await each(async(b,model)=>{
  const near=(v,want,by,what)=>assert(Math.abs(v-want)<=by,`${what}: ${v}, not ${want}`);
  const between=(v,low,high,what)=>assert(v>=low&&v<=high,`${what} is ${v}, not from ${low} to ${high}`);
  const numbers=(list,n,what)=>assert(list?.length===n&&list.every(Number.isFinite),what+' needs '+n+' numbers');
  assert.match(b.id,/^[a-z]+$/);assert(b.name.length<26&&b.note.length<36,'too long for the list');
  // A light icon stands on this color.
  const [red,green,blue]=b.color.match(/^#(..)(..)(..)$/).slice(1).map(h=>parseInt(h,16)/255).map(v=>v<.04045?v/12.92:((v+.055)/1.055)**2.4);
  assert(1.04/(.2126*red+.7152*green+.0722*blue+.05)>3,'too light for its icon');
  const {size,wheels,pose,view,engine,sound,ride}=b;
  for(const k of ['length','width','body','height','wheelbase','seat','rake','lock'])assert(size[k]>0,'size.'+k);
  assert(size.body<=size.width);near(b.nose+b.tail,size.length,.06,'both ends together');
  for(const w of Object.values(wheels)){numbers([w.y,w.z,w.r,w.w],4,'a wheel');near(w.y,w.r,1e-9,'an axle is as high as its tire')}
  near(wheels.front.z,-wheels.rear.z,1e-9,'the middle is between the axles');near(wheels.front.z*2,size.wheelbase,.001,'wheelbase');
  for(const [list,n] of [[b.grips,2],[b.pegs,2]]){assert.equal(list.length,n);for(const p of list)numbers(p,3,'a grip or peg')}
  assert(b.lever.length>=3&&b.lever.every(p=>p.length===3));assert.equal(typeof b.mirrorsOnBars,'boolean');
  numbers([b.trail,b.eye.y,b.eye.z,b.pegRadius,b.gripRadius],5,'trail, eye and radii');
  for(const [k,n] of [['hips',3],['foot',3],['toe',2],['rest',3],['hand',3]])numbers(pose[k],n,'pose.'+k);
  numbers([pose.lean,pose.knee,pose.kneeRest,pose.arm],4,'pose');
  // The bones of the figure have one length.
  const far=(p,q)=>Math.hypot(...p.map((v,i)=>v-q[i]));
  for(const foot of [pose.foot,pose.rest])assert(far([.089,pose.hips[1],pose.hips[2]],foot)<.907,'a leg is too short');
  near(far([-b.elbow[0],b.elbow[1],b.elbow[2]],b.cuff),.28,.011,'forearm from glove to elbow');numbers(b.shoulder,3,'shoulder');
  numbers([view.y,view.z,view.back,view.pivot,...view.down,...view.end,...view.shade],10,'view');
  assert(b.shadow.length>2&&b.shadow.length<10);for(const box of b.shadow)numbers(box,8,'a box of the shadow');
  for(const v of b.dash)between(v,64,512,'dash');
  assert([b.helmet.color,b.helmet.stripe].every(Number.isInteger));for(const part of ['cloth','band','line'])numbers(b.jacket[part],3,'jacket.'+part);
  assert.equal(engine.shift.length,engine.ratios.length-1);
  for(const [list,sign] of [[engine.ratios,-1],[engine.shift,1]])assert(list.every((v,i)=>!i||sign*(v-list[i-1])>0),'gears out of order');
  // What moves it, see tests/motorcycle-performance.mjs for what comes of it.
  numbers([engine.idle,engine.best,engine.redline,...engine.limiter],5,'engine');numbers(engine.clutch,3,'clutch');numbers(engine.fuel,2,'fuel');numbers(engine.inertia,2,'inertia');
  assert(engine.idle<engine.clutch[0]&&engine.clutch[0]<engine.best&&engine.best<=engine.redline&&engine.best<engine.limiter[0]&&engine.limiter[0]<=engine.limiter[1]);
  assert.equal(typeof engine.quick,'boolean');between(engine.gap,.05,.5,'time of a shift');
  for(const list of [engine.torque,engine.shut,...(engine.gearCut?[engine.gearCut.share]:[])]){assert(list.length>2);list.forEach((p,i)=>{numbers(p,2,'a point of a curve');assert(!i||p[0]>list[i-1][0],'revs out of order')})}
  assert(engine.torque[0][0]<=engine.idle&&engine.torque.at(-1)[0]>=engine.limiter[1],'a curve from idle to the limiter');
  assert(sound.fire.every(([when,strength])=>when>=0&&when<1&&strength>0&&strength<=1)&&sound.fire[0][0]===0);
  for(const [k,n] of [['open',3],['drive',2],['hiss',2],['level',2],['horn',2]])numbers(sound[k],n,'sound.'+k);
  for(const f of sound.horn)between(f,300,600,'horn');for(const p of sound.peaks)numbers(p,3,'a peak');
  numbers([ride.mass,ride.front,ride.height,ride.base,ride.radius,ride.wheels,ride.grip,ride.lift,ride.lean],9,'ride');for(const k of ['air','roll','brake','tip'])numbers(ride[k],2,'ride.'+k);
  between(ride.radius/wheels.rear.r,.95,1.01,'a loaded tire is a little smaller');
  between(b.braking,7.2,9.5,'brakes');between(b.lean[1],25,56,'most lean');assert(b.lean[0]<b.lean[1]&&Math.abs(b.lean[1]-ride.lean)<.05);assert(ride.tip[0]<=ride.tip[1]);
  // Its shapes come through one door.
  for(const k of ['machine','fixed','steered','face'])assert.equal(typeof model[k],'function',k+'()');
  for(const k of ['glazing','screen'])assert(!model[k]||typeof model[k]==='function',k+'()');
  assert.match(model.paint,/vec3 livery\(vec3 \w+,vec3 \w+\)/);assert.match(model.paint,/vec4 lamp\(vec3 \w+,vec2 \w+,vec3 \w+\)/);
  assert.match(model.gauge,/vec3 gauge\(vec3 \w+,vec2 \w+\)/)
});

// ---- Each is a machine of its own. While one is made, another may stand in for its
// shapes, paint, dash or sound. Nobody may forget that.
{
  const mark=data=>createHash('sha1').update(data).digest('hex'),known=new Map();
  const points=g=>g&&mark(new Uint8Array(new Float32Array(g.attributes.position.array).buffer)),build=(make,...a)=>{const m=new Shape();make(m,...a);return points(m.build())};
  for(const b of BIKES){
    const {machine,glazing,fixed,steered,screen,paint,gauge}=await b.load(),{size,wheels,pose,engine,sound}=b;
    // All of them draw on one size of canvas here.
    const {texts,lines,fills}=await drawn({...b,dash:[512,512]},{mph:23,gear:2,limit:25,time:'9:41',trip:1.2});assert(texts.length>4,'an empty dash');
    const own={...Object.fromEntries([0,1,2].flatMap(n=>[['machine at level '+n,points(machine(n))],['glazing at level '+n,points(glazing?.(n))]])),
      'parts before the rider':build(fixed),'handlebars':build(steered,[]),'windscreen':screen&&build(screen,2),paint,'face of the dash':JSON.stringify([texts,lines,fills]),'gauge of the dash':gauge,
      ...Object.fromEntries(Object.entries({size,wheels,pose,ratios:engine.ratios,sound,'firing order':sound.fire,'sound of the exhaust':sound.peaks,horn:sound.horn}).map(([k,v])=>[k,JSON.stringify(v)]))};
    for(const [what,value] of Object.entries(own))if(value){
      const key=what+' '+value;assert(!known.has(key),`${b.id} still has the ${what} of ${known.get(key)}`);known.set(key,b.id)
    }
  }
}

// ---- Changing from one to another
const body=gunzipSync(read('public/world/visitors.gz')),visitors=decodeVisitors(body.buffer.slice(body.byteOffset,body.byteOffset+body.byteLength));
const light={solid:new T.ShaderMaterial(),u:{haze:{value:.0006}},sun:new T.Vector3(.654,.602,.458),visitors};
const people=new People(new T.Scene(),{walls:[],street:{near:()=>[]},collide:()=>false,floor:()=>0},light);
const state={x:12,z:-7,foot:0,yaw:30,pitch:0,mode:'moto',bike:first.id,speed:0},drone={flying:true,x:13.2,y:2.6,z:-10.5},scene=new T.Scene();
const player={state,eye:first.eye.y,speed:0,distance:0,turn:0,ride:{lean:0,look:0,limit:25,values:{speed:0,throttle:0,brake:0,limit:25}}};
const game={scene,light,life:{people},world:{floor:()=>0},state,drone,player,character:CHARACTERS[2].id};
const camera=new T.PerspectiveCamera(69,16/9,.065,1000),turn=()=>new Promise(setImmediate);
let draws=0;
const renderer={autoClear:true,getRenderTarget:()=>null,setRenderTarget(){},clearDepth(){},getDrawingBufferSize:v=>v.set(1280,720),
  getPixelRatio:()=>1,getSize:v=>v.set(1280,720),getViewport:v=>v.set(0,0,1280,720),render(){draws++},compileAsync:async()=>{}};
const seat=new MotorcycleSeat(light,null),pilot=new MotorcyclePilot(game),eye=new T.Vector3(drone.x,drone.y,drone.z);
const step=()=>{seat.render(renderer,camera,player,1/60,false,false);pilot.update({position:eye},1,.05,2)};
const settle=async()=>{for(let n=0;n<400&&!(step(),seat.view&&pilot.bike?.id===state.bike&&pilot.machine.root.visible);n++)await turn();assert(seat.view&&pilot.machine,'nothing to see of '+state.bike)};
const made=()=>[seat.view.solid,seat.view.glass,pilot.machine.solid,pilot.machine.glass,pilot.helmet.shell,pilot.helmet.shield,pilot.shadow.mesh]
  .filter(Boolean).flatMap(m=>[m.geometry,m.material]).concat(seat.view.uniforms.swatch.value,seat.view.dash.texture,seat.view.arms.visitor.shader);
const kept=new Set(),watch=()=>{for(const thing of made())if(!kept.has(thing)){kept.add(thing);thing.addEventListener('dispose',()=>kept.delete(thing))}return kept.size};
seat.wear(game.character);await settle();
const one=watch(),things=scene.children.length;
for(let round=0;round<3;round++)for(const b of [...BIKES.slice(1),first]){
  // The seat shows nothing of the old one. From outside it stays in the picture until the new one is there.
  const old=[...kept],last=pilot.machine;state.bike=b.id;step();
  assert(!seat.view&&pilot.machine===last&&last.root.visible,'nothing to see before '+b.id);
  assert(seat.bike===b&&seat.engine.bike===b&&seat.sound.bike===b,'the sound still belongs to the old one');
  await settle();assert(seat.view.bike===b&&pilot.bike===b);
  const left=old.filter(o=>kept.has(o));assert(!left.length,left.map(o=>o.type)+' stays behind after '+b.id);watch();
  assert.equal(scene.children.length,things,'more and more things in the world')
}
assert(kept.size<=one+4);
// Whoever chose another one in the seat waits there until its picture is ready, and never sees the old one.
{
  drone.flying=false;step();assert(!pilot.machine.root.visible);
  for(const b of [BIKES[2],first]){
    state.bike=b.id;for(let n=0;n<10;n++){step();await turn()}
    assert(pilot.bike!==b,'built without need');assert(!pilot.ready(b),'the old one instead of '+b.id);
    for(let n=0;n<400&&!pilot.ready(b);n++)await turn();
    assert(pilot.bike===b);watch()
  }
  drone.flying=true;await settle();watch()
}

// Someone who hides as a chair in Prop Hunt is no rider at the same time.
{
  const all=new DronePilot({...game,thirdPerson:{active:false},friends:{room:{id:'7',hunt:{phase:'hide',players:{7:1}}}}}),{hunt}=all.game.friends.room,look=()=>{all.update({position:eye},1,.05,2);return !!all.rider.machine?.root.visible};
  hunt.phase='over';for(let n=0;n<400&&!look();n++)await turn();assert(look()&&all.head);
  for(const phase of ['hide','seek']){hunt.phase=phase;assert(!look()&&all.head===null,'a rider and a chair')}
  hunt.players[7]=0;assert(look(),'the seeker rides');all.rider.clear();all.rider.actor.mesh.removeFromParent()
}

// Whoever changes their mind gets the last choice, however late the others arrive.
{
  const others=BIKES.slice(1,3),loads=others.map(b=>b.load),open=[];
  others.forEach((b,i)=>{b.load=()=>new Promise(go=>open.push(async()=>go(await loads[i]())))});
  for(const b of others){state.bike=b.id;step();await turn()}
  state.bike=first.id;await settle();const {view}=seat,{machine}=pilot;
  assert(open.length>2);for(const go of open)await go();
  for(let n=0;n<20;n++){step();await turn()}
  assert(seat.view===view&&pilot.machine===machine&&seat.bike===first&&view.bike===first,'an old choice came back');
  // The same while the browser still makes the shaders. That view goes when it is ready.
  others.forEach((b,i)=>{b.load=loads[i]});
  let ready,late;renderer.compileAsync=from=>{late=from;return new Promise(go=>{ready=go})};
  state.bike=others[0].id;while(!ready){step();await turn()}
  const old=[];late.traverse(o=>{if(o.isMesh)old.push(o.geometry)});let gone=0;for(const g of new Set(old))g.addEventListener('dispose',()=>gone++);
  renderer.compileAsync=async()=>{};state.bike=first.id;for(let n=0;n<20;n++){step();await turn()}
  assert(!gone&&!seat.view,'two views at once');ready();await settle();
  assert(gone>=2&&seat.view.bike===first,'the late view stays')
}
// Without its shapes nothing is drawn, riding and sound go on, and it tries again after a while.
{
  const b=BIKES[1],{load}=b,{warn}=console,{now}=performance;let asked=0,said=0,ahead=0;
  console.warn=()=>said++;performance.now=()=>now.call(performance)+ahead;
  b.load=async()=>{asked++;throw new Error('offline')};state.bike=b.id;
  for(let n=0;n<30;n++){step();await turn()}
  assert.deepEqual([asked,said],[2,2],'once for the seat and once for the drone');draws=0;step();
  assert(!draws&&!seat.view&&pilot.bike!==b&&seat.engine.bike===b&&seat.engine.rpm>0);
  b.load=load;ahead=4000;for(let n=0;n<5;n++){step();await turn()}
  assert(!seat.view,'asks again at once');ahead=5100;await settle();assert(seat.view.bike===b);
  Object.assign(console,{warn});performance.now=now
}
watch();seat.dispose();pilot.clear();assert.equal(kept.size,0);
console.log(BIKES.length+' motorcycles in the garage: '+ids.join(', '))
