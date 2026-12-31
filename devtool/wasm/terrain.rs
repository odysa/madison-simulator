// Regular campus survey grids. The JS bridge retains the original sampler
// for the special lake, summit and eastern extension grades.
use std::cell::RefCell;

#[derive(Default)]
struct Terrain {
    height: Vec<i16>,
    bounds: [i32; 4],
    stride: usize,
    position: Vec<f32>,
    normal: Vec<f32>,
    uv: Vec<f32>,
    index: Vec<u16>,
    clip: bool,
}

thread_local! { static GROUND: RefCell<Terrain> = RefCell::default(); }

#[no_mangle]
pub extern "C" fn terrain_grid(w: i32, n: i32, e: i32, s: i32) -> *mut i16 {
    GROUND.with_borrow_mut(|g| {
        g.bounds = [w, n, e, s];
        g.stride = ((e - w) / 2 + 1) as usize;
        g.height.resize(g.stride * ((s - n) / 2 + 1) as usize, 0);
        g.height.as_mut_ptr()
    })
}

impl Terrain {
    #[inline(always)]
    fn sample(&self, x: f64, z: f64) -> f64 {
        let [a, b, c, d] = self.bounds;
        let u = (x.clamp(a as f64, c as f64 - 0.01) - a as f64) * 0.5;
        let v = (z.clamp(b as f64, d as f64 - 0.01) - b as f64) * 0.5;
        let (i, j) = (u as usize, v as usize);
        let (f, g) = (u - i as f64, v - j as f64);
        let n = j * self.stride + i;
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
    fn vertex(&mut self, x: f64, z: f64, step: f64, i: usize, j: usize, scale: f64) -> bool {
        let (dx, dz) = (i as f64 * step, j as f64 * step);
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
                let p = self.vertex(x, z, step as f64, i, j, scale);
                above |= p;
                if i == 0 || j == 0 {
                    continue;
                }
                let k = j * m + i;
                if p || [k - m - 1, k - m, k - 1]
                    .iter()
                    .any(|&t| self.position[3 * t + 1] > 0.)
                {
                    let (k, m) = (k as u16, m as u16);
                    self.index
                        .extend_from_slice(&[k - m - 1, k - 1, k - m, k - 1, k, k - m]);
                }
            }
        }
        if !above {
            return 0;
        }
        // Reuse perimeter normals and UVs. Recompute the unrounded height
        // before subtracting the skirt drop to match JS Float32 conversion.
        let drop = 7f64.min(step as f64 * 0.65);
        for edge in 0..4 {
            let mut prev = 0;
            for t in 0..=n {
                let (i, j) = match edge {
                    0 => (t, 0),
                    1 => (n, t),
                    2 => (t, n),
                    _ => (0, t),
                };
                let a = j * m + i;
                let b = (self.position.len() / 3) as u16;
                let (u, v) = (x + (i * step) as f64, z + (j * step) as f64);
                let h = self.sample(u, v);
                let y = if h > 0.002 {
                    (h - drop).max(0.002)
                } else {
                    h - drop
                };
                self.clip |= y <= 0.0015;
                self.position
                    .extend_from_slice(&[u as f32, y as f32, v as f32]);
                self.normal.extend_from_within(3 * a..3 * a + 3);
                self.uv.extend_from_within(2 * a..2 * a + 2);
                if t > 0 {
                    self.index
                        .extend_from_slice(&[prev, b - 1, a as u16, a as u16, b - 1, b]);
                }
                prev = a as u16;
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
