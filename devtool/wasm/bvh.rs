// Same threaded, binned SAH tree as src/ray-bvh.js. Preserve the JS order
// of arithmetic, including the explicit Float32 rounding of prefix costs.
// Production also packs triangle records directly into this tree.
#[cfg(production)]
#[path = "select.rs"]
mod select;
use std::cell::RefCell;

const BINS: usize = 10;
const WIDTH: usize = 1024;
type Vector = [f32; 4];
type Record = [f32; 16];

#[inline(always)]
fn lower(a: Vector, b: Vector) -> Vector {
    #[cfg(target_feature = "simd128")]
    {
        use std::arch::wasm32::*;
        // A v128 has exactly the layout of four adjacent f32 values.
        unsafe {
            std::mem::transmute::<v128, Vector>(f32x4_pmin(
                std::mem::transmute::<Vector, v128>(a),
                std::mem::transmute::<Vector, v128>(b),
            ))
        }
    }
    #[cfg(not(target_feature = "simd128"))]
    {
        std::array::from_fn(|i| if b[i] < a[i] { b[i] } else { a[i] })
    }
}

#[inline(always)]
fn upper(a: Vector, b: Vector) -> Vector {
    #[cfg(target_feature = "simd128")]
    {
        use std::arch::wasm32::*;
        unsafe {
            std::mem::transmute::<v128, Vector>(f32x4_pmax(
                std::mem::transmute::<Vector, v128>(a),
                std::mem::transmute::<Vector, v128>(b),
            ))
        }
    }
    #[cfg(not(target_feature = "simd128"))]
    {
        std::array::from_fn(|i| if b[i] > a[i] { b[i] } else { a[i] })
    }
}

#[derive(Clone, Copy)]
struct Bounds {
    lo: Vector,
    hi: Vector,
}
const EMPTY: Bounds = Bounds {
    lo: [f32::INFINITY; 4],
    hi: [f32::NEG_INFINITY; 4],
};

impl Bounds {
    #[inline(always)]
    fn merge(&mut self, other: Self) {
        self.lo = lower(self.lo, other.lo);
        self.hi = upper(self.hi, other.hi);
    }
    #[inline]
    fn area(&self) -> f64 {
        let size = |d: usize| self.hi[d] as f64 - self.lo[d] as f64;
        let (x, y, z) = (size(0), size(1), size(2));
        x * y + x * z + y * z
    }
}

struct Face {
    bounds: Bounds,
    center: Vector,
}

impl Face {
    fn new(row: &Record) -> Self {
        let mut face = Face {
            bounds: EMPTY,
            center: [0.; 4],
        };
        for d in 0..3 {
            let a = row[d] as f64;
            let b = a + row[d + 4] as f64;
            let c = a + row[d + 8] as f64;
            face.bounds.lo[d] = a.min(b).min(c) as f32;
            face.bounds.hi[d] = a.max(b).max(c) as f32;
            face.center[d] = ((a + b + c) / 3.) as f32;
        }
        face
    }
}

#[derive(Default)]
struct Tree {
    input: Vec<Record>,
    faces: Vec<Face>,
    order: Vec<u32>,
    output: Vec<f32>,
    stats: [u32; 4],
}
thread_local! { static BVH: RefCell<Tree> = RefCell::default(); }

