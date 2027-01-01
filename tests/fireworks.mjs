// Lake Mendota cinematic night fireworks simulation, scheduling, audio & GPU buffer layout. No browser.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {
  FireworksShow,
  INSTANCE_FLOATS,
  LAUNCH_ZONE,
  MAX_INSTANCES,
  NIGHT_THRESHOLD,
  createFireworks
} from '../src/fireworks.js';
import {FireworksAudio} from '../src/fireworks-audio.js';

const terraceEye=new T.Vector3(41.15,4.2,30.75);

test('daytime and indoor states produce zero particles and hide the mesh',()=>{
  const scene=new T.Scene();
  const light={u:{climate:{value:new T.Vector4(0,0,0,0)}}};
  const camera=new T.PerspectiveCamera(64,16/9,.1,1000);
  camera.position.copy(terraceEye);
  camera.updateProjectionMatrix();

  const fw=createFireworks(scene,light,null,{seed:12345});
  assert.equal(fw.mesh.visible,false);
  assert.equal(fw.activeCount,0);

  assert.equal(fw.update(camera,10,.016,720,false,true,1280),0);
  assert.equal(fw.mesh.visible,false);
  light.u.climate.value.y=NIGHT_THRESHOLD-.05;
  assert.equal(fw.update(camera,10.5,.016,720,false,true,1280),0);
  assert.equal(fw.mesh.visible,false);

  light.u.climate.value.y=1;
  const active=fw.update(camera,11,.016,720,false,true,1280);
  assert.ok(active>250,'expected rich immediate cinematic bursts, got '+active);
  assert.equal(fw.mesh.visible,true);
  assert.equal(fw.mesh.geometry.instanceCount,active);

  assert.equal(fw.update(camera,11.1,.016,720,false,false,1280),0);
  assert.equal(fw.mesh.visible,false);
  assert.equal(fw.activeCount,0);
  fw.dispose()
});

test('pistil, weeping willow, smoke puffs and wave-rippled reflections emit cleanly over Lake Mendota',()=>{
  const show=new FireworksShow({seed:20260101});
  const willow=show.spawnShell({type:1,palette:1});
  assert.ok(willow&&willow.active);
  assert.ok(willow.x0>=LAUNCH_ZONE.centerX-LAUNCH_ZONE.spanX/2&&willow.x0<=LAUNCH_ZONE.centerX+LAUNCH_ZONE.spanX/2);
  assert.ok(willow.z0>=LAUNCH_ZONE.centerZ-LAUNCH_ZONE.spanZ/2&&willow.z0<=LAUNCH_ZONE.centerZ+LAUNCH_ZONE.spanZ/2);
  assert.ok(willow.apexY>=LAUNCH_ZONE.minApexY&&willow.apexY<=LAUNCH_ZONE.maxApexY);

  show.wasActive=true;
  show.nextLaunch=999;
  show.nextFinale=999;
  const ascent=show.step(.4,1,terraceEye,false,true);
  assert.ok(ascent>=2&&ascent<25,'rocket ascent emits head, curved tail and launch glints');
  assert.equal(willow.burstFired,false);

  // Advance well into weeping willow cascade so multi-segment trails, smoke puffs and reflections are active
  for(let i=0;i<24;i++)show.step(.09,1,terraceEye,false,true);
  assert.equal(willow.burstFired,true);

  let sparks=0,smoke=0,reflections=0;
  for(let i=0;i<show.activeCount;i++){
    const o=i*INSTANCE_FLOATS;
    const mode=show.instances[o+7];
    if(mode<-.5){
      reflections++;
      assert.ok(show.instances[o+2]<=LAUNCH_ZONE.waterClipZ,'reflection must stay strictly over water');
      assert.ok(show.instances[o+1]>0&&show.instances[o+1]<.5,'reflection sits just above lake surface')
    }else if(mode>1.5){
      smoke++
    }else if(mode<.5){
      sparks++
    }
  }
  assert.ok(sparks>=250,'weeping willow should emit multi-segment cascading trail quads, got '+sparks);
  assert.ok(smoke>=3,'detonation should emit illuminated smoke puffs, got '+smoke);
  assert.ok(reflections>=4,'burst should emit multi-band reflection column ribbons, got '+reflections);

  for(let i=0;i<60;i++)show.step(.1,1,terraceEye,false,true);
  assert.equal(willow.active,false);
  assert.equal(show.activeCount,0)
});

