// Lake Mendota night fireworks simulation, scheduling, audio gates and GPU buffer layout. No browser.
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

  // Daytime (night = 0) and below threshold (0.3) keep 0 instances
  assert.equal(fw.update(camera,10,.016,720,false,true,1280),0);
  assert.equal(fw.mesh.visible,false);
  light.u.climate.value.y=NIGHT_THRESHOLD-.05;
  assert.equal(fw.update(camera,10.5,.016,720,false,true,1280),0);
  assert.equal(fw.mesh.visible,false);

  // Entering night activates immediately
  light.u.climate.value.y=1;
  const active=fw.update(camera,11,.016,720,false,true,1280);
  assert.ok(active>80,'expected immediate night bursts, got '+active);
  assert.equal(fw.mesh.visible,true);
  assert.equal(fw.mesh.geometry.instanceCount,active);

  // Going indoors disables rendering and resets active particles
  assert.equal(fw.update(camera,11.1,.016,720,false,false,1280),0);
  assert.equal(fw.mesh.visible,false);
  assert.equal(fw.activeCount,0);

  fw.dispose()
});

test('shell lifecycle launches over Lake Mendota, bursts at altitude and recycles cleanly',()=>{
  const show=new FireworksShow({seed:20260101});
  const s=show.spawnShell({type:0,palette:0});
  assert.ok(s&&s.active);
  assert.ok(s.x0>=LAUNCH_ZONE.centerX-LAUNCH_ZONE.spanX/2&&s.x0<=LAUNCH_ZONE.centerX+LAUNCH_ZONE.spanX/2);
  assert.ok(s.z0>=LAUNCH_ZONE.centerZ-LAUNCH_ZONE.spanZ/2&&s.z0<=LAUNCH_ZONE.centerZ+LAUNCH_ZONE.spanZ/2);
  assert.ok(s.apexY>=LAUNCH_ZONE.minApexY&&s.apexY<=LAUNCH_ZONE.maxApexY);
  assert.ok(s.apexZ<LAUNCH_ZONE.waterClipZ,'shells must launch well out over Lake Mendota');

  // Step through launch -> apex -> burst -> fade -> recycle
  show.wasActive=true;
  show.nextLaunch=999;
  show.nextFinale=999;
  const duringAscent=show.step(.4,1,terraceEye,false,true);
  assert.ok(duringAscent>=1&&duringAscent<20,'rocket ascent emits head + tail sparks');
  assert.equal(s.burstFired,false);

  // Advance past fuse into burst
  let burstMax=0;
  for(let i=0;i<30;i++){
    const c=show.step(.08,1,terraceEye,false,true);
    if(c>burstMax)burstMax=c
  }
  assert.equal(s.burstFired,true);
  assert.ok(burstMax>=90,'burst should emit full spark cloud + flash + reflections');

  // Verify water reflections stay strictly over open water (z <= waterClipZ)
  let reflCount=0;
  for(let i=0;i<show.activeCount;i++){
    const o=i*INSTANCE_FLOATS;
    const mode=show.instances[o+7];
    if(mode<-.5){
      reflCount++;
      assert.ok(show.instances[o+2]<=LAUNCH_ZONE.waterClipZ,'reflection must stay over water');
      assert.ok(show.instances[o+1]>0&&show.instances[o+1]<.5,'reflection sits just above lake surface')
    }
  }
  assert.ok(reflCount>0,'expected Lake Mendota water reflections during burst');

  // Advance past lifetime so shell recycles
  for(let i=0;i<50;i++)show.step(.1,1,terraceEye,false,true);
  assert.equal(s.active,false);
  assert.equal(show.activeCount,0)
});

test('deterministic seeding, bounded capacity, and shared WebGL/WebGPU instance layout',()=>{
  const a=new FireworksShow({seed:4242});
  const b=new FireworksShow({seed:4242});
  for(let i=0;i<120;i++){
    const ca=a.step(.05,1,terraceEye,false,true);
    const cb=b.step(.05,1,terraceEye,false,true);
    assert.equal(ca,cb);
    assert.ok(ca<=MAX_INSTANCES,'must never exceed pre-allocated GPU buffer capacity')
  }
  assert.deepEqual(
    Array.from(a.instances.subarray(0,a.activeCount*INSTANCE_FLOATS)),
    Array.from(b.instances.subarray(0,b.activeCount*INSTANCE_FLOATS))
  );

  // Confirm shared Float32Array backing between FireworksShow and Three.js InterleavedBuffer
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

test('reduced motion slows cadence and disables rapid strobe crackle',()=>{
  const normal=new FireworksShow({seed:777});
  const reduced=new FireworksShow({seed:777});
  for(let i=0;i<400;i++){
    normal.step(.05,1,terraceEye,false,true);
    reduced.step(.05,1,terraceEye,true,true)
  }
  assert.ok(reduced.launchCounter<normal.launchCounter,'reduced motion should launch fewer shells');
  const palm=reduced.spawnShell({type:4});
  assert.equal(palm.crackle,false,'reduced motion must disable rapid crackle strobe')
});
