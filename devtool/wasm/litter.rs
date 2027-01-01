// Leaf scatter, contact tests and packing for one 8/16 m cell. Work in f64
// through the last collision and only round at the instance buffer boundary.
use super::random::Rng;
use super::terrain::{Terrain, GROUND};
use std::cell::RefCell;
use std::f64::consts::TAU;

#[link(wasm_import_module = "math")]
unsafe extern "C" {
    safe fn sin(x: f64) -> f64;
    safe fn cos(x: f64) -> f64;
    safe fn pow(x: f64, y: f64) -> f64;
}
const SAMPLES: [&[u8]; 4] = [
    &[48, 48, 52, 52, 52, 53, 53, 56, 60, 60, 55],
    &[49, 49, 53, 54, 54, 56, 56, 57, 57, 59, 48],
    &[50, 50, 58, 58, 58, 59, 59, 55, 55, 51, 60],
    &[48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60],
];
const COLORS: [u32; 13] = [
    0xd55516, 0xf5ab21, 0x963a16, 0xf39b18, 0xd97716, 0xffbc30, 0xd65914, 0xb06621, 0x974213,
    0xeda72b, 0xa34314, 0xd58b1f, 0xdaa935,
];

fn color(r: &mut Rng) -> [f64; 3] {
    let c = COLORS[(r.next() * 13.) as usize];
    [16, 8, 0].map(|k| ((c >> k) & 255) as f64 / 255.)
}

#[derive(Default)]
struct Patch {
    x: f64,
    z: f64,
    side: f64,
    cols: usize,
    heads: Vec<usize>,
    occupied: Vec<([f64; 3], usize)>,
    out: Vec<[f32; 16]>,
    bounds: [f64; 6],
}

