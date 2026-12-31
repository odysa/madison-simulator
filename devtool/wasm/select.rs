// Match src/ray-bvh.js exactly. Positions and texture records are f32,
// but projected areas, color mixing and all JS intermediate values are f64.
use super::{Record, BVH};
use std::cell::RefCell;

const GROUND: u32 = 1;
const FACADE: u32 = 2;
const TIMBER: u32 = 3;
const QUAY: u32 = 4;
const LEAVES: u32 = 5;
const GARDEN: u32 = 6;
const CHAIRS: u32 = 7;
type Point = [f64; 3];

#[derive(Default)]
struct Work {
    words: Vec<u32>,
    scores: Vec<u8>,
}
thread_local! { static WORK: RefCell<Work> = RefCell::default(); }

// Offsets are in 32-bit words. A zero offset means an optional attribute
// is absent. The arena and score vector survive across worker messages.
#[no_mangle]
pub extern "C" fn field_buffer(words: usize) -> *mut u32 {
    WORK.with_borrow_mut(|w| {
        // Round to 2 MiB to avoid reallocating large blocks when small
        // neighboring attributes enter the field during travel.
        let words = words.next_multiple_of(512 * 1024);
        if words > w.words.len() {
            w.words.reserve_exact(words - w.words.len());
            w.words.resize(words, 0);
        }
        w.words.as_mut_ptr()
    })
}

struct Mesh<'a> {
    kind: u32,
    index: &'a [u32],
    pos: &'a [u32],
    tint: &'a [u32],
    tile: &'a [u32],
    uv: &'a [u32],
    cover: &'a [u32],
}

fn num(data: &[u32], i: usize) -> f64 {
    f32::from_bits(data[i]) as f64
}

fn triple(data: &[u32], i: usize) -> Point {
    let v = &data[i * 3..i * 3 + 3];
    [num(v, 0), num(v, 1), num(v, 2)]
}

fn outside(v: f64, a: f64, b: f64, c: f64) -> f64 {
    (a.min(b).min(c) - v).max(v - a.max(b).max(c)).max(0.)
}

fn quantize(x: f64, n: f64) -> f64 {
    let value = x.clamp(0., 1.) * n;
    let base = value.floor();
    if value - base >= 0.5 {
        base + 1.
    } else {
        base
    }
}

fn coord(u: f64, v: f64) -> f32 {
    (quantize(u, 4095.) * 4096. + quantize(v, 4095.)) as f32
}

fn rgb([r, g, b]: Point) -> f32 {
    (quantize(r, 255.) * 65536. + quantize(g, 255.) * 256. + quantize(b, 255.)) as f32
}

fn cover_color(mask: &[u32], x: f64, z: f64) -> f32 {
    const COLORS: [Point; 8] = [
        [0.425, 0.463, 0.253],
        [0.678, 0.656, 0.618],
        [0.318, 0.307, 0.289],
        [0.928, 0.902, 0.83],
        [0.591, 0.53, 0.447],
        [0.527, 0.391, 0.334],
        [0.363, 0.319, 0.216],
        [0.98, 0.69, 0.23],
    ];
    let pixel = mask[(x as usize).min(127) + 128 * (z as usize).min(127)].to_le_bytes();
    let mut color = [0.; 3];
    for (i, col) in COLORS.iter().enumerate() {
        let weight = |j: usize| {
            let v = pixel[j] as f64 / 255.;
            if (i >> j) & 1 == 1 {
                v
            } else {
                1. - v
            }
        };
        let w = weight(0) * weight(1) * weight(2);
        for j in 0..3 {
            color[j] += w * col[j];
        }
    }
    rgb(color)
}

impl<'a> Mesh<'a> {
    fn new(words: &'a [u32], row: &[u32]) -> Self {
        let attr = |i: usize| {
            if row[i] == 0 {
                &words[..0]
            } else {
                &words[row[i] as usize..]
            }
        };
        Self {
            kind: row[0],
            index: &attr(2)[..row[1] as usize],
            pos: attr(3),
            tint: attr(4),
            tile: attr(5),
            uv: attr(6),
            cover: attr(7),
        }
    }

    fn tag(&self, i: usize) -> i32 {
        if self.tile.is_empty() {
            0
        } else {
            (num(self.tile, i) + 0.5).floor() as i32
        }
    }

