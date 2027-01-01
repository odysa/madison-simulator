// Expand the middle-distance stand after JS has run the seeded growth
// rules. Keep botany.js and twig-conifer.js arithmetic in f64 until upload.
use std::cell::RefCell;

#[link(wasm_import_module = "math")]
unsafe extern "C" {
    safe fn cos(x: f64) -> f64;
    safe fn sin(x: f64) -> f64;
}
#[link(wasm_import_module = "vectors")]
unsafe extern "C" {
    safe fn len3(x: f64, y: f64, z: f64) -> f64;
}

type V = [f64; 3];
fn add(a: V, b: V, f: f64) -> V {
    std::array::from_fn(|i| a[i] + b[i] * f)
}
fn scale(a: V, f: f64) -> V {
    a.map(|v| v * f)
}
fn dot(a: V, b: V) -> f64 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}
fn cross(a: V, b: V) -> V {
    [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    ]
}
fn unit(a: V) -> V {
    let len = dot(a, a).sqrt();
    if len == 0. {
        a
    } else {
        scale(a, 1. / len)
    }
}
// The pine code uses mesh.unit, with a different normalization order.
fn pine_unit(a: V) -> V {
    let len = len3(a[0], a[1], a[2]);
    if len == 0. {
        a
    } else {
        a.map(|x| x / len)
    }
}

