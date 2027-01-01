// Stable front-to-back and transparent back-to-front draw orders. Send
// a frame's numeric sort keys only. Meshes and materials remain in JS.
use std::cell::RefCell;

#[derive(Default)]
struct Draw {
    keys: Vec<[f64; 2]>,
    ids: Vec<u32>,
}
thread_local! {static DRAW:RefCell<Draw>=RefCell::default();}

#[no_mangle]
pub extern "C" fn draw_keys(n: usize) -> *mut [f64; 2] {
    DRAW.with_borrow_mut(|d| {
        d.keys.resize(n, [0.; 2]);
        d.ids.resize(n, 0);
        d.keys.as_mut_ptr()
    })
}
#[no_mangle]
pub extern "C" fn draw_sort(n: usize, reverse: bool) -> *const u32 {
    DRAW.with_borrow_mut(|d| {
        let keys = &d.keys;
        let ids = &mut d.ids[..n];
        for (id, v) in ids.iter_mut().enumerate() {
            *v = id as u32;
        }
        // Stable ordering for identical geometry or overlapping decals.
        // Both signs of zero compare equal in JS. Reject NaNs in the bridge.
        ids.sort_unstable_by(|a, b| {
            let left = keys[*a as usize];
            let right = keys[*b as usize];
            left[0]
                .partial_cmp(&right[0])
                .unwrap()
                .then_with(|| {
                    let z = left[1].partial_cmp(&right[1]).unwrap();
                    if reverse {
                        z.reverse()
                    } else {
                        z
                    }
                })
                .then(a.cmp(b))
        });
        ids.as_ptr()
    })
}