    fn score(&self, [x, y, z]: Point, max2: f64, ids: &[u32]) -> u8 {
        if self.kind == FACADE {
            let tag = self.tag(ids[0] as usize);
            if tag == -12 || ((-29..=-16).contains(&tag) && tag != -26) {
                return 0;
            }
        }
        let [ax, ay, az] = triple(self.pos, ids[0] as usize);
        let [bx, by, bz] = triple(self.pos, ids[1] as usize);
        let [cx, cy, cz] = triple(self.pos, ids[2] as usize);
        let dx = outside(x, ax, bx, cx);
        let dz = outside(z, az, bz, cz);
        let dy = outside(y, ay, by, cy);
        let d2 = dx * dx + dz * dz + dy * dy;
        if d2 > max2 {
            return 0;
        }
        if self.kind == GROUND {
            let x = (ax + bx + cx) / 3.;
            let z = (az + bz + cz) / 3.;
            let shore = if x < 8. {
                9.6 + (x - 55.7) * 0.19687875
            } else if x > 64. {
                10.22
            } else {
                40.
            };
            if ay + by + cy <= 0.003 || ((-24.0..=144.0).contains(&x) && z >= -20. && z < shore) {
                return 0;
            }
        }
        let (ux, uy, uz) = (bx - ax, by - ay, bz - az);
        let (vx, vy, vz) = (cx - ax, cy - ay, cz - az);
        let (nx, ny, nz) = (uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
        let area = (nx * nx + ny * ny + nz * nz).sqrt();
        if area < 0.000023 {
            return 0;
        }
        let weight = match self.kind {
            LEAVES => 0.31,
            GROUND => 0.92,
            FACADE => 1.53,
            _ => 1.,
        };
        let score = area / (d2 + 1.47) * weight;
        if score < 0.000019 {
            return 0;
        }
        // Four logarithmic buckets per octave. Most values can be
        // classified by the exponent and three exact quarter-octave
        // thresholds. The fractional bucket is floor(4 * log2(mantissa)).
        let bits = score.to_bits();
        let octave = (bits >> 52) as i32 - 1023;
        let mantissa = f64::from_bits((bits & ((1u64 << 52) - 1)) | 1f64.to_bits());
        if [
            1.,
            1.189207115002721,
            std::f64::consts::SQRT_2,
            1.681792830507429,
            2.,
        ]
        .iter()
        .any(|t| (mantissa - t).abs() < 1e-13)
        {
            return ((64. + 4. * score.log2()) as u8).clamp(1, 79);
        }
        let quarter = (mantissa >= 1.189207115002721) as i32
            + (mantissa >= std::f64::consts::SQRT_2) as i32
            + (mantissa >= 1.681792830507429) as i32;
        (64 + 4 * octave + quarter).clamp(1, 79) as u8
    }

    fn pack(&self, ids: &[u32]) -> Record {
        let a = ids[0] as usize;
        let points = [
            triple(self.pos, a),
            triple(self.pos, ids[1] as usize),
            triple(self.pos, ids[2] as usize),
        ];
        let mut row = [0.; 16];
        for i in 0..3 {
            row[i] = points[0][i] as f32;
            row[i + 4] = (points[1][i] - points[0][i]) as f32;
            row[i + 8] = (points[2][i] - points[0][i]) as f32;
        }
        if self.kind <= QUAY {
            row[14] = self.kind as f32
        }
        if self.kind == GROUND && !self.cover.is_empty() {
            let center = |i: usize| (points[0][i] + points[1][i] + points[2][i]) / 3.;
            let (x, z) = (center(0), center(2));
            let (ox, oz) = (128. * (x / 128.).floor(), 128. * (z / 128.).floor());
            for (slot, p) in [3, 11, 12].into_iter().zip(points) {
                row[slot] = cover_color(
                    self.cover,
                    0.914 * p[0] + 0.086 * x - ox,
                    0.914 * p[2] + 0.086 * z - oz,
                );
            }
            row[13] = cover_color(self.cover, x - ox, z - oz);
            return row;
        }
        let id = self.tag(a);
        row[15] = id as f32;
        let mut color = if self.tint.is_empty() {
            [0.434, 0.469, 0.361]
        } else {
            triple(self.tint, a)
        };
        let cut = self.kind == CHAIRS && (30..=32).contains(&id);
        let ivy = self.kind == FACADE && !self.uv.is_empty() && matches!(id, 33 | 34 | 41);
        if cut
            || ivy
            || (self.kind == LEAVES && (24..76).contains(&id))
            || (self.kind == GARDEN && id >= 40)
            || (self.kind == CHAIRS && id >= 48)
        {
            row[7] = if cut { -id } else { id } as f32;
            if !self.uv.is_empty() {
                for j in 0..3 {
                    let k = 2 * ids[j] as usize;
                    row[11 + j] = coord(num(self.uv, k), num(self.uv, k + 1))
                }
            }
        } else {
            let scale = match (self.kind, id) {
                (TIMBER, 11) => [0.423, 0.353, 0.298],
                (QUAY, _) => [0.843, 0.821, 0.768],
                (FACADE, -33 | -34 | -41) => [0.704, 0.430, 0.333],
                (FACADE, -35) => [0.786, 0.739, 0.668],
                (FACADE, -36) => [0.844, 0.812, 0.769],
                (FACADE, -37) => [0.682, 0.699, 0.704],
                (FACADE, -38) => [0.609, 0.681, 0.624],
                (FACADE, -39) => [0.916, 0.917, 0.919],
                (FACADE, -40) => [0.974, 0.974, 0.974],
                (FACADE, -1 | -7 | -26) => {
                    color = [0.227, 0.303, 0.339];
                    [1.; 3]
                }
                (FACADE, -15..=-13) => {
                    color = [0.264, 0.312, 0.325];
                    [1.; 3]
                }
                (FACADE, 100..) if !self.uv.is_empty() => {
                    let (x, y) = (num(self.uv, 2 * a).floor(), num(self.uv, 2 * a + 1).floor());
                    for j in 0..3 {
                        let k = 2 * ids[j] as usize;
                        row[11 + j] = coord(
                            0.5 + (num(self.uv, k) - x) / 48.,
                            0.5 + (num(self.uv, k + 1) - y) / 48.,
                        )
                    }
                    [1.; 3]
                }
                (FACADE, 16..) => [0.623, 0.613, 0.591],
                _ => [1.; 3],
            };
            for i in 0..3 {
                color[i] *= scale[i]
            }
        }
        row[3] = rgb(color);
        row
    }
}

#[no_mangle]
pub extern "C" fn field_select(
    n: usize,
    x: f64,
    y: f64,
    z: f64,
    distance: f64,
    limit: usize,
) -> usize {
    WORK.with_borrow_mut(|work| {
        let Work { words, scores } = &mut *work;
        let mut bucket = [0usize; 80];
        scores.clear();
        let source = words[..n * 9]
            .chunks_exact(9)
            .map(|row| row[1] as usize / 3)
            .sum();
        scores.reserve_exact(source);
        for row in words[..n * 9].chunks_exact(9) {
            let mesh = Mesh::new(words, row);
            let far = if mesh.kind == LEAVES {
                distance.min(32.)
            } else {
                distance
            };
            for tri in mesh.index.chunks_exact(3) {
                let s = mesh.score([x, y, z], far * far, tri);
                scores.push(s);
                bucket[s as usize] += 1;
            }
        }
        let mut remaining = limit;
        let mut cut = 1;
        for k in (1..80).rev() {
            if bucket[k] >= remaining {
                cut = k;
                break;
            }
            remaining -= bucket[k];
        }
        // Append straight into the hierarchy's input. Preserve order within
        // equal-score bins, including the interleaved boundary bucket.
        BVH.with_borrow_mut(|tree| {
            let out = &mut tree.input;
            out.clear();
            out.reserve_exact(limit.min(scores.len() - bucket[0]));
            let mut index = 0;
            let mut part = 0;
            for j in 0..n {
                let mesh = Mesh::new(words, &words[j * 9..]);
                let start = out.len();
                for tri in mesh.index.chunks_exact(3) {
                    let s = scores[index] as usize;
                    index += 1;
                    if s < cut {
                        continue;
                    }
                    if s == cut && bucket[cut] > remaining {
                        part += remaining;
                        if part < bucket[cut] {
                            continue;
                        }
                        part -= bucket[cut];
                    }
                    out.push(mesh.pack(tri))
                }
                words[j * 9 + 8] = (out.len() - start) as u32;
            }
            out.len()
        })
    })
}
