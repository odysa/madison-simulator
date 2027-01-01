// Signed-distance union and marching squares for the 32 m curb tiles.
// Edges and links retain insertion order, including ambiguous saddle cells.
// Round to f32 after each field update as the JS Float32Array does.
use std::cell::RefCell;

#[link(wasm_import_module = "math")]
unsafe extern "C" {
    safe fn hypot(x: f64, y: f64) -> f64;
}
const S: usize = 71;
const N: usize = 64;
const PAD: usize = 3;
const STEP: f64 = 0.5;
const END: usize = usize::MAX;

#[derive(Clone, Copy)]
struct Point {
    data: [f64; 5],
    links: [usize; 2],
    seen: bool,
}

#[derive(Default)]
struct Curbs {
    roads: Vec<[f64; 10]>,
    field: Vec<f32>,
    soft: Vec<f32>,
    ids: Vec<usize>,
    nodes: Vec<Point>,
    ends: Vec<usize>,
    out: Vec<[f64; 5]>,
    info: [usize; 4],
}
thread_local! {static CURBS:RefCell<Curbs>=RefCell::default();}

#[no_mangle]
pub extern "C" fn curb_input(n: usize) -> *const usize {
    CURBS.with_borrow_mut(|s| {
        s.roads.resize(n, [0.; 10]);
        s.field.resize(S * S, 5.);
        s.info[0] = s.roads.as_mut_ptr() as usize;
        s.info[1] = s.field.as_mut_ptr() as usize;
        s.info.as_ptr()
    })
}

fn project(t: &[f64; 10], x: f64, z: f64, pad: f64) -> f64 {
    let (a, b) = (x - t[0], z - t[1]);
    let f = (a * t[4] + b * t[5]).clamp(-pad, t[7] + pad);
    let (u, v) = (a - t[4] * f, b - t[5] * f);
    (u * u + v * v).sqrt() - t[6]
}