test('crossette split-star shells break mid-flight into secondary 4-way mini-bursts',()=>{
  const show=new FireworksShow({seed:9090});
  const cross=show.spawnShell({type:3,palette:2});
  show.wasActive=true;show.nextLaunch=999;show.nextFinale=999;

  // Advance just past primary detonation (before split)
  cross.age=cross.fuse+.25;
  cross.burstFired=true;
  const beforeSplit=show.step(.02,1,terraceEye,false,true);
  assert.equal(cross.splitFired,false);

  // Advance past split threshold (0.64s)
  for(let i=0;i<8;i++)show.step(.08,1,terraceEye,false,true);
  assert.equal(cross.splitFired,true,'crossette should trigger secondary mid-flight split');
  assert.ok(show.activeCount>beforeSplit,'4-way secondary stars should expand particle count')
});

test('sweeping V-fans, rhythmic acts, deterministic seeding and shared WebGPU/WebGL 2 layout',()=>{
  const a=new FireworksShow({seed:4242});
  const b=new FireworksShow({seed:4242});
  let peak=0;
  for(let i=0;i<240;i++){
    const ca=a.step(.05,1,terraceEye,false,true);
    const cb=b.step(.05,1,terraceEye,false,true);
    assert.equal(ca,cb);
    if(ca>peak)peak=ca;
    assert.ok(ca<=MAX_INSTANCES,'must never exceed pre-allocated GPU buffer capacity')
  }
  assert.ok(peak>350&&a.launchCounter>=10,'show should cycle through multi-shell salvos & fans');
  assert.deepEqual(
    Array.from(a.instances.subarray(0,a.activeCount*INSTANCE_FLOATS)),
    Array.from(b.instances.subarray(0,b.activeCount*INSTANCE_FLOATS))
  );

  const scene=new T.Scene();
  const light={u:{climate:{value:new T.Vector4(0,1,0,0)}}};
  const camera=new T.PerspectiveCamera(64,16/9,.1,1000);
  camera.position.copy(terraceEye);
  const fw=createFireworks(scene,light,null,{seed:4242});
  fw.update(camera,1,.05,720,false,true,1280);
  const posAttr=fw.mesh.geometry.attributes.aPosSize;
  const tailAttr=fw.mesh.geometry.attributes.aTailMode;
  const colAttr=fw.mesh.geometry.attributes.aColor;
  assert.equal(posAttr.data.array,fw.instances);
  assert.equal(tailAttr.data.array,fw.instances);
  assert.equal(colAttr.data.array,fw.instances);
  assert.equal(posAttr.offset,0);
  assert.equal(tailAttr.offset,4);
  assert.equal(colAttr.offset,8);
  assert.equal(posAttr.data.stride,INSTANCE_FLOATS);
  fw.dispose()
});

test('reduced motion slows cadence, softens trails and disables rapid strobe crackle',()=>{
  const normal=new FireworksShow({seed:777});
  const reduced=new FireworksShow({seed:777});
  for(let i=0;i<400;i++){
    normal.step(.05,1,terraceEye,false,true);
    reduced.step(.05,1,terraceEye,true,true)
  }
  assert.ok(reduced.launchCounter<normal.launchCounter,'reduced motion should launch fewer shells');
  const palm=reduced.spawnShell({type:4});
  assert.equal(palm.crackle,false,'reduced motion must disable rapid crackle strobe');
  assert.ok(palm.trailSteps<=2,'reduced motion keeps trails gentle')
});

test('spatial fireworks audio models speed-of-sound delay and respects mute gate',()=>{
  const audio=new FireworksAudio({enabled:false});
  assert.equal(audio.ready(),false);
  assert.ok(Math.abs(audio.travelDelay(275)-275/343)<.01,'speed-of-sound delay matches 343 m/s');
  assert.ok(audio.travelDelay(30)>=.28&&audio.travelDelay(900)<=1.15);
  assert.ok(audio.attenuation(250)>audio.attenuation(700))
});
