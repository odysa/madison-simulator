import {specialTile} from './terrain-geometry.js';

// Never queue a backlog behind the district worker. Predictions cover only
// the next hop, so one small batch suffices. The biggest mesh (step=2)
// uses <192 KiB, including indices. Keep at most eight transferable tiles.
const batchSize=8;
const keyOf=({x,z,lod})=>x+':'+z+':'+lod;
const eligible=(world,job)=>job.kind==='g'&&job.lod<2&&!specialTile(world,job.x,job.z);

export class TerrainPrefetch{
  constructor(world){
    this.world=world;
    this.enabled=new URLSearchParams(globalThis.location?.search).get('wasm')!=='off';
    this.stats={requested:0,used:0,missed:0,discarded:0,failed:0};
    this.cache=new Map()
  }
  plan(worker,jobs){
    if(!worker||!this.enabled||this.batch)return;
    const batch=new Map();
    for(const job of jobs){
      if(!eligible(this.world,job))continue;
      const key=keyOf(job);
      if(this.cache.has(key))continue;
      batch.set(key,{x:job.x,z:job.z,lod:job.lod});
      if(batch.size===batchSize)break
    }
    if(!batch.size)return;
    this.batch=batch;
    this.ready=new Promise(resolve=>this.resolve=resolve);
    this.stats.requested+=batch.size;
    try{worker.postMessage({terrain:[...batch.values()]})}
    catch{this.stop(true)}
  }
  receive(packets){
    if(!this.batch)return;
    if(!Array.isArray(packets)||packets.length!==this.batch.size)return this.stop(true);
    let i=0;
    for(const key of this.batch.keys()){
      this.cache.set(key,packets[i++]);
      if(this.cache.size>batchSize){
        this.cache.delete(this.cache.keys().next().value);
        this.stats.discarded++
      }
    }
    this.batch=null;
    this.resolve();this.resolve=null
  }
  take(job){
    if(!this.enabled||!eligible(this.world,job))return;
    const key=keyOf(job);
    if(!this.cache.has(key)){this.stats.missed++;return}
    job.terrain=this.cache.get(key);
    this.cache.delete(key);
    this.stats.used++
  }
  stop(failed=false){
    if(failed)this.stats.failed++;
    this.enabled=false;this.cache.clear();
    this.batch=null;this.resolve?.();this.resolve=null
  }
}
