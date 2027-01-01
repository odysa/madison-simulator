// A band at a time keeps the temporary field bounded. Accumulate lamps in
// source order, rounding at each Float32Array assignment as lamp-field.js
// does. The browser resolves terrain height only for the non-empty texels.
use std::cell::RefCell;

#[link(wasm_import_module = "math")]
unsafe extern "C" {
    safe fn hypot(x: f64, y: f64) -> f64;
    safe fn pow(x: f64, y: f64) -> f64;
}

#[derive(Default)]
struct Lamps {
    sources: Vec<[f64; 4]>,
    field: Vec<[f32; 3]>,
    pixels: Vec<[u8; 4]>,
    lit: Vec<u32>,
}
thread_local! {static LAMPS:RefCell<Lamps> = RefCell::default();}

#[no_mangle]
pub extern "C" fn lamp_sources(n: usize, size: usize) -> *mut [f64; 4] {
    LAMPS.with_borrow_mut(|s| {
        s.sources.resize(n, [0.; 4]);
        s.field.resize(size, [0.; 3]);
        s.pixels.resize(size, [0; 4]);
        s.lit.clear();
        s.lit.reserve(size);
        s.sources.as_mut_ptr()
    })
}

#[no_mangle]
pub extern "C" fn lamp_band(
    width: usize,
    depth: usize,
    start: usize,
    rows: usize,
    cell: f64,
    reach: f64,
    edge: f64,
    brightest: f64,
) -> usize {
    LAMPS.with_borrow_mut(|s| {
        let size = rows * width;
        let field = &mut s.field[..size];
        field.fill([0.; 3]);
        s.lit.clear();
        for &[u, v, h, power] in &s.sources {
            let range = h * reach;
            let r = range / cell;
            if v + r < start as f64 || v - r > (start + rows - 1) as f64 || u + r < 0. {
                continue;
            }
            let left = (u - r).ceil().max(0.) as usize;
            let right = (u + r).floor().min((width - 1) as f64) as usize;
            let top = (v - r).ceil().max(start as f64) as usize;
            let bottom = (v + r).floor().min((start + rows - 1) as f64) as usize;
            for j in top..=bottom {
                let dz = (v - j as f64) * cell;
                for i in left..=right {
                    let dx = (u - i as f64) * cell;
                    let d = hypot(dx, dz);
                    if d >= range {
                        continue;
                    }
                    let fade = ((1. - d / range) / (1. - edge)).min(1.);
                    let slant = hypot(d, h);
                    let light = power * fade * pow(h / slant, 2.4);
                    let f = &mut field[(j - start) * width + i];
                    f[0] = (f[0] as f64 + light) as f32;
                    f[1] = (f[1] as f64 + light * dx / slant) as f32;
                    f[2] = (f[2] as f64 + light * dz / slant) as f32;
                }
            }
        }
        for (k, &[power, east, south]) in field.iter().enumerate() {
            let row = start + k / width;
            let col = k % width;
            if power == 0. || col == 0 || col == width - 1 || row == 0 || row == depth - 1 {
                s.pixels[k] = [0; 4];
                continue;
            }
            let p = power as f64;
            s.pixels[k] = [
                (127.5 * (1. + east as f64 / p)) as u8,
                (255. * (p / brightest).min(1.).sqrt()) as u8,
                (127.5 * (1. + south as f64 / p)) as u8,
                0,
            ];
            s.lit.push(k as u32);
        }
        s.lit.len()
    })
}

#[no_mangle]
pub extern "C" fn lamp_pixels() -> *const u8 {
    LAMPS.with_borrow(|s| s.pixels.as_ptr().cast())
}
#[no_mangle]
pub extern "C" fn lamp_lit() -> *const u32 {
    LAMPS.with_borrow(|s| s.lit.as_ptr())
}