impl Curbs {
    fn smooth(&mut self, x: f64, z: f64, n: usize, court: bool) {
        if !court {
            self.field.fill(5.)
        }
        let f = &mut self.field;
        for t in &self.roads[..n] {
            let r = t[6] + 2.15;
            let lo =
                |a: f64, b: f64, origin: f64| ((a.min(b) - r - origin) / STEP).floor() as usize;
            let hi = |a: f64, b: f64, origin: f64| {
                (((a.max(b) + r - origin) / STEP).ceil() + 1.) as usize
            };
            let x1 = lo(t[0], t[2], x);
            let x2 = hi(t[0], t[2], x).min(S);
            let z1 = lo(t[1], t[3], z);
            let z2 = hi(t[1], t[3], z).min(S);
            for row in z1..z2 {
                for i in x1..x2 {
                    let p = row * S + i;
                    let d = project(t, x + i as f64 * STEP, z + row as f64 * STEP, 0.);
                    f[p] = (f[p] as f64).min(d) as f32
                }
            }
        }
        self.soft.resize(S * S, 0.);
        let l = S * 2;
        let v = |i: usize| f[i] as f64;
        for j in 2..S - 2 {
            for i in 2..S - 2 {
                let a = j * S + i;
                self.soft[a] = (v(a) * 0.48
                    + (v(a + 2) + v(a - 2) + v(a + l) + v(a - l)) * 0.085
                    + (v(a + l + 2) + v(a + l - 2) + v(a - l + 2) + v(a - l - 2)) * 0.045)
                    as f32
            }
        }
    }
    fn point(&mut self, x: f64, z: f64, key: usize, offset: usize, n: usize) -> usize {
        let id = key * 2 + usize::from(offset != 1);
        if self.ids[id] != END {
            return self.ids[id];
        }
        let v = |i: usize| self.soft[i] as f64;
        let f = v(key) / (v(key) - v(key + offset));
        let i = (key % S) as f64 + if offset == 1 { f } else { 0. };
        let j = (key / S) as f64 + if offset == 1 { 0. } else { f };
        let change = |h: usize| {
            let a = v(key + h) - v(key - h);
            let b = v(key + offset + h) - v(key + offset - h);
            a + (b - a) * f
        };
        let (dx, dz) = (change(1), change(S));
        let len = hypot(dx, dz);
        let len = if len == 0. { 1. } else { len };
        let (nx, nz) = (dx / len, dz / len);
        let (px, pz) = (x + i * STEP, z + j * STEP);
        let mut gap = 2f64;
        for t in &self.roads[n..] {
            if t[8] == 0. && (nx * t[4] + nz * t[5]).abs() < 0.55 {
                continue;
            }
            gap = gap.min(project(t, px, pz, t[9]))
        }
        let k = self.nodes.len();
        self.ids[id] = k;
        self.nodes.push(Point {
            data: [px, pz, nx, nz, gap],
            links: [END; 2],
            seen: false,
        });
        k
    }
    fn link(&mut self, a: usize, b: usize) {
        for (p, q) in [(a, b), (b, a)] {
            let links = &mut self.nodes[p].links;
            links[usize::from(links[0] != END)] = q
        }
    }
    fn trace(&mut self, x: f64, z: f64, n: usize) {
        self.ids.resize(S * S * 2, END);
        self.ids.fill(END);
        self.nodes.clear();
        for j in PAD..PAD + N {
            for i in PAD..PAD + N {
                let a = j * S + i;
                let (b, c, d) = (a + 1, a + S + 1, a + S);
                let [tl, tr, br, bl] = [a, b, c, d].map(|k| self.soft[k] < 0.);
                if tl == tr && tr == br && br == bl {
                    continue;
                }
                let mut edges = [0; 4];
                let mut count = 0;
                for (ok, key, offset) in [
                    (tl != tr, a, 1),
                    (tr != br, b, S),
                    (br != bl, d, 1),
                    (bl != tl, a, S),
                ] {
                    if ok {
                        edges[count] = self.point(x, z, key, offset, n);
                        count += 1
                    }
                }
                self.link(edges[0], edges[1]);
                if count == 4 {
                    self.link(edges[2], edges[3])
                }
            }
        }
    }
    fn walk(&mut self, start: usize) {
        let before = self.out.len();
        self.out.push(self.nodes[start].data);
        let mut cur = start;
        loop {
            self.nodes[cur].seen = true;
            let node = self.nodes[cur];
            let Some(next) = node
                .links
                .into_iter()
                .find(|&i| i != END && !self.nodes[i].seen)
            else {
                break;
            };
            let p = self.nodes[next].data;
            let (dx, dz) = (p[0] - node.data[0], p[1] - node.data[1]);
            if dx.abs() > 1e-5 || dz.abs() > 1e-5 || hypot(dx, dz) > 1e-5 {
                self.out.push(p)
            }
            cur = next
        }
        if cur != start
            && self.nodes[cur].links.contains(&start)
            && self.nodes[start].links[1] != END
        {
            self.out.push(self.nodes[start].data)
        }
        if self.out.len() > before + 1 {
            self.ends.push(self.out.len())
        } else {
            self.out.truncate(before)
        }
    }
}

#[no_mangle]
pub extern "C" fn curb_trace(x: f64, z: f64, n: usize, court: bool) -> *const usize {
    CURBS.with_borrow_mut(|s| {
        s.smooth(x, z, n, court);
        s.trace(x, z, n);
        s.ends.clear();
        s.out.clear();
        for i in 0..s.nodes.len() {
            if !s.nodes[i].seen && s.nodes[i].links[1] == END {
                s.walk(i)
            }
        }
        for i in 0..s.nodes.len() {
            if !s.nodes[i].seen {
                s.walk(i)
            }
        }
        s.info = [
            s.ends.len(),
            s.out.len(),
            s.ends.as_ptr() as usize,
            s.out.as_ptr() as usize,
        ];
        s.info.as_ptr()
    })
}
