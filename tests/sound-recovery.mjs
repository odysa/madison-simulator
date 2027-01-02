// A short dropout must not silence a sound for the whole visit. No browser
// needed: the clock, the network and the audio device are stand-ins.
import assert from 'node:assert/strict';

let now=0,id=0,down=false,gone='',broken=false,plays=0;
const timers=new Map(),asked=[],loops=new Set();
globalThis.performance={now:()=>now};
globalThis.window=globalThis;globalThis.document={hidden:false};
globalThis.setTimeout=(fn,ms=0)=>{timers.set(++id,[now+ms,fn]);return id};
globalThis.clearTimeout=n=>timers.delete(n);
globalThis.fetch=async url=>{
  asked.push(url.startsWith('data:')?url:url.split('/').pop());
  if(down)throw TypeError('Failed to fetch');
  return new Response('sound',{status:url.includes(gone||' ')?404:200})
};
const param=()=>({value:0,setTargetAtTime(v){this.value=v}});
globalThis.AudioContext=class{
  state='running';currentTime=0;
  async resume(){}
  async decodeAudioData(){if(broken)throw Error('No sound in here');return {duration:3}}
  createGain(){return {gain:param(),connect(){},disconnect(){}}}
  createBufferSource(){
    return {playbackRate:param(),connect(){},disconnect(){},
      start(){if(this.loop)loops.add(this);else plays++},stop(){loops.delete(this)}}
  }
};
const {Outdoors}=await import('../src/audio.js');
const land={x:40,z:2,speed:1,mode:'walk'},lake={x:40,z:-12,speed:3,mode:'sail'};
const base=['steps','bell','bike','lake','grove'];
let mix;
const breath=()=>new Promise(resolve=>setImmediate(resolve));
const settle=async()=>{for(let i=0;i<9;i++)await breath()};
// The game calls update() about fifteen times a second while you play.
async function live(seconds,state=land){
  for(const end=now+seconds*1000;now<end;){
    now+=65;
    for(const [n,[at,fn]] of timers)if(at<=now){timers.delete(n);fn()}
    await breath();mix.update(state,{load:.5});await breath()
  }
}
function start(){
  asked.length=0;loops.clear();timers.clear();down=false;gone='';
  mix=new Outdoors({deck:()=>false,water:[[[0,0,200,0]]]},true);mix.mode('game')
}
const count=name=>asked.filter(n=>n===name+'.mp3').length;
const loaded=()=>base.filter(key=>mix.buffers[key]);

// With a good connection every file is asked for once, whatever you do.
start();mix.init();await live(20);
for(let i=0;i<3;i++){mix.init();mix.init();await live(2)}
mix.toggle();await live(1);mix.toggle();await live(1);
assert.equal(asked.length,5);assert.equal(loops.size,3);
await live(20,lake);assert.equal(loops.size,5);
await live(3);assert.equal(loops.size,3);
await live(5,lake);assert.equal(loops.size,5);
mix.indoor='hall';await live(5);mix.indoor=null;await live(3);
assert.equal(loops.size,3);
assert.deepEqual(asked.map(n=>n.slice(0,-4)).sort(),[...base,'dinghy','hall','luff'].sort());

// The network is out for two seconds at Play. After that you only walk.
start();down=true;mix.init();await live(2);
down=false;await live(6);
const early=[loaded().length,asked.length];
await live(2);
assert.deepEqual(loaded(),base,'Walking must bring the sounds back');
assert.deepEqual(early,[0,15],'Asked before eight seconds were over');
assert.equal(loops.size,3);
const nearWind=mix.tracks.grove.gain.value;
assert(nearWind>.12&&nearWind<.13,'Quiet shore bed must recover after the outage');
const waves=()=>mix.tracks.lake.gain.value;
assert(waves()>.25&&waves()<.26);
mix.update({...land,z:12});assert.equal(waves(),.1*.75);
mix.update({...land,z:24});assert.equal(waves(),0);
assert.equal(mix.tracks.grove.gain.value,.055*.75);
mix.mode('title');assert.equal(waves(),.12*.75);
assert.equal(mix.tracks.grove.gain.value,.18*.75);
mix.mode('pause');assert.equal(waves(),0);
mix.mode('game');mix.indoor='hall';mix.update(land);await settle();
assert.equal(waves(),0);
mix.indoor=null;mix.world.deck=()=>true;
mix.update({...land,z:60});assert.equal(waves(),.4*.75);
mix.world.deck=()=>false;
mix.update({...land,z:60,mode:'kayak'});assert.equal(waves(),.85*.75);
mix.update({...land,z:60,mode:'bike'});assert.equal(waves(),0);
const before=plays;mix.step(false);assert.equal(plays,before+1);
const total=asked.length;await live(30);assert.equal(asked.length,total);

