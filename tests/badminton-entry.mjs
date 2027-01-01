// The stop outside the Nick, on the campus map the game walks on.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,dist} from '../src/geo.js';
import {Terrace} from '../src/terrace.js';
import {Street} from '../src/street.js';
import {DirectoryIndex,nick,resolveDestination} from '../src/destinations.js';
import {gamesAt} from '../src/activities.js';
import {PLACES} from '../src/places.js';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=load('height');
const world=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const light={solid:new T.ShaderMaterial(),u:{}};
new Terrace(new T.Scene(),world,light);new Street(new T.Scene(),world,light);

assert.equal(resolveDestination('nick'),nick);
assert(!PLACES.includes(nick),'the 17 landmarks stay as they are');
assert.deepEqual(gamesAt('nick').map(g=>g.id),['badminton']);
const directory=new DirectoryIndex();
for(const query of ['badminton','the nick','Nicholas Recreation Center','797 W Dayton St','shuttlecock'])
  assert.equal(directory.search(query)[0]?.place.id,'nick',query);

// The stop is on the sidewalk, in sight of the north doors at the end of it.
const free=(x,z)=>!world.collide(x,z,.415),doors={x:83.2,z:682};
for(const p of [nick,doors])assert(free(p.x,p.z),'blocked by '+world.collide(p.x,p.z,.415));
assert(!world.onLawn(nick.x,nick.z)&&!/Dayton/.test(world.roadway(nick.x,nick.z)?.[3]),'stand on the sidewalk');
for(let t=0;t<=1;t+=.05)assert(free(nick.x+(doors.x-nick.x)*t,nick.z+(doors.z-nick.z)*t),'no straight way to the doors');
let wall=null;
for(let d=0;d<30&&wall===null;d+=.1)if(world.collide(doors.x,doors.z+d,.1))wall=d;
assert(wall>1&&wall<16,'the doors are '+wall+' m ahead');
// Walk up from Dayton Street without crossing anything solid.
const step=.6,key=(i,j)=>i+' '+j,seen=new Set([key(0,0)]),queue=[[0,0]];
let street=false;
while(queue.length&&!street){
  const [i,j]=queue.shift();
  for(const [a,b] of [[i+1,j],[i-1,j],[i,j+1],[i,j-1]]){
    const x=nick.x+a*step,z=nick.z+b*step;
    if(seen.has(key(a,b))||dist(x,z,nick.x,nick.z)>45||!free(x,z))continue;
    seen.add(key(a,b));queue.push([a,b]);
    if(z<nick.z-9)street=true
  }
}
assert(street,'no way to the street from the doors');
console.log('Badminton entrance passed · doors '+wall.toFixed(1)+' m ahead')
