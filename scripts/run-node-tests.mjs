// Run selected Node test files in parallel across worker processes.
// Uses only Node built-ins so it can run directly in CI without extra tooling.
import {spawn} from 'node:child_process';
import {availableParallelism} from 'node:os';

const HEAVY=new Map([
  'nick-inside','bakke','bus-plan','bus-late','motorcycle','ride-traffic',
  'bus-ride','college-upper','kayak-guide','bus-held','badminton-opponent',
  'ride-fast','landmarks','street-guard','roadside','bus-street',
  'badminton-flight','quay-west','venue-people','guide'
].map((name,i)=>[name,i]));

const raw=process.argv.slice(2).length
  ?process.argv.slice(2)
  :(process.env.NODE_TESTS||'').split(/\s+/).filter(Boolean);
const tests=[...new Set(raw)];
for(const name of tests){
  if(!/^[\w-]+$/.test(name))throw Error('Invalid test name: '+name)
}
if(!tests.length)process.exit(0);

// Schedule the slowest checks first so workers drain evenly without tail lag.
const queue=[...tests].sort((a,b)=>(HEAVY.get(a)??1e6)-(HEAVY.get(b)??1e6));
const maxJobs=Math.max(1,Number(process.env.NODE_TEST_JOBS)||4);
const workers=Math.max(1,Math.min(maxJobs,availableParallelism(),queue.length));
const failures=[];
let next=0;

function argsFor(name){
  const file=`tests/${name}.mjs`;
  if(name==='asset-recovery')return [file,'--node'];
  if(name==='roof-coverage')return [file,'--all'];
  return [file]
}

function runOne(name){
  return new Promise(resolve=>{
    const t0=Date.now();
    const child=spawn(process.execPath,argsFor(name),{stdio:['ignore','pipe','pipe']});
    const out=[],err=[];
    child.stdout.on('data',chunk=>out.push(chunk));
    child.stderr.on('data',chunk=>err.push(chunk));
    child.on('error',error=>{
      const sec=((Date.now()-t0)/1000).toFixed(1);
      process.stderr.write(`Checking ${name} FAILED (${sec}s): ${error.message}\n`);
      failures.push(name);
      resolve()
    });
    child.on('close',(code,signal)=>{
      const sec=((Date.now()-t0)/1000).toFixed(1);
      const stdout=Buffer.concat(out).toString('utf8');
      const stderr=Buffer.concat(err).toString('utf8');
      if(code===0){
        process.stdout.write(`Checking ${name} (${sec}s)\n`);
        if(stdout)process.stdout.write(stdout);
        if(stderr)process.stderr.write(stderr)
      }else{
        process.stderr.write(`Checking ${name} FAILED (code=${code??signal}, ${sec}s)\n`);
        if(stdout)process.stdout.write(stdout);
        if(stderr)process.stderr.write(stderr);
        failures.push(name)
      }
      resolve()
    })
  })
}

const tAll=Date.now();
await Promise.all(Array.from({length:workers},async()=>{
  while(next<queue.length){
    const name=queue[next++];
    await runOne(name)
  }
}));

const totalSec=((Date.now()-tAll)/1000).toFixed(1);
if(failures.length){
  process.stderr.write(`\n${failures.length}/${tests.length} Node check(s) failed in ${totalSec}s: ${failures.join(', ')}\n`);
  process.exit(1)
}
process.stdout.write(`\nPassed ${tests.length} Node checks in ${totalSec}s (${workers} workers)\n`);
