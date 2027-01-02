// Bascom Hill Bucky Badger mascot: waypoints, ground clearance, sculpted rigged binary mesh,
// state machine, proximity/gesture reactions, mesh/draw budget, and climate shader compliance.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Terrace} from '../src/terrace.js';
import {Campus, dist} from '../src/geo.js';
import {
  decodeBuckyBinary,
  buildWiscSignGeometry,
  createBuckyMaterials,
  createBuckyShadow,
  createWiscSign,
  buckyFragment,
  buckyVertex,
  buckyDepthVertex,
  buckyDepthFragment,
  BUCKY_JOINT_COUNT,
  JOINT_INDEX
} from '../src/bucky-model.js';
import {classify} from '../src/native-surface.js';
import {writeBuckyShadow, buckyWGSL} from '../src/native-bucky.js';
import {createPose, evaluatePose, applyRig} from '../src/bucky-pose.js';
import {
  Bucky,
  UNION_HOME,
  BASCOM_HOME,
  BASCOM_WAYPOINTS,
  BUCKY_STATES,
  BUCKY_REACTIONS,
  BUCKY_SLEEP_RADIUS,
  BUCKY_NOTICE_RADIUS,
  BUCKY_INTERACT_RADIUS,
  BuckyBrain
} from '../src/bucky.js';

function loadCampus() {
  const pack = JSON.parse(gunzipSync(readFileSync(new URL('../public/world/campus.gz', import.meta.url))).toString());
  const raw = gunzipSync(readFileSync(new URL('../public/world/height.gz', import.meta.url)));
  const elev = new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2);
  return new Campus(pack, elev);
}

const world = loadCampus();

test('every Bascom Hill waypoint is clear of buildings, trees, and monuments with valid groundY', () => {
  assert.ok(BASCOM_WAYPOINTS.length >= 8, 'Need rich roaming waypoints on Bascom Hill');
  for (const wp of BASCOM_WAYPOINTS) {
    const y = world.floor(wp.x, wp.z);
    assert.ok(Number.isFinite(y) && y > 20 && y < 36, `${wp.id} floor y=${y} out of Bascom Hill range`);
    assert.equal(world.collide(wp.x, wp.z, 0.85), null, `${wp.id} collides with ${world.collide(wp.x, wp.z, 0.85)}`);
    assert.ok(dist(wp.x, wp.z, BASCOM_HOME.x, BASCOM_HOME.z) < 55, `${wp.id} outside Bascom Hill bounds`);
    for (const [dx, dz] of [[0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]]) {
      const ny = world.floor(wp.x + dx, wp.z + dz);
      assert.ok(Number.isFinite(ny) && Math.abs(ny - y) < 0.35, `${wp.id} discontinuous ground at (${dx},${dz})`);
    }
  }
  const start = BASCOM_WAYPOINTS[0];
  const dFromSpawn = dist(start.x, start.z, -226, 198);
  assert.ok(dFromSpawn >= 6 && dFromSpawn <= 18, `Start waypoint distance from Bascom spawn: ${dFromSpawn}`);
});

