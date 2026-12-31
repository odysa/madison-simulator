import * as T from 'three';
import {MovingField,actorLimit,motionRows} from './ray-people.js';
import {VehicleField,vehicleLimit} from './ray-vehicles.js';
import {KayakField} from './ray-kayak.js';
import fieldUrl from './ray-worker.js?worker&url';

import {openModule} from './module-worker.js';

const batches=/^([btg])-?[0-9]+_-?[0-9]+$/;

function geometryKind(game,mesh,root,group){
  const {light,terrace,lake}=game;
  if(group==='g')return 'ground';
  if(group==='b')return 'facade';
  if(mesh.material===light.plants)return 'leaves';
  if(group==='t')return mesh.material===light.solid?'timber':null;
  if(root===terrace.root){
    if(mesh.material===terrace.paint)return 'chairs';
    if(mesh.name==='Terrace foliage and ground cover')return 'garden';
    return mesh.material.transparent?null:'solid'
  }
  if(root===lake.group)return mesh.name==='Mendota sloop'||mesh.name==='Wake ripples'?null:'solid';
  if(root.name.startsWith('Granite seating'))return 'quay';
  if(root.name==='Roadside'||root.name==='Madison street signs and campus markers'||
     mesh.material===light.solid)return 'solid';
  return null
}
// Red, green and blue encode the same eight material weights as ground.js.
// Retain a one-metre thumbnail per ground block in the worker, never in
// the primary draw stream. CanvasTexture uses top-left UVs for this map.
let cover;
function terrainCover(mesh){
  const source=mesh.material.uniforms?.groundMap?.value?.image;
  if(!source)return null;
  if(!cover){
    const temp=document.createElement('canvas');
    temp.width=temp.height=128;
    cover=temp.getContext('2d',{willReadFrequently:true,alpha:false});
    cover.imageSmoothingQuality='high'
  }
  const size=source.width-4;
  cover.fillStyle='#000';cover.fillRect(0,0,128,128);
  cover.drawImage(source,2,2,size,size,0,0,128,128);
  return cover.getImageData(0,0,128,128).data
}
export function nearbyGeometry(game,eye,distance,known){
  const keys=[],added=[],transfer=[];
  let bytes=0;
  // Copy each unique attribute only once. Several adjacent partitions of a
  // building share a position/tint array but have separate index buffers.
  const seen=new Map();
  function copy(a){
    if(!a)return null;
    if(!seen.has(a)){
      const data=a.slice();
      seen.set(a,data);
      transfer.push(data.buffer);
      bytes+=data.byteLength
    }
    return seen.get(a)
  }
  // Coordinates in the static world batches are already in metres.
  // Do not capture animated skinned meshes or a moving boat's local mesh.
  for(const root of game.scene.children){
    const group=batches.exec(root.name)?.[1];
    if(group==='g'||group==='t'){
      const [x,z]=root.name.slice(1).split('_').map(Number);
      const step=group==='g'?128:48;
      // No ground in a distant tile can contribute. Add space for wide
      // lateral branches reaching into an adjacent 48 m district.
      const margin=group==='g'?0:33;
      const dx=Math.max(0,step*x-eye.x,eye.x-step*(x+1));
      const dz=Math.max(0,step*z-eye.z,eye.z-step*(z+1));
      if(dx*dx+dz*dz>(distance+margin)**2)continue
    }
    root.traverseVisible(m=>{
      if(!m.isMesh||m.isInstancedMesh||m.isSkinnedMesh||!(m.layers.mask&1))return;
      const geo=m.geometry,a=geo.attributes;
      if(!geo.index||!a.position||a.joint||a.leafOrigin||a.actor||a.who)return;
      const kind=geometryKind(game,m,root,group);
      if(!kind)return;
      if(!geo.boundingSphere)geo.computeBoundingSphere();
      if(geo.boundingSphere.distanceToPoint(eye)>(kind==='leaves'?34:distance)+1.2)return;
      const id=geo.id;
      keys.push(id);
      if(known.has(id))return;
      const needUV=kind==='leaves'||kind==='facade'||kind==='chairs'||kind==='garden';
      const cover=kind==='ground'?terrainCover(m):null;
      if(cover){transfer.push(cover.buffer);bytes+=cover.byteLength}
      added.push({id,kind,cover,index:copy(geo.index.array),position:copy(a.position.array),
        tint:copy(a.tint?.array),tile:copy(a.tile?.array),uv:needUV?copy(a.uv?.array):null})
    })
  }
  return {keys,added,bytes,transfer}
}

