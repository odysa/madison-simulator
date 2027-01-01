// One scaffold limb carries at most five terminals with three forks each.
// The worker can still be reading its height field. Use a fixed arena, with
// no allocation or memory growth, until all branches have been evaluated.
use super::{add, cos, scale, sin, unit, V};
use crate::random::Rng;
use std::cell::RefCell;

const MAX: usize = 15;
struct Buds {
    tree: [f64; 24],
    arms: [[f64; 20]; MAX],
    sprays: [[f64; 20]; 4 * MAX],
    tips: [[f64; 6]; 4 * MAX],
    layout: [usize; 4],
    count: usize,
    seed: Rng,
}
thread_local! {static BUDS:RefCell<Buds>=const { RefCell::new(Buds {
    tree:[0.;24],arms:[[0.;20];MAX],sprays:[[0.;20];4*MAX],
    tips:[[0.;6];4*MAX],layout:[0;4],count:0,seed:Rng(0),
}) };}

#[no_mangle]
pub extern "C" fn bud_input() -> *const usize {
    BUDS.with_borrow_mut(|b| {
        b.layout = [
            b.tree.as_ptr() as usize,
            b.arms.as_ptr() as usize,
            b.sprays.as_ptr() as usize,
            b.tips.as_ptr() as usize,
        ];
        b.layout.as_ptr()
    })
}

fn lerp(a: V, b: V, t: f64) -> V {
    std::array::from_fn(|i| a[i] + (b[i] - a[i]) * t)
}
fn deflect(axis: &mut V, rise: f64, length: f64) {
    if axis[1] >= rise {
        return;
    }
    axis[1] = rise;
    let run = axis[0] * axis[0] + axis[2] * axis[2];
    let target = 0.687 * length * length - rise * rise;
    if target > run {
        let k = (target / if run == 0. { 1. } else { run }).sqrt();
        axis[0] *= k;
        axis[2] *= k;
    }
}

#[no_mangle]
pub extern "C" fn bud_grow(count: usize, seed: u32) -> u32 {
    BUDS.with_borrow_mut(|b| {
        b.count = 0;
        b.seed = Rng(seed);
        for i in 0..count {
            b.grow(b.arms[i])
        }
        b.tree[23] = b.seed.0 as f64;
        b.count as u32
    })
}

