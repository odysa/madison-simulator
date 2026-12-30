import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync,renameSync,readdirSync,readFileSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';

const SAFE_FILE=/^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}-[0-9]{2}-[0-9]{2}Z-[0-9a-z]{4,12}-[0-9a-f]{6}\.json$/;
const MAX_BYTES=2*1024*1024;
const LOOPBACK=/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;

// A Vite server may also be listening on a LAN interface. Keep these local
// development endpoints on loopback even when the game itself is shared.
function local(req,write=false){
  if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress))return false;
  const {host,origin}=req.headers;
  if(!LOOPBACK.test(host))return false;
  if(origin||write){
    if(origin!==`${req.socket.encrypted?'https':'http'}://${host}`)return false;
  }
  if(!write)return true;
  return /^application\/json(?:;|$)/i.test(req.headers['content-type'])&&
    new URLSearchParams(req.url.split('?')[1]).get('perflog')==='1';
}

function readGitMeta(cwd){
  const git=(...args)=>{
    try{return execFileSync('git',args,{cwd,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()}
    catch{return ''}
  };
  const commit=git('rev-parse','HEAD')||'unknown';
  const commitShort=commit!=='unknown'?commit.slice(0,7):'nogit';
  const dirty=Boolean(git('status','--porcelain'));
  return {commit,commitShort,dirty};
}

function aggregateLogsForHeatmap(logsDir){
  const points=[];
  let sessions=0;
  const files=[];
  if(!existsSync(logsDir))return {sessions:0,files:[],points:[]};
  for(const name of readdirSync(logsDir).filter(f=>SAFE_FILE.test(f)).sort()){
    let data;
    try{data=JSON.parse(readFileSync(join(logsDir,name),'utf8'))}catch{continue}
    if(data?.file!==name||data.schemaVersion!==1||!Array.isArray(data.spikes))continue;
    sessions++;
    files.push(name);
    const commit=data.game?.commitShort||'unknown';
    const gpu=data.device?.gpu||'GPU';
    for(const sp of data.spikes){
      const loc=sp?.location;
      if(!loc||!Number.isFinite(loc.x)||!Number.isFinite(loc.z)||loc.interior||!Number.isFinite(sp.dtMs))continue;
      points.push({
        file:name,x:loc.x,z:loc.z,
        dtMs:sp.dtMs||0,tag:sp.tag||'gpu',title:sp.title||sp.tag||'Stutter',
        area:loc.area||'Campus',count:sp.count||1,commit,gpu,
      });
    }
  }
  return {sessions,files,points};
}

function attachPerfMiddleware(middlewares,logsDir){
  middlewares.use('/__madverse_perf/logs',(req,res,next)=>{
    if(req.method!=='GET')return next();
    if(!local(req)){res.statusCode=403;res.end();return}
    try{
      const summary=aggregateLogsForHeatmap(logsDir);
      res.statusCode=200;
      res.setHeader('Content-Type','application/json');
      res.setHeader('Cache-Control','no-store');
      res.end(JSON.stringify(summary));
    }catch{
      res.statusCode=500;res.end('{}');
    }
  });
  middlewares.use('/__madverse_perf/log',(req,res,next)=>{
    if(req.method!=='POST')return next();
    if(!local(req,true)){res.statusCode=403;res.end();return}
    const chunks=[];
    let size=0;
    req.on('data',chunk=>{
      size+=chunk.length;
      if(size>MAX_BYTES){req.destroy();res.statusCode=413;res.end();return}
      chunks.push(chunk);
    });
    req.on('end',()=>{
      if(size>MAX_BYTES)return;
      try{
        const raw=Buffer.concat(chunks).toString('utf8');
        const payload=JSON.parse(raw);
        const file=payload?.file;
        const data=payload?.data;
        if(typeof file!=='string'||!SAFE_FILE.test(file)||data?.file!==file||
          data.schemaVersion!==1||!Array.isArray(data.spikes)||data.spikes.length>40){
          res.statusCode=400;res.end('invalid perf log payload');return;
        }
        mkdirSync(logsDir,{recursive:true});
        const target=join(logsDir,file);
        const tmp=target+'.tmp';
        writeFileSync(tmp,JSON.stringify(data,null,2)+'\n','utf8');
        renameSync(tmp,target);
        res.statusCode=204;res.end();
      }catch{
        res.statusCode=400;res.end('bad json');
      }
    });
  });
}

export function perfDevtoolPlugin(){
  let logsDir=resolve(process.cwd(),'devtool/perf/logs');
  return {
    name:'madverse-perf-devtool',
    apply(_config,{command,mode,isPreview}){
      return mode==='perf'||(command==='serve'&&!isPreview);
    },
    config(cfg){
      const root=cfg.root?resolve(cfg.root):process.cwd();
      logsDir=join(root,'devtool/perf/logs');
      return {
        server:{watch:{ignored:['**/devtool/perf/logs/*.json*']}},
        define:{
          __MADVERSE_PERF_META__:JSON.stringify(readGitMeta(root)),
        }
      };
    },
    configureServer(server){
      attachPerfMiddleware(server.middlewares,logsDir);
    },
    configurePreviewServer(server){
      attachPerfMiddleware(server.middlewares,logsDir);
    },
  };
}
