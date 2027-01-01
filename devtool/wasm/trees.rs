// The same tree can straddle four cells. Filter before returning to JS,
// keeping the order of the original grid query's insertion-ordered Set.
use std::cell::RefCell;

#[derive(Default)]
struct Trees {
    points: Vec<[f64; 4]>,
    links: Vec<u32>,
    seen: Vec<u32>,
    hits: Vec<u32>,
    epoch: u32,
    layout: [usize; 3],
}
thread_local! { static INDEX: RefCell<Trees> = RefCell::default(); }

#[no_mangle]
pub extern "C" fn trees_index(count: usize, refs: usize) -> *const usize {
    INDEX.with_borrow_mut(|t| {
        t.points.resize(count, [0.; 4]);
        t.links.resize(refs, 0);
        t.seen.resize(count, 0);
        t.hits.clear();
        t.hits.reserve(count);
        t.layout = [
            t.points.as_ptr() as usize,
            t.links.as_ptr() as usize,
            t.hits.as_ptr() as usize,
        ];
        t.layout.as_ptr()
    })
}

#[no_mangle]
pub extern "C" fn trees_begin() {
    INDEX.with_borrow_mut(|t| {
        t.hits.clear();
        t.epoch = t.epoch.wrapping_add(1);
        if t.epoch == 0 {
            t.seen.fill(0);
            t.epoch = 1;
        }
    })
}

// Conservative square bounds. The caller still applies each exact circular,
// asymmetric or site-specific predicate. Round outward at cell boundaries.
#[no_mangle]
pub extern "C" fn trees_cell(
    start: usize,
    len: usize,
    x: f64,
    z: f64,
    pad: f64,
    scale: f64,
    deciduous: bool,
) -> usize {
    INDEX.with_borrow_mut(|t| {
        for &id in &t.links[start..start + len] {
            let i = id as usize;
            if t.seen[i] == t.epoch {
                continue;
            }
            t.seen[i] = t.epoch;
            let [u, v, height, pine] = t.points[i];
            if deciduous && pine != 0. {
                continue;
            }
            let r = pad + height * scale + 1e-7;
            if (x - u).abs() <= r && (z - v).abs() <= r {
                t.hits.push(id)
            }
        }
        t.hits.len()
    })
}