impl Buds {
    fn grow(&mut self, arm: [f64; 20]) {
        let [y, h, width, maturity, form, species, red, green, blue, clipped, near, close, crop, layered, trail_x, trail_y, trail_z, nx, nz, walk, f, sunward, flush, _] =
            self.tree;
        let [tx, ty, tz, px, py, pz, jx, jy, jz, bx, by, bz, xn, yn, zn, shade, d, growth, seed, _] =
            arm;
        let tip = [tx, ty, tz];
        let p = [px, py, pz];
        let joint = [jx, jy, jz];
        let base = [bx, by, bz];
        let normal = [xn, yn, zn];
        let near = near != 0.;
        let trail = trail_y.is_finite();
        let mut season = Rng(seed as i64 as u32);
        let age = season.next();
        let tip_dir = unit([px - jx, py - jy, pz - jz]);
        let bridging = if near {
            0.
        } else {
            (((px - tx).abs() + (py - ty).abs() + (pz - tz).abs() - 0.67) * 0.719).clamp(0., 1.)
        };
        let full = if clipped != 0. { 3 } else { 4 };
        let sprays = if near {
            full
        } else if crop != 0. {
            1
        } else {
            3
        };
        let ext = width.min(5.41 + 1.316 * maturity);
        let age_color = age + form * (flush + 0.13 * yn);
        let vigor = 1. + form * (0.024 + 0.063 * sunward + 0.024 * yn) + 0.091 * maturity;
        let extra = if growth - y >= (h * 0.893).min(14.2) {
            0
        } else if growth - y < h * 0.647 {
            2
        } else {
            1
        };
        let mut first_roll = 0.;
        let small = &mut self.seed;
        for u in 0..sprays {
            let at = match u {
                0 => 1.,
                1 => 0.598 + 0.235 * season.next() - 0.368 * bridging,
                2 => 0.38 + 0.232 * season.next(),
                _ => 0.123 + 0.21 * season.next(),
            };
            let contact = if u == 0 {
                p
            } else if !near {
                lerp(tip, p, at)
            } else if at < 0.5 {
                lerp(base, joint, at * 2.)
            } else {
                lerp(joint, p, at * 2. - 1.)
            };
            let ang = d + u as f64 * 2.3996 + small.next() * 0.718;
            let spread = if u == 0 { 1.02 } else { 1.14 };
            let size = vigor * if near { 1. } else { spread };
            let w = (2.497 + 0.263 * maturity).min(
                size * (1.89 + 0.213 * maturity).min(0.37 + ext * (0.151 + small.next() * 0.132)),
            );
            let vertical = 0.412 + (small.next() - 0.61) * 1.87 + yn * 0.395;
            let length = w * if u == 0 {
                1.04 + 0.216 * season.next()
            } else {
                0.828 + 0.295 * season.next()
            };
            let out = [
                cos(ang) + 0.681 * xn + 0.132,
                vertical - (1. - f) * 0.207,
                sin(ang) + 0.687 * zn,
            ];
            let sweep = if u == 2 {
                (2.03 * (by - py - 0.268)).clamp(0., 1.)
            } else {
                0.
            };
            let follow = match u {
                0 => 0.859,
                1 => 0.313 + 0.971 * bridging,
                _ => 0.19 + 6.47 * sweep,
            };
            let mut axis = scale(unit(add(out, tip_dir, follow)), length);
            if trail {
                deflect(&mut axis, trail_y + 2.962 + 0.369 * w - contact[1], length)
            }
            if walk.is_finite() {
                deflect(
                    &mut axis,
                    0.45 * w + (walk + 2.29 - contact[1]) / if near { spread } else { 1. },
                    length,
                )
            }
            let mut col = [
                red * shade * (0.918 + small.next() * 0.139),
                green * shade * (0.903 + small.next() * 0.217),
                blue * shade * (0.918 + small.next() * 0.139),
            ];
            if species == 0. && age_color < 0.207 {
                col[0] *= 0.768;
                col[1] *= 1.169
            } else if species == 1. && age_color > 0.705 {
                col[1] *= 1.354;
                col[2] *= 0.931
            } else if species == 2. && age_color > 0.78 {
                col[0] *= 1.259;
                col[1] *= 1.066
            }
            let which = (small.next() * 3.).floor();
            let sparse = season.next()
                < 0.327 + (if age > 0.758 { 0.133 } else { 0. })
                    - (if u == 1 { 0.115 * bridging } else { 0. });
            let mut tile = 61. + 3. * species + which + if sparse { 0.0625 } else { 0. };
            let mut theta = (small.next() - 0.5) * std::f64::consts::PI;
            if u == 0 {
                first_roll = theta
            } else if u == 1 && clipped == 0. {
                let delta = first_roll - theta;
                if sin(delta).abs() < 0.482 {
                    theta += if delta >= 0. { -0.887 } else { 0.887 }
                }
                if theta.abs() < 0.68 && axis[1].abs() < 0.62 * length {
                    theta += bridging * if theta >= 0. { 0.741 } else { -0.741 }
                }
            }
            let broad = unit(add(normal, unit(axis), 0.331));
            let mut span = w * (0.786 + small.next() * 0.381);
            if walk.is_finite() {
                span = span.min(1.85 * (contact[1] - walk - 2.1))
            }
            if trail && contact[1] - trail_y < 4.26 {
                let side = (contact[0] - trail_x) * nx + (contact[2] - trail_z) * nz;
                if side.abs() < 3.73 {
                    span = span.min(0.723_f64.max(1.857 * (contact[1] - trail_y - 2.731)))
                }
            }
            let fold = 0.096 + small.next() * 0.129;
            if u == 3 && age > 0.783 && growth < y + 0.792 * h {
                continue;
            }
            let paired = layered != 0. && near && contact[1] - y < 12.2;
            if paired {
                tile += 0.25
            }
            let i = self.count;
            self.count += 1;
            self.sprays[i] = [
                tile, contact[0], contact[1], contact[2], axis[0], axis[1], axis[2], span, theta,
                col[0], col[1], col[2], broad[0], broad[1], broad[2], fold, 0., 0., 0., 0.,
            ];
            let mut tip = [if paired { which + 3. } else { -1. }, which, 0., 0., 0., 0.];
            if close != 0. && u < extra && age < 0.591 {
                let angle = ang + 1.12 + small.next() * 0.72;
                let length = (w * (0.917 + 0.354 * small.next())).clamp(0.85, 1.727);
                let vertical = (-0.59_f64).max((small.next() - 0.671) * 1.22 + 0.39 * yn);
                let mut axis = scale(unit([cos(angle) + xn, vertical, sin(angle) + zn]), length);
                let clearance = if trail {
                    trail_y + 3.21
                } else if walk.is_finite() {
                    walk + 2.3 + 0.4 * length
                } else {
                    y + 2.09
                };
                if contact[1] + axis[1] < clearance {
                    axis[1] = clearance - contact[1]
                }
                tip[2..5].copy_from_slice(&axis);
                tip[5] = length * (0.841 + 0.226 * small.next());
            } else if u < extra {
                for _ in 0..4 {
                    small.word();
                }
            }
            self.tips[i] = tip;
        }
        // Medium detail omits the same draws as the JS generator.
        for _ in 0..10 * (full - sprays) {
            small.word();
        }
    }
}