test('sculpted Bucky binary mesh & baked texture stay compact, grounded at 1.86 m, and cleanly rigged', () => {
  const gzBytes = readFileSync(new URL('../public/art/bucky.gz', import.meta.url));
  const webpBytes = readFileSync(new URL('../public/art/bucky.webp', import.meta.url));
  assert.ok(gzBytes.byteLength + webpBytes.byteLength < 500_000, `Bucky assets should stay < 500 KB, got ${gzBytes.byteLength + webpBytes.byteLength}`);
  // Verify valid WebP RIFF header
  assert.equal(webpBytes.toString('ascii', 0, 4), 'RIFF');
  assert.equal(webpBytes.toString('ascii', 8, 12), 'WEBP');

  const raw = gunzipSync(gzBytes);
  const geo = decodeBuckyBinary(raw);
  const tris = geo.index.count / 3;
  assert.ok(tris >= 10000 && tris <= 14500, `Expected sculpted mesh between 10k and 14.5k tris, got ${tris}`);
  assert.ok(geo.attributes.position && geo.attributes.normal && geo.attributes.uv, 'Missing core attributes');
  assert.ok(geo.attributes.skinIndex && geo.attributes.skinWeight, 'Missing LBS skinning attributes');

  // Verify smooth normalized 4-bone LBS weights, rest-pose grounding (y=0), and 1.86 m standing height
  const worldMats = Array.from({length: BUCKY_JOINT_COUNT}, () => new T.Matrix4());
  const skinMats = Array.from({length: BUCKY_JOINT_COUNT}, () => new T.Matrix4());
  const pose = createPose();
  applyRig(pose, worldMats, skinMats);

  const posAttr = geo.attributes.position;
  const jiAttr = geo.attributes.skinIndex;
  const jwAttr = geo.attributes.skinWeight;
  let minY = Infinity, maxY = -Infinity;
  const v = new T.Vector3();
  const acc = new T.Vector3();
  const tmp = new T.Vector3();
  for (let i = 0; i < posAttr.count; i++) {
    const w0 = jwAttr.getX(i), w1 = jwAttr.getY(i), w2 = jwAttr.getZ(i), w3 = jwAttr.getW(i);
    const wSum = w0 + w1 + w2 + w3;
    assert.ok(Math.abs(wSum - 1) < 0.015, `Skin weights at v=${i} should sum to 1, got ${wSum}`);
    const js = [jiAttr.getX(i), jiAttr.getY(i), jiAttr.getZ(i), jiAttr.getW(i)];
    const ws = [w0, w1, w2, w3];
    v.fromBufferAttribute(posAttr, i);
    acc.set(0, 0, 0);
    for (let k = 0; k < 4; k++) {
      const j = Math.round(js[k]);
      assert.ok(j >= 0 && j < BUCKY_JOINT_COUNT, `Invalid joint index ${j}`);
      if (ws[k] > 0) acc.addScaledVector(tmp.copy(v).applyMatrix4(skinMats[j]), ws[k]);
    }
    assert.ok(Number.isFinite(acc.x) && Number.isFinite(acc.y) && Number.isFinite(acc.z));
    if (acc.y < minY) minY = acc.y;
    if (acc.y > maxY) maxY = acc.y;
  }
  assert.ok(Math.abs(minY) < 0.015, `Sneaker soles should ground near y=0, got ${minY}`);
  assert.ok(maxY >= 1.82 && maxY <= 1.92, `Mascot standing height should be ~1.86 m, got ${maxY}`);
  geo.dispose();
});

