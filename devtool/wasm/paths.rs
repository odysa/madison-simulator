// Temin Path shoulders. JS world coordinates and calculations use doubles.
use std::cell::RefCell;
const SIDE: usize = 516;
#[derive(Default)]
struct Path {
    lines: Vec<[f64; 5]>,
    map: Vec<u8>,
    // Contiguous touched rows. An independent JS DataTexture needs no
    // writes or copies for zero-initialized rows above/below the trail.
    span: [usize; 3],
}
thread_local! {static PATH:RefCell<Path>=RefCell::default();}
#[no_mangle]
pub extern "C" fn path_lines(n: usize) -> *mut [f64; 5] {
    PATH.with_borrow_mut(|s| {
        s.lines.resize(n, [0.; 5]);
        s.lines.as_mut_ptr()
    })
}
#[no_mangle]
pub extern "C" fn path_field(x: f64, z: f64) -> *const usize {
    PATH.with_borrow_mut(|s| {
        let mut first = SIDE;
        let mut end = 0;
        for &[a, b, c, d, r] in &s.lines {
            let left = (((a.min(c) - x - r) * 4. + 2.).floor() as i32).max(0);
            let right = (((a.max(c) - x + r) * 4. + 2.).ceil() as i32).min(515);
            let top = (((b.min(d) - z - r) * 4. + 2.).floor() as i32).max(0);
            let bottom = (((b.max(d) - z + r) * 4. + 2.).ceil() as i32).min(515);
            if left > right || top > bottom {
                continue;
            }
            if end == 0 {
                s.map.resize(SIDE * SIDE, 0);
                let [_, offset, len] = s.span;
                s.map[offset..offset + len].fill(0);
            }
            first = first.min(top as usize);
            end = end.max(bottom as usize + 1);
            let (u, v) = (c - a, d - b);
            let l = u * u + v * v;
            let den = if l == 0. { 1. } else { 1. / l };
            for j in top..=bottom {
                let dz = z + (j as f64 - 1.5) / 4. - b;
                // A contributing point must be within r in Z, including
                // the circular end caps. Limit the search in X to that
                // portion of a diagonal. Keep one texel of extra margin.
                let (lo, hi) = if v.abs() > 2. * r && u.abs() > r {
                    let a0 = ((dz - r) / v).clamp(0., 1.) * u;
                    let a1 = ((dz + r) / v).clamp(0., 1.) * u;
                    let lo = ((a - x + a0.min(a1) - r) * 4.).floor() as i32;
                    let hi = ((a - x + a0.max(a1) + r) * 4. + 3.).ceil() as i32;
                    (left.max(lo), right.min(hi))
                } else {
                    (left, right)
                };
                if lo > hi {
                    continue;
                }
                let row = j as usize * SIDE;
                let pixels = &mut s.map[row + lo as usize..=row + hi as usize];
                for (k, pixel) in (lo..=hi).zip(pixels) {
                    let dx = x + (k as f64 - 1.5) / 4. - a;
                    let projection = (u * dx + v * dz) * den;
                    let t = if projection < 0. {
                        0.
                    } else if projection > 1. {
                        1.
                    } else {
                        projection
                    };
                    let (du, dv) = (dx - u * t, dz - v * t);
                    let q = du * du + dv * dv;
                    if q >= r * r {
                        continue;
                    }
                    let signal = (1. - q.sqrt() / r) * 255.;
                    let lower = signal.floor();
                    let value = lower as u8 + u8::from(signal - lower >= 0.5);
                    *pixel = (*pixel).max(value);
                }
            }
        }
        if end > first {
            s.span = [s.map.as_ptr() as usize, first * SIDE, (end - first) * SIDE];
            s.span.as_ptr()
        } else {
            std::ptr::null()
        }
    })
}
