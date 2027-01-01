// Mirrors GroundView.sees. Source positions are f32, all distances and plane
// arithmetic are JS numbers. A reflected point can be inside on its own.
use std::cell::RefCell;

#[derive(Default)]
struct Scratch {
    planes: [[f64; 4]; 6],
    origins: Vec<[f32; 3]>,
    ids: Vec<u32>,
}
thread_local! { static GROUND: RefCell<Scratch> = RefCell::default(); }

#[no_mangle]
pub extern "C" fn ground_planes() -> *mut [f64; 4] {
    GROUND.with_borrow_mut(|s| s.planes.as_mut_ptr())
}

#[no_mangle]
pub extern "C" fn ground_origins(count: usize) -> *mut [f32; 3] {
    GROUND.with_borrow_mut(|s| {
        if count > s.origins.len() {
            s.origins.resize(count, [0.; 3]);
            s.ids.resize(count + 1, 0);
        }
        s.origins.as_mut_ptr()
    })
}

#[no_mangle]
pub extern "C" fn ground_ids() -> *const u32 {
    GROUND.with_borrow(|s| s.ids.as_ptr())
}

// The prefix length followed by source IDs. No sort or remapping:
// the JS patch still owns the dirty ranges and any pending GPU uploads.
#[no_mangle]
pub extern "C" fn ground_select(
    count: usize,
    x: f64,
    y: f64,
    z: f64,
    mirror: bool,
    radius: f64,
    limit: f64,
    turn: f64,
) {
    GROUND.with_borrow_mut(|s| {
        let mut len = 0;
        'point: for (id, p) in s.origins[..count].iter().enumerate() {
            let [a, b, c] = p.map(f64::from);
            let (dx, dy, dz, my) = (x - a, y - b, z - c, y + b);
            let planar = dx * dx + dz * dz;
            let d = planar + dy * dy;
            if !mirror {
                if d > limit {
                    continue;
                }
                let pad = radius + turn * d.sqrt();
                for plane in &s.planes {
                    if a * plane[0] + c * plane[2] + plane[3] + pad + b * plane[1] < 0. {
                        continue 'point;
                    }
                }
                len += 1;
                s.ids[len] = id as u32;
                continue;
            }
            let m = planar + my * my;
            let mut visible = d <= limit;
            let mut echo = m <= limit;
            if !visible && !echo {
                continue;
            }
            let far = if echo && (!visible || m > d) { m } else { d };
            let pad = radius + turn * far.sqrt();
            for plane in &s.planes {
                let gap = a * plane[0] + c * plane[2] + plane[3] + pad;
                let up = b * plane[1];
                visible &= gap + up >= 0.;
                echo &= gap - up >= 0.;
                if !visible && !echo {
                    continue 'point;
                }
            }
            len += 1;
            s.ids[len] = id as u32;
        }
        s.ids[0] = len as u32;
    })
}
