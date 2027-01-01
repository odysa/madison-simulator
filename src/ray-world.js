import * as T from 'three';
import {MovingField,actorLimit,motionRows} from './ray-people.js';
import {VehicleField,vehicleLimit} from './ray-vehicles.js';
import {KayakField} from './ray-kayak.js';
import fieldUrl from './ray-worker.js?worker&url';

import {openModule} from './module-worker.js';

const options=new URLSearchParams(globalThis.location?.search);
const wasm=options.get('wasm')!=='off',selection=options.get('selection')!=='off';
// Each 1024-texel row of the RGBA32F atlas occupies 16 KiB.
const bandRows=144,cutoff2=275;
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
const coverCache=new WeakMap();
function terrainCover(texture){
  // A released tile's canvas can be repainted for a different tile.
  const source=texture?.image;
  if(!source)return null;
  const cached=coverCache.get(texture);
  if(cached)return cached.slice();
  if(!cover){
    const temp=document.createElement('canvas');
    temp.width=temp.height=128;
    cover=temp.getContext('2d',{willReadFrequently:true,alpha:false});
    cover.imageSmoothingQuality='high'
  }
  const size=source.width-4;
  cover.fillStyle='#000';cover.fillRect(0,0,128,128);
  cover.drawImage(source,2,2,size,size,0,0,128,128);
  const pixels=cover.getImageData(0,0,128,128).data;
  coverCache.set(texture,pixels);
  return pixels.slice()
}
export function nearbyGeometry(game,eye,distance,known,{keepDistance=distance,asyncCover=false}={}){
  const keys=[],keepKeys=[],added=[],transfer=[],pendingCovers=[];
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
  const scanRadius=Math.max(distance,keepDistance);
  for(const root of game.scene.children){
    const group=batches.exec(root.name)?.[1];
    let retainOnly=false;
    if(group==='g'||group==='t'){
      const [x,z]=root.name.slice(1).split('_').map(Number);
      const step=group==='g'?128:48;
      // No ground in a distant tile can contribute. Add space for wide
      // lateral branches reaching into an adjacent 48 m district.
      const margin=group==='g'?0:33;
      const dx=Math.max(0,step*x-eye.x,eye.x-step*(x+1));
      const dz=Math.max(0,step*z-eye.z,eye.z-step*(z+1));
      if(dx*dx+dz*dz>(scanRadius+margin)**2)continue;
      retainOnly=dx*dx+dz*dz>(distance+margin)**2
    }
    root.traverseVisible(m=>{
      if(!m.isMesh||m.isInstancedMesh||m.isSkinnedMesh||!(m.layers.mask&1))return;
      const geo=m.geometry,a=geo.attributes;
      if(!geo.index||!a.position||a.joint||a.leafOrigin||a.actor||a.who)return;
      const kind=geometryKind(game,m,root,group);
      if(!kind)return;
      if(!geo.boundingSphere)geo.computeBoundingSphere();
      const limit=(kind==='leaves'?34:distance)+1.2;
      const sphereDist=geo.boundingSphere.distanceToPoint(eye);
      const id=geo.id;
      if(retainOnly||sphereDist>limit){
        // Retain recently transferred meshes in a hysteresis band so curves
        // and slight back-and-forth motion do not evict and re-copy buffers.
        if(known.has(id)&&sphereDist<=limit+(keepDistance-distance))keepKeys.push(id);
        return
      }
      keys.push(id);
      keepKeys.push(id);
      if(known.has(id))return;
      const needUV=kind==='leaves'||kind==='facade'||kind==='chairs'||kind==='garden';
      const item={id,kind,cover:null,index:copy(geo.index.array),position:copy(a.position.array),
        tint:copy(a.tint?.array),tile:copy(a.tile?.array),uv:needUV?copy(a.uv?.array):null};
      // Both the SIMD and JS builders round tile IDs. Solid pine needles
      // must remain opaque instead of acquiring the alpha of card 35.
      if(kind==='leaves'&&item.tile){
        const tags=item.tile;
        for(let i=0;i<tags.length;i++)if(tags[i]>35.15&&tags[i]<35.4)tags[i]=0
      }
      if(kind==='ground'){
        const texture=m.material.uniforms?.groundMap?.value,source=texture?.image;
        if(asyncCover&&source&&!coverCache.has(texture)&&source.width>4&&source.height>4){
          pendingCovers.push({item,source})
        }else{
          item.cover=terrainCover(texture);
          if(item.cover){transfer.push(item.cover.buffer);bytes+=item.cover.byteLength}
        }
      }
      added.push(item)
    })
  }
  return {keys,keepKeys,added,bytes,transfer,pendingCovers}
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
    this.atlases=[null,null];
    this.atlasSlot=0;
    this.band=new T.DataTexture(null,1,1,T.RGBAFormat,T.FloatType);
    this.offset=new T.Vector2();
    this.anchor=new T.Vector3();
    this.generation=0;
    this.invalidate()
  }
  focus(out=this.anchor){
    const {game}=this;
    if(!game.drone?.flying&&game.state?.mode==='hotdog'){
      const s=game.state;
      return out.set(s.x,(s.foot??0)+1.6,s.z)
    }
    return out.copy(game.camera.position)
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
    // A settled photo preview does not draw another frame until this
    // resolves. Complete any outstanding bands before waiting on the worker.
    if(this.pendingUpload)this.stepUpload(true);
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
    this.known.clear();this.busy=false;this.next=null;this.pendingUpload=null;
    this.invalidate();
    this.u.rayHeader.value.x=0;
    this.u.rayMoving.value.set(0,0);this.start=0;
    this.vehicles.update(this.game,0);
    for(let i=0;i<this.atlases.length;i++){
      this.atlases[i]?.dispose();
      this.atlases[i]=null
    }
    this.u.rayAtlas.value=null;
    this.done()
  }
  fail(message){
    console.warn('Local ray tracing unavailable',message);
    this.stop();
    this.failed=true;
    this.game.toast?.('Ray tracing unavailable on this device')
  }
  update(photo=false){
    // A settled photo may stop drawing before the worker finishes.
    this.photo=photo;
    const {game,requested}=this;
    if(!this.enabled){
      if(this.worker)this.stop();
      return
    }
    const eye=this.focus();
    const q=game.compact?0:game.q;
    // Finish before fast movement leaves the active field. A completed
    // upload already refitted the moving meshes for this frame.
    const committed=this.pendingUpload&&this.stepUpload(photo||!!this.next||!this.active||eye.distanceToSquared(this.center)>210);
    if(this.active&&eye.distanceToSquared(this.center)>cutoff2){
      this.u.rayHeader.value.x=0;
      this.u.rayMoving.value.set(0,0)
    }
    if(this.active&&!committed)this.motion();
    // Keep the original headroom under the 16.6 m cutoff for fast
    // travel, a slow worker, or a field that is still being built.
    const relaxed=!this.busy&&this.stats?.totalMs<300&&!game.drone?.flying&&
      game.state?.speed<8;
    const rebuildDist2=relaxed?(q===2?110:q===1?90:58):(q>0?58:47);
    if(requested&&requested.q===q&&eye.distanceToSquared(requested.point)<rebuildDist2)return;
    this.requested=this.next={point:eye.clone(),q};
    if(!this.busy&&!this.pendingUpload)this.run()
  }
  motion(){
    const extra=this.vehicles.update(this.game,this.maxVehicles);
    if(this.game.kayak.afloat)extra.push(...this.boat.update(this.game.kayak));
    this.people.update(this.game,this.start,this.maxPeople,extra)
  }
  retryCover(){
    // Recollect from live textures. An old tile may already be retired.
    this.syncCover=true;
    this.next??=this.busy;
    this.busy=null;
    this.run()
  }
  async run(){
    const job=this.next;
    if(!job)return;
    // A queued position can be several metres behind a cyclist by the
    // time the worker is free. Keep the submitted point fixed on retries.
    if(job.started==null)this.focus(job.point);
    let start=performance.now(),bitmaps;
    try{
      if(!this.worker){
        const {worker,url}=openModule(fieldUrl,'Local reflections');
        this.worker=worker;this.workerUrl=url;
        worker.onerror=e=>{if(this.worker===worker)this.fail(e.message)};
        worker.onmessageerror=()=>{if(this.worker===worker)this.fail('Invalid geometry data')};
        worker.onmessage=({data})=>{if(this.worker===worker)this.finish(data)}
      }
      const worker=this.worker;
      this.busy=job;this.next=null;
      job.started??=start;job.submitMs??=0;job.bytes??=0;
      const {q,point}=job;
      const distance=[32,44,54][q],limit=[24000,51000,86000][q];
      const asyncCover=!this.syncCover&&typeof createImageBitmap==='function'&&typeof OffscreenCanvas==='function';
      const {added,keys,keepKeys,bytes,transfer,pendingCovers}=nearbyGeometry(
        this.game,point,distance,this.known,{keepDistance:distance+28,asyncCover}
      );
      job.people=actorLimit(this.game);
      // Reserve two slots so a mode change by the shore needs no rebuild.
      job.vehicles=vehicleLimit(this.game);
      const extraRows=motionRows(job.people+job.vehicles+2);
      const prevRows=this.atlases[this.atlasSlot^1]?.image?.height||this.u.rayAtlas.value?.image?.height||0;
      let bitmapBytes=0;
      if(pendingCovers.length){
        // Snapshot now, resize in the worker. Resizing in createImageBitmap
        // can block the main thread and changes the road/grass mask colors.
        const pending=pendingCovers.map(async({source})=>{
          try{return await createImageBitmap(source)}catch{return null}
        });
        job.submitMs+=performance.now()-start;
        bitmaps=await Promise.all(pending);
        start=performance.now();
        if(this.busy!==job||this.worker!==worker){
          for(const bm of bitmaps)bm?.close();
          return
        }
        for(let i=0;i<bitmaps.length;i++){
          const bm=bitmaps[i];
          if(!bm)throw Error('Terrain snapshot unavailable');
          pendingCovers[i].item.coverBitmap=bm;
          bitmapBytes+=4*bm.width*bm.height;
          transfer.push(bm)
        }
      }
      job.keepKeys=keepKeys;
      worker.postMessage({eye:point.toArray(),distance,limit,keys,keepKeys,added,extraRows,prevRows,wasm,selection},transfer);
      job.submitMs+=performance.now()-start;
      // Account for the RGBA size even when a bitmap handle transfers zero-copy.
      job.bytes+=bytes+bitmapBytes
    }catch(e){
      if(!bitmaps)return this.fail(e.message);
      for(const bm of bitmaps)bm?.close();
      job.submitMs+=performance.now()-start;
      this.retryCover()
    }
  }
  stepUpload(flush=false){
    const pending=this.pendingUpload;
    const {slot,atlas,data,width,staticRows,job,counts}=pending;
    const renderer=this.game.renderer;
    // Copy into the inactive slot through Three so the texture bindings
    // and pixel-store cache stay in sync. Only static rows are needed.
    // The moving tail is refitted at publication, using the latest pose.
    let copied=false;
    if(this.active&&atlas.userData.ready&&renderer?.copyTextureToTexture&&
      renderer.properties.has(atlas)&&!renderer.getContext().isContextLost()){
      const row=pending.row;
      const end=flush?staticRows:Math.min(row+bandRows,staticRows);
      const image=this.band.image;
      image.width=width;image.height=end-row;
      image.data=data.subarray(4*row*width,4*end*width);
      this.offset.set(0,row);
      try{
        renderer.copyTextureToTexture(this.band,atlas,null,this.offset);
        copied=true
      }catch{
        // The full upload below replaces all bands if a copy fails.
      }finally{image.data=null}
      if(copied&&end<staticRows){pending.row=end;return false}
    }
    this.pendingUpload=null;
    atlas.image.data=data;
    atlas.clearUpdateRanges();
    if(!copied){
      atlas.userData.ready=false;
      atlas.needsUpdate=true
    }
    this.atlasSlot=slot;
    atlas.userData.generation=++this.generation;
    this.u.rayAtlas.value=atlas;
    this.center=job.point;
    this.u.rayHeader.value.set(counts.end||2,this.center.x,this.center.y,this.center.z);
    this.maxPeople=job.people;
    this.maxVehicles=job.vehicles;
    this.start=staticRows*width;
    this.motion();
    this.stats={...counts,submitMs:job.submitMs,bytes:job.bytes,textureBytes:data.byteLength,
      totalMs:performance.now()-job.started,generation:this.generation};
    if(this.next)this.run();
    else this.done();
    return true
  }
  finish(result){
    const job=this.busy;
    if(!job)return;
    if(result.retryCover)return this.retryCover();
    this.busy=false;
    this.known=new Set(job.keepKeys);
    if(this.next){
      // A result can still bridge the gap to the next field on a slow
      // device. Never replace a closer field with a stale one after a turn.
      const eye=this.focus(),d2=eye.distanceToSquared(job.point);
      if(d2>cutoff2||(this.active&&eye.distanceToSquared(this.center)<d2))return this.run()
    }
    const {data,width,rows,...counts}=result;
    // In open water the rigid meshes can be the only geometry. Write the
    // empty root's skip link before the first row is submitted.
    if(!counts.end)data[3]=2;
    // Alternate the atlas slots to avoid overwriting the last frame's
    // texture while the GPU is still reading it.
    const slot=this.atlasSlot^1;
    let atlas=this.atlases[slot];
    if(atlas?.image.width!==width||atlas.image.height!==rows){
      atlas?.dispose();
      atlas=new T.DataTexture(data,width,rows,T.RGBAFormat,T.FloatType);
      atlas.name='Campus ray acceleration structure';
      atlas.generateMipmaps=false;
      atlas.minFilter=atlas.magFilter=T.NearestFilter;
      atlas.onUpdate=()=>{atlas.userData.ready=true};
      this.atlases[slot]=atlas
    }
    const staticRows=rows-motionRows(job.people+job.vehicles+2);
    this.pendingUpload={slot,atlas,data,width,staticRows,row:0,job,counts};
    this.stepUpload(this.photo||this.waiting.size>0)
  }
}
