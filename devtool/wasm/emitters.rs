// Select emitters for the WebGPU light list. The renderer keeps the GPU
// cluster assignment and all lighting math intact. Static world-space
// sources are uploaded only when the local lamp list or a block changes.
use std::cell::RefCell;
const LIMIT: usize = 192;
type Source = [f64; 10];
#[derive(Default)]
struct Lights {
    lamps: Vec<Source>,
    visible: Vec<(f64, usize, f64)>,
    view: [f64; 28],
    values: Vec<[f32; 12]>,
    layout: [usize; 3],
}
thread_local! {static LIGHTS:RefCell<Lights>=RefCell::default();}
#[no_mangle]
pub extern "C" fn light_sources(count: usize) -> *const usize {
    LIGHTS.with_borrow_mut(|s| {
        s.lamps.resize(count, [0.; 10]);
        s.values.resize(LIMIT, [0.; 12]);
        s.visible.clear();
        s.visible.reserve(count);
        s.layout = [
            s.lamps.as_ptr() as usize,
            s.view.as_ptr() as usize,
            s.values.as_ptr() as usize,
        ];
        s.layout.as_ptr()
    })
}
fn smooth(x: f64, a: f64, b: f64) -> f64 {
    if x <= a {
        return 0.;
    }
    if x >= b {
        return 1.;
    }
    let f = (x - a) / (b - a);
    f * f * (3. - 2. * f)
}
#[no_mangle]
pub extern "C" fn light_visible(skip: usize) -> usize {
    LIGHTS.with_borrow_mut(|s| {
        let m = &s.view;
        let (fx, fy, ox, oy) = (m[16], m[17], m[18], m[19]);
        let (near, w, h, night) = (m[23], m[24], m[25], m[26]);
        s.visible.clear();
        for (i, &[x, y, z, gain, _, _, width, height, _, kind]) in s.lamps.iter().enumerate() {
            if kind != 0. && i < skip {
                continue;
            }
            let (range, r) = if kind != 0. { (108., 12.) } else { (58., 6.) };
            let dx = x - m[20];
            let dz = z - m[22];
            if dx.abs() > range || dz.abs() > range {
                continue;
            }
            let dy = y - m[21];
            let dist2 = dx * dx + dz * dz + dy * dy;
            if dist2 > range * range {
                continue;
            }
            let d = dist2.sqrt();
            let power = if kind != 0. {
                gain * night
            } else {
                smooth(night, gain, gain + 0.19)
            };
            let power = power * (1. - smooth(d, range - 16., range));
            if power < 0.001 {
                continue;
            }
            let view = |j: usize| m[j] * x + m[4 + j] * y + m[8 + j] * z + m[12 + j];
            let inv = 1. / view(3);
            let depth = -view(2) * inv;
            if depth + r <= near {
                continue;
            }
            let a = near.max(depth - r);
            let b = depth + r;
            let lower = |u: f64, f: f64| f * (u - r) / if u < r { a } else { b };
            let upper = |u: f64, f: f64| f * (u + r) / if u > -r { a } else { b };
            let cx = view(0) * inv;
            let cy = view(1) * inv;
            let l = lower(cx, fx) - ox;
            let right = upper(cx, fx) - ox;
            let bottom = lower(cy, fy) - oy;
            let top = upper(cy, fy) - oy;
            if l >= 1. || right <= -1. || bottom >= 1. || top <= -1. {
                continue;
            }
            let area =
                w * h * 0.25 * (right.min(1.) - l.max(-1.)) * (top.min(1.) - bottom.max(-1.));
            let core = if kind != 0. {
                5.
            } else {
                (width * height).min(3.)
            };
            let pixels = area.min(core * 0.25 * w * h * fx * fy / (a * a));
            let power = power * smooth(pixels, 12., 72.);
            if power >= 0.001 {
                s.visible.push((d, i, power))
            }
        }
        // JS Array.sort is stable. Resolve equal distances by the original
        // index including any skipped, shadowed lamps.
        let order =
            |a: &(f64, usize, f64), b: &(f64, usize, f64)| a.0.total_cmp(&b.0).then(a.1.cmp(&b.1));
        if s.visible.len() > LIMIT {
            s.visible.select_nth_unstable_by(LIMIT, order);
            s.visible.truncate(LIMIT);
        }
        s.visible.sort_unstable_by(order);
        for (dst, &(_, i, power)) in s.values.iter_mut().zip(&s.visible) {
            let [x, y, z, _, nx, nz, width, height, top, kind] = s.lamps[i];
            *dst = [x, y, z, power, nx, nz, width, height, top, kind, 0., 0.].map(|v| v as f32);
        }
        s.visible.len()
    })
}
