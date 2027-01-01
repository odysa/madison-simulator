// Batch independent pedestrian swept paths. Lane changes, players and cars
// retain their original ordered JS rules.
use std::cell::RefCell;
thread_local! {static PEOPLE:RefCell<Vec<[f64;5]>>=RefCell::default();}
#[no_mangle]
pub extern "C" fn traffic_buffer(n: usize) -> *mut [f64; 5] {
    PEOPLE.with_borrow_mut(|p| {
        p.resize(n, [0.; 5]);
        p.as_mut_ptr()
    })
}
#[no_mangle]
pub extern "C" fn traffic_gap(
    x: f64,
    z: f64,
    dx: f64,
    dz: f64,
    half: f64,
    width: f64,
    speed: f64,
) -> f64 {
    PEOPLE.with_borrow(|people| {
        let mut closest = f64::INFINITY;
        for &[px, pz, vx, vz, r] in people {
            let (u, w) = (px - x, pz - z);
            let along = u * dx + w * dz;
            if !(-0.15..=half + 42.).contains(&along) {
                continue;
            }
            let across = w * dx - u * dz;
            let margin = width + r;
            let gap = along - half;
            if across.abs() <= margin {
                closest = closest.min(gap - r - 0.91);
                continue;
            }
            let drift = vz * dx - vx * dz;
            if across * drift >= 0. || drift.abs() < 0.16 {
                continue;
            }
            let close = (speed - (vx * dx + vz * dz)).max(2.2);
            let early = (gap / close - 0.66).clamp(0., 2.45);
            let late = ((gap + 2. * half) / close + 0.63).clamp(0., 2.65);
            let a = across + early * drift;
            let b = across + late * drift;
            if a * b <= 0. || a.abs().min(b.abs()) < margin {
                closest = closest.min(gap - r - 1.28)
            }
        }
        closest
    })
}
