// Bundle the optional D1 worker independently of the GitHub Pages client.
// npm run build && node scripts/build-rooms.mjs [output] [client-directory]
import {build} from 'vite';
import {access,cp,mkdir,readFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';
import {localRooms} from '../server/local.mjs';
import {roomCode,sessionToken,ROOM_PATH,sample} from '../src/room-wire.js';

const root=fileURLToPath(new URL('..',import.meta.url));
const out=resolve(process.argv[2]||join(root,'dist-rooms'));
const client=resolve(process.argv[3]||join(root,'dist'));
if(out===client||client.startsWith(out+'/')||out.startsWith(client+'/'))
  throw Error('Specify separate directories for the game and the server');
await access(join(client,'index.html'));
await mkdir(join(out,'server'),{recursive:true});
const bundle=await build({configFile:false,publicDir:false,logLevel:'warn',build:{
  write:false,emptyOutDir:false,target:'es2022',minify:false,
  lib:{entry:join(root,'server/site.js'),formats:['es'],fileName:()=> 'index.js'}
}});
const [output]=(Array.isArray(bundle)?bundle[0]:bundle).output;
assert.equal(output.fileName,'index.js');
assert.equal(output.imports.length+output.dynamicImports.length,0);
const file=join(out,'server/index.js');
const {writeFile}=await import('node:fs/promises');
await writeFile(file,output.code);
await cp(client,join(out,'client'),{recursive:true});
await cp(join(root,'drizzle'),join(out,'drizzle'),{recursive:true});
assert.equal(await readFile(join(out,'client/index.html'),'utf8'),await readFile(join(client,'index.html'),'utf8'));

// Exercise the actual module with the migrations on an empty database.
const {default:worker}=await import(pathToFileURL(file).href);
const db=localRooms();
const env={DB:db,ASSETS:{fetch:()=>new Response('game')}};
const origin='https://madison.example',home=new Request(origin);
const code=roomCode(),token=sessionToken();
const send=(body,headers={origin})=>worker.fetch(new Request(origin+ROOM_PATH,
  {method:'POST',headers,body:JSON.stringify(body)}),env);
try{
  assert.equal(await (await worker.fetch(home,env)).text(),'game');
  const frame=sample(1,{mode:'walk',x:41,z:30,foot:3.94,yaw:312},{forward:0,side:0},0,0,false,false);
  const joined=await send({code,token,frame});
  assert.equal(joined.status,200);
  assert.equal((await joined.json()).members.length,1);
  const fromPages=await send({code,token:sessionToken(),frame},{origin:'https://odysa.github.io'});
  assert.equal(fromPages.status,200);
  assert.equal((await fromPages.json()).members.length,2);
  assert.equal((await send({code,token,leave:true})).status,204)
}finally{db.close()}
console.log('Room worker verified with the local schema and two seats. Output at '+out);
