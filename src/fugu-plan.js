// Fugu Asian Fusion (411 W. Gilman St., OSM 102378509).
// Local axes follow the 1949 single-story commercial footprint:
// origin is the midpoint of the W. Gilman St. frontage; +x runs SW -> NE
// along the front wall and +z runs NW -> SE straight into the dining room.
export const FUGU_ID = 102378509;
export const floor = 5.48;
export const origin = { x: 507.35, z: 278.55 };

// Unit vector along edge 0: (504.5, 281.3) -> (510.2, 275.8), len = 7.92149m
const edgeDx = 5.7, edgeDz = -5.5, edgeLen = Math.hypot(edgeDx, edgeDz);
export const angle = Math.atan2(edgeDz, edgeDx); // -0.7676 rad (-43.98 deg)
const C = Math.cos(angle), S = Math.sin(angle);

export const roomPoint = (x, z) => ({
  x: origin.x + x * C - z * S,
  z: origin.z + x * S + z * C
});
export const inside = (x, z) => [
  (x - origin.x) * C + (z - origin.z) * S,
  (z - origin.z) * C - (x - origin.x) * S
];
export const pose = (x, z, yaw, pitch = 0) => ({
  ...roomPoint(x, z),
  yaw: (yaw + angle * 180 / Math.PI + 360) % 360,
  pitch
});

// Exterior door & sidewalk approach (t = 0.62 along edge 0 -> local x = +0.95)
export const doorLocalX = 0.95;
export const exteriorDoor = {
  x: 506.645,
  z: 276.451,
  yaw: 136.02,
  pitch: 2
};

// Interior exit (just inside the glass front door, facing back out to Gilman St)
export const exits = [
  pose(doorLocalX, 1.05, 0, -2)
];

// Arrival spawn: standing in the entry vestibule looking down the lantern-lit aisle
export const spawn = pose(doorLocalX, 2.25, 180, -3);

// Interactive ordering counter inside Fugu (facing the east bar/register).
// The aisle is narrow, so keep its reach short of the booths across from it.
// A counter in range takes the place of the Sit down button.
export const counters = [
  { id: 'fugu', ...pose(0.85, 7.6, 90, -2), reach: 2 }
];

// Staff attendant standing behind the ordering counter facing west toward guests
export const staff = [
  { room: 'fugu', ...pose(2.75, 7.6, 270), y: floor, tableY: floor + 1.06, reach: 0.42 }
];

export const bounds = [503, 274, 530, 302];

export function fuguArea(x, z) {
  const [u, v] = inside(x, z);
  if (v < 4.1) return 'Fugu · Entrance';
  if (v < 11.4 && u > 0.25) return 'Fugu · Bar & Counter';
  if (v < 15.8) return 'Fugu · Dining Room';
  return 'Fugu · Back Alcove';
}

const distToBox = (u, v, x, z) =>
  Math.max(0, Math.abs(u) - x) ** 2 + Math.max(0, Math.abs(v) - z) ** 2;

const bin = p => Math.floor(p / 2.5);
const key = (i, j) => i * 4096 + j;
const empty = [];

export class Walkable {
  constructor() {
    this.floor = [];
    this.fixed = [];
    this.bins = new Map();
  }
  area(x1, z1, x2, z2) {
    this.floor.push([
      (x1 + x2) * 0.5,
      (z1 + z2) * 0.5,
      Math.abs(x2 - x1) * 0.5,
      Math.abs(z2 - z1) * 0.5
    ]);
  }
  obstacle(x, z, width, depth, a = 0, round = 0) {
    const u = width * 0.5, v = depth * 0.5;
    const c = Math.cos(a), s = Math.sin(a);
    const shape = { x, z, u, v, c, s, r: round, e: Math.hypot(u, v) + round };
    this.fixed.push(shape);
    const dx = Math.abs(u * c) + Math.abs(v * s) + round + 0.501;
    const dz = Math.abs(v * c) + Math.abs(u * s) + round + 0.501;
    for (let i = bin(x - dx); i <= bin(x + dx); i++) {
      for (let j = bin(z - dz); j <= bin(z + dz); j++) {
        const k = key(i, j);
        let list = this.bins.get(k);
        if (!list) this.bins.set(k, list = []);
        list.push(shape);
      }
    }
  }
  circle(x, z, r) {
    this.obstacle(x, z, 0, 0, 0, r);
  }
  blocked(x, z, r = 0.34) {
    const u = (x - origin.x) * C + (z - origin.z) * S;
    const v = (z - origin.z) * C - (x - origin.x) * S;
    if (!Number.isFinite(u + v + r) || r < 0) return true;
    let onFloor = false;
    for (const a of this.floor) {
      if (Math.abs(u - a[0]) <= a[2] - r * 0.5 && Math.abs(v - a[1]) <= a[3] - r * 0.5) {
        onFloor = true;
        break;
      }
    }
    if (!onFloor) return true;
    const nearby = r > 0.5 ? this.fixed : (this.bins.get(key(bin(u), bin(v))) || empty);
    for (const b of nearby) {
      const p = u - b.x, q = v - b.z;
      if (Math.abs(p) > r + b.e || Math.abs(q) > r + b.e) continue;
      if (distToBox(p * b.c + q * b.s, q * b.c - p * b.s, b.u, b.v) <= (b.r + r) ** 2) return true;
    }
    return false;
  }
}