test('Bucky shaders comply with climate lighting, shadows, LBS skinning, and no snow buildup', () => {
  assert.match(buckyFragment, /exposedSurface\s*=\s*0\.0?;/, 'Bucky must disable snow/rain accumulation');
  assert.match(buckyFragment, /\bvisibility\s*\(/, 'Bucky must sample world shadows via visibility()');
  assert.match(buckyFragment, /\bdaylight\s*\(/, 'Bucky must use physicallyBased daylight() shading');
  assert.match(buckyFragment, /\bfogged\s*\(/, 'Bucky must apply fogged() for haze, dusk, and night lamps');
  assert.match(buckyFragment, /uniform sampler2D buckyMap;/, 'Bucky fragment shader must sample baked albedo texture');
  assert.match(buckyVertex, /uniform mat4 pose\[16\]/, 'Vertex shader must skin all 16 joints');
  assert.match(buckyVertex, /skinWeight\.x\s*\*\s*pose/, 'Vertex shader must perform 4-bone LBS skinning');
  assert.match(buckyDepthVertex, /uniform mat4 pose\[16\]/, 'Shadow depth shader must skin all 16 joints');
  assert.match(buckyDepthFragment, /blockerDepth/, 'Shadow depth shader must write blocker depth');
});

test('every mascot pose produces finite rig matrices, grounded pushups, and Wisconsin W pose', () => {
  const mats = Array.from({length: BUCKY_JOINT_COUNT}, () => new T.Matrix4());
  const skinMats = Array.from({length: BUCKY_JOINT_COUNT}, () => new T.Matrix4());
  const pose = createPose();
  const pt = (joint, x, y, z) => new T.Vector3(x, y, z).applyMatrix4(mats[JOINT_INDEX[joint]]);

  for (const state of BUCKY_STATES) {
    for (const phase of [0, 0.4, 1.2, 2.5, 4.2]) {
      evaluatePose(pose, state, phase, {duration: 6.4, variant: 1, lookYaw: 0.2, lookPitch: -0.1});
      applyRig(pose, mats, skinMats);
      for (const m of skinMats) {
        for (const e of m.elements) assert.ok(Number.isFinite(e), `NaN/Inf skin matrix in ${state}@${phase}`);
      }
    }
  }

  // Wisconsin "W" pose: arms raised proudly overhead-forward gripping the 3D Motion "W" sign!
  evaluatePose(pose, 'wiscPose', 1.0, {duration: 4.8});
  applyRig(pose, mats, skinMats);
  assert.equal(pose.wiscSign,0);
  assert.equal(pose.handW,1);
  for(const joint of ['lPaw','rPaw']){
    const palm=pt(joint,0,-.06,0);
    assert.ok(palm.y>1.08 && palm.y<1.3 && palm.z>.26 && Math.abs(palm.x)<.14)
  }
  evaluatePose(pose,'wiscPose',4.2,{duration:4.8});
  assert.equal(pose.handW,0);
  applyRig(pose,mats,skinMats);
  const lPaw = pt('lPaw', 0, -0.06, 0);
  const rPaw = pt('rPaw', 0, -0.06, 0);
  assert.ok(lPaw.y > 1.55 && rPaw.y > 1.55, `W-pose paws must raise overhead, got y=${lPaw.y}`);
  assert.ok(lPaw.z > 0.10 && rPaw.z > 0.10, `W-pose paws must hold W forward of head, got z=${lPaw.z}`);
  const pawSpan = lPaw.distanceTo(rPaw);
  assert.ok(pawSpan >= 0.40 && pawSpan <= 0.72, `W-pose paws should grip left/right edges of W sign, dist=${pawSpan}`);
  assert.ok(pose.wiscSign > 0.95, `3D W sign should scale to 1.0 mid-pose, got ${pose.wiscSign}`);
  assert.ok(pose.pawSpread >= 0.9, 'W-pose must fan fingers open');

  const signGeo = buildWiscSignGeometry();
  const signTris = signGeo.attributes.position.count / 3;
  assert.ok(signTris >= 60 && signTris <= 220, `3D Motion W sign should be lightweight, got ${signTris} tris`);
  signGeo.dispose();

  // Strut & sprint knee flexion phase: swinging leg bends MORE than planted stance leg!
  for (const state of ['strut', 'sprint']) {
    evaluatePose(pose, state, 0, {}); // cos(0)=+1 -> left leg swinging forward, right leg in stance
    assert.ok(pose.joints.lShin[0] > pose.joints.rShin[0] + 0.35,
      `${state} left swing knee (${pose.joints.lShin[0]}) must flex more than right stance knee (${pose.joints.rShin[0]})`);
  }

  // Pushups: body aligns to ground, hands and toes rest near y=0 without sinking underground!
  evaluatePose(pose, 'pushups', 1.2, {duration: 6.4});
  applyRig(pose, mats, skinMats);
  const palm = pt('lPaw', 0, -0.06, 0);
  const toe = pt('lFoot', 0, -0.10, 0.18);
  assert.ok(pose.groundAlign > 0.9, 'Push-ups must align to terrain slope');
  assert.ok(palm.y > -0.08 && palm.y < 0.26, `Push-up palm y=${palm.y} should be near ground`);
  assert.ok(toe.y > -0.08 && toe.y < 0.26, `Push-up toe y=${toe.y} should be near ground`);

  // Jump Around lifts cleanly off the ground at hop peak!
  evaluatePose(pose, 'jumpAround', 0.5 / 2.35, {});
  assert.ok(pose.rootPos[1] > 0.22, `Jump Around should hop visibly off ground, got ${pose.rootPos[1]}`);
});

test('autonomous state machine roams Bascom Hill safely and visits varied antics', () => {
  const brain = new BuckyBrain(world, 2026);
  const seenStates = new Set([brain.state]);
  const startX = brain.x, startZ = brain.z;
  let maxMove = 0;

  for (let i = 0; i < 1600; i++) {
    brain.update(0.1, null);
    seenStates.add(brain.state);
    assert.ok(Number.isFinite(brain.x) && Number.isFinite(brain.y) && Number.isFinite(brain.z));
    assert.ok(dist(brain.x, brain.z, BASCOM_HOME.x, BASCOM_HOME.z) < 60, 'Bucky wandered off Bascom Hill');
    assert.equal(world.collide(brain.x, brain.z, 0.45), null, `Bucky collided at (${brain.x}, ${brain.z})`);
    maxMove = Math.max(maxMove, dist(brain.x, brain.z, startX, startZ));
  }

  assert.ok(maxMove > 10, `Bucky should roam across Bascom Hill, max displacement=${maxMove}`);
  for (const expected of ['strut', 'wiscPose', 'pushups', 'jumpAround', 'flex', 'silly']) {
    assert.ok(seenStates.has(expected), `Autonomous loop should visit state "${expected}", saw ${[...seenStates]}`);
  }
});

test('proximity greeting, direct interactions, gesture mirroring, and ineligibility guards work cleanly', () => {
  const brain = new BuckyBrain(world, 42);

  brain.update(0.1, {x: 40, z: 30, y: 2, eligible: true});
  assert.equal(brain.noticed, false);
  assert.equal(brain.nearInteract, false);
  assert.equal(brain.speech, '');

  brain.update(0.1, {x: brain.x + 6.5, z: brain.z, y: brain.y + 1.6, eligible: true});
  assert.equal(brain.noticed, true);
  assert.equal(brain.nearInteract, false);
  assert.equal(brain.state, 'greet');
  assert.ok(brain.speech.length > 0, 'Bucky should greet with a speech quip');

  const closePlayer = {x: brain.x + 2.8, z: brain.z, y: brain.y + 1.6, eligible: true};
  brain.update(0.1, closePlayer);
  assert.equal(brain.nearInteract, true);

  const triggered = [];
  for (let i = 0; i < BUCKY_REACTIONS.length; i++) {
    const res = brain.interact(closePlayer);
    triggered.push(res.state);
    assert.equal(brain.state, res.state);
    assert.equal(brain.speech, res.quip);
  }
  assert.deepEqual(triggered, ['wiscPose', 'highFive', 'pushups', 'jumpAround', 'flex']);

  brain.update(0.1, {...closePlayer, gesture: {kind: 'wave', started: 1000}});
  assert.ok(brain.state === 'wiscPose' || brain.state === 'greet');
  assert.ok(brain.speech.length > 0);

  brain.update(0.1, {...closePlayer, gesture: {kind: 'groove', started: 2000}});
  assert.equal(brain.state, 'jumpAround');
  assert.match(brain.speech, /Jump Around/i);

  brain.update(0.1, {...closePlayer, eligible: false});
  assert.equal(brain.noticed, false);
  assert.equal(brain.nearInteract, false);
  assert.equal(brain.speech, '');
  assert.ok(BUCKY_SLEEP_RADIUS >= 150 && BUCKY_NOTICE_RADIUS === 9 && BUCKY_INTERACT_RADIUS === 4.5);
});

test('native WebGPU pipeline classifies Bucky mascot, Motion W sign, and articulated shadow cleanly', () => {
  const lightStub = {u: {}};
  const {surface, emote, placeholderMap} = createBuckyMaterials(lightStub);
  const wiscSign = createWiscSign(lightStub);
  const shadow = createBuckyShadow(lightStub);
  const dummyGeo = new T.BufferGeometry();

  // Mascot skinned mesh -> specialized surfaceKind 66, blink passed via extra[0]
  emote.set(0.75, 0.5, 0, 0);
  const bodyClass = classify(surface, dummyGeo, {name: 'Bascom Hill · Bucky Badger'});
  assert.equal(bodyClass.kind, 66);
  assert.equal(bodyClass.transparent, false);
  assert.equal(bodyClass.extra[0], 0.75);
  assert.equal(bodyClass.extra[1], 0);

  // Motion "W" sign -> shares specialized surfaceKind 66 (extra[1]=1) with vertex tint colors
  assert.ok(wiscSign.mesh.geometry.attributes.tint, 'W sign must expose tint vertex colors for native-mesh packing');
  const signClass = classify(wiscSign.mesh.material, wiscSign.mesh.geometry, wiscSign.mesh);
  assert.equal(signClass.kind, 66);
  assert.equal(signClass.transparent, false);
  assert.equal(signClass.extra[1], 1);

  // Articulated shadow -> specialized surfaceKind 67, transparent, packs 4 mat4x4f into shared poses buffer
  const shadowClass = classify(shadow.mesh.material, shadow.mesh.geometry, shadow.mesh);
  assert.equal(shadowClass.kind, 67);
  assert.equal(shadowClass.transparent, true);
  assert.ok(shadow.mesh.geometry.boundingSphere && shadow.mesh.geometry.boundingSphere.radius >= 3.5);

  shadow.uniforms.buckySegs.value[0].set(1, 2, 3, 4);
  shadow.uniforms.buckySegs.value[9].set(9, 8, 7, 6);
  shadow.uniforms.buckySignSeg.value.set(11, 12, 13, 14);
  shadow.uniforms.buckySignAlpha.value = 0.85;
  shadow.uniforms.buckyContacts.value[0].set(-236, 196, 0.16, 1.0);
  const fakeRenderer = {bones: 5, skin: new Float32Array(64 * 16)};
  const drawData = new Float32Array(64);
  assert.equal(writeBuckyShadow(fakeRenderer, drawData, 0, shadow.mesh.material), true);
  assert.equal(drawData[32], 5);
  assert.equal(fakeRenderer.bones, 9);
  const base = 5 * 16;
  assert.deepEqual([...fakeRenderer.skin.slice(base, base + 4)], [1, 2, 3, 4]);
  assert.deepEqual([...fakeRenderer.skin.slice(base + 36, base + 40)], [9, 8, 7, 6]);
  assert.deepEqual([...fakeRenderer.skin.slice(base + 40, base + 44)], [11, 12, 13, 14]);
  assert.ok(Math.abs(fakeRenderer.skin[base + 44] - 0.85) < 1e-6);
  assert.deepEqual([...fakeRenderer.skin.slice(base + 48, base + 52)], [-236, 196, Math.fround(0.16), 1]);

  // Verify WGSL shader modules cover mascot PBR, velvet sheen, blink, W sign, and articulated shadow
  assert.match(buckyWGSL, /fn buckySurface\(/);
  assert.match(buckyWGSL, /fn buckyVelvet\(/);
  assert.match(buckyWGSL, /fn buckyShadow\(/);
  assert.match(buckyWGSL, /textureSample\(detailSheet,\s*clamped,\s*i\.uv\)/);

  // Verify generic LBS skinning normalizes float16 weights in f32 and preserves affine w=1
  // (prevents 1e-4 weight sum drift from magnifying by 250 m world coordinates on Bascom Hill).
  const nativeShaderSrc = readFileSync(new URL('../src/native-shader.js', import.meta.url), 'utf8');
  assert.match(nativeShaderSrc, /w0\/max\(1e-6,w0\.x\+w0\.y\+w0\.z\+w0\.w\)/);
  assert.match(nativeShaderSrc, /rig\[3\]\.w=1\./);

  placeholderMap.dispose();
  surface.dispose();
  assert.ok(wiscSign.hands.geometry.attributes.position.count / 3 < 600);
  assert.equal(wiscSign.hands.material,wiscSign.mesh.material);
  wiscSign.hands.geometry.dispose();
  wiscSign.mesh.geometry.dispose();
  wiscSign.mesh.material.dispose();
  shadow.mesh.geometry.dispose();
  shadow.mesh.material.dispose();
  dummyGeo.dispose();
});

test('Union landing stays clear of furniture and steps during greetings and antics', () => {
  const campus = loadCampus();
  new Terrace(new T.Scene(), campus, {solid: new T.ShaderMaterial(), u: {}, sun: new T.Vector3(0,1,0)});
  const {x,z} = UNION_HOME;
  const y = campus.floor(x,z);
  assert.equal(campus.collide(x,z,1.25), null);
  for (const table of campus.terraceSeats) {
    for (const [sx,sz] of table.seats) assert.ok(dist(x,z,sx,sz) > 1.15);
  }
  for (const a of [-1,0,1]) for (const b of [-1,0,1]) assert.equal(campus.floor(x+a,z+b),y);
  const scene = new T.Scene();
  const bucky = new Bucky(scene, campus, {u:{}});
  const viewer = {x:41.15,z:30.75,eligible:true};
  bucky.update(.1,viewer,viewer);
  assert.equal(bucky.state,'greet');
  assert.equal(bucky.nearInteract,false);
  const close = {x:x+2,z,eligible:true};
  bucky.update(.1,close,close);
  assert.ok(bucky.nearInteract);
  assert.equal(bucky.interact(close).state,BUCKY_REACTIONS[0].state);
  const states = new Set();
  for (let i=0;i<700;i++) {
    bucky.update(.1,viewer);
    states.add(bucky.state);
    assert.deepEqual([bucky.x,bucky.y,bucky.z],[x,y,z]);
  }
  assert.ok(states.has('silly') && states.has('jumpAround'));
  const hill = {...BASCOM_WAYPOINTS[0],eligible:true};
  bucky.update(.1,hill,hill);
  assert.equal(bucky.x,hill.x);
  assert.ok(bucky.nearInteract);
  bucky.update(.1,viewer,viewer);
  assert.equal(bucky.x,x);
  assert.equal(bucky.nearInteract,false);
  assert.equal(scene.children.length,1);
  bucky.update(.1,{x:500,z:500});
  assert.ok(bucky.sleeping && !bucky.group.visible && !bucky.speech);
  bucky.update(.1,close,close);
  assert.ok(!bucky.sleeping && bucky.nearInteract);
  bucky.dispose();
  assert.equal(scene.children.length,0);
});
