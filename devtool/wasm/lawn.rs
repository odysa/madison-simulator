// Fixed 128² RGBA grass field. Round interpolated bands to f32 as in JS.
use std::cell::RefCell;
#[derive(Default)]
struct Lawn {
    map: Vec<u8>,
    values: Vec<f32>,
}
thread_local! {static LAWN:RefCell<Lawn>=RefCell::default();}
#[no_mangle]
pub extern "C" fn lawn_map() -> *mut u8 {
    LAWN.with_borrow_mut(|s| {
        s.map.resize(65536, 0);
        s.map.as_mut_ptr()
    })
}
#[no_mangle]
pub extern "C" fn lawn_buffer(n: usize) -> *mut f32 {
    LAWN.with_borrow_mut(|s| {
        s.values.resize(n * 19, 0.);
        s.values.as_mut_ptr()
    })
}
#[inline(always)]
fn sample(map: &[u8], u: f64, v: f64) -> [f64; 4] {
    let x = u * 128. - 0.5;
    let z = v * 128. - 0.5;
    let (i, j) = (x.floor(), z.floor());
    let (s, t) = (x - i, z - j);
    let (i, j) = (i as i32 as usize & 127, j as i32 as usize & 127);
    let (l, r) = (4 * i, 4 * ((i + 1) & 127));
    let (top, bottom) = (j * 512, ((j + 1) & 127) * 512);
    std::array::from_fn(|k| {
        let p = map[top + l + k] as f64 * (1. - s) + map[top + r + k] as f64 * s;
        let q = map[bottom + l + k] as f64 * (1. - s) + map[bottom + r + k] as f64 * s;
        ((p * (1. - t) + q * t) / 255. - 0.5) as f32 as f64
    })
}
#[inline(always)]
fn ease(x: f64) -> f64 {
    let t = if x < 0. {
        0.
    } else if x > 1. {
        1.
    } else {
        x
    };
    t * t * (3. - 2. * t)
}
#[no_mangle]
pub extern "C" fn lawn_tint(a: f64, b: f64, c: f64, d: f64, count: usize) {
    LAWN.with_borrow_mut(|s| {
        let n = s.values.len() / 19;
        let (roots, colors) = s.values.split_at_mut(n * 16);
        for (m, t) in roots
            .chunks_exact(16)
            .zip(colors.chunks_exact_mut(3))
            .take(count)
        {
            let (x, y, z) = (m[12] as f64, m[13] as f64, m[14] as f64);
            let p = sample(&s.map, x * a - z * b, x * b + z * a);
            let q = sample(
                &s.map,
                x * c + z * d + 0.107 * p[0],
                z * c - x * d + 0.107 * p[1],
            );
            let dry = 0.765 * p[0]
                + 0.478 * p[1]
                + 0.227 * p[2]
                + 0.413 * q[0]
                + 0.052 * ease((y - 2.) / 12.)
                - 0.039;
            let thatch = 0.134 * p[1] + 0.497 * q[1] + 0.911 * q[2];
            let faded =
                0.091 + 0.639 * ease((dry + 0.165) / 0.539) + 0.27 * ease((thatch - 0.013) / 0.277);
            let gain =
                1. + 0.018 * p[1] + 0.069 * p[2] + 0.082 * p[3] + 0.064 * q[0] + 0.099 * q[1];
            for (value, hue) in t.iter_mut().zip([
                0.752 + 0.429 * faded,
                0.877 + 0.111 * faded,
                0.972 + 0.437 * faded,
            ]) {
                *value = (*value as f64 * (hue * gain)) as f32;
            }
        }
    })
}
