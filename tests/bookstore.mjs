// Validates University Book Store (711 State St., OSM 101606148):
// exterior Library Mall / State St entrances, indoor registration, walkable
// aisles & collision bounds (including central stairwell & MOKA Coffee Bar),
// checkout counter, browsing seats, geometry/disposal, and WebGPU material parity.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus, RAD} from '../src/geo.js';
import {VENUE_BY_ID, PRODUCTS} from '../src/dining.js';
import {nearbyCounter} from '../src/pocket.js';
import {findSite, entrance, stepOut, validateInterior, clearWalk} from '../src/indoor-sites.js';
import {freeChairs, besideChair, selectChair} from '../src/indoor-chair.js';
import {classify} from '../src/native-surface.js';
import {
  BOOKSTORE_ID, floor, origin, spawn, exits, counters, staff, pose, bookstoreArea
} from '../src/bookstore-plan.js';
import {buildBookstoreRoom} from '../src/bookstore-room.js';

const read = name => gunzipSync(readFileSync(new URL('../public/world/' + name + '.gz', import.meta.url)));
const h = read('height');
const w = new Campus(JSON.parse(read('campus')), new Int16Array(h.buffer, h.byteOffset, h.byteLength / 2));

// 1. Campus footprint & venue registration
const b = w.buildings.find(p => p[0] === BOOKSTORE_ID);
assert(b, 'Building 101606148 (University Book Store, 711 State St.) not found in campus world');
const venue = VENUE_BY_ID.get('book-store');
assert(venue, 'University Book Store venue missing from VENUES');
assert.equal(venue.address, '711 State St.');
for (const item of venue.menu) {
  assert(PRODUCTS.has(item.key), 'Missing product ' + item.key);
}

// 2. Indoor site registration & exterior entrance triggers (including Issue #455 spot)
const site = findSite('bookstore');
assert(site && site.id === 5 && site.slug === 'bookstore', 'University Book Store indoor site missing');
assert.equal(findSite(5), site);
assert.equal(site.entries.length, exits.length);

const issue455Spot = { x: 159.1, z: 239.0, yaw: 154.0, foot: w.floor(159.1, 239.0), mode: 'walk' };
const hit455 = entrance(issue455Spot);
assert(hit455 && hit455.site.slug === 'bookstore' && hit455.i === 0,
  'Exterior entrance trigger failed at Issue #455 standing spot (159.1, 239.0)');

for (const [i, door] of site.entries.entries()) {
  assert.equal(w.collide(door.x, door.z, 0.28), null, `Exterior door ${i} blocked by campus obstacle`);
  const foot = w.floor(door.x, door.z);
  const hit = entrance({ x: door.x, z: door.z, yaw: door.yaw, foot, mode: 'walk' });
  assert(hit && hit.site.slug === 'bookstore' && hit.i === i, `Exterior entry ${i} failed trigger`);
  const out = stepOut(site, i);
  assert(Math.abs(((out.yaw - door.yaw + 360) % 360) - 180) < 1e-6, `Exit ${i} must face away from storefront`);
  assert(!entrance({ x: door.x, z: door.z, yaw: door.yaw, foot, mode: 'car' }), 'Car must not enter store');
  assert(!entrance({ x: door.x, z: door.z, yaw: door.yaw, foot: foot + 3, mode: 'walk' }), 'Elevated spot must not enter');
}

// 3. Build room, inspect geometry, WebGPU/WebGL 2 shared PBR shader classification & disposal
const dummyTex = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
dummyTex.colorSpace = T.NoColorSpace;
dummyTex.repeat.set(2, 2);
dummyTex.wrapS = dummyTex.wrapT = T.RepeatWrapping;
const textures = {
  retailFloor: dummyTex, terrazzo: dummyTex, lightMaple: dummyTex, plasterWall: dummyTex,
  ceilingPlenum: dummyTex, bookshelf: dummyTex, bannerMain: dummyTex, mokaBoard: dummyTex,
  signBadger: dummyTex, signStairs: dummyTex, signBooks: dummyTex, signTech: dummyTex,
  foldedHoodieRed: dummyTex, foldedTeeWhite: dummyTex, foldedGray: dummyTex,
  suppliesWall: dummyTex, windowVista: dummyTex
};

