// One copy of each static footprint and paved area, including courtyard
// holes. Keep live furniture, heights and pier rules on the world object.
use std::cell::RefCell;

thread_local! {static SHAPES:RefCell<Vec<f64>>=RefCell::default();}

#[no_mangle]
pub extern "C" fn footprint_input(n: usize) -> *mut f64 {
    SHAPES.with_borrow_mut(|data| {
        data.resize(n, 0.);
        data.as_mut_ptr()
    })
}

pub(crate) fn contains(p: &[f64], x: f64, z: f64) -> bool {
    let mut inside = false;
    if p.is_empty() {
        return false;
    }
    let mut j = p.len() - 2;
    for i in (0..p.len()).step_by(2) {
        if (p[i + 1] > z) != (p[j + 1] > z)
            && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]
        {
            inside = !inside
        }
        j = i
    }
    inside
}

// The same Euclidean distance and strict boundary as Campus.collide.
// Include the implicit edge from the final point to the first one.
fn near_edge(p: &[f64], x: f64, z: f64, r: f64) -> bool {
    if p.is_empty() {
        return false;
    }
    let mut j = p.len() - 2;
    for i in (0..p.len()).step_by(2) {
        let (a, b) = (p[j], p[j + 1]);
        let (dx, dz) = (p[i] - a, p[i + 1] - b);
        j = i;
        let len = dx * dx + dz * dz;
        let f = if len == 0. {
            0.
        } else {
            (((x - a) * dx + (z - b) * dz) / len).clamp(0., 1.)
        };
        let (sx, sz) = (x - (a + f * dx), z - (b + f * dz));
        if (sx * sx + sz * sz).sqrt() < r {
            return true;
        }
    }
    false
}

#[no_mangle]
pub extern "C" fn footprint_hit(offset: usize, x: f64, z: f64, radius: f64) -> bool {
    SHAPES.with_borrow(|data| {
        let d = &data[offset..];
        let pad = radius.max(0.) + 1e-6;
        if x < d[0] - pad || z < d[1] - pad || x > d[2] + pad || z > d[3] + pad {
            return false;
        }
        let mut rings = &d[5..];
        let mut inside = false;
        for i in 0..d[4] as usize {
            let (p, rest) = rings[1..].split_at(rings[0] as usize);
            rings = rest;
            if i == 0 {
                inside = contains(p, x, z);
            } else if inside && contains(p, x, z) {
                inside = false;
            }
            if radius > 0. && near_edge(p, x, z, radius) {
                return true;
            }
            if !inside && radius <= 0. {
                return false;
            }
        }
        inside
    })
}
