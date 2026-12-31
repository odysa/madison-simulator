import assert from 'node:assert/strict';
import {localRooms} from '../server/local.mjs';
import {roomRequest} from '../server/meeting.js';
import {roomCode,sessionToken,humanCode,cleanCode,sample,pose,validSample,TIMEOUT,ROOM_PATH} from '../src/room-wire.js';
const db=localRooms(),url='https://campus.example'+ROOM_PATH;
let time=Date.now();
const send=async(data,status=200,origin='https://odysa.github.io')=>{
  const req=new Request(url,{headers:{origin},method:'POST',body:JSON.stringify(data)});
  const r=await roomRequest(req,db,time);
  assert.equal(r.status,status);
  assert.equal(r.headers.get('cache-control'),'private, no-store');
  if(status===200)return r.json()
};
const code=roomCode();
const make=(mode='walk')=>({code,token:sessionToken(),
  frame:sample(1,{mode,x:13.25,z:-102.6,foot:.86,yaw:359.985},{forward:2.46,side:0},0,0,false,true)});
try{
  assert.equal(cleanCode(humanCode(code).toLowerCase()),code);
  const a=make(),b=make('bike'),c=make('recumbent'),d=make('kayak'),e=make('sail');
  await send(a,403,'https://other.example');
  await send({...a,token:null},400);
  await send({...a,code:'campus'},400);
  await send({...a,frame:[]},400);
  await send({...a,frame:a.frame.map((v,i)=>i===1?1e10:v)},400);
  await send({...a,outgoing:[b.token,0,'offer','extra']},400);
  await send({...a,frame:'too big'.repeat(2500)},400);
  const first=await send(a);
  assert.equal(first.members.length,1);
  assert(!JSON.stringify(first).includes(a.token));
  const other=await send(b);
  const {members}=await send(c);
  assert.equal(members.length,3);
  assert.deepEqual(members.map(m=>m[1]),[0,1,2]);
  assert(members.every(m=>validSample(m[3])));
  assert.equal(pose(members[0][3]).yaw,0);
  await send(d);await send(e,409);
  assert.equal((await send({...e,code:roomCode()})).members.length,1);
  const offer='v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n';
  time+=220;a.frame[0]++;b.frame[0]++;
  const previous=await send({...a,outgoing:[other.peer,13,'offer',offer]});
  assert.deepEqual((await send({...b,listen:0})).incoming,[[first.peer,13,'offer',offer]]);
  assert.deepEqual((await send({...c,listen:0})).incoming,[]);
  assert.equal(previous.members.find(v=>v[0]===first.peer)[3][0],2);
  time+=300;
  a.frame[0]=1;a.frame[1]++;
  const stale=await send(a);
  assert.equal(stale.members[0][3][0],2);
  assert.equal(stale.members[0][3][1],1325);
  await send({...b,leave:true},204);
  const next=await send(e);
  assert.equal(next.members[1][0],next.peer);
  assert.equal(next.members[1][1],1);
  assert.equal(db.db.prepare('select count(*) as n from room_signals').get().n,0);
  time+=TIMEOUT+1;
  const empty=await send({...d,listen:0});
  assert.equal(empty.members.length,1);
  assert.equal(db.db.prepare('select count(*) as n from room_members').get().n,1);
  await send({...d,leave:true},204);
  assert.equal(db.db.prepare('select count(*) as n from room_members').get().n,0);
  console.log('Checked four simultaneous seats, isolation, signal routing, stale samples, leave and timeout.')
}finally{db.close()}
