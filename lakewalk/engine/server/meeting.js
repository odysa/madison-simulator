import {CODE,TOKEN,ROOM_PATH,TIMEOUT,validSample,validSignal} from '../src/room-wire.js';

// D1 provides an atomic batch even when two devices join the last open
// seat at once. Occupied seats never move when a participant leaves.
const seat=`WITH slots(n) AS (VALUES (0),(1),(2),(3))
  INSERT INTO room_members(room,seat,peer,touched,sequence,frame)
  SELECT ?1,s.n,?2,?3,?4,?5 FROM slots s
  LEFT JOIN room_members m ON m.room=?1 AND m.seat=s.n
  WHERE m.peer IS NULL OR m.peer=?2
  ORDER BY m.peer IS NULL,s.n LIMIT 1
  ON CONFLICT(room,seat) DO UPDATE SET touched=excluded.touched,
    sequence=excluded.sequence,frame=excluded.frame
    WHERE room_members.peer=excluded.peer AND room_members.sequence<excluded.sequence
    AND room_members.touched<=excluded.touched-120
    AND (?6=1 OR substr(room_members.frame,instr(room_members.frame,','))<>substr(excluded.frame,instr(excluded.frame,','))
      OR room_members.touched<=excluded.touched-6000)`;
const signal=`INSERT INTO room_signals (room,sender,recipient,touched,signal)
  SELECT ?1,?2,?3,?4,?5
  WHERE EXISTS (SELECT 1 FROM room_members WHERE room=?1 AND peer=?2 AND sequence=?6)
    AND EXISTS (SELECT 1 FROM room_members WHERE room=?1 AND peer=?3)
  ON CONFLICT(room,sender,recipient) DO UPDATE SET
    touched=excluded.touched,signal=excluded.signal`;
const enc=new TextEncoder();
async function identifier(text){
  const digest=await crypto.subtle.digest('SHA-256',enc.encode(text));
  return Array.from(new Uint8Array(digest,0,12),b=>b.toString(16).padStart(2,'0')).join('')
}
// Do not carry world coordinates or invitations in access-log URLs.
async function decode(request){
  if(Number(request.headers.get('Content-Length'))>14500)return null;
  const stream=request.body?.getReader();
  if(!stream)return null;
  const bytes=new Uint8Array(14500);
  let size=0;
  for(;;){
    const {done,value}=await stream.read();
    if(done)break;
    if(size+value.length>bytes.length){await stream.cancel();return null}
    bytes.set(value,size);size+=value.length
  }
  return JSON.parse(new TextDecoder().decode(bytes.subarray(0,size)))
}
export async function roomRequest(request,db,now=Date.now()){
  const url=new URL(request.url),origin=request.headers.get('Origin');
  const headers={'Content-Type':'application/json','Cache-Control':'private, no-store',
    'X-Content-Type-Options':'nosniff','Vary':'Origin'};
  const reply=(code,data)=>new Response(data?JSON.stringify(data):null,{status:code,headers});
  if(url.pathname!==ROOM_PATH||url.search)return reply(404);
  if(origin!==url.origin&&origin!=='https://odysa.github.io')return reply(403);
  headers['Access-Control-Allow-Origin']=origin;
  headers['Access-Control-Allow-Methods']='POST, OPTIONS';
  headers['Access-Control-Allow-Headers']='Content-Type';
  if(request.method==='OPTIONS')return reply(204);
  if(request.method!=='POST')return reply(405);
  const data=await decode(request).catch(()=>null);
  if(!data||typeof data.code!=='string'||!CODE.test(data.code)||
    typeof data.token!=='string'||!TOKEN.test(data.token))return reply(400);
  const [room,peer]=await Promise.all([identifier('room/'+data.code),identifier('player/'+data.code+'/'+data.token)]);
  const query=(sql,...args)=>db.prepare(sql).bind(...args);
  try{
    if(data.leave===true){
      await query('DELETE FROM room_members WHERE room=? AND peer=?',room,peer).run();
      return reply(204)
    }
    const {frame,outgoing,listen}=data;
    if(!validSample(frame)||outgoing&&(!validSignal(outgoing)||outgoing[0]===peer)||
      listen!=null&&(!Number.isSafeInteger(listen)||listen<0))return reply(400);
    const batch=[
      query('DELETE FROM room_members WHERE room=? AND touched<?',room,now-TIMEOUT),
      query(seat,room,peer,now,frame[0],JSON.stringify(frame),outgoing?1:0)
    ];
    // Bound housekeeping work per request. Do not retain a trail of poses.
    if(frame[0]===1||Math.random()<.025){
      batch.push(query('DELETE FROM room_members WHERE rowid IN (SELECT rowid FROM room_members WHERE touched<? ORDER BY touched LIMIT 64)',now-TIMEOUT));
      batch.push(query('DELETE FROM room_signals WHERE rowid IN (SELECT rowid FROM room_signals WHERE touched<? ORDER BY touched LIMIT 64)',now-18000))
    }
    if(outgoing)batch.push(query(signal,room,peer,outgoing[0],now,JSON.stringify(outgoing.slice(1)),frame[0]));
    batch.push(query('SELECT peer,seat,frame,touched FROM room_members WHERE room=? ORDER BY seat',room));
    if(listen!=null){
      batch.push(query('SELECT sender,signal,touched FROM room_signals WHERE room=? AND recipient=? AND touched>=?',room,peer,Math.max(listen,now-18000)))
    }
    const result=await db.batch(batch);
    const signals=listen==null?[]:result.pop().results;
    const members=result.pop().results;
    if(!members.some(m=>m.peer===peer))return reply(409,{reason:'full'});
    return reply(200,{peer,now,members:members.map(m=>[m.peer,m.seat,Math.max(0,now-m.touched),JSON.parse(m.frame)]),
      incoming:signals.map(s=>[s.sender,...JSON.parse(s.signal)])})
  }catch(error){
    // Surface deployment errors in the service logs. Never record an
    // invitation, player token, request body, position or SQL arguments.
    const reason=!db?'binding missing':/no such table/i.test(error.message)?'schema missing':
      /no such column/i.test(error.message)?'schema mismatch':
      /SQLITE_CONSTRAINT|constraint failed/i.test(error.message)?'constraint':
      /syntax error/i.test(error.message)?'SQL syntax':
      /D1_ERROR/i.test(error.message)?'D1 statement':'database connection';
    console.error('Room storage unavailable · '+reason);
    return reply(503,{reason:'unavailable'})
  }
}
