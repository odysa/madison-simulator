// Match terrain-lod.js even at non-grid landings. Coverage is tested in
// f64 so a shared triangle edge resolves to the same last writer.
use std::cell::RefCell;

#[derive(Default)]
struct Morph {
    input: Vec<f32>,
    indices: Vec<u16>,
    delta: Vec<f32>,
    targets: Vec<u16>,
}
thread_local! {static MORPH:RefCell<Morph> = RefCell::default();}

#[no_mangle]
pub extern "C" fn morph_input(coords: usize, indices: usize) -> *mut f32 {
    MORPH.with_borrow_mut(|m| {
        m.input.resize(coords, 0.);
        m.indices.resize(indices, 0);
        m.input.as_mut_ptr()
    })
}
#[no_mangle]
pub extern "C" fn morph_indices() -> *mut u16 {
    MORPH.with_borrow_mut(|m| m.indices.as_mut_ptr())
}
#[no_mangle]
pub extern "C" fn morph_ground(vertices: usize, step: usize) -> *const f32 {
    MORPH.with_borrow_mut(|m| {
        let (p, q) = m.input.split_at(vertices * 3);
        let n = 128 / step;
        let stride = n + 1;
        let step = step as f64;
        let (x, z) = (p[0] as f64, p[2] as f64);
        let targets = &mut m.targets;
        targets.clear();
        targets.resize(stride * stride, 0);
        m.delta.clear();
        m.delta.resize(vertices, 0.);
        for (k, pt) in p.chunks_exact(3).enumerate() {
            let i = (pt[0] as f64 - x) / step;
            let j = (pt[2] as f64 - z) / step;
            if i > 0. && j > 0. && i < n as f64 && j < n as f64 && i == i.trunc() && j == j.trunc()
            {
                targets[j as usize * stride + i as usize] = (k + 1) as u16;
            }
        }
        let point = |k: u16| {
            let k = k as usize * 3;
            (
                (q[k] as f64 - x) / step,
                q[k + 1] as f64,
                (q[k + 2] as f64 - z) / step,
            )
        };
        for tri in m.indices.chunks_exact(3) {
            let (ax, ay, az) = point(tri[0]);
            let (bx, by, bz) = point(tri[1]);
            let (cx, cy, cz) = point(tri[2]);
            let det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
            if det == 0. {
                continue;
            }
            let range = |a: f64, b: f64, c: f64| {
                let lo = a.min(b).min(c).ceil().max(1.) as usize;
                let hi = a.max(b).max(c).floor().min((n - 1) as f64) as usize;
                lo..=hi
            };
            let cols = range(ax, bx, cx);
            for j in range(az, bz, cz) {
                for i in cols.clone() {
                    let target = targets[j * stride + i];
                    if target == 0 {
                        continue;
                    }
                    let at = target as usize - 1;
                    let (dx, dz) = (i as f64 - cx, j as f64 - cz);
                    let u = ((bz - cz) * dx + (cx - bx) * dz) / det;
                    let v = ((cz - az) * dx + (ax - cx) * dz) / det;
                    if u < 0. || v < 0. || u + v > 1. {
                        continue;
                    }
                    m.delta[at] =
                        (u * ay + v * by + (1. - u - v) * cy - p[3 * at + 1] as f64) as f32;
                }
            }
        }
        m.delta.as_ptr()
    })
}
