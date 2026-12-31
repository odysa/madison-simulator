// Inspect the actual packed buffers consumed by the State Street WebGPU test.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const file = process.argv[2] || new URL('../../dist/state-gpu.gz', import.meta.url);
const data = gunzipSync(readFileSync(file));
const f32 = offset => data.readFloatLE(offset);
const lights = f32(12), vertices = f32(16);
assert(Number.isInteger(lights) && lights > 0 && lights <= 192);
assert(Number.isInteger(vertices) && vertices > 0);
const vOffset = 20 + 48 * lights;
const iOffset = vOffset + 20 * vertices;
assert(iOffset < data.length && (data.length - iOffset) % 12 === 0);
for (let i=0; i<vOffset; i+=4) assert(Number.isFinite(f32(i)), 'Invalid camera or light');
const seen = new Set();
for (let i=iOffset; i<data.length; i+=4) {
  const id = data.readUInt32LE(i);
  assert(id < vertices, 'Index outside vertex buffer');
  seen.add(id);
}
let poleVertices = 0;
for (let i=0; i<vertices; i++) {
  const pos = vOffset + 20*i;
  for (const axis of [0,4,8]) assert(Number.isFinite(f32(pos+axis)), 'Invalid position at vertex '+i);
  if (data.readUIntBE(pos+16,3) === 0x393431 && seen.has(i)) poleVertices++;
}
assert(poleVertices > 0, 'No indexed lamp poles');
console.log({ lights, vertices, triangles:(data.length-iOffset)/12, poleVertices });
