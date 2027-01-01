// Project one maple spray at a time using just the alpha planes. The
// botanical model and choice of which leaves survive autumn stay in JS.
use std::cell::RefCell;
#[derive(Default)]
struct Shoot {
    masks: Vec<u8>,
    geometry: Vec<f64>,
    pixels: Vec<[u8; 4]>,
    density: Vec<f32>,
}
thread_local! {static SPRAY:RefCell<Shoot>=RefCell::default();}

#[no_mangle]
pub extern "C" fn shoot_masks(bytes: usize) -> *mut u8 {
    SPRAY.with_borrow_mut(|s| {
        s.masks.resize(bytes, 0);
        s.masks.as_mut_ptr()
    })
}
#[no_mangle]
pub extern "C" fn shoot_geometry(wood: usize, leaves: usize) -> *mut f64 {
    SPRAY.with_borrow_mut(|s| {
        s.geometry.resize(wood * 6 + leaves * 11, 0.);
        s.geometry.as_mut_ptr()
    })
}

#[inline]
fn bite(value: f64) -> u8 {
    (255. * value.clamp(0., 1.)).round() as u8
}

#[no_mangle]
pub extern "C" fn shoot_project(side: usize, texels: usize, wood: usize) -> *const [u8; 4] {
    SPRAY.with_borrow_mut(|s| {
        let Shoot {
            masks,
            geometry,
            pixels,
            density,
        } = s;
        pixels.resize(side * side, [0; 4]);
        pixels.fill([128, 128, 137, 0]);
        density.resize(side * side, 0.);
        density.fill(0.);
        let (sticks, blades) = geometry.split_at(wood * 6);
        for part in sticks.chunks_exact(6) {
            let (x, y, dx, dy, w, steps) = (part[0], part[1], part[2], part[3], part[4], part[5]);
            for i in 0..=steps as usize {
                let a = x + dx * i as f64 / steps;
                let b = y + dy * i as f64 / steps;
                let x0 = (a - w).floor() as usize;
                let y0 = (b - w).floor() as usize;
                let x1 = ((a + w).floor() + 1.) as usize;
                let y1 = ((b + w).floor() + 1.) as usize;
                for j in y0..side.min(y1) {
                    for k in x0..side.min(x1) {
                        let xx = k as f64 + 0.5 - a;
                        let yy = j as f64 + 0.5 - b;
                        let coverage = bite(w + 0.39 - (xx * xx + yy * yy).sqrt());
                        let alpha = &mut pixels[j * side + k][3];
                        *alpha = coverage.max(*alpha);
                    }
                }
            }
        }
        for part in blades.chunks_exact(11) {
            let (x, y, dx, dy, sx, sy) = (part[0], part[1], part[2], part[3], part[4], part[5]);
            let (light, nx, ny, tile, kept) =
                (part[6], part[7], part[8], part[9] as usize, part[10] != 0.);
            let det = sx * dy - sy * dx;
            if det.abs() < 0.5 {
                continue;
            }
            let x0 = (x.min(x + dx) - 0.5 * sx.abs()).floor() as usize;
            let x1 = (x.max(x + dx) + 0.5 * sx.abs()).ceil() as usize;
            let y0 = (y.min(y + dy) - 0.5 * sy.abs()).floor() as usize;
            let y1 = (y.max(y + dy) + 0.5 * sy.abs()).ceil() as usize;
            for j in y0..side.min(y1) {
                for i in x0..side.min(x1) {
                    let a = i as f64 + 0.5 - x;
                    let b = j as f64 + 0.5 - y;
                    let u = 0.5 + (a * dy - b * dx) / det;
                    let v = (b * sx - a * sy) / det;
                    if !(0.0..1.0).contains(&u) || !(0.0..1.0).contains(&v) {
                        continue;
                    }
                    let src = (tile * texels + (v * texels as f64) as usize) * texels
                        + (u * texels as f64) as usize;
                    let alpha = masks[src] as f64 / 255.;
                    if alpha < 0.03 {
                        continue;
                    }
                    let n = j * side + i;
                    let pixel = &mut pixels[n];
                    let inv = 1. - alpha;
                    let overlap = 0.343 * (density[n] as f64).min(1.);
                    // Uint8Array truncates each blend before the next blade.
                    pixel[0] = (inv * pixel[0] as f64 + alpha * nx) as u8;
                    pixel[1] = (inv * pixel[1] as f64 + alpha * ny) as u8;
                    pixel[2] = (inv * pixel[2] as f64 + alpha * bite(light - overlap) as f64) as u8;
                    density[n] = (density[n] as f64 + alpha) as f32;
                    if kept {
                        pixel[3] = (255. * alpha + inv * pixel[3] as f64) as u8
                    }
                }
            }
        }
        pixels.as_ptr()
    })
}
#[no_mangle]
pub extern "C" fn shoot_release() {
    SPRAY.with_borrow_mut(|s| *s = Shoot::default())
}
