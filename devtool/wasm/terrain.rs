// Regular campus survey grids. The JS bridge retains the original sampler
// for the special lake, summit and eastern extension grades.
use std::cell::RefCell;

#[derive(Default)]
pub(super) struct Terrain {
    height: Vec<i16>,
    bounds: [i32; 4],
    stride: usize,
    offset: [usize; 2],
    position: Vec<f32>,
    normal: Vec<f32>,
    uv: Vec<f32>,
    index: Vec<u16>,
    clip: bool,
}

thread_local! { pub(super) static GROUND: RefCell<Terrain> = RefCell::default(); }

#[no_mangle]
pub extern "C" fn terrain_grid(w: i32, n: i32, e: i32, s: i32) -> *mut i16 {
    GROUND.with_borrow_mut(|g| {
        g.bounds = [w, n, e, s];
        g.offset = [0, 0];
        g.stride = ((e - w) / 2 + 1) as usize;
        g.height.resize(g.stride * ((s - n) / 2 + 1) as usize, 0);
        g.height.as_mut_ptr()
    })
}

// Cropping the backing storage must not change the order of the
// floating-point operations at the survey's eastern and southern limits.
#[no_mangle]
pub extern "C" fn terrain_origin(w: i32, n: i32, e: i32, s: i32) {
    GROUND.with_borrow_mut(|g| {
        g.offset = [
            ((g.bounds[0] - w) / 2) as usize,
            ((g.bounds[1] - n) / 2) as usize,
        ];
        g.bounds = [w, n, e, s];
    })
}

impl Terrain {
    #[inline(always)]
    pub(super) fn sample(&self, x: f64, z: f64) -> f64 {
        let [a, b, c, d] = self.bounds;
        let u = (x.clamp(a as f64, c as f64 - 0.01) - a as f64) * 0.5;
        let v = (z.clamp(b as f64, d as f64 - 0.01) - b as f64) * 0.5;
        let (i, j) = (u as usize, v as usize);
        let (f, g) = (u - i as f64, v - j as f64);
        let n = (j - self.offset[1]) * self.stride + (i - self.offset[0]);
        let y = &self.height[n..=n + self.stride + 1];
        let h = if f + g <= 1. {
            y[0] as f64 * (1. - f - g) + y[1] as f64 * f + y[self.stride] as f64 * g
        } else {
            y[self.stride + 1] as f64 * (f + g - 1.)
                + y[1] as f64 * (1. - g)
                + y[self.stride] as f64 * (1. - f)
        };
        0.01 * h
    }

    #[inline]
    fn vertex(&mut self, x: f64, z: f64, dx: f64, dz: f64, scale: f64) -> bool {
        let (u, v) = (x + dx, z + dz);
        let raw = self.sample(u, v);
        self.clip |= raw <= 0.0015;
        self.position
            .extend_from_slice(&[u as f32, raw as f32, v as f32]);
        let nx = self.sample(u - 1.5, v) - self.sample(u + 1.5, v);
        let nz = self.sample(u, v - 1.5) - self.sample(u, v + 1.5);
        let d = (nx * nx + 9. + nz * nz).sqrt();
        #[cfg(target_feature = "simd128")]
        let (nx, ny) = {
            use std::arch::wasm32::*;
            let xy = f64x2_div(f64x2(nx, 3.), f64x2_splat(d));
            (f64x2_extract_lane::<0>(xy), f64x2_extract_lane::<1>(xy))
        };
        #[cfg(not(target_feature = "simd128"))]
        let (nx, ny) = (nx / d, 3. / d);
        self.normal
            .extend_from_slice(&[nx as f32, ny as f32, (nz / d) as f32]);
        let span = 128. * scale + 4.;
        self.uv.extend_from_slice(&[
            ((dx * scale + 2.) / span) as f32,
            ((dz * scale + 2.) / span) as f32,
        ]);
        raw > 0.
    }

    fn mesh(&mut self, x: f64, z: f64, step: usize, scale: f64) -> usize {
        self.position.clear();
        self.normal.clear();
        self.uv.clear();
        self.index.clear();
        self.clip = x + 128. >= -24. && x <= 144. && z + 128. >= -20. && z <= 40.;
        let n = 128 / step;
        let m = n + 1;
        let mut above = false;
        for j in 0..=n {
            for i in 0..=n {
                above |= self.vertex(x, z, (i * step) as f64, (j * step) as f64, scale);
            }
        }
        if !above {
            return 0;
        }
        // Keep the core in row order. The four boundary fans then append
        // their centres and extra vertices in the same order as stitchTerrain.
        for j in 1..=n {
            for i in 1..=n {
                let k = j * m + i;
                if step > 2 && (i == 1 || j == 1 || i == n || j == n) {
                    let (u, v) = ((i * step) as f64, (j * step) as f64);
                    let d = step as f64;
                    let center = (self.position.len() / 3) as u16;
                    self.vertex(x, z, u - d / 2., v - d / 2., scale);
                    let mut edge = |a: usize,
                                    b: usize,
                                    dx: f64,
                                    dz: f64,
                                    du: f64,
                                    dv: f64,
                                    outer: bool| {
                        let mut prev = a as u16;
                        if outer {
                            for t in (2..step).step_by(2) {
                                let next = (self.position.len() / 3) as u16;
                                self.vertex(x, z, dx + du * t as f64, dz + dv * t as f64, scale);
                                self.index.extend_from_slice(&[center, prev, next]);
                                prev = next;
                            }
                        }
                        self.index.extend_from_slice(&[center, prev, b as u16]);
                    };
                    edge(k - m - 1, k - 1, u - d, v - d, 0., 1., i == 1);
                    edge(k - 1, k, u - d, v, 1., 0., j == n);
                    edge(k, k - m, u, v, 0., -1., i == n);
                    edge(k - m, k - m - 1, u, v - d, -1., 0., j == 1);
                } else if [k - m - 1, k - m, k - 1, k]
                    .iter()
                    .any(|&t| self.position[t * 3 + 1] > 0.)
                {
                    let (k, m) = (k as u16, m as u16);
                    self.index
                        .extend_from_slice(&[k - m - 1, k - 1, k - m, k - 1, k, k - m]);
                }
            }
        }
        self.position.len() / 3
    }
}

#[no_mangle]
pub extern "C" fn terrain_mesh(x: f64, z: f64, step: usize, scale: f64) -> usize {
    assert!(matches!(step, 2 | 4 | 8 | 16));
    GROUND.with_borrow_mut(|g| g.mesh(x, z, step, scale))
}

#[no_mangle]
pub extern "C" fn terrain_positions() -> *const f32 {
    GROUND.with_borrow(|g| g.position.as_ptr())
}
#[no_mangle]
pub extern "C" fn terrain_normals() -> *const f32 {
    GROUND.with_borrow(|g| g.normal.as_ptr())
}
#[no_mangle]
pub extern "C" fn terrain_uvs() -> *const f32 {
    GROUND.with_borrow(|g| g.uv.as_ptr())
}
#[no_mangle]
pub extern "C" fn terrain_indices() -> *const u16 {
    GROUND.with_borrow(|g| g.index.as_ptr())
}
#[no_mangle]
pub extern "C" fn terrain_index_count() -> usize {
    GROUND.with_borrow(|g| g.index.len())
}
#[no_mangle]
pub extern "C" fn terrain_clip() -> bool {
    GROUND.with_borrow(|g| g.clip)
}