fn choose(order: &mut [u32], faces: &[Face], centers: Bounds) -> usize {
    let mut price = f64::INFINITY;
    let mut axis = None;
    let mut threshold = 0.;
    for d in 0..3 {
        let start = centers.lo[d] as f64;
        let run = centers.hi[d] as f64 - start;
        if run < 1e-6 {
            continue;
        }
        let scale = BINS as f64 / run;
        let mut cells = [EMPTY; BINS];
        let mut hits = [0usize; BINS];
        for &id in order.iter() {
            let face = &faces[id as usize];
            let bin = (((face.center[d] as f64 - start) * scale) as usize).min(BINS - 1);
            hits[bin] += 1;
            cells[bin].merge(face.bounds);
        }
        let mut cost = [f32::INFINITY; BINS];
        let mut bounds = EMPTY;
        let mut count = 0;
        for b in 0..BINS - 1 {
            if hits[b] > 0 {
                bounds.merge(cells[b]);
                count += hits[b];
            }
            if count > 0 {
                cost[b] = (count as f64 * bounds.area()) as f32;
            }
        }
        bounds = EMPTY;
        count = 0;
        for b in (1..BINS).rev() {
            if hits[b] > 0 {
                bounds.merge(cells[b]);
                count += hits[b];
            }
            if count > 0 && count < order.len() {
                let score = cost[b - 1] as f64 + count as f64 * bounds.area();
                if score < price {
                    price = score;
                    axis = Some(d);
                    threshold = start + b as f64 / scale;
                }
            }
        }
    }
    let mut mid = 0;
    if let Some(d) = axis {
        for i in 0..order.len() {
            if (faces[order[i] as usize].center[d] as f64) < threshold {
                order.swap(i, mid);
                mid += 1;
            }
        }
    }
    mid
}

impl Tree {
    fn split(&mut self, lo: usize, hi: usize, depth: u32) {
        self.stats[3] = self.stats[3].max(depth);
        let mut bounds = EMPTY;
        let mut centers = EMPTY;
        for &id in &self.order[lo..hi] {
            let face = &self.faces[id as usize];
            bounds.merge(face.bounds);
            centers.merge(Bounds {
                lo: face.center,
                hi: face.center,
            });
        }
        let offset = self.output.len();
        let mut node = [0f32; 8];
        for d in 0..3 {
            node[d] = (bounds.lo[d] as f64 - 0.00073) as f32;
            node[4 + d] = (bounds.hi[d] as f64 + 0.00073) as f32;
        }
        let n = hi - lo;
        if n <= 5 {
            node[7] = (lo * 8 + n) as f32;
            self.stats[2] += 1;
        }
        self.output.extend_from_slice(&node);
        if n > 5 {
            let cut = if depth < 29 {
                choose(&mut self.order[lo..hi], &self.faces, centers)
            } else {
                0
            };
            let mid = lo + if cut == 0 || cut == n { n / 2 } else { cut };
            self.split(lo, mid, depth + 1);
            self.split(mid, hi, depth + 1);
        }
        self.output[offset + 3] = (self.output.len() / 4) as f32;
    }

    fn run(&mut self, extra: usize) {
        let n = self.input.len();
        self.order.clear();
        self.order.extend(0..n as u32);
        self.faces.clear();
        self.faces.extend(self.input.iter().map(Face::new));
        self.output.clear();
        self.stats = [0; 4];
        if n > 0 {
            self.split(0, n, 0);
        }
        let end = self.output.len() / 4;
        let rows = (end + 4 * n).div_ceil(WIDTH).max(1) + extra;
        self.stats[0] = rows as u32;
        self.stats[1] = end as u32;
        self.output.reserve(rows * WIDTH * 4 - self.output.len());
        for &id in &self.order {
            self.output.extend_from_slice(&self.input[id as usize]);
        }
        self.output.resize(rows * WIDTH * 4, 0.);
    }
}

#[no_mangle]
pub extern "C" fn bvh_input(count: usize) -> *mut Record {
    BVH.with_borrow_mut(|b| {
        b.input.resize(count, [0.; 16]);
        b.input.as_mut_ptr()
    })
}

#[no_mangle]
pub extern "C" fn bvh_run(extra_rows: usize) -> *const f32 {
    BVH.with_borrow_mut(|b| {
        b.run(extra_rows);
        b.output.as_ptr()
    })
}
#[no_mangle]
pub extern "C" fn bvh_stats() -> *const u32 {
    BVH.with_borrow(|b| b.stats.as_ptr())
}
