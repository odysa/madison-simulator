import {pavement,nativeKernels} from './walk-bridge.js';
import * as T from 'three';
import {profiling} from '../devtool/perf/enabled.js';
import {Grid,dist} from './geo.js';
import {blockRanges,blocksFor,visitCells,detailLevel} from './arrival-blocks.js';
import {release} from './mesh.js';
import {buildGround} from './ground.js';
import {WalkField} from './walk-surface.js';
import {terrain} from './henry.js';
import {visitWindows} from './shop-windows.js';
import {cityBlock} from './architecture.js';
import {bindArmoryDepth} from './armory-shadow.js';
import {updateCanopy} from './near-canopy.js';
import {stand} from './foliage.js';
import {refreshForest} from './forest-kernel.js';
import {LevelFades} from './lod-fade.js';
import {buildingBand} from './building-morph.js';
import {bindShadowProxies} from './shadow-proxy.js';
import {TreeFades} from './tree-fade.js';
import {subdivide} from './partitions.js';
import {compactBlock,drawDistrict,standGroups,groupStands} from './district-packets.js';

// The software renderer's distance switch runs after Three has selected
// the material for this draw. Seed the first draw from the new eye, even
// for partitions last seen at a different stop or behind the camera.
function placeFacades(node,eye){
  node?.traverse(m=>{
    const pair=m.userData.facades;
    if(!pair||!m.geometry)return;
    if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();
    m.material=m.geometry.boundingBox.distanceToPoint(eye)>58?pair.far:pair.close
  })
}

// Streamed terrain, partitions and stands bake positions in world space.
// Only their material/vertex or instance data animate. Compose their local
// matrices once. Three still updates world transforms if a parent moves.
function fixedDistrict(root){
  root.traverse(o=>{
    if(!o.matrixAutoUpdate)return;
    o.updateMatrix();
    o.matrixAutoUpdate=false
  });
  return root
}

/** Ground, buildings and trees have independent chunk sizes. The nearest
 * detail is always built first. Subsequent changes are spread over frames. */
