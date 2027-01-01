// Generation only, in the existing district worker. Math's transcendental
// functions must match the host: one changed pebble can consume an extra
// random value and alter every subsequent grain. All pixel loops stay here.
use std::cell::RefCell;

#[link(wasm_import_module = "math")]
unsafe extern "C" {
    safe fn cos(x: f64) -> f64;
    safe fn sin(x: f64) -> f64;
    safe fn pow(x: f64, exponent: f64) -> f64;
}
const N: usize = 256;
const TAU: f64 = std::f64::consts::TAU;

struct Rng(u32);
impl Rng {
    // geo.random, with the same 32-bit wrapping and unsigned shifts.
    fn word(&mut self) -> u32 {
        self.0 = self.0.wrapping_add(0x6d2b79f5);
        let mut n = self.0;
        n = (n ^ (n >> 15)).wrapping_mul(1 | n);
        n ^= n.wrapping_add((n ^ (n >> 7)).wrapping_mul(61 | n));
        n ^ (n >> 14)
    }
    fn next(&mut self) -> f64 {
        self.word() as f64 / 4294967296.
    }
}

// Uint8ClampedArray rounds ties to even. The wave map, in contrast, uses
// Uint8Array.from and truncates after clamping.
fn byte(v: f64) -> u8 {
    v.round_ties_even() as u8
}

fn slopes(out: &mut [u8]) {
    let mut rng = Rng(9401);
    let wave: [f32; N] = std::array::from_fn(|i| sin(i as f64 * TAU / N as f64) as f32);
    let mut a = vec![[0f32; 2]; N * N];
    for _ in 0..103 {
        let freq = 5. + pow(rng.next(), 1.7) * 67.;
        let theta = (rng.next() - 0.5) * 1.65 + 0.83;
        let (c, s) = (cos(theta), sin(theta));
        let x = (c * freq).floor() as i32;
        let z = (s * freq).floor() as i32;
        let w = 0.97 / pow(freq, 0.315);
        let (dx, dz) = (w * c, w * s);
        let seed = (rng.next() * N as f64) as i32;
        for (j, row) in a.chunks_exact_mut(N).enumerate() {
            let mut u = seed + j as i32 * z;
            for p in row {
                let value = wave[(u & 255) as usize] as f64;
                u += x;
                p[0] = (p[0] as f64 + value * dx) as f32;
                p[1] = (p[1] as f64 + value * dz) as f32;
            }
        }
    }
    for (p, v) in out.chunks_exact_mut(2).zip(a) {
        p[0] = (127.5 + v[0] as f64 * 28.) as u8;
        p[1] = (127.5 + v[1] as f64 * 28.) as u8;
    }
}

fn sediment(n: usize, rng: &mut Rng) -> Vec<f32> {
    let mut silt = vec![0f32; n * n];
    let mut cells = vec![(0, 0, 0.); n];
    for (count, amount) in [(4, 0.53), (11, 0.36), (29, 0.21), (73, 0.12)] {
        let sample: Vec<_> = (0..count * count)
            .map(|_| (amount * (rng.next() - 0.5)) as f32 as f64)
            .collect();
        for (i, cell) in cells.iter_mut().enumerate() {
            let pos = (i * count) as f64 / n as f64;
            let a = pos as usize;
            let b = pos - a as f64;
            *cell = (a, (a + 1) % count, (b * b * (3. - 2. * b)) as f32 as f64);
        }
        for (&(k, l, f), row) in cells.iter().zip(silt.chunks_exact_mut(n)) {
            let (s, t) = (k * count, l * count);
            for (&(u, v, g), p) in cells.iter().zip(row) {
                let r = (1. - g) * sample[s + u] + g * sample[s + v];
                let b = (1. - g) * sample[t + u] + g * sample[t + v];
                *p = (*p as f64 + (r * (1. - f) + b * f)) as f32
            }
        }
    }
    silt
}

fn focus(wave: &[u8], out: &mut [u8]) {
    let silt = sediment(N, &mut Rng(3741));
    for y in 0..N {
        for x in 0..N {
            let k = y * N + x;
            let a = 2 * (y * N + (x + N - 1) % N);
            let b = 2 * (y * N + (x + 1) % N);
            let c = 2 * (((y + N - 1) % N) * N + x);
            let d = 2 * (((y + 1) % N) * N + x);
            let w = |i: usize| wave[i] as f64;
            let sx = (w(b) - w(a)) * 0.0047;
            let sz = (w(d + 1) - w(c + 1)) * 0.0047;
            let cross = (w(d) - w(c)) * (w(b + 1) - w(a + 1)) * 0.0047 * 0.0047;
            let area = ((1. - sx) * (1. - sz) - cross).clamp(0.46, 2.4);
            out[k * 2] = byte(113. / area);
            out[k * 2 + 1] = byte(127.5 + 379. * silt[k] as f64);
        }
    }
}

