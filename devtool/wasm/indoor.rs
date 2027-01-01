// Indoor construction. Each face has either three or four vertices. Keep
// metre coordinates in f64 until writing the exact packed room attributes.
// Small light charts are allocated in submission order. Larger rectangles
// are handed back to Charts.complete for its full-room stable sort.
use std::cell::RefCell;

const PAGE: usize = 1024;
type Command = [f64; 43];
type V = [f64; 3];

#[derive(Default)]
struct Room {
    faces: Vec<Command>,
    rows: [u32; 18], // next free y, sample count, (x, y) for heights 1..=8
    large: Vec<[u32; 4]>,
    position: Vec<[f32; 3]>,
    normal: Vec<[i8; 3]>,
    tex: Vec<[f32; 2]>,
    light: Vec<[u16; 2]>,
    finish: Vec<[u8; 4]>,
    index: Vec<u32>,
    info: [usize; 12],
}
thread_local! {static ROOM:RefCell<Room>=RefCell::default();}

#[no_mangle]
pub extern "C" fn indoor_input() -> *const usize {
    ROOM.with_borrow_mut(|room| {
        room.faces.resize(PAGE, [0.; 43]);
        room.info[0] = room.faces.as_mut_ptr() as usize;
        room.info[1] = room.rows.as_mut_ptr() as usize;
        room.info.as_ptr()
    })
}

#[inline]
fn round(v: f64) -> f64 {
    let lo = v.floor();
    lo + f64::from(v - lo >= 0.5)
}
fn sub(a: V, b: V) -> V {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}
fn length(v: V) -> f64 {
    (v[0] * v[0] + v[1] * v[1] + v[2] * v[2]).sqrt()
}
fn normal(a: V, b: V, d: V) -> V {
    let [x, y, z] = sub(b, a);
    let [u, v, w] = sub(d, a);
    let n = [y * w - z * v, z * u - x * w, x * v - y * u];
    let len = length(n);
    if len == 0. {
        n
    } else {
        n.map(|c| c / len)
    }
}
fn extent(length: f64, density: f64) -> u32 {
    let n = round(length * 100000.) / 100000.;
    if n < 0.052 {
        1
    } else if n < 0.186 {
        2
    } else {
        round(n * density + 0.00001) as u32 + 1
    }
}

impl Room {
    fn chart(
        &mut self,
        first: u32,
        count: u32,
        width: f64,
        height: f64,
        density: f64,
        limit: u32,
    ) -> [[u16; 2]; 4] {
        if density == 0. {
            return [[0; 2]; 4];
        }
        let mut w = extent(width, density);
        let mut h = extent(height, density);
        let flip = w < h;
        if flip {
            std::mem::swap(&mut w, &mut h)
        }
        self.rows[1] += w * h;
        let (x, y) = if h > 8 {
            self.large.push([w, h, first, count]);
            (0, 0)
        } else {
            let k = h as usize * 2;
            if self.rows[k] == 0 || self.rows[k] + w > limit {
                self.rows[k] = 0;
                self.rows[k + 1] = self.rows[0];
                self.rows[0] += h;
            }
            let origin = (self.rows[k], self.rows[k + 1]);
            self.rows[k] += w;
            origin
        };
        let [a, b, c, d] = [x, y, x + w - 1, y + h - 1].map(|i| i as u16);
        if flip {
            [[a, b], [a, d], [c, d], [c, b]]
        } else {
            [[a, b], [c, b], [c, d], [a, d]]
        }
    }
    fn face(&mut self, i: usize, base: u32, limit: u32) {
        let d = &self.faces[i];
        let count = d[20] as usize;
        let pts: [V; 4] = std::array::from_fn(|j| [d[j * 3], d[j * 3 + 1], d[j * 3 + 2]]);
        let [p, q, r, last] = pts;
        let width = length(sub(p, q)).max(if count == 3 { 0. } else { length(sub(last, r)) });
        let height = length(sub(p, last)).max(length(sub(q, r)));
        let start = base + self.position.len() as u32;
        let chart = self.chart(start, count as u32, width, height, d[19], limit);
        let d = &self.faces[i];
        let [ox, oy, oz, c, s] = [d[12], d[13], d[14], d[15], d[16]];
        let color = d[17] as i64 as u32;
        let tint = [
            (color >> 16) as u8,
            (color >> 8) as u8,
            color as u8,
            d[18] as u8,
        ];
        let uv = match d[21] as u32 {
            0 => [0., 0., width, 0., width, height, 0., height],
            4 => {
                let (x, y, a, b) = (d[22], d[23], d[22] + d[24], d[23] + d[25]);
                [x, y, a, y, a, b, x, b]
            }
            _ => std::array::from_fn(|k| d[22 + k]),
        };
        let same = if d[30] == 0. {
            normal(p, q, last)
        } else {
            [d[31], d[32], d[33]]
        };
        for j in 0..count {
            let [x, y, z] = pts[j];
            let [nx, ny, nz] = if d[30] <= 1. {
                same
            } else {
                [d[31 + j * 3], d[32 + j * 3], d[33 + j * 3]]
            };
            self.position.push([
                (ox + x * c - z * s) as f32,
                (oy + y) as f32,
                (oz + z * c + x * s) as f32,
            ]);
            self.normal
                .push([nx * c - nz * s, ny, nz * c + nx * s].map(|v| round(127. * v) as i32 as i8));
            self.light.push(chart[j]);
            self.tex.push([uv[2 * j] as f32, uv[2 * j + 1] as f32]);
            self.finish.push(tint)
        }
        self.index.extend([start, start + 1, start + 2]);
        if count == 4 {
            self.index.extend([start, start + 2, start + 3])
        }
    }
}
#[no_mangle]
pub extern "C" fn indoor_page(n: usize, base: u32, limit: u32) -> *const usize {
    ROOM.with_borrow_mut(|r| {
        r.position.clear();
        r.normal.clear();
        r.light.clear();
        r.tex.clear();
        r.finish.clear();
        r.index.clear();
        r.large.clear();
        for i in 0..n {
            r.face(i, base, limit)
        }
        r.info = [
            r.position.len(),
            r.index.len(),
            r.large.len(),
            r.position.as_ptr() as usize,
            r.normal.as_ptr() as usize,
            r.tex.as_ptr() as usize,
            r.light.as_ptr() as usize,
            r.finish.as_ptr() as usize,
            r.index.as_ptr() as usize,
            r.large.as_ptr() as usize,
            r.rows.as_ptr() as usize,
            0,
        ];
        r.info.as_ptr()
    })
}
