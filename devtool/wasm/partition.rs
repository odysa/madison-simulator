// Stable, two-pass subdivision. Cell order is first encounter, not key order.
// Building batches occupy one 128m block; unusually wide inputs fall back.
use std::cell::RefCell;

#[derive(Default)]
struct Scratch {
    positions: Vec<f32>,
    indices: Vec<u32>,
    groups: Vec<u8>,
    cells: Vec<[f64; 7]>,
    sorted: Vec<u32>,
}
thread_local! { static PARTITION: RefCell<Scratch> = RefCell::default(); }

#[no_mangle]
pub extern "C" fn partition_positions(n: usize) -> *mut f32 {
    PARTITION.with_borrow_mut(|s| {
        s.positions.resize(n, 0.);
        s.positions.as_mut_ptr()
    })
}
#[no_mangle]
pub extern "C" fn partition_indices(n: usize) -> *mut u32 {
    PARTITION.with_borrow_mut(|s| {
        s.indices.resize(n, 0);
        s.indices.as_mut_ptr()
    })
}
#[no_mangle]
pub extern "C" fn partition_cells() -> *const [f64; 7] {
    PARTITION.with_borrow(|s| s.cells.as_ptr())
}
#[no_mangle]
pub extern "C" fn partition_sorted() -> *const u32 {
    PARTITION.with_borrow(|s| s.sorted.as_ptr())
}

#[no_mangle]
pub extern "C" fn partition_split(size: f64) -> usize {
    PARTITION.with_borrow_mut(|s| {
        let p = &s.positions;
        let mut keys = [0.; 64];
        let mut offsets = [0usize; 64];
        s.cells.clear();
        s.groups.resize(s.indices.len() / 3, 0);
        let denominator = 3. * size;
        for (group, face) in s.groups.iter_mut().zip(s.indices.chunks_exact(3)) {
            let a = face[0] as usize * 3;
            let b = face[1] as usize * 3;
            let c = face[2] as usize * 3;
            let coordinate = |i: usize| {
                ((p[a + i] as f64 + p[b + i] as f64 + p[c + i] as f64) / denominator).floor()
            };
            let key = coordinate(0) + 65536. * coordinate(2);
            let mut id = 0;
            while id < s.cells.len() && keys[id] != key {
                id += 1;
            }
            if id == s.cells.len() {
                if id == keys.len() {
                    return 0;
                }
                keys[id] = key;
                let x = p[a] as f64;
                let y = p[a + 1] as f64;
                let z = p[a + 2] as f64;
                s.cells.push([x, y, z, x, y, z, 0.]);
            }
            *group = id as u8;
            offsets[id] += 3;
            let cell = &mut s.cells[id];
            for j in [a, b, c] {
                for dim in 0..3 {
                    let v = p[j + dim] as f64;
                    if v.total_cmp(&cell[dim]).is_lt() {
                        cell[dim] = v;
                    }
                    if v.total_cmp(&cell[dim + 3]).is_gt() {
                        cell[dim + 3] = v;
                    }
                }
            }
        }
        if s.cells.len() < 2 {
            return s.cells.len();
        }
        let mut start = 0;
        for (cell, offset) in s.cells.iter_mut().zip(&mut offsets) {
            let count = *offset;
            *offset = start;
            start += count;
            cell[6] = start as f64;
        }
        s.sorted.resize(s.indices.len(), 0);
        for (&group, face) in s.groups.iter().zip(s.indices.chunks_exact(3)) {
            let at = &mut offsets[group as usize];
            s.sorted[*at..*at + 3].copy_from_slice(face);
            *at += 3;
        }
        s.cells.len()
    })
}