fn gravel(compact: bool, out: &mut [u8]) {
    let n = if compact { 256 } else { 512 };
    let mut rng = Rng(805400);
    let silt = sediment(n, &mut rng);
    let mut relief = vec![0f32; n * n];
    for (k, p) in out.chunks_exact_mut(4).enumerate() {
        let noise = rng.word() as i32;
        p[0] = byte(
            114. + silt[k] as f64 * 122.
                + ((noise & 255) + (noise >> 8 & 255) - 255) as f64 * 0.247,
        );
        p[1] = byte(150. + silt[k] as f64 * 94. + (noise >> 16 & 255) as f64 * 0.169);
        relief[k] = ((noise >> 24) as f64 * 0.00152) as f32;
    }
    let grains = if compact { 8900 } else { 17000 };
    let mask = n - 1;
    for j in 0..grains + 500 {
        let x = rng.next() * n as f64;
        let y = rng.next() * n as f64;
        let bar = silt[y as usize * n + x as usize] as f64;
        if rng.next() > 0.65 + bar * 1.88 {
            continue;
        }
        let r = if j < grains {
            0.73 + (if compact { 1.93 } else { 3.96 }) * pow(rng.next(), 3.)
        } else {
            (4.38 + 13. * pow(rng.next(), 2.47)) * (n as f64 / 512.)
        };
        let narrow = 0.48 + rng.next() * 0.49;
        let angle = TAU * rng.next();
        let (c, s) = (cos(angle), sin(angle));
        let a = (rng.next() - 0.5) * 0.55;
        let b = (rng.next() - 0.5) * 0.54;
        let rise = r * (0.27 + rng.next() * 0.36);
        let radius = (r * 1.28 + 0.5).ceil() as i32;
        let scale = 1. / r;
        let ecc = scale / narrow;
        let value = 55. + rng.next() * 130. + bar * 63.;
        let heat = 36. + 194. * rng.next();
        for v in -radius..=radius {
            let yy = y as i32 + v;
            let dy = yy as f64 + 0.5 - y;
            for u in -radius..=radius {
                let xx = x as i32 + u;
                let dx = xx as f64 + 0.5 - x;
                let i = (dx * c + dy * s) * scale;
                let l = (dy * c - dx * s) * ecc;
                let (u2, v2) = (i * i, l * l);
                if u2 + v2 > 2.34 {
                    continue;
                }
                let d = u2 * (1. + a * l + 0.068 * u2) + v2 * (1. + b * i + 0.068 * v2);
                if d >= 1.63 {
                    continue;
                }
                let k = (yy as usize & mask) * n + (xx as usize & mask);
                if d >= 1. {
                    if (relief[k] as f64) < rise * 0.6 {
                        out[k * 4] = byte(out[k * 4] as f64 * (0.685 + (d - 1.) * 0.5))
                    }
                    continue;
                }
                let h = rise * (1. - d).sqrt();
                if h < relief[k] as f64 {
                    continue;
                }
                out[k * 4] = byte(
                    value * (1.035 - 0.28 * d * d)
                        + 19. * (rng.next() - 0.5)
                        + 14. * silt[k] as f64,
                );
                out[k * 4 + 1] = byte(heat);
                relief[k] = h as f32;
            }
        }
    }
    for y in 0..n {
        for x in 0..n {
            let k = y * n + x;
            let u = relief[y * n + ((x + n - 1) & mask)] as f64
                - relief[y * n + ((x + 1) & mask)] as f64;
            let v = relief[((y + n - 1) & mask) * n + x] as f64
                - relief[((y + 1) & mask) * n + x] as f64;
            let gain = 127.5 / (4. + u * u + v * v).sqrt();
            out[k * 4 + 2] = byte(127.5 + gain * u);
            out[k * 4 + 3] = byte(127.5 + gain * v);
        }
    }
}

thread_local! {static MAPS:RefCell<Vec<u8>>=const{RefCell::new(Vec::new())};}
#[no_mangle]
pub extern "C" fn lake_maps(compact: bool) -> *const u8 {
    MAPS.with_borrow_mut(|maps| {
        let side = if compact { 256 } else { 512 };
        maps.resize(4 * N * N + 4 * side * side, 0);
        let (waves, rest) = maps.split_at_mut(2 * N * N);
        let (light, bed) = rest.split_at_mut(2 * N * N);
        slopes(waves);
        focus(waves, light);
        gravel(compact, bed);
        maps.as_ptr()
    })
}
#[no_mangle]
pub extern "C" fn lake_release() {
    MAPS.with_borrow_mut(|maps| *maps = Vec::new());
}