export class WorldStream{
  constructor(scene,w,light,q=1,queue=null){
    this.queue=queue;
    this.scene=scene;this.w=w;this.light=light;this.quality=q;
    this.apertures=new Map();this.blockVersion=0;
    this.active=new Map();this.jobs=[];this.reach=1;
    this.walk=new WalkField();
    this.paintWalk=pavement();
    this.fades=new TreeFades();
    this.levels=new LevelFades();
    this.forests=new Map();this.dirtyForests=new Set();
    const {blocks,permanent}=blocksFor(w);
    this.blocks=blocks;this.stands=new Grid(48);
    for(const b of permanent){
      // Across the water even the distant white dome remains visible.
      const dome=cityBlock([b],w,light,2);
      dome.traverse(m=>{
        if(!m.isMesh||!m.material.uniforms?.haze)return;
        const original=m.material;
        const replacement=new T.ShaderMaterial({
          vertexShader:original.vertexShader,fragmentShader:original.fragmentShader,
          uniforms:{...original.uniforms,haze:{value:.000145}},side:original.side
        });
        m.material=replacement
      });
      scene.add(fixedDistrict(dome))
    }
    for(const t of w.trees)this.stands.insert(t,t[0],t[1]);
    this.lastX=Infinity;this.lastZ=Infinity;
  }
  // From the air, distant ground and trees are no longer hidden behind
  // nearer ones, so load farther out.
  setReach(reach){
    if(this.reach===reach)return;
    this.reach=reach;this.lastX=Infinity;this.queued=false
  }
  schedule(px,pz,camera=null,arriving=false){
    this.walk.update(this.w,px,pz,this.paintWalk);
    // The nearest shop using each texture slot can change halfway
    // through a block. Check before a full 15 m geometry refresh.
    if(arriving||this.shopX===undefined||dist(px,pz,this.shopX,this.shopZ)>1.5){
      visitWindows(this.light,px,pz);
      this.shopX=px;this.shopZ=pz
    }
    // A long lens resolves foliage, paths and buildings far outside the
    // walker's normal detail rings. Grow those rings only inside a cone
    // around the lens. Reuse this selection for small changes in aim.
    const level=!camera||camera.fov>=36?0:camera.fov<13?3:camera.fov<21?2:1;
    const forward=level?camera.getWorldDirection(new T.Vector3()):null;
    // The next ring change follows 15 metres of travel. Once the bearing
    // is clear, prepare only the dense tiles likely to change on that hop.
    const travel=dist(px,pz,this.lastX,this.lastZ);
    if(!level&&!arriving&&travel>=6&&travel<15&&!this.predicted&&this.queue?.terrainEnabled){
      this.predicted=true;
      const x=this.lastX+(px-this.lastX)*16/travel,z=this.lastZ+(pz-this.lastZ)*16/travel;
      const jobs=[];
      visitCells(x,z,128,238,null,(i,j,x,z,d)=>{
        const lod=d<(this.quality===0?36:72)?0:1;
        const prev=this.active.get('g'+i+'_'+j);
        if(prev&&prev.lod!==lod)jobs.push({kind:'g',x,z,lod})
      });
      if(jobs.length)this.queue.prefetchTerrain(jobs)
    }
    // Travel can cross a detail boundary even on a hop between neighbors.
    if(!arriving&&travel<(level?6:15)&&level===(this.level||0)&&
      (!level||(this.lensDir.dot(forward)>.9978&&this.lensShape===camera.aspect)))return;
    this.predicted=false;
    this.level=level;this.lensDir=forward;this.lensShape=camera?.aspect;
    const cone=level?new T.Frustum().setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)):null;
    const center=new T.Vector3();
    this.lastX=px;this.lastZ=pz;
    const w=this.w,q=this.quality;
    const [minX,minZ,maxX,maxZ]=w.bounds;
    const waiting=new Map(this.jobs.map(job=>[job.id,job]));
    this.jobs=[];const needed=new Set();
    const scan=(kind,size,walkingMax,ranges,grid)=>{
      // On Performance, keep the walking radius during drone flight. Loading
      // the full aerial rings at takeoff can cause a WebGL context loss.
      const normalMax=q===0?walkingMax:walkingMax*this.reach;
      const max=!level?normalMax:Math.max(normalMax,kind==='b'?730+level*269:kind==='t'?507+level*133:581+level*128);
      const extra=kind==='b'?[156+level*26,425+level*134]:kind==='t'?
        [q===0?26:33+level*7,104+level*(q===0?60:87)]:[97,313+level*42,571+level*68];
      visitCells(px,pz,size,max,grid,(i,j,x,z,d,items)=>{
        if(kind==='g'){
          if(x<minX||z<minZ||z>=maxZ)return;
          if(x>=maxX&&(!w.east||x>=terrain.east||z<terrain.north||z>=terrain.south))return;
        }
        let close=false;
        if(cone){
          center.set(x+.5*size,kind==='b'?28:12,z+.5*size);
          const radius=size*.736+(kind==='t'?10:35)+d*.085;
          close=cone.planes[0].distanceToPoint(center)>-radius&&cone.planes[1].distanceToPoint(center)>-radius;
          // Preserve the atlas for dense forest interiors behind distant
          // crowns. Individual campus trees still get their full branches.
          if(kind==='t'&&items.length>14&&d>157)close=false
        }
        if(!close&&d>normalMax)return;
        const id=kind+i+'_'+j,old=this.active.get(id);
        const lod=detailLevel(d,close?extra:ranges);
        needed.add(id);
        if(arriving&&kind==='b'&&old?.lod===0&&this.light.software&&camera)
          placeFacades(old.node,camera.position);
        if(!old||lod!==old.lod){
          const prior=waiting.get(id);
          if(prior&&prior.lod===lod){prior.d=d;this.jobs.push(prior)}
          else this.jobs.push({id,kind,items,x,z,d,lod})
        }
      })
    };
    scan('g',128,q===0?520:q===1?815:1090,[q===0?36:72,238,505]);
    scan('b',this.blocks.step,q===0?580:q===1?875:1190,blockRanges,this.blocks);
    scan('t',this.stands.step,q===0?413:q===1?690:925,[q===0?23:44,q===0?70:126],this.stands);
    this.jobs.sort((a,b)=>a.d-b.d);
    for(const [id,entry] of this.active){
      if(!needed.has(id))this.drop(id,entry)
    }
    this.queued=false
  }
  // Merge distant canopy sprites into 144 m cells. Small 48 m cells
  // remain the unit of streaming so walking between the two levels of
  // detail replaces exactly the same trees in a single frame.
  drop(id,entry){
    this.levels.finish(id);
    this.fades.finish(id,false);
    if(entry.node)release(entry.node);
    if(entry.forest){
      entry.forest.tiles.delete(id);
      this.dirtyForests.add(entry.forest)
    }
    this.apertures.delete(id);
    if(id[0]==='b')this.blockVersion++;
    this.active.delete(id)
  }
  queueCanopy(x,z,id,items){
    const key=Math.floor(x/144)+Math.floor(z/144)*65536;
    let forest=this.forests.get(key);
    if(!forest){
      forest={key,tiles:new Map(),node:null};
      this.forests.set(key,forest)
    }
    forest.tiles.set(id,items);
    this.dirtyForests.add(forest);
    this.active.set(id,{forest,lod:2,node:null})
  }
  flushCanopy(){
    for(const forest of this.dirtyForests){
      if(!forest.tiles.size){
        if(forest.node)release(forest.node);
        this.forests.delete(forest.key);continue
      }
      let g=refreshForest(forest,this.w,this.light);
      if(!g){
        forest.packed=null;
        const trees=[];
        for(const tile of forest.tiles.values())trees.push(...tile);
        g=stand(trees,this.w,this.light,2)
      }
      if(forest.node&&forest.node!==g)release(forest.node);
      forest.node=g;
      g.name='Tree line '+forest.key;
      this.scene.add(fixedDistrict(g))
    }
    this.dirtyForests.clear()
  }
  build(job,blend=false){
    const {kind,id,x,z,lod,items}=job;
    const w=this.w,l=this.light;
    const prev=this.active.get(id);
    let outgoing;
    if(prev){
      // Bound extra draws on fast rides and zooms. Only split the 48 m
      // tile that's changing, never the entire 144 m forest.
      this.fades.finish(id,false);
      this.levels.finish(id);
      if(blend&&kind==='t'&&prev.lod!==lod&&this.fades.pending.size<6){
        if(prev.forest){
          outgoing=stand(items,w,l,2);
          this.scene.add(fixedDistrict(outgoing))
        }else outgoing=prev.node
      }
      // Keep the tree budget independent. At most one extra near
      // district and two terrain cells share the transition window.
      if(blend&&kind!=='t'&&prev.lod!==lod&&prev.node&&this.levels.canStart(kind))outgoing=prev.node;
      if(!outgoing||prev.forest)this.drop(id,prev)
    }
    if(kind==='t'&&lod===2&&!outgoing)return this.queueCanopy(x,z,id,items);
    let node;
    if(kind==='g')node=buildGround(w,l,x,z,lod,this.walk,job.terrain);
    else if(kind==='t'&&lod===2)node=stand(items,w,l,2);
    else if('packet' in job)node=drawDistrict(job,job.packet,w,l);
    else if(kind==='b'){
      const block=cityBlock(items,w,l,lod,nativeKernels('panels'));
      node=lod===0?subdivide(block,26,nativeKernels()):block;
      compactBlock(node,nativeKernels('panels'))
    }else{
      const chunks=standGroups(items,lod),sprays=nativeKernels('sprays');
      node=chunks?groupStands(Array.from(chunks,list=>stand(list,w,l,lod,null,sprays))):
        stand(items,w,l,lod,null,sprays)
    }
    if(outgoing&&kind==='b')this.apertures.delete(id);
    if(kind==='b'&&lod===0&&node){
      // Subdivisions share the original vertex buffers and light list.
      const panes=(node.isMesh?node:node.children[0])?.userData.apertures;
      if(panes?.length)this.apertures.set(id,panes);
      bindArmoryDepth(node,items,l);
      bindShadowProxies(node,nativeKernels('shadows'));
      if(l.software&&this.eye)placeFacades(node,this.eye)
    }
    if(node){node.name=id;this.scene.add(fixedDistrict(node))}
    if(kind==='b')this.blockVersion++;
    this.active.set(id,{node,lod});
    if(outgoing&&!node)release(outgoing);
    else if(outgoing&&kind!=='t'){
      const band=kind==='b'?buildingBand(job,prev.lod,this.blocks.step):null;
      this.levels.start(id,outgoing,node,band)
    }else if(outgoing){
      this.fades.start(id,outgoing,node,lod===2?()=>{
        release(node);
        this.queueCanopy(x,z,id,items)
      }:null)
    }
  }
  // Before handing control back, have a building mesh on every bearing.
  // Large footprints can span several blocks. View tests on the block
  // centre leave holes in the skyline after a quick turn. A district with
  // an existing mesh can still change detail in the background.
  async prime(x,z,cam,progress){
    this.fades.clear();this.levels.clear();
    this.eye=cam?.position;
    this.schedule(x,z,cam,true);
    const view=new T.Frustum().setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    );
    const center=new T.Vector3();
    const initial=[],later=[];
    for(const j of this.jobs){
      if(j.kind==='b'&&!this.active.has(j.id)){
        initial.push(j);
        continue
      }
      // Only horizontal limits are needed for the first view and mirror.
      const h=j.kind==='t'?24:64;
      center.set(j.x+h,22,j.z+h);
      const r=j.kind==='t'?68:j.kind==='g'?118:172;
      const visible=j.d<158||(
        view.planes[0].distanceToPoint(center)>-r&&
        view.planes[1].distanceToPoint(center)>-r
      );
      (visible?initial:later).push(j)
    }
    this.jobs=later;
    let start=performance.now();
    this.queue?.plan(initial,this.quality);
    const total=initial.length;
    while(initial.length){
      const job=this.queue?this.queue.take(initial):initial.shift();
      if(!job){await this.queue.completion;continue}
      this.build(job);
      if(performance.now()-start>=18){
        progress?.(1-initial.length/total);
        if(globalThis.scheduler?.yield)await globalThis.scheduler.yield();
        else await new Promise(resolve=>setTimeout(resolve,0));
        start=performance.now()
      }
    }
    this.flushCanopy();
    this.cx=Infinity;this.queued=false;
    progress?.(1)
  }
  step(x,z,sync=false,cam=null,dt=0){
    const blend=!sync&&this.quality===2&&dt>0;
    if(sync){this.fades.clear();this.levels.clear()}
    else if(blend){this.fades.update(dt);this.levels.update(dt,x,z)}
    this.eye=cam?.position;
    this.schedule(x,z,cam);
    if(this.queue&&(!this.queued||sync)){
      this.queue.plan(sync?[]:this.jobs,this.quality);
      this.queued=true
    }
    const start=performance.now();
    let near=false;
    while(this.jobs.length&&(sync||performance.now()-start<4)){
      const job=this.queue&&!sync?this.queue.take(this.jobs):this.jobs.shift();
      if(!job)break;
      if(job.kind!=='g'&&job.d<99)near=true;
      this.build(job,blend);
      if(profiling)this.lastBuilt?.push(`${job.id} L${job.lod}`)
    }
    this.flushCanopy();
    const reorient=cam&&(!this.rotation||Math.abs(this.rotation.dot(cam.quaternion))<.99935||
      Math.abs(this.fov-cam.fov)>2.||this.aspect!==cam.aspect||Math.abs(this.cy-cam.position.y)>.6);
    if(sync||near||this.cx===undefined||dist(this.cx,this.cz,x,z)>1.43||reorient){
      updateCanopy(this.active,x,z,this.quality,cam,nativeKernels());
      if(cam){
        if(!this.rotation)this.rotation=new T.Quaternion();
        this.rotation.copy(cam.quaternion);
        this.cy=cam.position.y;this.fov=cam.fov;this.aspect=cam.aspect
      }
      this.cx=x;this.cz=z
    }
    return near
  }
  setQuality(q){
    if(this.quality===q)return;
    // A title-screen quality change adjusts the rings, but the worker's
    // building packets are identical at a given LOD. Keep them until the
    // first schedule. Once streaming, clear the live ground and tree meshes.
    if(this.lastX!==Infinity)this.clear();
    this.quality=q
  }
  clear(){
    this.fades.clear(false);this.levels.clear();
    for(const {node} of this.active.values())if(node)release(node);
    for(const {node} of this.forests.values())if(node)release(node);
    this.forests.clear();this.dirtyForests.clear();
    this.blockVersion++;
    this.apertures.clear();this.active.clear();this.jobs=[];this.lastX=Infinity;
    this.queue?.plan([],this.quality);this.queued=false
  }
}