const built = buildBookstoreRoom(textures);
const shared = new Set();
let meshCount = 0, triCount = 0;
built.group.traverse(obj => {
  if (!obj.isMesh) return;
  meshCount++;
  shared.add(obj.geometry);
  const pos = obj.geometry.attributes.position;
  assert(pos && pos.count > 0, 'Empty geometry on ' + obj.name);
  for (let i = 0; i < pos.array.length; i++) {
    assert(Number.isFinite(pos.array[i]), 'Non-finite vertex position');
  }
  const idx = obj.geometry.index;
  triCount += idx ? idx.count / 3 : pos.count / 3;
  const info = classify(obj.material, obj.geometry, obj);
  assert(!info.skip, 'Interior mesh unexpectedly skipped by WebGPU classifier');
  assert(info.kind === 0 || info.kind === 13, `Unexpected WebGPU kind ${info.kind} on bookstore mesh`);
  assert((info.extra[0] & 1) === 1, 'Bookstore material must set standard PBR flag for WebGPU lighting');
  assert(obj.material.userData?.bookstore === true, 'Bookstore material must use shared parity shader');
  const tex = obj.material.uniforms?.map?.value;
  if (tex) {
    assert.equal(tex.colorSpace, T.NoColorSpace, 'Bookstore textures must stay in NoColorSpace to prevent double-gamma on WebGL 2');
    assert(tex.repeat.x >= 1 && tex.repeat.x <= 15 && tex.repeat.y >= 1 && tex.repeat.y <= 15, 'Repeat must fit WebGPU 4-bit packing');
  }
});
assert(meshCount >= 180, 'Expected dense bookstore interior meshes, got ' + meshCount);
assert(triCount > 2000 && triCount < 60000, 'Unexpected triangle budget: ' + triCount);

// 4. Validate interior contract, counters, aisles & obstacle bounds
const visit = validateInterior({
  ...site,
  floor,
  seats: built.seats,
  counters: counters.map(c => ({ ...c })),
  staff: staff.map(s => ({ ...s })),
  spawn: { ...spawn },
  exits: exits.map(e => ({ ...e })),
  blocked: (x, z, r = 0.34) => built.stage.blocked(x, z, r),
  areaAt: bookstoreArea
});

assert.equal(nearbyCounter({ ...visit.counters[0], mode: 'walk' }, visit), venue,
  'Indoor University Book Store checkout counter did not match book-store venue');

// Verify solid obstacles block walking (including MOKA Coffee Bar & central stairwell!)
for (const [label, u, v] of [
  ['Apparel Table 1', -4.4, 4.6],
  ['Garment Rack 1', -9.2, 4.7],
  ['Bucky Gift Showcase', 1.6, 6.7],
  ['MOKA Coffee Bar', 10.6, 4.4],
  ['Checkout Counter', 10.6, 9.8],
  ['Central Stairwell Opening', 1.0, 15.2],
  ['Bookshelf Gondola 2', -7.0, 15.8],
  ['Campus Tech Table', 8.4, 14.5],
  ['Structural Column', 5.4, 3.5],
  ['Outside North Wall', 0.0, -0.5],
  ['Outside South Wall', 0.0, 20.6]
]) {
  const pt = pose(u, v, 0);
  assert(visit.blocked(pt.x, pt.z, 0.25), `${label} at (${u}, ${v}) should block walking`);
}

// Verify connected walkable routes across every department & exit
const frontPromenade = pose(0.0, 2.3, 180);
const eastAisle = pose(7.2, 2.3, 180);
const mokaFront = pose(8.1, 4.4, 90);
const crossAisleCenter = pose(5.0, 11.4, 180);
const booksAisleHead = pose(-5.4, 11.8, 180);
const booksAisleMid = pose(-5.4, 15.8, 180);
const stairsOverlook = pose(1.0, 11.6, 180);
const techCorner = pose(6.2, 14.5, 90);

