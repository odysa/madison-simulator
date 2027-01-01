// Expand one page of facade commands directly into four Three.js attributes.
// One chunk bounds WASM scratch memory even for the stadium. Material and
// index arrays stay editable by the individual building models.
use std::cell::RefCell;
#[link(wasm_import_module = "vectors")]
unsafe extern "C" {
    safe fn len3(x: f64, y: f64, z: f64) -> f64;
}

const PAGE: usize = 1024;
type Command = [f64; 28];
type Vec3 = [f32; 3];
#[derive(Default)]
struct Panels {
    input: Vec<Command>,
    positions: Vec<Vec3>,
    normals: Vec<Vec3>,
    colors: Vec<Vec3>,
    uv: Vec<[f32; 2]>,
    walls: Vec<[f64; 7]>,
    wall: usize,
    grades: Vec<[f64; 7]>,
    grade: usize,
    offset: usize,
    delta: Vec<[i8; 3]>,
    layout: [usize; 6],
    bounds: crate::bounds::Bounds,
}
thread_local! {static PANELS: RefCell<Panels> = RefCell::default();}

// Targets are appended in vertex order. Carry the active interval over
// page boundaries. Evaluate before position rounding, just like Batch.
#[no_mangle]
pub extern "C" fn panel_walls(count: usize) -> *mut [f64; 7] {
    PANELS.with_borrow_mut(|s| {
        s.walls.resize(count, [0.; 7]);
        s.wall = 0;
        s.grades.clear();
        s.grade = 0;
        s.offset = 0;
        s.bounds = crate::bounds::Bounds::default();
        s.walls.as_mut_ptr()
    })
}

#[no_mangle]
pub extern "C" fn panel_grades(count: usize) -> *mut [f64; 7] {
    PANELS.with_borrow_mut(|s| {
        s.grades.resize(count, [0.; 7]);
        s.grades.as_mut_ptr()
    })
}

fn byte(v: f64) -> i8 {
    let lo = v.floor();
    (lo + if v - lo >= 0.5 { 1. } else { 0. }) as i8
}

#[no_mangle]
pub extern "C" fn panel_input() -> *mut Command {
    PANELS.with_borrow_mut(|s| {
        if s.input.is_empty() {
            s.input.resize(PAGE, [0.; 28]);
            s.positions.resize(PAGE * 4, [0.; 3]);
            s.normals.resize(PAGE * 4, [0.; 3]);
            s.colors.resize(PAGE * 4, [0.; 3]);
            s.uv.resize(PAGE * 4, [0.; 2]);
            s.delta.resize(PAGE * 4, [0; 3]);
        }
        s.input.as_mut_ptr()
    })
}

// mesh.js faceNormal uses the first, second and fourth corners. Keep
// Math.hypot rounding and double precision right through the rotation.
fn face(c: &Command) -> [f64; 3] {
    let dx = c[19] - c[16];
    let dy = c[20] - c[17];
    let dz = c[21] - c[18];
    let ex = c[25] - c[16];
    let ey = c[26] - c[17];
    let ez = c[27] - c[18];
    let u = dy * ez - dz * ey;
    let v = dz * ex - dx * ez;
    let w = dx * ey - dy * ex;
    let len = len3(u, v, w);
    let len = if len > 0. { len } else { 1. };
    [u / len, v / len, w / len]
}

#[link(wasm_import_module = "math")]
unsafe extern "C" {
    safe fn cos(x: f64) -> f64;
    safe fn sin(x: f64) -> f64;
}

type V = [f64; 3];
fn unit(a: V) -> V {
    let d = len3(a[0], a[1], a[2]);
    if d == 0. {
        a
    } else {
        a.map(|x| x / d)
    }
}
fn cross(a: V, b: V) -> V {
    [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    ]
}
fn add(a: V, b: V, t: f64) -> V {
    std::array::from_fn(|k| a[k] + b[k] * t)
}

