// Keep the road ordering, sub-pixel bounds, interpolation and tie-breaks
// of src/walk-surface.js. JS prepares segment lengths using Math.hypot.
use std::cell::RefCell;

#[derive(Default)]
struct Scratch {
    lines: Vec<[f64; 10]>,
    pixels: Vec<u8>,
    sine: Vec<u8>,
}

thread_local! { static WALK: RefCell<Scratch> = RefCell::default(); }

#[no_mangle]
pub extern "C" fn walk_sine() -> *mut u8 {
    WALK.with_borrow_mut(|s| {
        s.sine.resize(2048, 0);
        s.sine.as_mut_ptr()
    })
}

#[no_mangle]
pub extern "C" fn walk_segments(n: usize) -> *mut [f64; 10] {
    WALK.with_borrow_mut(|s| {
        s.lines.resize(n, [0.; 10]);
        s.lines.as_mut_ptr()
    })
}

// ECMAScript rounds negative ties toward positive infinity.
#[inline]
fn round(x: f64) -> i32 {
    let y = x.floor();
    y as i32 + i32::from(x - y >= 0.5)
}

#[inline]
fn distance(d: f64) -> u8 {
    round(255. * (0.5 + d).clamp(0., 1.)) as u8
}

struct Line<'a> {
    sine: &'a [u8],
    ax: f64,
    az: f64,
    half: f64,
    pitch: f64,
    along: f64,
    len: f64,
    pad2: f64,
}

impl Line<'_> {
    #[inline(always)]
    fn paint(&self, pixel: &mut [u8], x: f64, z: f64, travel: f64, d2: f64) {
        if d2 > self.pad2 {
            return;
        }
        let code = distance(self.half - d2.sqrt());
        if code == 0 || code < pixel[0] {
            return;
        }
        let axis = distance(self.az * x - self.ax * z);
        if code == 255
            && pixel[0] == 255
            && (pixel[3] as f64 - 127.5).abs() <= (axis as f64 - 127.5).abs()
        {
            return;
        }
        let phase = round((self.along + travel) * self.pitch) as usize & 2047;
        pixel[0] = code;
        pixel[1] = self.sine[phase];
        pixel[2] = self.sine[(phase + 512) & 2047];
        pixel[3] = if self.half > 1.56 { axis } else { 255 };
    }

    #[inline]
    fn scan(&self, bytes: &mut [u8], origin: f64, z: f64) {
        let mut i = 0;
        #[cfg(target_feature = "simd128")]
        {
            use std::arch::wasm32::*;
            let (ax, az) = (f64x2_splat(self.ax), f64x2_splat(self.az));
            let zz = f64x2_splat(z);
            while i + 8 <= bytes.len() {
                let x0 = origin + (i as f64) / 32.;
                let xx = f64x2(x0, x0 + 0.125);
                let travel = f64x2_add(f64x2_mul(ax, xx), f64x2_mul(az, zz));
                let t = f64x2_pmin(f64x2_pmax(travel, f64x2_splat(0.)), f64x2_splat(self.len));
                let u = f64x2_sub(xx, f64x2_mul(ax, t));
                let v = f64x2_sub(zz, f64x2_mul(az, t));
                let d2 = f64x2_add(f64x2_mul(u, u), f64x2_mul(v, v));
                if v128_any_true(f64x2_le(d2, f64x2_splat(self.pad2))) {
                    self.paint(
                        &mut bytes[i..i + 4],
                        x0,
                        z,
                        f64x2_extract_lane::<0>(travel),
                        f64x2_extract_lane::<0>(d2),
                    );
                    self.paint(
                        &mut bytes[i + 4..i + 8],
                        x0 + 0.125,
                        z,
                        f64x2_extract_lane::<1>(travel),
                        f64x2_extract_lane::<1>(d2),
                    );
                }
                i += 8;
            }
        }
        for pixel in bytes[i..].chunks_exact_mut(4) {
            let x = origin + (i as f64) / 32.;
            let travel = self.ax * x + self.az * z;
            let t = travel.clamp(0., self.len);
            let (u, v) = (x - self.ax * t, z - self.az * t);
            self.paint(pixel, x, z, travel, u * u + v * v);
            i += 4;
        }
    }
}

#[no_mangle]
pub extern "C" fn walk_raster(
    x: f64,
    z: f64,
    left: usize,
    top: usize,
    right: usize,
    bottom: usize,
) -> *const u8 {
    WALK.with_borrow_mut(|s| {
        let stride = (right - left) * 4;
        s.pixels.resize(stride * (bottom - top), 0);
        s.pixels.fill(0);
        for &[a, b, c, d, half, ax, az, len, along, pitch] in &s.lines {
            let pad = half + 0.55;
            let x0 = left.max(((a.min(c) - pad - x) * 8.).floor() as usize);
            let x1 = right.min(((a.max(c) + pad - x) * 8.).ceil() as usize);
            let z0 = top.max(((b.min(d) - pad - z) * 8.).floor() as usize);
            let z1 = bottom.min(((b.max(d) + pad - z) * 8.).ceil() as usize);
            if x0 >= x1 || z0 >= z1 {
                continue;
            }
            let line = Line {
                sine: &s.sine,
                ax,
                az,
                half,
                pitch,
                along,
                len,
                pad2: pad * pad,
            };
            let origin = x + (x0 as f64 + 0.5) / 8. - a;
            for row in z0..z1 {
                let k = (row - top) * stride + (x0 - left) * 4;
                line.scan(
                    &mut s.pixels[k..k + 4 * (x1 - x0)],
                    origin,
                    z + (row as f64 + 0.5) / 8. - b,
                );
            }
        }
        s.pixels.as_ptr()
    })
}
