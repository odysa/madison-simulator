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
    layout: [usize; 5],
}
thread_local! {static PANELS: RefCell<Panels> = RefCell::default();}

#[no_mangle]
pub extern "C" fn panel_input() -> *mut Command {
    PANELS.with_borrow_mut(|s| {
        if s.input.is_empty() {
            s.input.resize(PAGE, [0.; 28]);
            s.positions.resize(PAGE * 4, [0.; 3]);
            s.normals.resize(PAGE * 4, [0.; 3]);
            s.colors.resize(PAGE * 4, [0.; 3]);
            s.uv.resize(PAGE * 4, [0.; 2]);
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
                s.positions[n] = [
                    (c[0] + x * co - z * si) as f32,
                    (c[1] + y) as f32,
                    (c[2] + x * si + z * co) as f32,
                ];
                s.normals[n] = normal;
                s.colors[n] = color;
                s.uv[n] = [
                    if j == 1 || j == 2 { u + c[14] } else { u } as f32,
                    if j >= 2 { v + c[15] } else { v } as f32,
                ];
                n += 1;
            }
        }
        s.layout = [
            n,
            s.positions.as_ptr() as usize,
            s.normals.as_ptr() as usize,
            s.uv.as_ptr() as usize,
            s.colors.as_ptr() as usize,
        ];
        s.layout.as_ptr()
    })
}
