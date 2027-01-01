// Sparse High ground cover in one 16 m job. Reuse each mapped edge over
// all sixteen swatches. The browser still resolves the live obstacles.
use super::footprints::contains;
use super::lawn::LAWN;
use super::random::Rng;
use super::terrain::{Terrain, GROUND};
use std::cell::RefCell;
use std::f64::consts::TAU;
#[link(wasm_import_module = "math")]
unsafe extern "C" {
    safe fn sin(x: f64) -> f64;
    safe fn cos(x: f64) -> f64;
}
#[link(wasm_import_module = "campus")]
unsafe extern "C" {
    safe fn lawn(x: f64, z: f64) -> f64;
}

#[derive(Default)]
struct Bed {
    map: Vec<f64>,
    seed: u32,
    tufts: Vec<[f64; 7]>,
}
thread_local! {static BED:RefCell<Bed>=RefCell::default();}
#[no_mangle]
pub extern "C" fn bed_input(words: usize) -> *mut f64 {
    BED.with_borrow_mut(|b| {
        b.map.resize(words, 0.);
        b.map.as_mut_ptr()
    })
}
#[no_mangle]
pub extern "C" fn bed_seed() -> u32 {
    BED.with_borrow(|b| b.seed)
}

const R: f64 = 4. * 0.708 + 0.63;
struct Edges<'a> {
    x: f64,
    z: f64,
    segments: Vec<[f64; 6]>,
    planters: Vec<&'a [f64]>,
}
impl<'a> Edges<'a> {
    fn edge(&mut self, a: f64, b: f64, u: f64, v: f64, pad: f64) {
        let den = u * u + v * v;
        let inv = if den == 0. { 1. } else { 1. / den };
        let f = (((self.x - a) * u + (self.z - b) * v) * inv).clamp(0., 1.);
        let (dx, dz) = (self.x - a - f * u, self.z - b - f * v);
        if dx * dx + dz * dz < (R + pad) * (R + pad) {
            self.segments.push([a, b, u, v, inv, pad])
        }
    }
    // Exactly the float32 height differences in lawnEdges.
    fn folds(&mut self, ground: &Terrain) {
        let mut h = [0.; 25];
        for j in 0..5 {
            for i in 0..5 {
                h[j * 5 + i] = ground
                    .sample(self.x + 2. * i as f64 - 4., self.z + 2. * j as f64 - 4.)
                    as f32 as f64;
            }
        }
        for j in 0..4 {
            for i in 0..4 {
                let k = j * 5 + i;
                let (x, z) = (self.x + 2. * i as f64 - 4., self.z + 2. * j as f64 - 4.);
                if i > 0 && h[k + 1] - h[k] - h[k + 5] + h[k + 4] > 0.319 {
                    self.edge(x, z, 0., 2., -0.031)
                }
                if j > 0 && h[k + 5] - h[k] - h[k + 1] + h[k - 4] > 0.319 {
                    self.edge(x, z, 2., 0., -0.031)
                }
                if h[k + 6] + h[k] - h[k + 1] - h[k + 5] > 0.226 {
                    self.edge(x, z + 2., 2., -2., -0.031)
                }
            }
        }
    }
    fn map(&mut self, mut data: &'a [f64], bit: u32) {
        while !data.is_empty() {
            let (mask, kind, pad) = (data[0] as u32, data[1] as u32, data[2]);
            let (p, rest) = data[4..].split_at(data[3] as usize);
            data = rest;
            if mask & bit == 0 || p.is_empty() {
                continue;
            }
            // For the binary room test, a planting ring can only cover a
            // shoot if the center is inside or an edge is within R.
            if kind == 2 {
                self.planters.push(p)
            }
            let mut j = if kind == 0 { 0 } else { p.len() - 2 };
            for i in (if kind == 0 { 2 } else { 0 }..p.len()).step_by(2) {
                self.edge(p[j], p[j + 1], p[i] - p[j], p[i + 1] - p[j + 1], pad);
                j = i
            }
        }
    }
    fn clear(&self, x: f64, z: f64) -> bool {
        if self.planters.iter().any(|p| contains(p, x, z)) {
            return false;
        }
        for &[a, b, u, v, inv, pad] in &self.segments {
            let f = (((x - a) * u + (z - b) * v) * inv).clamp(0., 1.);
            let (dx, dz) = (x - a - f * u, z - b - f * v);
            if (dx * dx + dz * dz).sqrt() - pad < 0.235 {
                return false;
            }
        }
        true
    }
}
impl Bed {
    fn generate(&mut self, x: f64, z: f64, seed: u32, ground: &Terrain, out: &mut [f32]) -> usize {
        let r = &mut Rng(seed);
        let mut edges = Edges {
            x: 0.,
            z: 0.,
            segments: Vec::new(),
            planters: Vec::new(),
        };
        self.tufts.clear();
        for a in 0..4 {
            for b in 0..4 {
                let (i, j) = (x + 4. * a as f64, z + 4. * b as f64);
                let mut ready = false;
                for k in 0..9 {
                    let u = i + ((k % 3) as f64 + r.next()) * 4. / 3.;
                    let v = j + ((k / 3) as f64 + r.next()) * 4. / 3.;
                    if lawn(u, v) == 0. {
                        continue;
                    }
                    if !ready {
                        edges.x = i + 2.;
                        edges.z = j + 2.;
                        edges.segments.clear();
                        edges.planters.clear();
                        edges.folds(ground);
                        edges.map(&self.map, 1 << (4 * a + b));
                        ready = true;
                    }
                    if !edges.clear(u, v) {
                        continue;
                    }
                    let (p, q) = (2. * (u / 2.).floor(), 2. * (v / 2.).floor());
                    let upper = u - p + v - q > 2.;
                    let (s, t, d) = if upper {
                        (p + 2., q + 2., -2.)
                    } else {
                        (p, q, 2.)
                    };
                    let base = ground.sample(s, t);
                    let dx = (ground.sample(s + d, t) - base) / d;
                    let dz = (ground.sample(s, t + d) - base) / d;
                    if dx.abs() + dz.abs() > 0.47 {
                        continue;
                    }
                    let y = base + dx * (u - s) + dz * (v - t);
                    self.tufts.push([
                        u,
                        y,
                        v,
                        0.67 + 0.33 * r.next(),
                        0.084 + 0.057 * r.next(),
                        dx,
                        dz,
                    ])
                }
            }
        }
        let (mat, col) = out.split_at_mut(144 * 16);
        for (i, &[u, y, v, width, height, dx, dz]) in self.tufts.iter().enumerate() {
            let a = r.next() * TAU;
            let (c, s) = (width * cos(a), width * sin(a));
            let row = [
                c,
                dx * c + dz * s,
                s,
                0.,
                0.,
                height,
                0.,
                0.,
                -s,
                -dx * s + dz * c,
                c,
                0.,
                u,
                y,
                v,
                1.,
            ];
            mat[i * 16..][..16].copy_from_slice(&row.map(|w| w as f32));
            col[i * 3..][..3].fill(1.)
        }
        self.seed = r.0;
        self.tufts.len()
    }
}

#[no_mangle]
pub extern "C" fn bed_build(x: f64, z: f64, seed: u32) -> usize {
    BED.with_borrow_mut(|b| {
        GROUND.with_borrow(|g| LAWN.with_borrow_mut(|s| b.generate(x, z, seed, g, &mut s.values)))
    })
}
