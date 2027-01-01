// One position/material upload per block. All 26 m partitions reference
// this stream, but have independent triangle orders and shadow indices.
use std::cell::RefCell;

#[derive(Default)]
struct Shadows {
    attributes: Vec<f32>,
    ids: Vec<u32>,
    order: Vec<u32>,
    keep: Vec<u32>,
}
thread_local! {static SHADOW:RefCell<Shadows> = RefCell::default();}

#[no_mangle]
pub extern "C" fn shadow_vertices(count: usize) -> *mut f32 {
    SHADOW.with_borrow_mut(|s| {
        s.attributes.resize(count * 4, 0.);
        s.attributes.as_mut_ptr()
    })
}
#[no_mangle]
pub extern "C" fn shadow_indices(count: usize) -> *mut u32 {
    SHADOW.with_borrow_mut(|s| {
        s.ids.resize(count, 0);
        s.ids.as_mut_ptr()
    })
}

fn edge(p: &[f32], i: u32, j: u32) -> [f64; 3] {
    std::array::from_fn(|k| p[3 * j as usize + k] as f64 - p[3 * i as usize + k] as f64)
}
fn visible(p: &[f32], tri: &[u32]) -> bool {
    let [x, y, z] = edge(p, tri[0], tri[1]);
    let [u, v, w] = edge(p, tri[0], tri[2]);
    let sq = |x: f64| x * x;
    let longest = (x * x + y * y + z * z)
        .max(u * u + v * v + w * w)
        .max(sq(x - u) + sq(y - v) + sq(z - w));
    longest >= 1.44
        || sq(y * w - z * v) + sq(z * u - x * w) + sq(x * v - y * u) >= sq(0.042) * longest
}

#[no_mangle]
pub extern "C" fn shadow_filter(letters: f32, patina: f32, proxy: bool) -> usize {
    SHADOW.with_borrow_mut(|s| {
        let n = s.attributes.len() / 4;
        let (p, t) = s.attributes.split_at(3 * n);
        let ids = &s.ids;
        s.keep.clear();
        s.order.clear();
        let mut moved = false;
        let mut casters = ids.len();
        for (i, tri) in ids.chunks_exact(3).enumerate() {
            let tile = t[tri[0] as usize];
            if tile == letters {
                if !moved {
                    s.order.extend_from_slice(&ids[..3 * i]);
                    moved = true;
                }
                casters -= 3;
                continue;
            }
            if moved {
                s.order.extend_from_slice(tri);
            }
            if proxy && (tile == patina || visible(p, tri)) {
                s.keep.extend_from_slice(tri);
            }
        }
        if moved {
            for tri in ids.chunks_exact(3) {
                if t[tri[0] as usize] == letters {
                    s.order.extend_from_slice(tri);
                }
            }
        }
        casters
    })
}
#[no_mangle]
pub extern "C" fn shadow_order() -> *const u32 {
    SHADOW.with_borrow(|s| s.order.as_ptr())
}
#[no_mangle]
pub extern "C" fn shadow_keep() -> *const u32 {
    SHADOW.with_borrow(|s| s.keep.as_ptr())
}
#[no_mangle]
pub extern "C" fn shadow_count() -> usize {
    SHADOW.with_borrow(|s| s.keep.len())
}
