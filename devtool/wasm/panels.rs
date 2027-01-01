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
    offset: usize,
    delta: Vec<[i8; 3]>,
    layout: [usize; 6],
}
thread_local! {static PANELS: RefCell<Panels> = RefCell::default();}

// Targets are appended in vertex order. Carry the active interval over
// page boundaries. Evaluate before position rounding, just like Batch.
#[no_mangle]
pub extern "C" fn panel_walls(count: usize) -> *mut [f64; 7] {
    PANELS.with_borrow_mut(|s| {
        s.walls.resize(count, [0.; 7]);
        s.wall = 0;
        s.offset = 0;
        s.walls.as_mut_ptr()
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

#[no_mangle]
pub extern "C" fn panel_expand(count: usize) -> *const usize {
    PANELS.with_borrow_mut(|s| {
        let mut n = 0;
        for c in &s.input[..count] {
            let (co, si) = (c[3], c[4]);
            let [nx, ny, nz] = if c[5] == 0. {
                face(c)
            } else {
                [c[9], c[10], c[11]]
            };
            let normal = [
                (nx * co - nz * si) as f32,
                ny as f32,
                (nx * si + nz * co) as f32,
            ];
            let color = [c[6] as f32, c[7] as f32, c[8] as f32];
            let (u, v) = (c[12], c[13]);
            let corners = if c[5] == 1. { 1 } else { 4 };
            for j in 0..corners {
                let i = 16 + 3 * j;
                let (x, y, z) = (c[i], c[i + 1], c[i + 2]);
                let (px, py, pz) = (c[0] + x * co - z * si, c[1] + y, c[2] + x * si + z * co);
                s.positions[n] = [px as f32, py as f32, pz as f32];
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
                s.normals[n] = normal;
                s.colors[n] = color;
                s.uv[n] = [
                    if j == 1 || j == 2 { u + c[14] } else { u } as f32,
                    if j >= 2 { v + c[15] } else { v } as f32,
                ];
                n += 1;
            }
        }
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
