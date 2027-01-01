// Expand a complete bus line only when it first enters the player's area.
// Emit metre samples as each spline segment is traversed. No array of
// half-metre points is needed. Keep JS Math.hypot for the host's rounding.
use std::cell::RefCell;
#[link(wasm_import_module = "math")]
unsafe extern "C" {
    safe fn hypot(x: f64, y: f64) -> f64;
}

#[derive(Default)]
struct Route {
    points: Vec<[f64; 2]>,
    distances: Vec<f64>,
    slopes: Vec<[f64; 2]>,
    x: Vec<f32>,
    z: Vec<f32>,
    speeds: Vec<[f64; 2]>,
    most: Vec<f32>,
    cap: Vec<f32>,
}
thread_local! {static LINE:RefCell<Route>=RefCell::default();}
#[no_mangle]
pub extern "C" fn bus_points(count: usize) -> *mut [f64; 2] {
    LINE.with_borrow_mut(|r| {
        r.points.resize(count, [0.; 2]);
        r.points.as_mut_ptr()
    })
}

#[no_mangle]
pub extern "C" fn bus_speeds(count: usize) -> *mut [f64; 2] {
    LINE.with_borrow_mut(|r| {
        r.speeds.resize(count, [0.; 2]);
        r.speeds.as_mut_ptr()
    })
}

impl Route {
    fn spline(&mut self, pad: usize) -> bool {
        let Self {
            points,
            distances: t,
            slopes,
            x,
            z,
            ..
        } = self;
        let n = points.len();
        if n < 2 {
            return false;
        }
        t.clear();
        t.push(0.);
        for i in 1..n {
            let a = points[i - 1];
            let b = points[i];
            let d = hypot(b[0] - a[0], b[1] - a[1]);
            if !d.is_finite() || d == 0. {
                return false;
            }
            t.push(t[i - 1] + d)
        }
        let between = |i: usize, k: usize| (points[i + 1][k] - points[i][k]) / (t[i + 1] - t[i]);
        slopes.resize(n, [0.; 2]);
        for (i, slope) in slopes.iter_mut().enumerate() {
            for (axis, component) in slope.iter_mut().enumerate() {
                *component = if i == 0 {
                    between(0, axis)
                } else if i == n - 1 {
                    between(n - 2, axis)
                } else {
                    let h = t[i] - t[i - 1];
                    let g = t[i + 1] - t[i];
                    (between(i - 1, axis) * g + between(i, axis) * h) / (h + g)
                }
            }
        }
        x.clear();
        z.clear();
        x.resize(pad, 0.);
        z.resize(pad, 0.);
        let mut prev = points[0];
        let mut run = 0.;
        for i in 1..n {
            let h = t[i] - t[i - 1];
            let parts = (h / 0.5).ceil().max(1.) as usize;
            for j in 1..=parts {
                let u = j as f64 / parts as f64;
                let v = 1. - u;
                let a = v * v * (1. + 2. * u);
                let b = u * v * v * h;
                let c = u * u * (3. - 2. * u);
                let d = -u * u * v * h;
                let at = |k: usize| {
                    a * points[i - 1][k]
                        + b * slopes[i - 1][k]
                        + c * points[i][k]
                        + d * slopes[i][k]
                };
                let next = [at(0), at(1)];
                let dx = next[0] - prev[0];
                let dz = next[1] - prev[1];
                let len = run + hypot(dx, dz);
                let step = if len == run { 1. } else { len - run };
                while (x.len() - pad) as f64 <= len {
                    let f = (((x.len() - pad) as f64 - run) / step).min(1.);
                    x.push((prev[0] + f * dx) as f32);
                    z.push((prev[1] + f * dz) as f32)
                }
                prev = next;
                run = len;
            }
        }
        // The caller applies the same straight extensions and loop closure
        // to both implementations before speed planning.
        let n = x.len();
        x.resize(n + pad, 0.);
        z.resize(n + pad, 0.);
        true
    }
}
#[no_mangle]
pub extern "C" fn bus_spline(pad: usize) -> usize {
    LINE.with_borrow_mut(|r| if r.spline(pad) { r.x.len() } else { 0 })
}
#[no_mangle]
pub extern "C" fn bus_x() -> *mut f32 {
    LINE.with_borrow_mut(|r| r.x.as_mut_ptr())
}
#[no_mangle]
pub extern "C" fn bus_z() -> *mut f32 {
    LINE.with_borrow_mut(|r| r.z.as_mut_ptr())
}

#[no_mangle]
pub extern "C" fn bus_limits(
    pad: usize,
    hold: usize,
    mph: f64,
    side: f64,
    slow: f64,
) -> *const f32 {
    LINE.with_borrow_mut(|r| {
        let Route {
            x,
            z,
            most,
            cap,
            speeds,
            ..
        } = r;
        let n = x.len();
        most.resize(n, 0.);
        cap.resize(n, 0.);
        let mut j = 0;
        for (i, limit) in most.iter_mut().enumerate() {
            while j + 1 < speeds.len() && speeds[j + 1][0] <= i as f64 - pad as f64 {
                j += 1
            }
            let p = i.clamp(4, n - 5);
            let e = x[p] as f64 - x[p - 4] as f64;
            let f = z[p] as f64 - z[p - 4] as f64;
            let g = x[p + 4] as f64 - x[p] as f64;
            let h = z[p + 4] as f64 - z[p] as f64;
            let den = hypot(e, f) * hypot(g, h) * hypot(e + g, f + h);
            let bend = 2. * (e * h - f * g).abs() / if den == 0. { 1. } else { den };
            *limit = (speeds[j][1] * mph).min((side / bend.max(1e-4)).sqrt()) as f32;
        }
        for i in 0..n {
            let mut speed = most[i];
            for &v in &most[i.saturating_sub(hold)..i] {
                speed = speed.min((v as f64 * 1.25) as f32)
            }
            cap[i] = speed
        }
        for i in (0..n - 1).rev() {
            let v = cap[i + 1] as f64;
            cap[i] = cap[i].min((v * v + 2. * slow).sqrt() as f32)
        }
        cap.as_ptr()
    })
}
