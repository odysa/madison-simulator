// Texture construction only. Bound temporary storage to a single RGBA
// layer. Never hand WASM-backed data to a GPU texture.
use std::cell::RefCell;
#[derive(Default)]
struct Layer {
    rgba: Vec<u8>,
    sample: Vec<f32>,
    ridge: Vec<f32>,
    result: Vec<[u8; 4]>,
}
thread_local! { static LAYER: RefCell<Layer> = RefCell::default(); }

#[no_mangle]
pub extern "C" fn leaf_input(bytes: usize) -> *mut u8 {
    LAYER.with_borrow_mut(|s| {
        s.rgba.resize(bytes, 0);
        s.rgba.as_mut_ptr()
    })
}

#[no_mangle]
pub extern "C" fn leaf_alpha() {
    LAYER.with_borrow_mut(|s| {
        for p in s.rgba.chunks_exact_mut(4) {
            let a = p[3] as u32;
            if a == 255 {
                continue;
            }
            // An odd denominator cannot produce a half-integer (JS
            // Uint8ClampedArray rounds to nearest with ties to even).
            for c in &mut p[..3] {
                *c = ((*c as u32 * a + 127) / 255) as u8
            }
        }
    })
}

#[inline]
fn unit(x: f64) -> f64 {
    x.clamp(0., 1.)
}

// Preserve Float32 storage boundaries and the JS order of additions.
#[no_mangle]
pub extern "C" fn leaf_relief(side: usize, u0: f64, v0: f64, mid: f64) -> *const [u8; 4] {
    LAYER.with_borrow_mut(|s| {
        let size = side / 2;
        let stride = size + 10;
        let off = stride * 5 + 5;
        let Layer {
            rgba,
            sample,
            ridge,
            result,
        } = s;
        sample.resize(stride * stride, -1.);
        sample.fill(-1.);
        ridge.resize(stride * stride, 0.);
        ridge.fill(0.);
        result.resize(size * size, [0; 4]);
        let row = side * 4;
        for y in 0..size {
            let src = &rgba[y * row * 2..(y + 1) * row * 2];
            for x in 0..size {
                let sum = |c: usize| {
                    let j = x * 8 + c;
                    (src[j] as u32
                        + src[j + 4] as u32
                        + src[j + row] as u32
                        + src[j + row + 4] as u32) as f64
                };
                let a = sum(3);
                if a >= 217. {
                    sample[off + y * stride + x] =
                        ((0.427 * sum(0) + 0.53 * sum(1) + 0.043 * sum(2)) / a) as f32
                }
            }
        }
        let wide = if size > 128 { 4 } else { 2 };
        for y in 0..size {
            let t = (y as f64 + 0.5) / size as f64;
            let stem = unit((0.21 - t) * 12.);
            let vein = u0 + (mid - u0) * unit((t - v0) * 3.48);
            let stop = (1. - unit((t - 0.29) * 1.345)) * 0.731 + 0.269;
            for x in 0..size {
                let k = off + y * stride + x;
                let out = &mut result[y * size + x];
                let y0 = sample[k] as f64;
                if y0 < 0. {
                    *out = [128, 128, 168, 119];
                    continue;
                }
                let u = (x as f64 + 0.5) / size as f64;
                let center = (1. - (u - vein).abs() * (97. + 61. * t)).max(0.) * stop;
                let value = |i: usize| if sample[i] < 0. { y0 } else { sample[i] as f64 };
                let avg = |d: usize| {
                    (value(k - d) + value(k + d) + value(k - stride * d) + value(k + stride * d))
                        * 0.25
                };
                let close = avg(1);
                let far = avg(wide);
                let delta = (0.61 * y0 + 0.39 * close - far) / (0.268 + 0.71 * far);
                let fiber = unit(0.192 * center + delta.abs() * 1.96);
                let dim = unit(-delta * 2.437);
                let minor = unit((y0 - close).abs() * 4.49);
                ridge[k] = (0.193 * center + 0.687 * fiber + 0.154 * minor) as f32;
                let cell = unit(
                    0.671 + 0.198 * y0 - 0.48 * fiber - 0.192 * dim - 0.331 * stem - 0.091 * center,
                );
                out[2] = (255. * cell).round() as u8;
                out[3] = (255.
                    * unit(0.329 + 0.246 * minor + 0.35 * fiber + 0.103 * dim + 0.122 * stem))
                .round() as u8;
            }
        }
        let gain = if size > 128 { 69. } else { 53. };
        for y in 0..size {
            for x in 0..size {
                let k = off + y * stride + x;
                if sample[k] < 0. {
                    continue;
                }
                let slope = |d: usize| {
                    let diff = |i: usize| ridge[k - i] as f64 - ridge[k + i] as f64;
                    let delta = diff(d) + 0.33 * diff(d * 2);
                    (128. + gain * delta).round().clamp(1., 255.) as u8
                };
                result[y * size + x][0] = slope(1);
                result[y * size + x][1] = slope(stride);
            }
        }
        result.as_ptr()
    })
}

// These large buffers are only needed while preparing the exterior.
#[no_mangle]
pub extern "C" fn leaf_release() {
    LAYER.with_borrow_mut(|s| *s = Layer::default())
}