impl Panels {
    fn corner(&mut self, n: usize, c: &Command, p: V, normal: V, u: f64, v: f64) {
        let s = self;
        let [x, y, z] = p;
        let [nx, ny, nz] = normal;
        let (co, si) = (c[3], c[4]);
        let (px, py, pz) = (c[0] + x * co - z * si, c[1] + y, c[2] + x * si + z * co);
        let mut height = py;
        if s.grade < s.grades.len() {
            let at = (s.offset + n) as f64;
            while s.grade < s.grades.len() && s.grades[s.grade][1] <= at {
                s.grade += 1;
            }
            if let Some(&[first, _, x, z, dx, dz, slope]) = s.grades.get(s.grade) {
                if first <= at {
                    height += slope * ((px - x) * dx + (pz - z) * dz);
                }
            }
        }
        s.positions[n] = [px as f32, height as f32, pz as f32];
        if !s.walls.is_empty() {
            let at = ((s.offset + n) * 3) as f64;
            s.delta[n] = [0; 3];
            while s.wall < s.walls.len() && s.walls[s.wall][1] <= at {
                s.wall += 1
            }
            if let Some(&[start, _, x, z, nx, nz, top]) = s.walls.get(s.wall) {
                if start <= at {
                    let d = (x - px) * nx + (z - pz) * nz;
                    if d.abs() <= 0.25 {
                        s.delta[n] = [
                            byte(508. * d * nx),
                            byte(508. * (top - py).clamp(-0.25, 0.)),
                            byte(508. * d * nz),
                        ]
                    }
                }
            }
        }
        s.normals[n] = [
            (nx * co - nz * si) as f32,
            ny as f32,
            (nx * si + nz * co) as f32,
        ];
        s.colors[n] = [c[6] as f32, c[7] as f32, c[8] as f32];
        s.uv[n] = [u as f32, v as f32];
    }
    fn shape(&mut self, c: &Command, n: &mut usize) {
        use std::f64::consts::{PI, TAU};
        let mut push = |p, normal, u, v| {
            self.corner(*n, c, p, normal, u, v);
            *n += 1;
        };
        let [x, y, z] = [c[16], c[17], c[18]];
        let location = [x, y, z];
        let sides = c[12] as usize;
        if c[5] == 5. {
            let end = [c[19], c[20], c[21]];
            let (r, top) = (c[22], c[23]);
            let dir = unit(add(end, location, -1.));
            let right = unit(cross(
                dir,
                if dir[1].abs() > 0.98 {
                    [0., 0., 1.]
                } else {
                    [0., 1., 0.]
                },
            ));
            let up = cross(dir, right);
            for i in 0..=sides {
                let f = i as f64 / sides as f64;
                let (co, si) = (cos(f * TAU), sin(f * TAU));
                let normal = std::array::from_fn(|k| co * right[k] + si * up[k]);
                push(add(location, normal, r), normal, f, 0.);
                push(add(end, normal, top), normal, f, c[13]);
            }
            if c[24] != 0. {
                for (pt, radius, normal) in [(location, r, dir.map(|v| -v)), (end, top, dir)] {
                    if radius <= 0. {
                        continue;
                    }
                    for i in 0..sides {
                        let a = i as f64 * TAU / sides as f64;
                        let (co, si) = (cos(a), sin(a));
                        push(
                            add(add(pt, right, co * radius), up, si * radius),
                            normal,
                            0.5 + co * 0.497,
                            0.5 + si * 0.497,
                        )
                    }
                }
            }
        } else if c[5] == 6. {
            let rings = c[13] as usize;
            let (a, b, d, portion) = (c[19], c[20], c[21], c[22]);
            for j in 0..=rings {
                let phi = PI * (0.5 - portion + j as f64 * portion / rings as f64);
                let (m, n) = (cos(phi), sin(phi));
                for i in 0..=sides {
                    let t = TAU * i as f64 / sides as f64;
                    let (co, si) = (cos(t), sin(t));
                    push(
                        [x + a * m * co, y + b * n, z + d * m * si],
                        unit([m * co / a, n / b, m * si / d]),
                        i as f64 / sides as f64,
                        j as f64 / rings as f64,
                    )
                }
            }
        } else {
            let steps = c[13] as usize;
            let (r, thick, a, b) = (c[19], c[20], c[21], c[22]);
            let local = |x, y, z| {
                if c[23] == 0. {
                    [x, y, z]
                } else if c[23] == 1. {
                    [z, y, x]
                } else {
                    [x, z, y]
                }
            };
            for i in 0..=steps {
                let t = a + (b - a) * i as f64 / steps as f64;
                let (u, v) = (cos(t), sin(t));
                for j in 0..=sides {
                    let q = TAU * j as f64 / sides as f64;
                    let (co, si) = (cos(q), sin(q));
                    let d = r + co * thick;
                    push(
                        add(location, local(d * u, d * v, thick * si), 1.),
                        local(co * u, co * v, si),
                        i as f64 / steps as f64,
                        j as f64 / sides as f64,
                    )
                }
            }
        }
    }
}

#[no_mangle]
pub extern "C" fn panel_expand(count: usize) -> *const usize {
    PANELS.with_borrow_mut(|s| {
        let mut n = 0;
        for k in 0..count {
            let c = s.input[k];
            if c[5] >= 5. {
                s.shape(&c, &mut n);
                continue;
            }
            let normal = if c[5] == 0. {
                face(&c)
            } else {
                [c[9], c[10], c[11]]
            };
            let corners = if c[5] == 1. { 1 } else { 4 };
            for j in 0..corners {
                let at = 16 + 3 * j;
                let u = if j == 1 || j == 2 {
                    c[12] + c[14]
                } else {
                    c[12]
                };
                let v = if j >= 2 { c[13] + c[15] } else { c[13] };
                s.corner(n, &c, [c[at], c[at + 1], c[at + 2]], normal, u, v);
                n += 1;
            }
        }
        s.bounds.include(&s.positions[..n]);
        s.offset += n;
        s.layout = [
            n,
            s.positions.as_ptr() as usize,
            s.normals.as_ptr() as usize,
            s.uv.as_ptr() as usize,
            s.colors.as_ptr() as usize,
            s.delta.as_ptr() as usize,
        ];
        s.layout.as_ptr()
    })
}

// Reuse the last position page. Only earlier pages need copying back.
#[no_mangle]
pub extern "C" fn panel_center(last: usize) -> *mut Vec3 {
    PANELS.with_borrow_mut(|s| {
        s.bounds.center();
        s.bounds.radius(&s.positions[..last]);
        s.positions.as_mut_ptr()
    })
}

#[no_mangle]
pub extern "C" fn panel_radius(n: usize) {
    PANELS.with_borrow_mut(|s| s.bounds.radius(&s.positions[..n]))
}

#[no_mangle]
pub extern "C" fn panel_sphere() -> *const f64 {
    PANELS.with_borrow_mut(|s| {
        s.bounds.finish();
        s.bounds.sphere.as_ptr()
    })
}