#[derive(Default)]
struct Mesh {
    pos: Vec<[f32; 3]>,
    normal: Vec<[i16; 3]>,
    tint: Vec<[f32; 3]>,
    uv: Vec<[f32; 2]>,
    layer: Vec<f32>,
    index: Vec<u32>,
}
impl Mesh {
    fn reset(&mut self, n: usize, faces: usize) {
        macro_rules! reset {
            ($a:ident,$n:expr) => {{
                self.$a.clear();
                self.$a.reserve_exact($n)
            }};
        }
        reset!(pos, n);
        reset!(normal, n);
        reset!(tint, n);
        reset!(uv, n);
        reset!(layer, n);
        reset!(index, faces * 12);
    }
    fn vertex(&mut self, p: V, n: V, col: V, uv: [f32; 2], layer: f64) {
        self.pos.push(p.map(|x| x as f32));
        self.normal.push(n.map(|x| {
            let v = x.clamp(-1., 1.) * 32767.;
            let i = v.floor();
            (i + f64::from(v - i >= 0.5)) as i16
        }));
        self.tint.push(col.map(|x| x as f32));
        self.uv.push(uv);
        self.layer.push(layer as f32);
    }
    // Three computes the box centre and the farthest *uploaded* vertex.
    // Keep the same subtraction order after reducing positions to f32.
    fn sphere(&self) -> [f64; 4] {
        let mut low = [f32::INFINITY; 3];
        let mut high = [f32::NEG_INFINITY; 3];
        for p in &self.pos {
            for k in 0..3 {
                if p[k] < low[k] {
                    low[k] = p[k];
                }
                if p[k] > high[k] {
                    high[k] = p[k];
                }
            }
        }
        let center: V = std::array::from_fn(|k| (low[k] as f64 + high[k] as f64) * 0.5);
        let mut radius = 0.0f64;
        for p in &self.pos {
            let d = add(center, p.map(f64::from), -1.);
            radius = radius.max(dot(d, d))
        }
        [center[0], center[1], center[2], radius.sqrt()]
    }
    fn faces(&mut self, ids: [u32; 12]) {
        let base = self.pos.len() as u32;
        self.index.extend(ids.map(|i| base + i))
    }
    // One folded pair of quads. Vines keep all eight corners. Leaves
    // share the centre rib and use the projected margins from shoot.js.
    fn broadleaf(&mut self, d: &[f64; 20], slope: f64) {
        let &[tex, x, y, z, dx, dy, dz, width, tilt, r, g, b, nx, ny, nz, fold, ..] = d;
        let start = [x, y, z];
        let axis = [dx, dy, dz];
        let color = [r, g, b];
        let n = [nx, ny, nz];
        let u = unit(axis);
        let l = unit(cross(
            u,
            if u[1].abs() > 0.96 {
                [1., 0., 0.]
            } else {
                [0., 1., 0.]
            },
        ));
        let v = add(scale(l, cos(tilt)), cross(u, l), sin(tilt));
        let f = cross(v, u);
        let half = scale(v, width * 0.5);
        let t = add(start, axis, 1.);
        let back = add(start, f, -fold * width);
        let tip = add(t, f, -fold * width);
        let mut lo = add(back, half, -1.);
        let mut hi = add(back, half, 1.);
        let mut a = add(tip, half, -1.);
        let mut end = add(tip, half, 1.);
        if !(60.5..=69.5).contains(&tex) {
            let left = unit(add(n, v, -0.25));
            let right = unit(add(n, v, 0.25));
            self.faces([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
            for (p, n, uv) in [
                (lo, left, [0., 0.]),
                (start, left, [0.5, 0.]),
                (t, left, [0.5, 1.]),
                (a, left, [0., 1.]),
                (start, right, [0.5, 0.]),
                (hi, right, [1., 0.]),
                (end, right, [1., 1.]),
                (t, right, [0.5, 1.]),
            ] {
                self.vertex(p, n, color, uv, tex)
            }
            return;
        }
        let twist = v[1] * 0.123 + u[0] * 0.097;
        for i in 0..3 {
            let curl = f[i] * width * twist + axis[i] * twist * 0.46;
            a[i] += half[i] * 0.15 + curl;
            end[i] -= half[i] * 0.15 + curl;
        }
        a[1] -= width * 0.043;
        end[1] -= width * 0.043;
        // Fit only after rounding the original world coordinates in double
        // precision, as the JS stand does before publishing a Float32 array.
        let dir = add(t, start, -1.);
        let span = scale(add(hi, lo, -1.), 0.5);
        let len = dot(dir, dir);
        let inv = if len == 0. { 1. } else { 1. / len };
        let bend = scale(cross(span, dir), slope * inv.sqrt());
        let left = 0.38 * inv * dot(add(a, t, -1.), dir);
        let right = 0.38 * inv * dot(add(end, t, -1.), dir);
        for i in 0..3 {
            let l = -span[i] - bend[i];
            let r = span[i] - bend[i];
            lo[i] = start[i] + l;
            hi[i] = start[i] + r;
            a[i] = t[i] + 0.963 * l + left * dir[i];
            end[i] = t[i] + 0.963 * r + right * dir[i];
        }
        let l0 = unit(add(n, v, -0.522));
        let r0 = unit(add(n, v, 0.522));
        self.faces([0, 1, 2, 0, 2, 3, 1, 4, 5, 1, 5, 2]);
        for (p, n, uv) in [
            (lo, l0, [0., 0.]),
            (start, n, [0.5, 0.]),
            (t, unit(add(n, u, 0.491)), [0.5, 1.]),
            (a, unit(add(l0, u, 0.324)), [0., 1.]),
            (hi, r0, [1., 0.]),
            (end, unit(add(r0, u, 0.324)), [1., 1.]),
        ] {
            self.vertex(p, n, color, uv, tex + 0.03125)
        }
    }
    fn pine(&mut self, d: &[f64; 20]) {
        let &[_, x, y, z, ux, uy, uz, vx, vy, vz, fx, fy, fz, len, width, roll, r, g, b, droop] = d;
        let (root, u, v, f) = ([x, y, z], [ux, uy, uz], [vx, vy, vz], [fx, fy, fz]);
        let end = add(add(root, u, len), f, -len * droop * 0.32);
        let n = pine_unit(add(u, [0., 1., 0.], 0.642));
        let inner = scale([r, g, b], 0.82);
        let outer = scale([r, g, b], 1.07);
        let split = 0.41016;
        self.faces([2, 0, 1, 2, 1, 3, 0, 4, 5, 0, 5, 1]);
        self.vertex(root, n, inner, [split as f32, 0.], 35.);
        self.vertex(
            end,
            pine_unit(add(n, u, 0.473)),
            outer,
            [split as f32, 1.],
            35.,
        );
        for (side, s, uv) in [(-1., split, 0.), (1., 1. - split, 1.)] {
            let start = add(add(root, v, side * s * width), f, -s * width * 0.198);
            let tip = add(
                add(end, v, side * s * width * 0.88),
                f,
                -s * width * (0.282 + roll * 0.124 + droop * 0.35),
            );
            let normal = pine_unit(add(n, v, side * 0.72));
            self.vertex(start, normal, inner, [uv, 0.], 35.);
            self.vertex(tip, pine_unit(add(normal, u, 0.31)), outer, [uv, 1.], 35.);
        }
    }
}

#[derive(Default)]
struct Stand {
    commands: Vec<[f64; 20]>,
    mesh: Mesh,
    sphere: [f64; 4],
    layout: [usize; 8],
}
thread_local! {static STAND:RefCell<Stand>=RefCell::default();}
#[no_mangle]
pub extern "C" fn spray_input(count: usize) -> *mut f64 {
    STAND.with_borrow_mut(|s| {
        s.commands.resize(count, [0.; 20]);
        s.commands.as_mut_ptr().cast()
    })
}
#[no_mangle]
pub extern "C" fn spray_mesh(slope: f64) -> *const usize {
    STAND.with_borrow_mut(|s| {
        let m = &mut s.mesh;
        let count = s
            .commands
            .iter()
            .map(|d| {
                if d[0] == 35. || (60.5..=69.5).contains(&d[0]) {
                    6
                } else {
                    8
                }
            })
            .sum();
        m.reset(count, s.commands.len());
        for d in &s.commands {
            if d[0] == 35. {
                m.pine(d)
            } else {
                m.broadleaf(d, slope)
            }
        }
        s.sphere = m.sphere();
        s.layout = [
            count,
            m.pos.as_ptr() as usize,
            m.normal.as_ptr() as usize,
            m.uv.as_ptr() as usize,
            m.tint.as_ptr() as usize,
            m.layer.as_ptr() as usize,
            m.index.as_ptr() as usize,
            s.sphere.as_ptr() as usize,
        ];
        s.layout.as_ptr()
    })
}