// The main thread only updates the texture at the boundary between frames.
// A walk through several blocks can queue one new job, never a backlog of
// obsolete camera positions. Newly arrived players first see the normal
// shadow maps and light probes while the first local field is built.
export class RayWorld{
  constructor(game){
    this.game=game;
    this.u=game.light.u;
    this.known=new Set();
    this.people=new MovingField();
    this.boat=new KayakField();
    this.vehicles=new VehicleField();
    this.waiting=new Set();
    this.generation=0;
    this.invalidate()
  }
  invalidate(){this.requested=null}
  get automatic(){
    const {q,compact,software}=this.game;
    return q>0&&!compact&&!software
  }
  get enabled(){
    const mode=this.game.settings.rays||'auto';
    return !this.failed&&(mode==='on'||(mode==='auto'&&this.automatic))
  }
  get active(){return this.u.rayHeader.value.x>0}
  ready(){
    if(!this.busy&&!this.next)return Promise.resolve(this.active);
    return new Promise(resolve=>this.waiting.add(resolve))
  }
  done(){
    for(const resolve of this.waiting)resolve(this.active);
    this.waiting.clear()
  }
  stop(){
    this.worker?.terminate();this.worker=null;
    if(this.workerUrl)URL.revokeObjectURL(this.workerUrl);
    this.workerUrl=null;
    this.known.clear();this.busy=false;this.next=null;
    this.invalidate();
    this.u.rayHeader.value.x=0;
    this.u.rayMoving.value.set(0,0);this.start=0;
    this.vehicles.update(this.game,0);
    this.u.rayAtlas.value?.dispose();this.u.rayAtlas.value=null;
    this.done()
  }
  fail(message){
    console.warn('Local ray tracing unavailable',message);
    this.stop();
    this.failed=true;
    this.game.toast?.('Ray tracing unavailable on this device')
  }
  update(){
    const {game,requested}=this;
    if(!this.enabled){
      if(this.worker)this.stop();
      return
    }
    const eye=game.camera.position;
    const q=game.compact?0:game.q;
    if(this.active&&eye.distanceToSquared(this.center)>275){
      this.u.rayHeader.value.x=0;
      this.u.rayMoving.value.set(0,0)
    }
    if(this.active)this.motion();
    if(requested&&requested.q===q&&eye.distanceToSquared(requested.point)<(q>0?58:47))return;
    this.requested=this.next={point:eye.clone(),q};
    if(!this.busy)this.run()
  }
  motion(){
    const extra=this.vehicles.update(this.game,this.maxVehicles);
    if(this.game.kayak.afloat)extra.push(...this.boat.update(this.game.kayak));
    this.people.update(this.game,this.start,this.maxPeople,extra)
  }
  run(){
    const job=this.next;
    if(!job)return;
    try{
      if(!this.worker){
        const {worker,url}=openModule(fieldUrl,'Local reflections');
        this.worker=worker;this.workerUrl=url;
        worker.onerror=e=>{if(this.worker===worker)this.fail(e.message)};
        worker.onmessageerror=()=>{if(this.worker===worker)this.fail('Invalid geometry data')};
        worker.onmessage=({data})=>{if(this.worker===worker)this.finish(data)}
      }
      this.busy=job;this.next=null;
      job.started=performance.now();
      const {q,point}=job;
      const distance=[32,44,54][q],limit=[24000,51000,86000][q];
      const {added,keys,bytes,transfer}=nearbyGeometry(this.game,point,distance,this.known);
      this.known=new Set(keys);
      job.people=actorLimit(this.game);
      // Reserve two slots so a mode change by the shore needs no rebuild.
      job.vehicles=vehicleLimit(this.game);
      const extraRows=motionRows(job.people+job.vehicles+2);
      this.worker.postMessage({eye:point.toArray(),distance,limit,keys,added,extraRows},transfer);
      job.submitMs=performance.now()-job.started;
      job.bytes=bytes
    }catch(e){this.fail(e.message)}
  }
  finish(result){
    const job=this.busy;
    this.busy=false;
    if(!job)return;
    if(!this.next||job.point.distanceToSquared(this.next.point)<184){
      const {data,width,rows,...counts}=result;
      const atlas=new T.DataTexture(data,width,rows,T.RGBAFormat,T.FloatType);
      atlas.name='Campus ray acceleration structure';
      atlas.generateMipmaps=false;
      atlas.minFilter=atlas.magFilter=T.NearestFilter;
      atlas.onUpdate=()=>{atlas.userData.ready=true};
      atlas.needsUpdate=true;
      this.u.rayAtlas.value?.dispose();
      this.u.rayAtlas.value=atlas;
      this.center=job.point;
      // In open water the rigid meshes can be the only geometry. An
      // empty root keeps their two moving subtrees enabled in that case.
      if(!counts.end)data[3]=2;
      this.u.rayHeader.value.set(counts.end||2,this.center.x,this.center.y,this.center.z);
      this.maxPeople=job.people;
      this.maxVehicles=job.vehicles;
      this.start=(rows-motionRows(job.people+job.vehicles+2))*width;
      this.motion();
      this.stats={...counts,submitMs:job.submitMs,bytes:job.bytes,textureBytes:data.byteLength,
        totalMs:performance.now()-job.started,generation:++this.generation}
    }
    if(this.next)this.run();
    else this.done()
  }
}
