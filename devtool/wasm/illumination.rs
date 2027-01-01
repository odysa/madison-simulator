// The bake stores per-channel horizontal deltas. Process a bounded group
// of rows at a time rather than keeping a second copy of the campus atlas.
use super::mesh::half;
use std::cell::RefCell;

thread_local! {
    static LIGHT:RefCell<Vec<u8>> = RefCell::default();
    static GRID:RefCell<Grid> = RefCell::default();
}
#[no_mangle]
pub extern "C" fn light_rows(pixels: usize) -> *mut u8 {
    LIGHT.with_borrow_mut(|v| {
        v.resize(8 * pixels, 0);
        v.as_mut_ptr()
    })
}
#[no_mangle]
pub extern "C" fn light_expand(n: usize, width: usize, upper: bool, alpha: bool) {
    LIGHT.with_borrow_mut(|v| {
        let half = v.len() / 2;
        let (planes, rgba) = v.split_at_mut(half);
        for row in planes[..n * (if alpha { 4 } else { 3 })].chunks_exact_mut(width) {
            let mut last = 0u8;
            for x in row {
                last = last.wrapping_add(*x);
                *x = last;
            }
        }
        let (green, rest) = planes.split_at(n);
        let (r, rest) = rest.split_at(n);
        let (b, a) = rest.split_at(n);
        for (i, p) in rgba[..n * 4].chunks_exact_mut(4).enumerate() {
            let y = green[i] as i32;
            p[0] = ((y + r[i] as i8 as i32) * 3).clamp(0, 255) as u8;
            p[1] = green[i].saturating_mul(3);
            p[2] = ((y + b[i] as i8 as i32) * 3).clamp(0, 255) as u8;
            p[3] = if alpha {
                a[i].saturating_mul(if upper { 17 } else { 2 })
            } else {
                255
            };
        }
    })
}

#[link(wasm_import_module = "math")]
unsafe extern "C" {
    safe fn atan2(y: f64, x: f64) -> f64;
    safe fn sin(v: f64) -> f64;
    safe fn cos(v: f64) -> f64;
}

#[derive(Default)]
struct Grid {
    width: usize,
    height: usize,
    step: f64,
    x: f64,
    z: f64,
    input: Vec<f64>,
    best: Vec<f64>,
    pixels: Vec<u32>,
}
const REACH: f64 = 5.6_f32 as f64;
#[no_mangle]
pub extern "C" fn reflect_grid(
    w: usize,
    h: usize,
    s: f64,
    x: f64,
    z: f64,
    trees: bool,
    words: usize,
) -> *mut f64 {
    GRID.with_borrow_mut(|g| {
        g.width = w;
        g.height = h;
        g.step = s;
        g.x = x;
        g.z = z;
        g.input.resize(words, 0.);
        g.best.clear();
        g.best
            .resize(w * h, if trees { 1e7 } else { REACH * REACH });
        g.pixels.clear();
        g.pixels.resize(w * h * if trees { 2 } else { 1 }, 0);
        g.input.as_mut_ptr()
    })
}
#[no_mangle]
pub extern "C" fn reflect_output() -> *const u32 {
    GRID.with_borrow(|g| g.pixels.as_ptr())
}
#[no_mangle]
pub extern "C" fn reflect_release() {
    GRID.with_borrow_mut(|g| *g = Grid::default())
}

#[no_mangle]
pub extern "C" fn reflect_trees(count: usize) {
    GRID.with_borrow_mut(|g| {
        let s = g.step;
        for t in g.input[..count * 4].chunks_exact(4) {
            let (x, y, z, h) = (t[0], t[1], t[2], t[3]);
            let (gx, gz) = ((x - g.x) / s - 0.5, (z - g.z) / s - 0.5);
            let k = ((gx + 0.5).floor()) as usize;
            let l = ((gz + 0.5).floor()) as usize;
            let r = if h.abs() > 16. { 2 } else { 1 };
            let elevation = half(y as f32) << 16;
            let height = half(h as f32) << 16;
            for i in k.saturating_sub(r)..=(g.width - 1).min(k + r) {
                let dx = gx - i as f64;
                let left = half((x - (g.x + (i as f64 + 0.5) * s)) as f32);
                for j in l.saturating_sub(r)..=(g.height - 1).min(l + r) {
                    let cell = i + j * g.width;
                    let dz = gz - j as f64;
                    let d = (dx * dx + dz * dz) / (h.abs() + 5.);
                    if d >= g.best[cell] {
                        continue;
                    }
                    g.best[cell] = d as f32 as f64;
                    g.pixels[2 * cell] = left | elevation;
                    g.pixels[2 * cell + 1] =
                        half((z - (g.z + (j as f64 + 0.5) * s)) as f32) | height;
                }
            }
        }
    })
}
#[no_mangle]
pub extern "C" fn reflect_walls(count: usize) {
    GRID.with_borrow_mut(|g| {
        let s = g.step;
        let (left, top) = (g.x + 0.5 * s, g.z + 0.5 * s);
        for t in g.input[..count * 5].chunks_exact(5) {
            let (x, z, u, v) = (t[0], t[1], t[2], t[3]);
            let x0 = ((x.min(u) - REACH - left) / s).ceil().max(0.) as i32;
            let z0 = ((z.min(v) - REACH - top) / s).ceil().max(0.) as i32;
            let x1 = ((x.max(u) + REACH - left) / s)
                .floor()
                .min((g.width - 1) as f64) as i32;
            let z1 = ((z.max(v) + REACH - top) / s)
                .floor()
                .min((g.height - 1) as f64) as i32;
            let (dx, dz) = (u - x, v - z);
            let len = dx * dx + dz * dz;
            if x0 > x1 || z0 > z1 || len == 0. {
                continue;
            }
            let normal = atan2(dz, dx) + std::f64::consts::FRAC_PI_2;
            let (nx, nz) = (cos(normal), sin(normal));
            let angle = (normal * 128. / std::f64::consts::PI + 0.5).floor() as i32;
            let code = (t[4] as u32) << 16 | (angle as u32 & 255);
            for j in z0..=z1 {
                let big_z = top + j as f64 * s;
                for i in x0..=x1 {
                    let big_x = left + i as f64 * s;
                    let k = j as usize * g.width + i as usize;
                    let f = (((big_x - x) * dx + (big_z - z) * dz) / len).clamp(0., 1.);
                    let (a, c) = (x + f * dx - big_x, z + f * dz - big_z);
                    let d = a * a + c * c;
                    if d >= g.best[k] {
                        continue;
                    }
                    g.best[k] = d;
                    g.pixels[k] =
                        code | (((128. + 20. * (a * nx + c * nz) + 0.5).floor() as u32 & 255) << 8);
                }
            }
        }
    })
}
