// Dense building data is page-local except for three look-ahead vertices.
// No JavaScript object or worker-owned survey crosses this boundary.
use std::cell::RefCell;

#[derive(Default)]
struct Block {
    values: Vec<f32>,
    packed: Vec<i16>,
    openings: Vec<u32>,
    anchors: Vec<u32>,
}
thread_local! {static BLOCK:RefCell<Block> = RefCell::default();}

#[no_mangle]
pub extern "C" fn block_input(n: usize) -> *mut f32 {
    BLOCK.with_borrow_mut(|b| {
        if b.values.len() < n {
            b.values.resize(n, 0.);
        }
        b.values.as_mut_ptr()
    })
}

#[no_mangle]
pub extern "C" fn block_normals(n: usize) -> *const i16 {
    BLOCK.with_borrow_mut(|b| {
        if b.packed.len() < n {
            b.packed.resize(n, 0);
        }
        for (out, &src) in b.packed[..n].iter_mut().zip(&b.values) {
            *out = ((src as f64).clamp(-1., 1.) * 32767. + 0.5).floor() as i16;
        }
        b.packed.as_ptr()
    })
}

#[no_mangle]
pub extern "C" fn block_windows(n: usize, start: usize, room_stride: f64) -> usize {
    BLOCK.with_borrow_mut(|b| {
        let (positions, rest) = b.values.split_at(3 * n);
        let (uv, tile) = rest.split_at(2 * n);
        b.openings.clear();
        b.openings.resize(n, 0);
        b.anchors.clear();
        let mut i = start;
        while i + 3 < n {
            let k = i;
            i += 1;
            let tag = tile[k] as f64;
            let id = (tag + 0.5).floor() as i32;
            let recessed = id >= 100 && tag - id as f64 == 0.25;
            if !recessed && !matches!(id, -1 | -13 | -14 | -26) {
                continue;
            }
            if tile[k + 3] != tile[k] {
                continue;
            }
            let st = &uv[2 * k..];
            let u = st[0] as f64;
            if !recessed
                && tag == id as f64
                && (u > 0.
                    || u % room_stride != 0.
                    || st[1] != 0.
                    || st[3] != 0.
                    || st[6] != st[0]
                    || st[7] == 0.)
            {
                continue;
            }
            let p = |j: usize| positions[3 * k + j] as f64;
            let h = p(10) - p(1);
            if h <= 0.061 || (p(4) - p(1)).abs() > 0.001 || (p(7) - p(10)).abs() > 0.001 {
                continue;
            }
            let coord = |a, b| (((p(a) + p(b)) * 1.5 + 0.5).floor() as i32) as u32;
            let key = coord(0, 3).wrapping_mul(1733179)
                ^ coord(2, 5).wrapping_mul(2803399)
                ^ coord(1, 10).wrapping_mul(1050139);
            let key = (key ^ (key >> 13)).wrapping_mul(0x045d9f3b);
            let seed = (key ^ (key >> 16)) & 255;
            let height = (32. * h + 0.5).floor().min(255.) as u32;
            let flags = (seed << 16) | (height << 24);
            b.openings[k..k + 4].copy_from_slice(&[
                flags,
                flags | 255,
                flags | 65535,
                flags | 65280,
            ]);
            let style = -u / room_stride;
            let store = !recessed && (style == 1. || style >= 11. || tag != id as f64);
            let blinds = recessed || id == -13;
            b.anchors
                .push((k as u32) << 10 | (seed << 2) | (store as u32) << 1 | blinds as u32);
            i += 3;
        }
        b.anchors.len()
    })
}
#[no_mangle]
pub extern "C" fn block_anchors() -> *const u32 {
    BLOCK.with_borrow(|b| b.anchors.as_ptr())
}
#[no_mangle]
pub extern "C" fn block_openings() -> *const u32 {
    BLOCK.with_borrow(|b| b.openings.as_ptr())
}
