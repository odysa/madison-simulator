// Each survey record is x,z followed by the nine exact words from
// treeline.js. Keep packed tints and crown silhouettes as raw bits.
use std::cell::RefCell;

#[derive(Default)]
struct Forest {
    rows: Vec<[u32; 11]>,
    vertices: Vec<u32>,
    sphere: [f64; 4],
}
thread_local! {static FOREST:RefCell<Forest>=RefCell::default();}

#[no_mangle]
pub extern "C" fn forest_buffer(count: usize) -> *mut u32 {
    FOREST.with_borrow_mut(|f| {
        f.rows.resize(count, [0; 11]);
        f.rows.as_mut_ptr().cast()
    })
}

#[no_mangle]
pub extern "C" fn forest_pack(first: usize) -> *const u32 {
    FOREST.with_borrow_mut(|f| {
        let n = f.rows.len() - first;
        let mut lo = [f64::INFINITY; 3];
        let mut hi = [f64::NEG_INFINITY; 3];
        let mut width = 0f64;
        f.vertices.resize(n * 40, 0);
        for (i, &[x, z, base, top, w, index, dx, dz, tint, flanks, span]) in
            f.rows.iter().enumerate()
        {
            let p = [x, base, z].map(|a| f32::from_bits(a) as f64);
            for d in 0..3 {
                lo[d] = lo[d].min(p[d]);
                hi[d] = hi[d].max(p[d]);
            }
            hi[1] = hi[1].max(f32::from_bits(top) as f64);
            lo[1] = lo[1].min(f32::from_bits(top) as f64);
            width = width.max(f32::from_bits(w) as f64);
            if i < first {
                continue;
            }
            for k in 0..4 {
                let j = 4 * (i - first) + k;
                let v = &mut f.vertices;
                v[j * 3..j * 3 + 3].copy_from_slice(&[x, if k < 2 { base } else { top }, z]);
                let b = n * 12 + j * 3;
                v[b..b + 3].copy_from_slice(&[w, index, dx]);
                v[n * 24 + j] = dz;
                v[n * 28 + j] = tint;
                let b = n * 32 + j * 2;
                v[b] = flanks;
                v[b + 1] = span;
            }
        }
        // Three's computeBoundingSphere uses the box center and farthest
        // vertex. Both vertices at each height share the same coordinates.
        for d in 0..3 {
            f.sphere[d] = (lo[d] + hi[d]) * 0.5
        }
        let [x, y, z, _] = f.sphere;
        let mut max2 = 0f64;
        for row in &f.rows {
            let dx = x - f32::from_bits(row[0]) as f64;
            let dz = z - f32::from_bits(row[1]) as f64;
            for h in [row[2], row[3]] {
                let dy = y - f32::from_bits(h) as f64;
                max2 = max2.max(dx * dx + dy * dy + dz * dz);
            }
        }
        f.sphere[3] = max2.sqrt() + width;
        f.vertices.as_ptr()
    })
}

#[no_mangle]
pub extern "C" fn forest_sphere() -> *const f64 {
    FOREST.with_borrow(|f| f.sphere.as_ptr())
}
