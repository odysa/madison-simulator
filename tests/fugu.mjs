// Validates Fugu Asian Fusion (411 W. Gilman St., OSM 102378509):
// exterior storefront geometry/door raycasts, dining menu/takeout servings,
// indoor entry/exit, walkable aisles, ordering counter, and sittable booths/chairs.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus, RAD} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {LETTERS} from '../src/landmark-surfaces.js';
import {VENUE_BY_ID, PRODUCTS} from '../src/dining.js';
import {snackFor} from '../src/snack-menu.js';
import {nearbyCounter} from '../src/pocket.js';
import {findSite, entrance, validateInterior, clearWalk} from '../src/indoor-sites.js';
import {freeChairs, besideChair, selectChair} from '../src/indoor-chair.js';
import {FUGU_ID, floor, spawn, exits, counters, staff, pose, fuguArea} from '../src/fugu-plan.js';
import {buildFuguRoom} from '../src/fugu-room.js';

const read = name => gunzipSync(readFileSync(new URL('../public/world/' + name + '.gz', import.meta.url)));
const h = read('height');
const w = new Campus(JSON.parse(read('campus')), new Int16Array(h.buffer, h.byteOffset, h.byteLength / 2));

// 1. Exterior storefront geometry, LODs, door registration & raycast
const b = w.buildings.find(p => p[0] === FUGU_ID);
assert(b, 'Building 102378509 (411 W. Gilman St.) not found in campus world');
const venue = VENUE_BY_ID.get('fugu');
assert(venue, 'Fugu venue missing from VENUES');
assert.equal(venue.address, '411 W. Gilman St.');
assert(venue.menu.length >= 6, 'Expected rich Sichuan menu at Fugu');
for (const item of venue.menu) {
  assert(PRODUCTS.has(item.key), 'Missing product ' + item.key);
  assert(snackFor(item), 'Missing handheld snack definition for ' + item.key);
}

