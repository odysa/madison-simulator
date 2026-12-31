// Real room clients and D1 batch statements against disposable SQLite.
import assert from 'node:assert/strict';
import {localRooms} from '../server/local.mjs';
import {roomRequest} from '../server/meeting.js';
import {FriendRoom} from '../src/friend-room.js';
import {roomCode,ROOM_PATH} from '../src/room-wire.js';

const db=localRooms(),code=roomCode(),origin='https://campus.example',endpoint=origin+ROOM_PATH;
let now=100000,legacy=false,offline=false;
const previous=globalThis.fetch;
globalThis.document=Object.assign(new EventTarget(),{hidden:false});
globalThis.removeEventListener=()=>{};
globalThis.fetch=async(url,{body})=>{
  assert.equal(url,endpoint);
  if(offline)throw Error('Disconnected');
  const res=await roomRequest(new Request(url,{method:'POST',headers:{origin},body}),db,now);
  if(legacy&&res.status===200)return Response.json({...await res.json(),cars:undefined});
  return res
};
function client(){
  const data={state:{x:10,z:8,foot:4,yaw:0,mode:'walk'},player:{forward:0,side:0}};
  const room=new FriendRoom({endpoint,code,read:()=>data});
  room.schedule=ms=>{room.delay=ms};
  return room
}
async function tick(...rooms){
  now+=200;
  await Promise.all(rooms.map(r=>r.sync()));
  for(const r of rooms)assert.equal(r.status,'live')
}
const a=client(),b=client();
const parked=[1,1000,800,115,0],drive=[1,1000,800,115,1],traffic=[2,1000,800,8,0];
try{
  assert(!a.setCar(parked));
  await tick(a,b);
  assert(a.carsSupported&&b.carsSupported);
  assert(!a.setCar([1,1000,800,3072,0]));
  const malformed=JSON.stringify({code,token:a.token,frame:a.frame(),car:[1,1000,800,1,2]});
  assert.equal((await fetch(endpoint,{body:malformed})).status,400);
  // A reservation must precede driving. Both visitors see only one winner.
  a.setCar(drive);await tick(a);assert.deepEqual(a.cars,{});
  assert(a.setCar(parked)&&b.setCar(parked));
  assert.equal(a.delay,0);
  await tick(a,b);await tick(a,b);
  const winners=[a,b].filter(r=>r.cars[r.id]);
  assert.equal(winners.length,1);
  const owner=winners[0],guest=owner===a?b:a;
  assert.deepEqual(guest.cars,{[owner.id]:parked});
  guest.setCar([1,1000,800,99,0]);
  owner.setCar([1,1000,800,99,1]);
  await tick(guest,owner);assert.deepEqual(owner.cars,{[owner.id]:parked});
  owner.setCar(drive);await tick(owner);
  owner.read().state.x=51;await tick(owner);await tick(guest);
  assert.deepEqual(guest.cars,{[owner.id]:drive});
  // An old frame must not change ownership.
  const stale=JSON.stringify({code,token:owner.token,frame:owner.posted,car:[]});
  now+=300;
  assert.deepEqual((await (await fetch(endpoint,{body:stale})).json()).cars,guest.cars);
  owner.setCar([]);await tick(owner);
  assert.deepEqual(owner.cars,{});
  owner.setCar(traffic);await tick(owner);assert.deepEqual(owner.cars,{});
  owner.read().state.x=10;
  owner.setCar(traffic);await tick(owner);
  guest.setCar([2,1400,800,1,0]);await tick(guest);
  assert.deepEqual(guest.cars,{[owner.id]:traffic});
  owner.read().state.x=18;await tick(owner);assert.deepEqual(owner.cars,{});
  owner.read().state.x=10;
  // A command arriving during a poll survives it. A throttled request retries.
  now+=200;
  owner.read().state.yaw=90;
  const pending=owner.sync();
  owner.setCar(parked);await pending;
  assert.equal(owner.delay,0);
  await owner.sync();
  assert.equal(owner.delay,0);
  await tick(owner);
  assert.deepEqual(owner.cars,{[owner.id]:parked});
  now+=12001;
  guest.setCar(parked);await tick(guest);await tick(owner);
  assert.deepEqual(owner.cars,{[guest.id]:parked},'expired seats cannot reclaim by heartbeat');
  guest.read().interior=1;await tick(guest);assert.deepEqual(guest.cars,{});
  guest.read().interior=0;
  owner.setCar(parked);await tick(owner);
  offline=true;await owner.sync();offline=false;
  assert.equal(owner.status,'reconnecting');assert.deepEqual(owner.cars,{});
  await tick(owner);assert.deepEqual(owner.cars,{});
  owner.setCar(parked);await tick(owner);
  await owner.leave();
  assert(!owner.carsSupported);
  guest.setCar(parked);await tick(guest);
  assert.deepEqual(guest.cars,{[guest.id]:parked});
  guest.setCar([]);await tick(guest);
  legacy=true;await tick(guest);
  assert(!guest.carsSupported&&!guest.setCar(parked));
  await guest.leave()
}finally{
  db.close();
  globalThis.fetch=previous
}
console.log('Friend cars passed reservation races, traffic overlap, releases, timeout, reconnect and legacy rooms.');