assert(clearWalk(visit, visit.exits[0], visit.spawn), 'West exit -> spawn blocked');
assert(clearWalk(visit, visit.spawn, frontPromenade), 'Spawn -> front promenade blocked');
assert(clearWalk(visit, frontPromenade, visit.exits[1]), 'Front promenade -> center exit blocked');
assert(clearWalk(visit, frontPromenade, eastAisle), 'Front promenade -> east aisle blocked');
assert(clearWalk(visit, eastAisle, visit.exits[2]), 'East aisle -> east exit blocked');
assert(clearWalk(visit, eastAisle, mokaFront), 'East aisle -> MOKA Coffee Bar blocked');
assert(clearWalk(visit, mokaFront, visit.counters[0]), 'MOKA -> checkout counter blocked');
assert(clearWalk(visit, visit.counters[0], crossAisleCenter), 'Checkout -> cross aisle blocked');
assert(clearWalk(visit, crossAisleCenter, stairsOverlook), 'Cross aisle -> central stairwell overlook blocked');
assert(clearWalk(visit, crossAisleCenter, techCorner), 'Cross aisle -> tech corner blocked');
assert(clearWalk(visit, stairsOverlook, booksAisleHead), 'Stairwell overlook -> books aisle head blocked');
assert(clearWalk(visit, booksAisleHead, booksAisleMid), 'General books aisle blocked');

// Verify direct department arrivals are clear and unblocked
for (const dept of ['apparel', 'books']) {
  const withArrival = findSite('bookstore', dept);
  assert(withArrival?.arrival, 'Missing arrival ' + dept);
  assert(!visit.blocked(withArrival.arrival.x, withArrival.arrival.z, 0.36), 'Arrival blocked: ' + dept);
}

// Verify named areas
assert.equal(bookstoreArea(visit.spawn.x, visit.spawn.z), 'University Book Store · Entrance');
assert.equal(bookstoreArea(mokaFront.x, mokaFront.z), 'University Book Store · MOKA Coffee Bar');
assert.equal(bookstoreArea(pose(-6.0, 6.6, 0).x, pose(-6.0, 6.6, 0).z), 'University Book Store · Badger Gear');
assert.equal(bookstoreArea(visit.counters[0].x, visit.counters[0].z), 'University Book Store · Checkout');
assert.equal(bookstoreArea(stairsOverlook.x, stairsOverlook.z), 'University Book Store · Lower Level Stairs');
assert.equal(bookstoreArea(booksAisleMid.x, booksAisleMid.z), 'University Book Store · General Books');
assert.equal(bookstoreArea(techCorner.x, techCorner.z), 'University Book Store · Tech & Supplies');

// Verify both staff members & seated reading students stay inside blocked footprints
for (const member of visit.staff) {
  assert(visit.blocked(member.x, member.z, 0.185), 'Staff member intrudes on walkable aisle');
}
for (const [a, bIdx] of site.tables) {
  assert(visit.blocked(visit.seats[a].x, visit.seats[a].z, 0.185), 'Seated reader A intrudes on aisle');
  assert(visit.blocked(visit.seats[bIdx].x, visit.seats[bIdx].z, 0.185), 'Seated reader B intrudes on aisle');
}

// Verify all free browsing seats are approachable and never masked by checkout counter
const free = freeChairs(visit);
assert(free.length >= 4, 'Expected at least 4 free seats, got ' + free.length);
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

  let offered = false;
  for (let yaw = 0; yaw < 360 && !offered; yaw += 5) {
    for (const dist of [0.7, 0.9, 1.1, 1.3]) {
      const p = { x: chair.x - Math.sin(yaw * RAD) * dist, z: chair.z + Math.cos(yaw * RAD) * dist, yaw, foot: floor, mode: 'walk' };
      if (visit.blocked(p.x, p.z, 0.25) || selectChair(visit, p) !== chair || nearbyCounter(p, visit)) continue;
      offered = true;
      break;
    }
  }
  assert(offered, `Counter hides Sit down all around seat ${visit.seats.indexOf(chair)}`);
}

assert(shared.size < meshCount, 'Repeated shapes should share buffers');
let disposed = 0;
for (const g of shared) g.addEventListener('dispose', () => disposed++);
built.dispose();
assert.equal(disposed, shared.size, 'Shared buffers should be released once');
dummyTex.dispose();
console.log(`University Book Store OK: 3 exterior doors (incl. 159.1, 239.0), ${meshCount} meshes (${Math.round(triCount)} tris), ${built.seats.length} seats (${free.length} free), ${visit.staff.length} staff, origin=(${origin.x}, ${origin.z}).`);