// A long outage. Three quick tries per file, then eight seconds of rest.
start();down=true;mix.init();await live(60);
for(const key of base)assert(count(key)>3&&count(key)<=21,key+' '+count(key));
// Nothing is asked for on the title screen, in a panel or with the sound off.
const quiet=asked.length;
for(const zone of ['title','pause']){mix.mode(zone);await live(20)}
mix.mode('game');mix.toggle();await live(20);
assert.equal(asked.length,quiet);
// The sound button and a trip do not wait. Several at once ask once.
down=false;mix.toggle();mix.init();mix.init();await settle();
assert.deepEqual(loaded(),base);assert.equal(asked.length,quiet+5);assert.equal(loops.size,3);
start();down=true;mix.init();await live(1);
down=false;mix.init();await settle();
assert.deepEqual(loaded(),base);assert.equal(asked.length,20);assert.equal(loops.size,3);

// A boat sound returns while you sail, and is left alone once you are ashore.
start();mix.init();await live(1);
down=true;await live(3,lake);const sailing=count('dinghy');
await live(20);assert.equal(count('dinghy'),sailing);
down=false;await live(1,lake);
assert.equal(count('dinghy'),sailing+1);assert.equal(loops.size,5);
await live(20,lake);assert.equal(loops.size,5);assert.equal(count('dinghy'),sailing+1);

// One missing file costs one small request every eight seconds and stops nothing else.
start();gone='bell';mix.init();await live(24);
assert.deepEqual(loaded(),base.filter(key=>key!=='bell'));
assert.equal(count('bell'),3);assert.equal(asked.length,7);

// A file that arrives but cannot be played would only arrive again. Leave it.
start();broken=true;mix.init();await live(30);mix.init();await live(1);broken=false;
assert.deepEqual(loaded(),[]);assert.equal(asked.length,5);

// The phone can pause rendering while the first environmental files are
// decoding. Keep the last shore mix even without another simulation tick.
start();
const opening=mix.init();
mix.update(land);mix.mode('browse');
await opening;
assert.equal(mix.mix.gain.value,.87);
assert(mix.tracks.grove.gain.value>.12&&waves()>.25);
const wind=mix.tracks.grove.gain.value;
document.hidden=true;mix.fade();
assert.equal(mix.tracks.grove.gain.value,wind);
mix.setVolume(.4);
assert.equal(mix.mix.gain.value,.87*.4);
mix.toggle();assert.equal(mix.mix.gain.value,0);
mix.toggle();assert.equal(mix.mix.gain.value,.87*.4);
document.hidden=false;
mix.mode('game');mix.indoor='hall';mix.update(land);
mix.mode('browse');await settle();
assert(mix.layers.get('hall').source);
assert.equal(waves(),0);
document.hidden=true;mix.fade();
assert.equal(mix.layers.get('hall').level,.63*.75);
mix.mode('pause');
assert.equal(mix.mix.gain.value,0);
assert.equal(mix.layers.get('hall').level,0);
assert.equal(mix.tracks.grove.gain.value,0);
mix.mode('title');assert.equal(mix.mix.gain.value,0);
document.hidden=false;

// The offline edition reads its own copy, once.
globalThis.MENDOTA_FILES=Object.fromEntries([...base,'dinghy','luff']
  .map(key=>['sound/'+key+'.mp3','data:audio/mpeg,'+key]));
start();mix.init();await live(20,lake);mix.init();await live(20);
assert.deepEqual(asked.sort(),Object.values(MENDOTA_FILES).sort());
console.log('Lost sounds return on a walk, a trip, the sound button and under sail, once each and without a flood of requests.')
