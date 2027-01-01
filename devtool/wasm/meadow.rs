// Mirror meadow.js and lawn-ground.js, including per-cell random consumption.
// The browser retains the live collision grid. Avoid duplicating the special
// site rules (and the movable furniture) in a second, stale spatial index.
use super::footprints::contains;
use super::lawn::LAWN;
use super::random::Rng;
use super::terrain::{Terrain, GROUND};
use std::cell::RefCell;
use std::f64::consts::TAU;
#[link(wasm_import_module = "campus")]
unsafe extern "C" {
    safe fn lawn(x: f64, z: f64) -> f64;
}
#[link(wasm_import_module = "math")]
unsafe extern "C" {
    safe fn hypot(x: f64, z: f64) -> f64;
    safe fn sin(x: f64) -> f64;
    safe fn cos(x: f64) -> f64;
}
thread_local! {static DATA:RefCell<Vec<f64>>=RefCell::default();}
#[no_mangle]
pub extern "C" fn meadow_input(n: usize) -> *mut f64 {
    DATA.with_borrow_mut(|data| {
        data.resize(n, 0.);
        data.as_mut_ptr()
    })
}

fn ring<'a>(input: &mut &'a [f64]) -> &'a [f64] {
    let (p, rest) = input[1..].split_at(input[0] as usize);
    *input = rest;
    p
}

struct Field<'a> {
    edges: &'a [[f64; 6]],
    trees: &'a [[f64; 3]],
    aprons: &'a [[f64; 4]],
    beds: &'a [f64],
    woods: &'a [f64],
    ground: &'a Terrain,
}
fn clamp(x: f64) -> f64 {
    x.clamp(0., 1.)
}
fn fall(d: f64) -> f64 {
    if d >= 1. {
        0.
    } else if d < 0.36 {
        1. - d * (0.35 / 0.36)
    } else {
        0.65 * (1. - d) / 0.64
    }
}

