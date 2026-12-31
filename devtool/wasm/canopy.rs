// Exact equivalents of Vector3.distanceToSquared and Frustum.intersectsSphere.
// The tree's fixed conservative bounds arrive in source order, grouped by
// template. Per-family end offsets precede the packed visible indices.
use std::cell::RefCell;

#[derive(Default)]
struct Scratch {
    planes: [[f64; 4]; 6],
    tips: Vec<f64>,
    visible: Vec<u32>,
}
thread_local! { static CANOPY: RefCell<Scratch> = RefCell::default(); }

#[no_mangle]
pub extern "C" fn canopy_planes() -> *mut [f64; 4] {
    CANOPY.with_borrow_mut(|s| s.planes.as_mut_ptr())
}

#[no_mangle]
pub extern "C" fn canopy_input(n: usize) -> *mut f64 {
    CANOPY.with_borrow_mut(|s| {
        if n > s.tips.len() {
            s.tips.resize(n, 0.);
            s.visible.resize(15 + n / 7, 0);
        }
        s.tips.as_mut_ptr()
    })
}

#[inline(always)]
fn dist2(eye: [f64; 3], x: f64, y: f64, z: f64) -> f64 {
    let dx = eye[0] - x;
    let dy = eye[1] - y;
    let dz = eye[2] - z;
    dx * dx + dy * dy + dz * dz
}

#[inline(always)]
fn inside(planes: &[[f64; 4]; 6], eye: [f64; 3], x: f64, y: f64, z: f64, bound: f64) -> bool {
    let neg = -(bound + 0.111 * dist2(eye, x, y, z).sqrt());
    for p in planes {
        if p[0] * x + p[1] * y + p[2] * z + p[3] < neg {
            return false;
        }
    }
    true
}

#[no_mangle]
pub extern "C" fn canopy_select(
    n: usize, x: f64, y: f64, z: f64, mirror: bool,
    range: f64, paired: f64, short: f64, gap: f64,
) -> *const u32 {
    CANOPY.with_borrow_mut(|s| {
        let eye = [x, y, z];
        let mut cursor = n;
        let mut count = 0;
        for v in 0..n {
            let end = s.tips[v] as usize;
            let r = match v {
                0..=2 => range,
                6..=8 | 12.. => short,
                _ => paired,
            };
            if gap <= r + 0.001 {
                for (id, t) in s.tips[cursor..end].chunks_exact(7).enumerate() {
                    if dist2(eye, t[0], t[1], t[2]) > r * r {
                        continue;
                    }
                    if inside(&s.planes, eye, t[3], t[4], t[5], t[6])
                        || mirror && inside(&s.planes, eye, t[3], -t[4], t[5], t[6])
                    {
                        s.visible[n + count] = id as u32;
                        count += 1;
                    }
                }
            }
            cursor = end;
            s.visible[v] = count as u32;
        }
        s.visible.as_ptr()
    })
}
