// Development only. The disposable SQLite database uses the same
// migrations, SQL and expiry behavior as the deployed room endpoint.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {Readable} from 'node:stream';
import {roomRequest} from './meeting.js';
import {ROOM_PATH} from '../src/room-wire.js';

export function localRooms(){
  const db=new DatabaseSync(':memory:');
  const path=new URL('../drizzle/',import.meta.url);
  db.exec('PRAGMA foreign_keys = ON');
  for(const file of readdirSync(path).sort())if(file.endsWith('.sql'))
    db.exec(readFileSync(new URL(file,path),'utf8'));
  return {
    db,
    prepare(sql){
      const statement=db.prepare(sql);
      return {bind:(...values)=>({run:()=>({results:statement.all(...values)})})}
    },
    batch(stmts){
      db.exec('BEGIN');
      try{
        const out=stmts.map(s=>s.run());
        db.exec('COMMIT');
        return out
      }catch(e){
        db.exec('ROLLBACK');throw e
      }
    },
    close(){db.close()}
  }
}

export function serveRooms(server){
  const rooms=localRooms();
  server.httpServer?.once('close',()=>rooms.close());
  server.middlewares.use(async(req,res,next)=>{
    if(req.url!==ROOM_PATH)return next();
    try{
      const protocol=req.socket.encrypted?'https':'http';
      const origin=protocol+'://'+req.headers.host;
      const input=new Request(new URL(req.url,origin),{headers:req.headers,method:req.method,
        ...(req.method==='POST'?{body:Readable.toWeb(req),duplex:'half'}:{})});
      const output=await roomRequest(input,rooms);
      res.writeHead(output.status,Object.fromEntries(output.headers));
      res.end(Buffer.from(await output.arrayBuffer()))
    }catch{res.writeHead(500);res.end()}
  })
}
