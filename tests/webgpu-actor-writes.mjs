// Compare the original per-draw array binding, widened vertex streams
// and dynamic contact uploads with the production renderer. This is a
// queue and allocation test, not a frame-rate claim.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {launch,actorPage} from './webgpu-actor-driver.mjs';

const file='/src/webgpu/campus-uniforms.js';
const source=readFileSync('.'+file,'utf8');
const reference=source.slice(0,source.indexOf('export function liveArray('))+`
export function liveArray(slot,type){
  let layouts=arrays.get(slot);
  if(!layouts)arrays.set(slot,layouts=new Map());
  let node=layouts.get(type);
  if(!node){
    node=uniformArray(slot.value,type).onRenderUpdate((_,self)=>{self.array=slot.value});
    layouts.set(type,node)
  }
  return node
}`;

async function run(browser,overrides){
  const {page,errors}=await actorPage(browser,overrides);
  try{
    const result=await page.evaluate(async perDraw=>{
      const [T,{Light},{People},{Company},{decodeVisitors},{gameMaterials}]=await Promise.all([
        import('three/webgpu'),import('/src/light.js'),import('/src/people.js'),import('/src/room-avatars.js'),
        import('/src/visitor-library.js'),import('/src/webgpu/game-materials.js')
      ]);
      const adapter=await navigator.gpu.requestAdapter();
      const device=await adapter.requestDevice();
      device.pushErrorScope('validation');
      const {maxBindGroups,maxUniformBuffersPerShaderStage,maxSampledTexturesPerShaderStage}=device.limits;
      const limits={groups:maxBindGroups,buffers:maxUniformBuffersPerShaderStage,textures:maxSampledTexturesPerShaderStage};
      const used={groups:0,buffers:0,textures:0};
      const layouts=new WeakMap();
      const groupLayout=device.createBindGroupLayout.bind(device);
      device.createBindGroupLayout=desc=>{
        const layout=groupLayout(desc);
        layouts.set(layout,desc.entries);
        return layout
      };
      const pipelineLayout=device.createPipelineLayout.bind(device);
      device.createPipelineLayout=desc=>{
        const groups=desc.bindGroupLayouts;
        used.groups=Math.max(used.groups,groups.length);
        for(const stage of [GPUShaderStage.VERTEX,GPUShaderStage.FRAGMENT]){
          const entries=groups.flatMap(layout=>layouts.get(layout)??[]).filter(e=>e.visibility&stage);
          used.buffers=Math.max(used.buffers,entries.filter(e=>e.buffer&&(!e.buffer.type||e.buffer.type==='uniform')).length);
          used.textures=Math.max(used.textures,entries.filter(e=>e.texture).length)
        }
        return pipelineLayout(desc)
      };
      const renderer=new T.WebGPURenderer({device});
      await renderer.init();
      if(!renderer.backend.isWebGPUBackend)throw Error('WebGPU backend unavailable');
      const queue=device.queue,write=queue.writeBuffer.bind(queue);
      let record;
      queue.writeBuffer=function(buffer,offset,data,start=0,count){
        if(record){
          const unit=data.BYTES_PER_ELEMENT??1;
          const size=count===undefined?data.byteLength-start*unit:count*unit;
          record.writes++;record.bytes+=size;
          if(buffer.usage&GPUBufferUsage.VERTEX)record.vertex+=size;
          if(size===96)record.beams++;
          if(size===960)record.skins++
        }
        return write(...arguments)
      };
      const compressed=await fetch('/world/visitors.gz');
      const archive=await new Response(compressed.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      const visitors=decodeVisitors(archive);
      // Before actor-specific adapters, generic prepareGeometry converted
      // both streams separately on each LOD. Retain its f32 precision here.
      if(perDraw)for(const id of ['f09','m11']){
        const model=visitors.get(id);
        for(const g of [model.geometry,model.distant]){
          const {normal,region}=g.attributes;
          const values=new Float32Array(normal.count*3);
          for(let i=0;i<normal.count;i++)for(let j=0;j<3;j++)values[i*3+j]=normal.getComponent(i,j);
          g.setAttribute('normal',new T.BufferAttribute(values,3));
          g.setAttribute('region',new T.BufferAttribute(new Float32Array(region.array),1))
        }
      }
      const art=async id=>{
        const image=new Image();
        image.src='/art-source/visitors/'+id+'.webp';
        await image.decode();
        const map=new T.Texture(image);map.needsUpdate=true;
        return map
      };
      for(const id of ['f09','m11']){
        const visitor=visitors.get(id);
        [visitor.map,visitor.detail]=await Promise.all([art(id),art(id+'-surface')])
      }
      const palette=new T.DataArrayTexture(new Uint8Array(304).fill(128),1,1,76);
      palette.minFilter=palette.magFilter=T.LinearFilter;palette.needsUpdate=true;
      const light=new Light(renderer,palette,0);
      light.visitors=visitors;
      const depth=new T.DepthTexture(16,16,T.UnsignedIntType);
      depth.minFilter=depth.magFilter=T.LinearFilter;depth.compareFunction=T.LessEqualCompare;
      const shadow=new T.RenderTarget(16,16,{depthTexture:depth});
      renderer.setRenderTarget(shadow);renderer.clear();
      const u=light.u;
      u.shadows.value=u.outsideMap.value=depth;
      u.shadeOn.value=0;u.highQuality.value=2;
      const scene=new T.Scene(),stage=new T.Scene();
      const world={walls:[],street:{near:()=>[]},collide:()=>false,floor:()=>0,terraceSeats:[]};
      const game={world,scene,light,life:{people:new People(scene,world,light)},
        outdoorChairs:{id:0,grid:{get:()=>[]},floorAt:world.floor}};
      const count=8,team=new Company(game,count);
      const peers=Array.from({length:count},(_,i)=>({id:i+1,seat:i+1,name:'Guest '+i,character:i%2?'f09':'m11'}));
      const update=(time,waving)=>{
        team.begin();
        for(const [i,peer] of peers.entries()){
          const state={x:(i-3.5)*1.1,y:0,z:0,mode:'walk',interior:0,yaw:180,forward:0,side:0};
          team.draw(peer,state,waving&&i%2===0?.64:Infinity,time,1/60,i<4?3:25,2)
        }
        team.end()
      };
      update(1,false);
      for(const {actor} of team.records.values())stage.add(actor.mesh);
      const convert=gameMaterials();
      const draw=renderer.renderObject.bind(renderer);
      renderer.renderObject=(mesh,scene,camera,g,source,group,lights,clip,id)=>{
        source.onBeforeRender(renderer,scene,camera,g,mesh,group);
        const dynamic=perDraw&&Object.values(g.attributes).filter(a=>a.usage===T.DynamicDrawUsage);
        const material=convert(mesh,source,true);
        // Preserve the prior DynamicDrawUsage for original contact receivers.
        if(dynamic)for(const a of dynamic)a.setUsage(T.DynamicDrawUsage);
        draw(mesh,scene,camera,g,material,group,lights,clip,id)
      };
      const eye=new T.OrthographicCamera(-4.5,4.5,1.125,-1.125,.1,10);
      eye.position.set(0,1,4);
      const mirror=eye.clone();mirror.position.set(.55,1.04,5.5);
      const screen=new T.RenderTarget(256,64),rear=new T.RenderTarget(256,64);
      // A float attachment creates a separate RenderContext, whereas
      // screen and rear can share a context because formats match.
      const lake=new T.RenderTarget(256,64,{type:T.HalfFloatType});
      const samples={};
      async function shot(name,target=screen,camera=eye,root=stage){
        renderer.setRenderTarget(target);
        renderer.info.reset();
        record={writes:0,bytes:0,vertex:0,beams:0,skins:0};
        renderer.render(root,camera);
        const sample=record;record=null;
        sample.calls=renderer.info.render.drawCalls;
        sample.triangles=renderer.info.render.triangles;
        const pixels=await renderer.readRenderTargetPixelsAsync(target,0,0,256,64);
        const digest=await crypto.subtle.digest('SHA-256',pixels);
        sample.hash=Array.from(new Uint8Array(digest)).join(',');
        let occupied=0;
        for(let i=0;i<pixels.length;i+=4){
          if(root===stage?pixels[i]||pixels[i+1]||pixels[i+2]:pixels[i]<250)occupied++
        }
        sample.occupied=occupied;
        if(name)samples[name]=sample
      }
      await shot(null);await shot(null,rear,mirror);await shot(null,lake,mirror);await shot(null);
      const storage=new Set();
      for(const id of ['f09','m11']){
        const model=visitors.get(id);
        for(const g of [model.geometry,model.distant]){
          for(const a of [g.attributes.normal,g.attributes.region]){
            const buffer=renderer.backend.get(renderer.backend.getBufferAttribute(a)).buffer;
            if(!buffer)throw Error('Missing GPU buffer for '+g.name);
            storage.add(buffer)
          }
        }
      }
      const resident={buffers:storage.size,bytes:Array.from(storage).reduce((sum,b)=>sum+b.size,0)};
      await shot('idle');
      update(1.62,true);
      await shot('wave');await shot('mirror',rear,mirror);await shot('screen');
      await shot('lake',lake,mirror);await shot('stillLake',lake,mirror);
      u.climate.value.y=1;await shot('night');
      u.beamAt.value[0].set(0,1,4,1.9);u.beamTo.value[0].set(0,0,-1);
      await shot('beam');await shot('headlights',rear,mirror);
      await shot('beamLake',lake,mirror);
      // A nested camera pass must not see the main pass's stale state, or vice versa.
      const before=stage.onBeforeRender;
      stage.onBeforeRender=function(renderer,_,camera){
        if(camera!==eye)return;
        const target=renderer.getRenderTarget();
        renderer.setRenderTarget(lake);renderer.render(stage,mirror);
        renderer.setRenderTarget(target)
      };
      await shot('nested');stage.onBeforeRender=before;
      u.beamTo.value=u.beamTo.value.map(v=>v.clone().negate());
      await shot('turned');await shot('again',rear,mirror);
      u.beamAt.value=u.beamAt.value.map(v=>v.clone().setScalar(0));
      u.climate.value.y=0;await shot('day');
      const slot=team.records.get(1).actor.mesh.material.uniforms.skin;
      slot.value=slot.value.map(m=>{const copy=m.clone();copy.elements[12]+=.26;return copy});
      await shot('replace');await shot('settled');
      // Real contact receiver batches update only populated rows, then
      // appear through other cameras without further actor simulation.
      const [{RoadShadows},{CoachShadows},{MotorcycleShadow},{bikeOf}]=await Promise.all([
        import('/src/life-traffic-shadow.js'),import('/src/bus-paint.js'),
        import('/src/motorcycle-shadow.js'),import('/src/motorcycle-garage.js')
      ]);
      const ground=new T.Scene();ground.background=new T.Color(0xffffff);
      const footprint=team.shadows;
      ground.add(footprint.mesh,footprint.tables.mesh);
      const cars=new RoadShadows(ground,light),coach=new CoachShadows(ground,light);
      const cycle=new MotorcycleShadow(ground,light,bikeOf('sport'));
      const road={...world,altitude:world.floor};
      const place=(offset,time)=>{
        update(time,true);
        footprint.tables.place(1,.5+offset,0,-1.1);footprint.tables.flush();
        const body={x:-7+offset,z:0,dx:1,dz:0,grade:0,width:.91,half:2.23,seed:2};
        cars.place(road,body,1);cars.flush();
        coach.bus(road,()=>0,[{...body,x:11+offset,half:5.9,width:1.225}],[{y:0,pitch:0,roll:0}],1);coach.flush();
        cycle.place(road,{...body,x:-12+offset})
      };
      const top=new T.OrthographicCamera(-17,17,4.25,-4.25,.1,20);
      top.position.set(1,12,0);top.up.set(0,0,-1);top.lookAt(1,0,0);
      place(0,3);
      await shot(null,screen,top,ground);await shot(null,screen,top,ground);
      await shot('contacts',screen,top,ground);
      place(.62,4);
      await shot('moving',screen,top,ground);await shot('replay',rear,top,ground);
      await queue.onSubmittedWorkDone();
      const error=(await device.popErrorScope())?.message;
      renderer.dispose();device.destroy();
      return {samples,limits,used,resident,error}
    },!!overrides[file]);
    assert.deepEqual(errors,[]);
    assert.equal(result.error,undefined);
    return result
  }finally{await page.close()}
}
const browser=await launch();
try{
  const before=await run(browser,{[file]:reference}),after=await run(browser,{});
  console.log({limits:after.limits,used:after.used,visitorBytes:{before:before.resident,after:after.resident}});
  assert.equal(after.resident.buffers*2,before.resident.buffers);
  assert.ok(after.resident.bytes<=before.resident.bytes/2);
  const rows=[];
  for(const [name,sample] of Object.entries(after.samples)){
    const old=before.samples[name];
    rows.push({name,calls:sample.calls,occupied:sample.occupied,oldWrites:old.writes,newWrites:sample.writes,
      oldBytes:old.bytes,newBytes:sample.bytes,oldVertex:old.vertex,newVertex:sample.vertex})
  }
  console.table(rows);
  for(const [name,sample] of Object.entries(after.samples)){
    const old=before.samples[name];
    assert.equal(sample.hash,old.hash,name+' pixels');
    assert.ok(sample.calls>=5,name+' too few draws');
    assert.equal(sample.calls,old.calls,name+' draws');
    assert.equal(sample.triangles,old.triangles,name+' triangles');
    assert.ok(sample.occupied>500,name+' empty');
    assert.ok(sample.writes<=old.writes,name+' writes');
    assert.ok(sample.bytes<=old.bytes,name+' bytes')
  }
  const s=after.samples;
  for(const [a,b] of [['idle','wave'],['wave','mirror'],['lake','beamLake'],['night','beam'],['beam','turned'],['day','replace']])
    assert.notEqual(s[a].hash,s[b].hash,a+' to '+b);
  for(const [a,b] of [['lake','stillLake'],['beam','nested'],['wave','screen'],['night','turned'],['screen','day'],['replace','settled']])
    assert.equal(s[a].hash,s[b].hash,a+' to '+b);
  for(const key of Object.keys(after.used))assert.ok(after.used[key]>0&&after.used[key]<=after.limits[key],key);
  assert.ok(s.idle.writes<before.samples.idle.writes);
  assert.ok(s.wave.writes<before.samples.wave.writes);
  assert.ok(s.beam.writes<before.samples.beam.writes);
  assert.equal(s.wave.skins,8);assert.equal(s.beam.beams,2);
  assert.equal(s.replace.skins,1);assert.equal(s.settled.skins,0);
  assert.ok(s.moving.vertex>0);
  assert.equal(s.moving.vertex,before.samples.moving.vertex);
  assert.equal(s.replay.vertex,0);
  assert.ok(before.samples.replay.vertex>before.samples.moving.vertex);
  assert.notEqual(s.contacts.hash,s.moving.hash);
  assert.equal(s.replay.hash,s.moving.hash)
}finally{await browser.close()}
