// Ordered campus road bins. Keep the exact centerline projection and
// shoulder test from Campus.roadway, returning the first matching road.
// Only one copy of each survey polyline is resident, even for long routes.
use std::cell::RefCell;

#[derive(Default)]
struct Roads {
    points: Vec<f64>,
    entries: Vec<[u32; 2]>,
}
thread_local! {static ROADS:RefCell<Roads>=RefCell::default();}

#[no_mangle]
pub extern "C" fn road_points(words: usize) -> *mut f64 {
    ROADS.with_borrow_mut(|r| {
        r.points.resize(words, 0.);
        r.points.as_mut_ptr()
    })
}
#[no_mangle]
pub extern "C" fn road_entries(n: usize) -> *mut [u32; 2] {
    ROADS.with_borrow_mut(|r| {
        r.entries.resize(n, [0; 2]);
        r.entries.as_mut_ptr()
    })
}

#[no_mangle]
pub extern "C" fn road_at(first: usize, count: usize, x: f64, z: f64) -> i32 {
    ROADS.with_borrow(|r| {
        for (i, &[start, end]) in r.entries[first..first + count].iter().enumerate() {
            if start == end {
                continue;
            }
            let a = &r.points[start as usize..end as usize];
            let radius = a[0];
            for pair in a[1..].windows(4).step_by(2) {
                let (u, v) = (pair[0], pair[1]);
                let (dx, dz) = (pair[2] - u, pair[3] - v);
                let pad = radius + 0.000001;
                if x < u.min(pair[2]) - pad
                    || x > u.max(pair[2]) + pad
                    || z < v.min(pair[3]) - pad
                    || z > v.max(pair[3]) + pad
                {
                    continue;
                }
                let len = dx * dx + dz * dz;
                let f = if len == 0. {
                    0.
                } else {
                    (((x - u) * dx + (z - v) * dz) / len).clamp(0., 1.)
                };
                let (sx, sz) = (x - (u + f * dx), z - (v + f * dz));
                if (sx * sx + sz * sz).sqrt() <= radius {
                    return i as i32;
                }
            }
        }
        -1
    })
}
