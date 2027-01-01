// Sample NPC bike lanes once, when a route first comes into view. Preserve
// lanePoint's rounded turns, Terrace squeeze, and the two velocity sweeps.
// Keep JS's transcendental functions for identical cross-language rounding.
use std::cell::RefCell;
use std::f64::consts::PI;

#[link(wasm_import_module = "math")]
unsafe extern "C" {
    safe fn sin(x: f64) -> f64;
    safe fn cos(x: f64) -> f64;
    safe fn atan2(y: f64, x: f64) -> f64;
    safe fn hypot(x: f64, y: f64) -> f64;
}

#[derive(Default)]
struct Course {
    line: Vec<[f64; 3]>,
    raw: Vec<[f64; 2]>,
    // x, z, s, span, dx, dz, curve, speed, time, dt
    path: Vec<[f64; 10]>,
}
thread_local! {static COURSE: RefCell<Course> = RefCell::default();}

#[no_mangle]
pub extern "C" fn riding_line(count: usize) -> *mut [f64; 3] {
    COURSE.with_borrow_mut(|c| {
        c.line.resize(count, [0.; 3]);
        c.line.as_mut_ptr()
    })
}

fn lane(line: &[[f64; 3]], len: f64, mut r: f64, shore: bool, s: f64) -> [f64; 2] {
    let mut t = s % ((len + PI * r) * 2.);
    let (mut d, mut f, mut b) = (t, 1., 0.);
    if t > len {
        t -= len;
        if t < PI * r {
            d = len;
            f = cos(t / r);
            b = sin(t / r);
        } else if t < PI * r + len {
            d = len + PI * r - t;
            f = -1.;
        } else {
            d = 0.;
            let theta = (t - len - PI * r) / r;
            f = -cos(theta);
            b = -sin(theta)
        }
    }
    let (mut i, mut j) = (0, line.len() - 1);
    while j - i > 1 {
        let k = (i + j) / 2;
        if d < line[k][2] {
            j = k
        } else {
            i = k
        }
    }
    let [x, z, a] = line[i];
    let [xx, zz, end] = line[j];
    let span = end - a;
    let (mut u, mut v) = ((xx - x) / span, (zz - z) / span);
    let (cx, cz) = (x + u * (d - a), z + v * (d - a));
    let sweep = (1.012 * r + 1.24).min(0.5 * span);
    let corner = if d - a < sweep && i > 0 {
        Some(i)
    } else if end - d < sweep && j + 1 < line.len() {
        Some(j)
    } else {
        None
    };
    if let Some(k) = corner {
        let [ax, az, start] = line[k - 1];
        let [bx, bz, at] = line[k];
        let [ex, ez, finish] = line[k + 1];
        let (before, after) = (at - start, finish - at);
        let (ux, uz) = ((bx - ax) / before, (bz - az) / before);
        let (vx, vz) = ((ex - bx) / after, (ez - bz) / after);
        let reach = sweep.min(0.5 * before).min(0.5 * after);
        let h = (0.5 + 0.5 * (d - at) / reach).clamp(0., 1.);
        let (tx, tz) = (ux + (vx - ux) * h, uz + (vz - uz) * h);
        let scale = hypot(tx, tz);
        if scale > 0.01 {
            u = tx / scale;
            v = tz / scale
        }
        if (d - at).abs() < reach {
            let factor = r * f / (1. + ux * vx + uz * vz).max(0.12);
            let turn = |a: f64, b: f64, c: f64| {
                a * ((1. - h) * (1. - h)) + 2. * h * (1. - h) * b + h * h * c
            };
            return [
                bx + turn(
                    -reach * ux - r * f * uz,
                    -factor * (uz + vz),
                    reach * vx - r * f * vz,
                ),
                bz + turn(
                    -reach * uz + r * f * ux,
                    factor * (ux + vx),
                    reach * vz + r * f * vx,
                ),
            ];
        }
    }
    if shore {
        let ease = |a: f64, b: f64| {
            let t = ((cx - a) / (b - a)).clamp(0., 1.);
            t * t * (3. - 2. * t)
        };
        let squeeze = ease(52., 57.) - ease(64., 68.);
        let gap = ease(1., 7.) - ease(67., 73.);
        r = r - gap * (r - 0.419).max(0.) - 0.221 * squeeze
    }
    [cx + r * (-v * f + u * b), cz + r * (u * f + v * b)]
}

#[no_mangle]
pub extern "C" fn riding_path(
    n: usize,
    step: f64,
    len: f64,
    lane_width: f64,
    speed: f64,
    shore: bool,
) -> *const [f64; 10] {
    COURSE.with_borrow_mut(|c| {
        let Course { line, raw, path } = c;
        raw.resize(n, [0.; 2]);
        path.resize(n, [0.; 10]);
        for (i, p) in raw.iter_mut().enumerate() {
            *p = lane(line, len, lane_width, shore, (i as f64) * step);
        }
        for (i, p) in path.iter_mut().enumerate() {
            let (a, b, c) = (raw[(i + n - 1) % n], raw[i], raw[(i + 1) % n]);
            let (d, e) = (raw[(i + n - 2) % n], raw[(i + 2) % n]);
            let k = ((0.89 - hypot(c[0] - a[0], c[1] - a[1])) / 0.43).clamp(0., 1.) * 0.08;
            for j in 0..2 {
                p[j] = 0.144 * (a[j] + c[j]) + 0.712 * b[j] + k * (d[j] + e[j] - 2. * b[j])
            }
        }
        let mut length = 0.;
        for i in 0..n {
            let (a, b, c) = (path[(i + n - 1) % n], path[i], path[(i + 1) % n]);
            let span = hypot(c[0] - b[0], c[1] - b[1]).max(0.001);
            let (dx, dz) = (c[0] - a[0], c[1] - a[1]);
            let d = hypot(dx, dz).max(0.0001);
            let p = &mut path[i];
            p[2] = length;
            p[3] = span;
            p[4] = dx / d;
            p[5] = dz / d;
            length += span;
        }
        for i in 0..n {
            let (a, b, c) = (path[(i + n - 1) % n], path[i], path[(i + 1) % n]);
            let curve = atan2(c[4] * a[5] - c[5] * a[4], c[4] * a[4] + c[5] * a[5]) / (a[3] + b[3]);
            let k = curve.abs().max(0.001);
            path[i][6] = curve;
            path[i][7] = speed.min(1.49 / k).min((2.15 / k).sqrt()).max(0.67);
        }
        for i in (0..n * 2).rev() {
            let next = path[(i + 1) % n][7];
            let p = &mut path[i % n];
            p[7] = p[7].min((next * next + 4.81 * p[3]).sqrt())
        }
        for i in 0..n * 2 {
            let v = path[i % n][7];
            let limit = (v * v + 3.48 * path[i % n][3]).sqrt();
            let p = &mut path[(i + 1) % n];
            p[7] = p[7].min(limit)
        }
        let mut duration = 0.;
        for i in 0..n {
            let next = path[(i + 1) % n][7];
            let p = &mut path[i];
            p[8] = duration;
            p[9] = 2. * p[3] / (p[7] + next);
            duration += p[9]
        }
        path.as_ptr()
    })
}
