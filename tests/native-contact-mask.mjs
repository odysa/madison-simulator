// Regression for #476: WebGPU opaque surfaces must write the same screen-space
// contact/AO attenuation mask into scene alpha as WebGL 2 (terrain turf, meadow
// grass blades, and Lake Mendota water), only in the main outdoor pass so
// planar mirror reflections keep alpha = 1, and without alpha-to-coverage on
// meadow grass (kind 2) so 4x MSAA preserves the .208 AO mask.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {surfaceWGSL} from '../src/native-surface.js';
import {Matrix4,PerspectiveCamera,Vector3} from 'three';
import {contactWGSL,writeContactRay} from '../src/native-near-light.js';
import {lakeWGSL} from '../src/native-water.js';

const passesSrc = readFileSync(new URL('../src/native-passes.js', import.meta.url), 'utf8');
const groundSrc = readFileSync(new URL('../src/ground.js', import.meta.url), 'utf8');
const meadowSrc = readFileSync(new URL('../src/meadow.js', import.meta.url), 'utf8');
const weatherSrc = readFileSync(new URL('../src/weather.js', import.meta.url), 'utf8');

// 1. WebGL 2 reference constants remain intact.
assert.match(groundSrc, /gl_FragColor=vec4\(fogged\(result,vP\),1\.-\.767\*turf\);/);
assert.match(meadowSrc, /gl_FragColor=vec4\(climateLit\(color,vP\),\.208\);/);
assert.match(weatherSrc, /gl_FragColor=vec4\(color,\.111\);/);

// 2. WebGPU contact pass consumes scene alpha as the AO/contact mask.
assert.match(contactWGSL, /let mask=clamp\(src\.a,0\.,1\.\);/);
assert.match(contactWGSL, /clamp\(local\.x,0\.,\.54\)\*mask/);
assert.match(contactWGSL, /local\.z\*mix\(\.413,1\.,mask\)/);

// 3. WebGPU terrain (k==1) computes turf and attenuates alpha in the main outdoor pass only.
assert.match(surfaceWGSL, /struct TerrainSample \{ color:vec3f, rough:f32, pores:f32, turf:f32(?:, ao:f32, shine:f32(?:, exposure:f32)?)? \}/);
assert.match(surfaceWGSL, /let turf=max\(bed,woodland\*clearing\);/);
assert.match(surfaceWGSL, /if\(frame\.counts\.w==0\.\)\{opacity=1\.-\.767\*soil\.turf;\}/);

// 4. WebGPU meadow / lawn grass blades (k==2) write .208 alpha in the main outdoor pass only.
assert.match(surfaceWGSL, /if\(k==2\)\{[^}]*if\(frame\.counts\.w==0\.\)\{opacity=\.208;\}/);

// 5. High-quality 4x MSAA must NOT enable alphaToCoverage for kind 2 (meadow grass),
// because .208 in alpha would be interpreted as MSAA sample coverage instead of AO mask.
const coverMatch = passesSrc.match(/const cover=count===4&&\[([^\]]+)\]\.includes\(constants\?\.surfaceKind\);/);
assert.ok(coverMatch, 'expected alphaToCoverage surfaceKind list in native-passes.js');
const coverKinds = coverMatch[1].split(',').map(s => Number(s.trim()));
assert.ok(!coverKinds.includes(2), `kind 2 (meadow) must not use alphaToCoverage: [${coverKinds}]`);
for (const k of [3, 4, 5, 20, 21]) {
  assert.ok(coverKinds.includes(k), `cutout vegetation kind ${k} should keep alphaToCoverage`);
}

// 6. Lake Mendota water writes .111 alpha in the main outdoor pass (1.0 otherwise).
assert.match(lakeWGSL, /return vec4f\(color\*color,select\(1\.,\.111,frame\.counts\.w==0\.\)\);/);

// 7. Numerical check of the terrain AO mask formula across substrates.
const smoothstep = (e0, e1, x) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
function terrainMask(m, maskA, detailZ = 0) {
  const bed = (1 - m[0]) * (1 - m[1]) * (1 - m[2]);
  const woodland = (1 - smoothstep(0.12, 0.479, m[0])) * smoothstep(0.483, 0.703, m[2]) * smoothstep(0.478, 0.713, m[1]);
  const clearing = smoothstep(0.73, 0.998, maskA + detailZ * 0.226);
  const turf = Math.max(bed, woodland * clearing);
  return 1 - 0.767 * turf;
}
assert.ok(Math.abs(terrainMask([0, 0, 0], 1) - 0.233) < 1e-6, 'pure lawn gets 0.233 AO mask');
assert.equal(terrainMask([1, 0, 0], 1), 1, 'sidewalk keeps full 1.0 AO mask');
assert.equal(terrainMask([0, 1, 0], 1), 1, 'road keeps full 1.0 AO mask');
assert.equal(terrainMask([0, 0, 1], 1), 1, 'gravel keeps full 1.0 AO mask');
assert.equal(terrainMask([1, 0, 1], 1), 1, 'brick keeps full 1.0 AO mask');
assert.equal(terrainMask([0, 1, 1], 0.2), 1, 'shaded forest floor keeps full 1.0 AO mask');
assert.ok(Math.abs(terrainMask([0, 1, 1], 1.0) - 0.233) < 1e-6, 'sunlit woodland clearing matches lawn mask');

console.log('WebGPU contact/AO alpha mask parity (terrain, meadow, water, MSAA) passed');

// #527 / #528. Adjacent wall samples must stay on the same plane even a
// kilometre from the origin, with the projection jitter used during motion.
assert.match(contactWGSL,/view\.centerRay\.xyz\+frame\.inv\[0\]\.xyz\*clip\.x\+frame\.inv\[1\]\.xyz\*clip\.y/);
for(const [x,z,yaw,pitch] of [[-1129.7,730,91.8,43.8],[-1133.4,691.5,256.7,5.7]]){
  const camera=new PerspectiveCamera(64,1920/992,.065,11200);
  camera.position.set(x,14.6,z);
  camera.rotation.set(pitch*Math.PI/180,-yaw*Math.PI/180,0,'YXZ');
  camera.updateMatrixWorld();
  const proj=camera.projectionMatrix;
  proj.elements[8]+=5/8/1920;
  proj.elements[9]-=3/8/992;
  const inv=new Matrix4().multiplyMatrices(proj,camera.matrixWorldInverse).invert();
  const dims=new Float32Array(8);
  writeContactRay(dims,inv.elements,camera.position);
  const m=new Float32Array(inv.elements);
  for(const u of [-.73,-.73+2/1920,.42]){
    const v=-.53,depth=20;
    const expected=new Vector3(u,v,0).applyMatrix4(proj.clone().invert());
    expected.multiplyScalar(-depth/expected.z).applyQuaternion(camera.quaternion);
    const ray=dims.slice(4,7).map((c,i)=>c+m[i]*u+m[4+i]*v);
    const point=new Vector3().fromArray(ray).multiplyScalar(depth);
    assert.ok(point.distanceTo(expected)<.00001,'camera-relative position lost precision');
  }
}
console.log('WebGPU contact rays preserve off-center detail far from campus origin');
