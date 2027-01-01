// University Book Store (711 State St., OSM 101606148).
// Local axes follow the State Street / Library Mall frontage:
// origin sits on the north storefront wall; +x runs W -> E along State St.
// and +z runs N -> S into the ground-floor retail flagship.
export const BOOKSTORE_ID = 101606148;
export const floor = 3.42;
export const origin = { x: 169.0, z: 241.2 };

// Unit vector along north State Street frontage: (149.4, 240.8) -> (202.6, 241.8)
const edgeDx = 53.2, edgeDz = 1.0;
export const angle = Math.atan2(edgeDz, edgeDx); // +0.01880 rad (+1.077 deg)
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

// Exterior entrances along 711 State St. (Library Mall west door, center
// recessed vestibule, and the east State Street storefront stop).
export const exteriorDoors = [
  { label: 'University Book Store', x: 159.4, z: 239.4, yaw: 181.08, pitch: 2 },
  { label: 'University Book Store', x: 174.9, z: 240.1, yaw: 181.08, pitch: 2 },
  { label: 'University Book Store', x: 200.68, z: 240.56, yaw: 181.04, pitch: 2 }
];

// Matching interior exits just inside the three glass storefront vestibules.
export const exits = [
  pose(-9.5, 1.35, 0, -2),
  pose(0.0, 1.35, 0, -2),
  pose(9.5, 1.35, 0, -2)
];

// Arrival spawn: inside the Library Mall west vestibule looking diagonally SE
// across the dense Badger Gear racks/tables, Bucky showcase, MOKA Coffee Bar,
// checkout bank, open stairwell to Lower Level textbooks, and General Books.
export const spawn = pose(-8.1, 2.35, 141, -3);

// Interactive checkout counter inside the store (links to book-store venue).
export const counters = [
  { id: 'book-store', ...pose(8.1, 9.8, 90, -2), reach: 2.4 }
];

// Live store staff: checkout clerk (east checkout bank) + MOKA Coffee Bar barista (front-east).
export const staff = [
  { room: 'book-store', ...pose(10.85, 9.8, 270), y: floor, tableY: floor + 0.96, reach: 0.44 },
  { room: 'book-store', ...pose(10.95, 4.4, 270), y: floor, tableY: floor + 1.0, reach: 0.44 }
];

// Focused, natural warm-neutral retail track & pendant pools (3300K-3600K)
// shared verbatim by WebGL 2 (GLSL in bookstore-room.js) and WebGPU (WGSL in native-surface.js).
export const BOOKSTORE_LIGHTS = [
  [-8.0, 3.65, 3.6, 0xfff3df, 6.2, 13.5],  // West entry & Badger apparel racks
  [-2.6, 3.65, 5.2, 0xfff2dc, 6.6, 13.5],  // Front apparel tables & seasonal greeting display
  [2.2, 3.65, 7.0, 0xfff3de, 6.2, 13.0],   // Bucky plush & souvenir showcase
  [10.2, 3.45, 4.4, 0xffe4bc, 6.4, 12.0],  // Warm MOKA Coffee Bar pendants
  [9.6, 3.65, 9.8, 0xfff1d8, 6.8, 13.0],   // Checkout bank & Est. 1894 feature wall
  [-7.2, 3.65, 9.2, 0xfff1d8, 6.2, 13.0],  // Mid Badger apparel racks & slatwall
  [-7.0, 3.65, 15.6, 0xffefd4, 6.5, 13.5], // General Books & UW Press gondolas
  [1.0, 3.75, 14.8, 0xfff4e2, 6.4, 13.5],  // Open central stairwell atrium
  [8.6, 3.65, 15.6, 0xfff2dc, 6.2, 13.0]   // Tech Center & Fine Art/Supplies corner
];

// Analytical floor & base contact-shadow boxes [cx, cz, halfW, halfD] shared
// verbatim between WebGL 2 GLSL and WebGPU WGSL so every fixture grounds naturally.
export const BOOKSTORE_AO_BOXES = [
  [-4.4, 4.6, 1.25, 0.72],   // Apparel Table 1 (front-west)
  [-9.2, 4.7, 0.88, 0.62],   // Garment Rack 1 (front-west)
  [-8.8, 8.3, 1.25, 0.72],   // Apparel Table 2 (mid-west)
  [-4.4, 8.6, 0.92, 0.65],   // Garment Rack 2 (mid-center)
  [-1.2, 4.1, 0.75, 0.52],   // Seasonal/Greeting Display Table
  [1.6, 6.7, 1.38, 0.74],    // Bucky & Glass Gift Showcase Island
  [-12.45, 7.6, 0.52, 4.8],  // West Badger Slatwall & Cap Wall
  [11.2, 4.4, 1.85, 1.85],   // MOKA Coffee Bar
  [11.2, 9.8, 1.85, 2.85],   // Main Checkout Counter Bank
  [1.0, 15.2, 2.45, 2.75],   // Central Stairwell Curb & Opening
  [-10.2, 15.8, 0.52, 2.45], // General Books Gondola 1
  [-7.0, 15.8, 0.52, 2.45],  // General Books Gondola 2
  [-3.8, 15.8, 0.52, 2.45],  // General Books Gondola 3
  [8.4, 14.5, 1.25, 0.62],   // Campus Tech Center Demo Table
  [8.4, 17.5, 0.82, 0.55],   // Browsing Table
  [12.6, 15.4, 0.42, 3.6]    // East Art & School Supplies Wall
];

export const bounds = [155, 240, 183, 263];

export function bookstoreArea(x, z) {
  const [u, v] = inside(x, z);
  if (v < 3.1 && u < 6.4) return 'University Book Store · Entrance';
  if (u > 6.4 && v < 6.8) return 'University Book Store · MOKA Coffee Bar';
  if (u > 6.4 && v < 12.8) return 'University Book Store · Checkout';
  if (u > 4.6 && v >= 12.8) return 'University Book Store · Tech & Supplies';
  if (u >= -2.2 && u <= 4.6 && v >= 11.4) return 'University Book Store · Lower Level Stairs';
  if (v >= 11.8) return 'University Book Store · General Books';
  return 'University Book Store · Badger Gear';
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