for (const lod of [0, 1, 2]) {
  const m = new Batch();
  m.doors = [];
  building(m, b, w, lod);
  assert(m.tile.length > 0 && m.idx.every(i => i >= 0 && i < m.tile.length), 'Invalid mesh at LOD ' + lod);
  for (const arr of [m.pos, m.ns, m.tile, m.uv, m.col]) {
    assert(arr.every(Number.isFinite), 'Non-finite vertex data at LOD ' + lod);
  }
  if (!lod) assert(m.tile.includes(LETTERS), 'Expected storefront lettering at LOD 0');
  const d = m.doors.find(d => d.name === 'Fugu Asian Fusion');
  assert(d, 'Fugu door missing at LOD ' + lod);
  const yaw = venue.yaw * RAD;
  const forward = new T.Vector3(Math.sin(yaw), 0, -Math.cos(yaw));
  assert(forward.x * d.facing[0] + forward.z * d.facing[1] < -0.998, 'Venue yaw must face Fugu door');
  for (const f of [0.31, 0.69, 1]) {
    const x = d.x + f * (venue.x - d.x), z = d.z + f * (venue.z - d.z);
    assert.equal(w.collide(x, z, 0.25), null, 'Sidewalk approach to Fugu blocked');
    assert.equal(nearbyCounter({ x, z, mode: 'walk' }), venue, 'Counter range mismatch');
  }
  if (!lod) {
    const mesh = m.mesh(new T.MeshBasicMaterial({ side: T.DoubleSide }));
    for (const height of [0.96, 1.49, 1.68]) {
      const eye = new T.Vector3(venue.x, w.floor(venue.x, venue.z) + height, venue.z);
      const hit = new T.Raycaster(eye, forward).intersectObject(mesh, false)[0];
      assert(hit && Math.hypot(hit.point.x - d.x, hit.point.z - d.z) < 0.75, 'Door raycast missed at height ' + height);
    }
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
}

// 2. Indoor site registration & exterior entrance trigger
const site = findSite('fugu');
assert(site && site.id === 4, 'Fugu indoor site missing');
const hitEntry = entrance({ x: venue.x, z: venue.z, yaw: venue.yaw, foot: w.floor(venue.x, venue.z), mode: 'walk' });
assert(hitEntry && hitEntry.site.slug === 'fugu', 'Exterior entrance trigger failed at 411 W. Gilman St.');

// 3. Interior layout, collision, walkable paths, counter, seats & area names
const dummyTex = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
const textures = {
  floorTile: dummyTex, walnut: dummyTex, brick: dummyTex, leather: dummyTex,
  lantern: dummyTex, menuBoard: dummyTex, plaque: dummyTex, inkArt: dummyTex, aquarium: dummyTex
};
const built = buildFuguRoom(textures, false);
const visit = validateInterior({
  ...site,
  floor,
  seats: built.seats,
  counters: counters.map(c => ({ ...c })),
  staff: staff.map(s => ({ ...s })),
  spawn: { ...spawn },
  exits: exits.map(e => ({ ...e })),
  blocked: (x, z, r = 0.34) => built.stage.blocked(x, z, r),
  areaAt: fuguArea
});

assert.equal(nearbyCounter({ ...visit.counters[0], mode: 'walk' }, visit), venue, 'Indoor Fugu counter not matched');
assert(clearWalk(visit, visit.exits[0], visit.spawn), 'Path from exit to spawn blocked');
assert(clearWalk(visit, visit.spawn, visit.counters[0]), 'Path from spawn to ordering counter blocked');
const backAlcove = pose(0, 18.0, 180);
assert(clearWalk(visit, visit.counters[0], backAlcove), 'Path from counter through moon-gate to back alcove blocked');
assert.equal(fuguArea(visit.spawn.x, visit.spawn.z), 'Fugu · Entrance');
assert.equal(fuguArea(visit.counters[0].x, visit.counters[0].z), 'Fugu · Bar & Counter');
assert.equal(fuguArea(backAlcove.x, backAlcove.z), 'Fugu · Back Alcove');

// Verify all free seats are valid and approachable from open aisle space
const free = freeChairs(visit);
assert(free.length >= 10, 'Expected at least 10 free seats, got ' + free.length);
for (const chair of free) {
  let reachable = false;
  for (let deg = 0; deg < 360; deg += 15) {
    const rad = deg * RAD;
    for (const dist of [0.7, 0.9, 1.1]) {
      const p = { x: chair.x + Math.sin(rad) * dist, z: chair.z - Math.cos(rad) * dist, foot: floor };
      if (!visit.blocked(p.x, p.z, 0.25) && besideChair(visit, p, chair)) {
        reachable = true;
        break;
      }
    }
    if (reachable) break;
  }
  assert(reachable, `Seat at (${chair.x.toFixed(2)}, ${chair.z.toFixed(2)}) is not approachable`);

  // The Sit down button hides while the counter is in range. Each seat needs
  // a spot facing it where the button can show.
  let offered = false;
  for (let yaw = 0; yaw < 360 && !offered; yaw += 5) {
    for (const dist of [0.7, 0.9, 1.1, 1.3]) {
      const p = { x: chair.x - Math.sin(yaw * RAD) * dist, z: chair.z + Math.cos(yaw * RAD) * dist, yaw, foot: floor, mode: 'walk' };
      if (visit.blocked(p.x, p.z, 0.25) || selectChair(visit, p) !== chair || nearbyCounter(p, visit)) continue;
      offered = true;
      break;
    }
  }
  assert(offered, `The counter hides Sit down all around seat ${visit.seats.indexOf(chair)}`);
}

built.dispose();
dummyTex.dispose();
console.log(`Fugu OK: exterior LOD 0-2 + door rays, interior (${built.seats.length} seats, ${free.length} free, ${venue.menu.length} menu items).`);