impl Field<'_> {
    fn room(&self, x: f64, z: f64) -> f64 {
        let mut beds = self.beds;
        while !beds.is_empty() {
            if contains(ring(&mut beds), x, z) {
                return 0.;
            }
        }
        let mut room = 0.6f64;
        for &[cx, cz, radius, bound] in self.aprons {
            let (dx, dz) = (x - cx, z - cz);
            if dx.abs() < bound && dz.abs() < bound {
                room = room.min(hypot(dx, dz) - radius);
            }
        }
        for &[a, b, u, v, inv, pad] in self.edges {
            let f = clamp(((x - a) * u + (z - b) * v) * inv);
            let (dx, dz) = (x - a - f * u, z - b - f * v);
            room = room.min((dx * dx + dz * dz).sqrt() - pad);
            if room < 0.098 {
                break;
            }
        }
        room
    }
    fn wooded(&self, x: f64, z: f64) -> bool {
        let mut woods = self.woods;
        while !woods.is_empty() {
            let n = woods[0] as usize;
            woods = &woods[1..];
            let mut inside = contains(ring(&mut woods), x, z);
            for _ in 1..n {
                let hole = ring(&mut woods);
                if inside && contains(hole, x, z) {
                    inside = false
                }
            }
            if inside {
                return true;
            }
        }
        false
    }
    fn cover(&self, x: f64, z: f64) -> f64 {
        let mut light = 1.;
        for &[a, b, inv] in self.trees {
            let (dx, dz) = (x - a, z - b);
            let d = (dx * dx + dz * dz).sqrt() * inv;
            light *= (1. - 0.22 * fall(d / 0.53)) * (1. - 0.4 * fall(d / 0.105))
        }
        1. - light
    }
    fn draw(
        &self,
        origin: [f64; 2],
        count: usize,
        seed: u32,
        radius: f64,
        out: &mut [f32],
    ) -> usize {
        let (matrix, tint) = out.split_at_mut(count * count * 16);
        let mut r = Rng(seed);
        let stride = 4. / count as f64;
        let mut live = 0;
        for i in 0..count {
            for j in 0..count {
                let x = origin[0] + (i as f64 + 0.5 + (r.next() - 0.5) * 0.667) * stride;
                let z = origin[1] + (j as f64 + 0.5 + (r.next() - 0.5) * 0.667) * stride;
                let room = self.room(x, z);
                if room < 0.098 {
                    continue;
                }
                let y = lawn(x, z);
                if y < 0.679 {
                    continue;
                }
                let wooded = self.wooded(x, z);
                let shore = if x < -37. && z < 48. {
                    clamp((3.94 - y) * 0.51)
                } else {
                    0.
                };
                let temin = clamp((-x - 193.) * 0.028)
                    * clamp((x + 1028.) * 0.019)
                    * clamp((65. - z) * 0.018);
                let shade = self.cover(x, z);
                let litter = if wooded {
                    clamp(0.132 + shade * 2.46)
                } else {
                    0.
                };
                if wooded && r.next() < (0.684 - 0.64 * temin) * (0.946 + 0.148 * litter) {
                    continue;
                }
                let du = (self.ground.sample(x + 0.31, z) - self.ground.sample(x - 0.31, z)) / 0.62;
                let dv = (self.ground.sample(x, z + 0.31) - self.ground.sample(x, z - 0.31)) / 0.62;
                if du.abs() + dv.abs() > 1.19 {
                    continue;
                }
                let spread = (1.042 + r.next() * 0.213) * stride / 0.347;
                let scale = spread.min((room - 0.026) / radius);
                let angle = r.next() * TAU;
                let (c, s) = (cos(angle) * scale, sin(angle) * scale);
                let growth =
                    0.763 + 0.289 * r.next() + shore * (0.088 + 0.217 * r.next()) + litter * 0.104;
                let length = growth * (0.717 + 0.283 * scale / spread);
                let m = [
                    c,
                    du * c + dv * s,
                    s,
                    0.,
                    0.,
                    length,
                    0.,
                    0.,
                    -s,
                    -du * s + dv * c,
                    c,
                    0.,
                    x,
                    y,
                    z,
                    1.,
                ];
                let brightness =
                    (0.902 + r.next() * 0.155) * (1. - shade * 0.318) * (1. - shore * 0.027);
                let t = [
                    0.921 + r.next() * 0.129 + litter * 0.12,
                    0.937 + r.next() * 0.092 - litter * 0.143 - shore * 0.042,
                    0.952 + shore * 0.034 + litter * 0.095,
                ];
                matrix[live * 16..live * 16 + 16].copy_from_slice(&m.map(|v| v as f32));
                tint[live * 3..live * 3 + 3].copy_from_slice(&t.map(|v| (v * brightness) as f32));
                live += 1
            }
        }
        live
    }
}

#[no_mangle]
pub extern "C" fn meadow_build(
    x: f64,
    z: f64,
    count: usize,
    seed: u32,
    radius: f64,
    ne: usize,
    nt: usize,
    na: usize,
    nb: usize,
) -> usize {
    DATA.with_borrow(|data| {
        GROUND.with_borrow(|ground| {
            LAWN.with_borrow_mut(|s| {
                let (edges, tail) = data.split_at(ne * 6);
                let (trees, tail) = tail.split_at(nt * 3);
                let (aprons, beds) = tail.split_at(na * 4);
                let mut woods = beds;
                for _ in 0..nb {
                    ring(&mut woods);
                }
                let field = Field {
                    edges: edges.as_chunks::<6>().0,
                    trees: trees.as_chunks::<3>().0,
                    beds: &beds[..beds.len() - woods.len()],
                    aprons: aprons.as_chunks::<4>().0,
                    woods,
                    ground,
                };
                field.draw([x, z], count, seed, radius, &mut s.values)
            })
        })
    })
}
