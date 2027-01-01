// Static building partitions use world-space boxes. Reuse them for every
// eye pose until WorldStream inserts, removes or replaces a block.
use std::cell::RefCell;
#[derive(Default)]
struct View {
    bounds: Vec<[f64; 6]>,
    planes: [[f64; 4]; 6],
    hidden: Vec<u32>,
}
thread_local! {static VIEW: RefCell<View> = RefCell::default();}

#[no_mangle]
pub extern "C" fn district_boxes(n: usize) -> *mut f64 {
    VIEW.with_borrow_mut(|v| {
        v.bounds.resize(n, [0.; 6]);
        v.hidden.resize(n + 1, 0);
        v.bounds.as_mut_ptr().cast()
    })
}
#[no_mangle]
pub extern "C" fn district_planes() -> *mut f64 {
    VIEW.with_borrow_mut(|v| v.planes.as_mut_ptr().cast())
}
#[no_mangle]
pub extern "C" fn district_hidden() -> *const u32 {
    VIEW.with_borrow_mut(|v| {
        let mut count = 0;
        for (i, b) in v.bounds.iter().enumerate() {
            for &[x, y, z, d] in &v.planes {
                // The farthest corner for this plane. Match Three's
                // signed-zero handling, dot product order and strict test.
                if x * b[if x > 0. { 3 } else { 0 }]
                    + y * b[if y > 0. { 4 } else { 1 }]
                    + z * b[if z > 0. { 5 } else { 2 }]
                    + d
                    < 0.
                {
                    count += 1;
                    v.hidden[count] = i as u32;
                    break;
                }
            }
        }
        v.hidden[0] = count as u32;
        v.hidden.as_ptr()
    })
}