impl Patch {
    fn begin(&mut self, x: f64, z: f64, side: f64, older: &[[f32; 16]]) {
        self.x = x;
        self.z = z;
        self.side = side;
        self.cols = 4 * side as usize + 2;
        self.heads.clear();
        self.heads.resize(self.cols * self.cols, 0);
        self.occupied.clear();
        self.out.clear();
        self.bounds[..3].fill(f64::INFINITY);
        self.bounds[3..].fill(f64::NEG_INFINITY);
        for old in older {
            let (a, b) = (old[0] as f64, old[2] as f64);
            if a >= x - 0.22 && a < x + side + 0.22 && b >= z - 0.22 && b < z + side + 0.22 {
                self.reserve(a, b, 0.488 * old[3] as f64)
            }
        }
    }
    fn address(&self, x: f64, z: f64) -> usize {
        (1. + (4. * (x - self.x)).floor()) as usize
            + (1. + (4. * (z - self.z)).floor()) as usize * self.cols
    }
    fn reserve(&mut self, x: f64, z: f64, r: f64) {
        let c = self.address(x, z);
        self.occupied.push(([x, z, r], self.heads[c]));
        self.heads[c] = self.occupied.len()
    }
    fn open(&self, x: f64, z: f64, r: f64) -> bool {
        if x < self.x + r
            || z < self.z + r
            || x > self.x + self.side - r
            || z > self.z + self.side - r
        {
            return false;
        }
        let c = self.address(x, z);
        for row in [c - self.cols, c, c + self.cols] {
            for &cell in &self.heads[row - 1..=row + 1] {
                let mut i = cell;
                while i != 0 {
                    let ([a, b, p], next) = self.occupied[i - 1];
                    if (a - x) * (a - x) + (b - z) * (b - z) < (r + p) * (r + p) {
                        return false;
                    }
                    i = next
                }
            }
        }
        true
    }
    fn add(
        &mut self,
        ground: &Terrain,
        mut x: f64,
        mut z: f64,
        angle: f64,
        size: f64,
        tint: [f64; 3],
        species: usize,
        cluster: bool,
    ) {
        let mut y = ground.sample(x, z);
        if y < 0.264 {
            return;
        }
        let key = 104569. * x + 87253. * z;
        let k = key.floor();
        let mut r = Rng((k + f64::from(key - k >= 0.5)) as i32 as u32);
        let pool = SAMPLES[if r.next() < 0.164 { 3 } else { species.min(3) }];
        let tile = pool[(pool.len() as f64 * r.next()) as usize];
        let length = 0.046 + size * 0.621 + r.next() * 0.016;
        let ratio = match tile {
            58 | 59 => 0.784,
            50 => 0.853,
            _ => 0.974,
        } * (0.915 + 0.136 * r.next());
        let age = 0.19 + 0.735 * r.next();
        let dull = age * 0.131;
        let bleach = 0.932 + 0.136 * r.next();
        let radius = length * 0.488;
        if !self.open(x, z, radius) {
            // Special waterfront slopes, treads and apron are kept in JS.
            let mut accepted = false;
            for k in 0..14 {
                let phi = angle + k as f64 * 2.39996323;
                let dist = (0.05 + radius * 0.62) * ((k + 1) as f64).sqrt();
                let (a, b) = (x + cos(phi) * dist, z + sin(phi) * dist);
                if !self.open(a, b, radius) {
                    continue;
                }
                let h = ground.sample(a, b);
                if h < 0.264 || (h - y).abs() > 0.04 + dist * 0.6 {
                    continue;
                }
                (x, z, y) = (a, b, h);
                accepted = true;
                break;
            }
            if !accepted {
                return;
            }
        }
        let d = length * 0.44;
        let dx = ground.sample(x + d, z) - ground.sample(x - d, z);
        let dz = ground.sample(x, z + d) - ground.sample(x, z - d);
        if dx.abs() + dz.abs() > d * 2.3 {
            return;
        }
        self.reserve(x, z, radius);
        let phase = r.next() * 6.283185;
        let fold = 0.046 + 0.129 * age * r.next() + 0.031 * r.next();
        let [a, b, c] = tint;
        self.out.push(
            [
                x,
                y,
                z,
                length,
                cos(angle),
                sin(angle),
                tile as f64,
                ratio,
                dx / (2. * d),
                dz / (2. * d),
                phase,
                fold,
                (0.768 + a * 0.279 - dull * 0.41) * bleach,
                0.664 + b * 0.577 - dull,
                0.597 + c * 0.725 - dull * 0.59,
                if cluster { 1. + age } else { age },
            ]
            .map(|x| x as f32),
        );
        for (j, p) in [x, y, z].into_iter().enumerate() {
            self.bounds[j] = self.bounds[j].min(p);
            self.bounds[j + 3] = self.bounds[j + 3].max(p)
        }
    }
    fn build(&mut self, g: &Terrain, commands: &[[f64; 9]], seed: u32, loose: bool) {
        let mut rng = Rng(seed);
        for &[x, z, a, s, c, d, e, f, kind] in commands {
            if kind != 2. {
                self.add(g, x, z, a, s, [c, d, e], f as usize, kind == 1.);
                continue;
            }
            let mut location = Rng(c as u32);
            let mut young = Rng(c as u32 + 1);
            let sample = if f != 0. { &mut young } else { &mut rng };
            for _ in 0..e as usize {
                let angle = location.next() * TAU;
                let length = a * (0.034 + pow(location.next(), 0.692));
                let u = x + sin(angle) * length - s;
                let v = z + cos(angle) * length;
                if u < self.x
                    || v < self.z
                    || u >= self.x + self.side
                    || v >= self.z + self.side
                    || g.sample(u, v) < 0.322
                {
                    continue;
                }
                let rotation = sample.next() * TAU;
                let width = 0.076 + sample.next() * 0.117;
                let rgba = color(sample);
                let gain = 0.728 + 0.59 * sample.next();
                self.add(
                    g,
                    u,
                    v,
                    rotation,
                    width,
                    rgba.map(|x| x * gain),
                    d as usize,
                    false,
                )
            }
        }
        if loose {
            for _ in 0..98 {
                let u = self.x + rng.next() * self.side;
                let v = self.z + rng.next() * self.side;
                if g.sample(u, v) < 0.31 {
                    continue;
                }
                self.add(
                    g,
                    u,
                    v,
                    rng.next() * TAU,
                    0.072 + rng.next() * 0.094,
                    color(&mut rng),
                    3,
                    false,
                )
            }
        }
    }
}
#[derive(Default)]
struct Scatter {
    commands: Vec<[f64; 9]>,
    parent: Vec<[f32; 16]>,
    patch: Patch,
    layout: [usize; 3],
}
thread_local! {static LEAVES: RefCell<Scatter>=RefCell::default();}

#[no_mangle]
pub extern "C" fn litter_input(count: usize, prior: usize) -> *const usize {
    LEAVES.with_borrow_mut(|s| {
        s.commands.resize(count, [0.; 9]);
        s.parent.resize(prior, [0.; 16]);
        s.layout = [s.commands.as_ptr() as usize, s.parent.as_ptr() as usize, 0];
        s.layout.as_ptr()
    })
}
#[no_mangle]
pub extern "C" fn litter_build(x: f64, z: f64, size: f64, seed: u32, loose: bool) -> *const usize {
    LEAVES.with_borrow_mut(|s| {
        let p = &mut s.patch;
        p.begin(x, z, size, &s.parent);
        GROUND.with_borrow(|g| p.build(g, &s.commands, seed, loose));
        s.layout = [
            p.out.len(),
            p.out.as_ptr() as usize,
            p.bounds.as_ptr() as usize,
        ];
        s.layout.as_ptr()
    })
}
