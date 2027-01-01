// Indoor construction. Each face has either three or four vertices. Keep
// metre coordinates in f64 until writing the exact packed room attributes.
// Small light charts are allocated in submission order. Larger rectangles
// are handed back to Charts.complete for its full-room stable sort.
use std::cell::RefCell;
use std::f64::consts::TAU;

// Use the same trigonometry as Workshop. A one-bit change in a face's
// dimensions can affect the light coordinates of every subsequent face.
#[link(wasm_import_module = "math")]
unsafe extern "C" {
    safe fn sin(x: f64) -> f64;
    safe fn cos(x: f64) -> f64;
}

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
fn cross([x, y, z]: V, [u, v, w]: V) -> V {
    [y * w - z * v, z * u - x * w, x * v - y * u]
}
fn added(a: V, b: V, t: f64) -> V {
    std::array::from_fn(|i| a[i] + b[i] * t)
}
fn normal(a: V, b: V, d: V) -> V {
    unit(cross(sub(b, a), sub(d, a)))
}
fn unit(n: V) -> V {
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
    // Compact commands share the transform, colour and density with
    // arbitrary quads. Emit into the same chart allocator in author order.
    fn primitive(cmd: &Command) -> Command {
        let mut f = [0.; 43];
        f[12..20].copy_from_slice(&cmd[12..20]);
        f
    }
    fn points(f: &mut Command, p: V, q: V, r: V, s: Option<V>) {
        f[..3].copy_from_slice(&p);
        f[3..6].copy_from_slice(&q);
        f[6..9].copy_from_slice(&r);
        f[9..12].copy_from_slice(&s.unwrap_or(r));
        f[20] = if s.is_some() { 4. } else { 3. };
    }
    fn cuboid(&mut self, d: &Command, base: u32, limit: u32) {
        let [x, y, z, w, h, depth] = [d[0], d[1], d[2], d[3], d[4], d[5]];
        let [l, r, n, a, b, t] = [
            x - w * 0.5,
            x + w * 0.5,
            z - depth * 0.5,
            z + depth * 0.5,
            y - h * 0.5,
            y + h * 0.5,
        ];
        let [p, q, u, v] = [[l, b, a], [r, b, a], [r, t, a], [l, t, a]];
        let [p2, q2, u2, v2] = [[l, b, n], [r, b, n], [r, t, n], [l, t, n]];
        let open = d[6] as usize;
        let mut f = Self::primitive(d);
        f[21] = 4.;
        let mut side = |mask, [i, j, k, m]: [V; 4], uv: [f64; 4]| {
            if open & mask != 0 {
                return;
            }
            Self::points(&mut f, i, j, k, Some(m));
            f[22..26].copy_from_slice(&uv);
            self.face(&f, base, limit)
        };
        side(1, [p, q, u, v], [l, b, w, h]);
        side(2, [q2, p2, v2, u2], [-r, b, w, h]);
        side(4, [p2, p, v, v2], [n, b, depth, h]);
        side(8, [q, q2, u2, u], [-a, b, depth, h]);
        side(16, [v, u, u2, v2], [l, -a, w, depth]);
        side(32, [p2, q2, q, p], [l, n, w, depth]);
    }
    fn tube(&mut self, d: &Command, base: u32, limit: u32) {
        let a = [d[0], d[1], d[2]];
        let b = [d[3], d[4], d[5]];
        let (r, s, count, caps) = (d[6], d[7], d[8] as usize, d[9] != 0.);
        let axis = unit(sub(b, a));
        let up = if axis[1].abs() > 0.99 {
            [0., 0., 1.]
        } else {
            [0., 1., 0.]
        };
        let u = unit(cross(axis, up));
        let v = cross(axis, u);
        let h = length(sub(a, b));
        let k = (r - s) / h;
        let l = TAU / d[8] * r;
        let (mut p, mut q, mut n) = (added(a, u, r), added(b, u, s), unit(added(u, axis, k)));
        let mut f = Self::primitive(d);
        for i in 1..=count {
            let t = i as f64 * TAU / d[8];
            let (x, y) = (cos(t), sin(t));
            let w = std::array::from_fn(|i| u[i] * x + v[i] * y);
            let (next_p, next_q, next_n) =
                (added(a, w, r), added(b, w, s), unit(added(w, axis, k)));
            Self::points(&mut f, p, next_p, next_q, Some(q));
            f[21] = 4.;
            f[22..26].copy_from_slice(&[l * (i - 1) as f64, 0., l, h]);
            f[30] = 4.;
            for (buf, v) in f[31..].chunks_exact_mut(3).zip([n, next_n, next_n, n]) {
                buf.copy_from_slice(&v)
            }
            self.face(&f, base, limit);
            if caps {
                f[21] = 0.;
                f[30] = 0.;
                Self::points(&mut f, a, next_p, p, None);
                self.face(&f, base, limit);
                Self::points(&mut f, b, q, next_q, None);
                self.face(&f, base, limit)
            }
            (p, q, n) = (next_p, next_q, next_n)
        }
    }
    fn band(&mut self, d: &Command, base: u32, limit: u32) {
        let [x, z, lo, r, hi, s, n, a0, a1, disk] = std::array::from_fn(|i| d[i]);
        let (h, t) = (hi - lo, r - s);
        let point = |angle: f64| {
            let (sa, ca) = (sin(angle), cos(angle));
            (
                [x + r * sa, lo, z + r * ca],
                [x + s * sa, hi, z + s * ca],
                unit([h * sa, t, h * ca]),
            )
        };
        let mut a = a0;
        let (mut p, mut top, mut normal) = point(a);
        let mut f = Self::primitive(d);
        f[21] = 8.;
        for i in 1..=n as usize {
            let b = a0 + i as f64 * (a1 - a0) / n;
            let (q, high, next) = point(b);
            let triangle = r == 0. || s == 0.;
            if triangle {
                Self::points(&mut f, p, if s == 0. { q } else { high }, top, None)
            } else {
                Self::points(&mut f, p, q, high, Some(top))
            }
            let uv = if r == 0. && s != 0. {
                let (u, v) = if disk != 0. { (-8., -9.) } else { (lo, hi) };
                [0., u, b * s, v, a * s, v, 0., 0.]
            } else {
                [a * r, lo, b * r, lo, b * s, hi, a * s, hi]
            };
            f[22..30].copy_from_slice(&uv);
            f[30] = f[20];
            for (buf, v) in f[31..].chunks_exact_mut(3).zip([
                normal,
                next,
                if triangle { normal } else { next },
                normal,
            ]) {
                buf.copy_from_slice(&v)
            }
            self.face(&f, base, limit);
            (p, top, normal, a) = (q, high, next, b)
        }
    }
    fn face(&mut self, d: &Command, base: u32, limit: u32) {
        let count = d[20] as usize;
        let pts: [V; 4] = std::array::from_fn(|j| [d[j * 3], d[j * 3 + 1], d[j * 3 + 2]]);
        let [p, q, r, last] = pts;
        let width = length(sub(p, q)).max(if count == 3 { 0. } else { length(sub(last, r)) });
        let height = length(sub(p, last)).max(length(sub(q, r)));
        let start = base + self.position.len() as u32;
        let chart = self.chart(start, count as u32, width, height, d[19], limit);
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
        // The input commands are reused after return. No additional
        // allocations are needed to expand a primitive into its faces.
        let inputs = std::mem::take(&mut r.faces);
        for cmd in &inputs[..n] {
            match cmd[20] as i32 {
                -1 => r.cuboid(cmd, base, limit),
                -2 => r.tube(cmd, base, limit),
                -3 => r.band(cmd, base, limit),
                3 | 4 => r.face(cmd, base, limit),
                _ => unreachable!(),
            }
        }
        r.faces = inputs;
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
