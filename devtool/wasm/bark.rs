// Parallel-transported bark rings from arbor.js. A command holds the two
// cursors in the unexpanded mesh, the growth parameters, then the original
// f64 profiles. Independent branches never share indices across a cursor.
#[path = "branches.rs"]
mod branches;
use super::{add, cos, cross, dot, len3, scale, sin, unit, Mesh, STAND, V};
use std::cell::RefCell;
use std::f64::consts::TAU;

#[derive(Default)]
struct Bark {
    commands: Vec<f64>,
    attributes: Vec<f32>,
    indices: Vec<u32>,
    rings: Vec<Vec<[f64; 3]>>,
    layout: [usize; 3],
}
thread_local! {static BARK:RefCell<Bark>=RefCell::default();}

#[no_mangle]
pub extern "C" fn bark_input(words: usize, n: usize, indices: usize) -> *const usize {
    BARK.with_borrow_mut(|b| {
        b.commands.resize(words, 0.);
        b.attributes.resize(12 * n, 0.);
        b.indices.resize(indices, 0);
        b.layout = [
            b.commands.as_ptr() as usize,
            b.attributes.as_ptr() as usize,
            b.indices.as_ptr() as usize,
        ];
        b.layout.as_ptr()
    })
}

#[no_mangle]
pub extern "C" fn bark_mesh(vertices: usize) -> *const usize {
    BARK.with_borrow_mut(|b| {
        STAND.with_borrow_mut(|s| {
            let m = &mut s.mesh;
            m.close = true;
            m.reset(vertices, vertices / 2);
            if b.rings.is_empty() {
                for n in 0..=16 {
                    b.rings.push(
                        (0..=n)
                            .map(|i| {
                                let a = if i == n {
                                    0.
                                } else {
                                    TAU * i as f64 / n as f64
                                };
                                [cos(a), sin(a), a]
                            })
                            .collect(),
                    );
                }
            }
            let (mut v, mut e) = (0, 0);
            let mut cursor = 0;
            while cursor < b.commands.len() {
                let cmd = &b.commands[cursor..];
                let (vp, ep) = (cmd[0] as usize, cmd[1] as usize);
                b.insert(m, v, vp, e, ep);
                (v, e) = (vp, ep);
                let end = 7 + 6 * (cmd[2] as usize);
                b.branch(m, &cmd[..end]);
                cursor += end;
            }
            b.insert(m, v, b.attributes.len() / 12, e, b.indices.len());
            s.output()
        })
    })
}

fn diff(a: V, b: V) -> V {
    std::array::from_fn(|i| b[i] - a[i])
}
fn dist(a: V, b: V) -> f64 {
    let [x, y, z] = diff(a, b);
    len3(x, y, z)
}

fn stitch(m: &mut Mesh, (a, n): (u32, u32), (b, k): (u32, u32)) {
    let (mut i, mut j) = (0, 0);
    while i < n || j < k {
        if j == k || (i < n && (i + 1) * k <= (j + 1) * n) {
            m.index.extend([a + i, a + i + 1, b + j]);
            i += 1;
        } else {
            m.index.extend([a + i, b + j + 1, b + j]);
            j += 1;
        }
    }
}

impl Bark {
    // Parent collars are already solved in f64. Merge these raw runs with
    // the generated rings, preserving the original primitive order.
    fn insert(&self, m: &mut Mesh, v: usize, vp: usize, e: usize, ep: usize) {
        if v == vp && e == ep {
            return;
        }
        let a = &self.attributes;
        let n = a.len() / 12;
        let base = (m.pos.len() - v) as u32;
        let triples = |k: usize| a[k * n + 3 * v..k * n + 3 * vp].as_chunks::<3>().0;
        m.pos.extend_from_slice(triples(0));
        if m.close {
            m.full_normal.extend_from_slice(triples(3));
        } else {
            m.normal
                .extend(triples(3).iter().map(|v| v.map(|x| x as i16)));
        }
        m.tint.extend_from_slice(triples(6));
        m.uv.extend_from_slice(a[9 * n + 2 * v..9 * n + 2 * vp].as_chunks::<2>().0);
        m.layer.extend_from_slice(&a[11 * n + v..11 * n + vp]);
        m.index
            .extend(self.indices[e..ep].iter().map(|id| id + base));
    }
    fn branch(&self, m: &mut Mesh, cmd: &[f64]) {
        let (grain, seed, sides, layer) = (cmd[3], cmd[4], cmd[5], cmd[6]);
        let rows = cmd[7..].as_chunks::<6>().0;
        let small = sides == 3.;
        let coarse = sides >= 8.;
        let spin = if small {
            0.
        } else {
            0.031 + (if coarse { 0.028 } else { 0.053 }) * sin(seed * 0.7703)
        };
        let mut v = (seed % 268.) / 269.;
        let mut up = [0.; 3];
        let mut before = [0.; 3];
        let mut direction = [0.; 3];
        let mut old = (0, 0);
        let point = |j: usize| [rows[j][0], rows[j][1], rows[j][2]];
        for (j, &[x, y, z, r, n, u]) in rows.iter().enumerate() {
            let p = [x, y, z];
            let first = j.saturating_sub(1);
            let last = (j + 1).min(rows.len() - 1);
            let after = if j < last {
                unit(diff(p, point(last)))
            } else {
                before
            };
            let angle = if j > 0 { dot(before, after) } else { 1. };
            let tangent = if j == 0 || angle < -0.999999 {
                after
            } else {
                unit(add(before, after, 1.))
            };
            let delta = diff(p, point(first));
            let length = dot(delta, delta).sqrt();
            v += length / grain;
            let start = m.pos.len() as u32;
            let ring = (start, n as u32);
            if n == 0. {
                vertex(m, p, tangent, [0.65, 0.588, 0.502], 0.5, v, layer);
                stitch(m, old, ring);
                break;
            }
            if j == 0 {
                up = cross(
                    tangent,
                    if tangent[1].abs() > 0.91 {
                        [1., 0., 0.]
                    } else {
                        [0., 1., 0.]
                    },
                );
            } else {
                let k = 1. + dot(direction, tangent);
                if k > 0.000001 {
                    up = add(up, add(direction, tangent, 1.), -dot(up, tangent) / k)
                }
            }
            up = unit(add(up, tangent, -dot(tangent, up)));
            direction = tangent;
            let mut side = cross(tangent, up);
            if !small {
                up = unit(add(up, side, spin * length + 0.04 * sin(seed + u * 2.33)));
                side = cross(tangent, up);
            }
            let basal = j == 0 && u == 0. && sides == 5.;
            let grade = if basal {
                -0.213
            } else if small {
                0.028
            } else {
                ((rows[first][3] - rows[last][3]) / dist(point(first), point(last)).max(0.06))
                    .clamp(-0.225, 0.39)
            };
            let stress = (0.5 - 0.5 * angle).clamp(0., 1.);
            let mut width = r * (1. + (if small { 0.104 } else { 0.314 }) * stress);
            if j < last && sides == 5. && stress > 0.04 {
                let run = length.min(dist(point(last), p));
                width = width.min((0.406 * r).max(0.65 * run / stress.sqrt()))
            }
            let tone = (if small { 0.836 } else { 0.912 }) * (if j > 0 { 1. } else { 0.817 });
            for (k, &[c, s, a]) in self.rings[n as usize].iter().enumerate() {
                let axis = add(scale(up, c), side, s);
                let (mut ripple, mut slope, mut drift) = (0., 0., 0.);
                if !small {
                    let lobe = 3. * a - seed * 0.33 + v * 0.483;
                    let wave = 5. * a + seed + v * 0.389;
                    ripple = 0.064 * sin(wave) + 0.046 * cos(lobe);
                    if coarse {
                        let curl = 8. * a + seed * 0.816 + v * 1.28;
                        ripple += 0.031 * sin(curl);
                        slope = (0.32 * cos(wave) - 0.138 * sin(lobe) + 0.248 * cos(curl))
                            * (0.37 / (1. + ripple));
                        drift = 0.0096 * sin(lobe) + 0.0063 * cos(curl);
                    }
                }
                let point = add(p, axis, width * (1. + ripple));
                let normal = unit(add(
                    add(axis, tangent, grade + 0.067 * ripple),
                    add(scale(up, s), side, -c),
                    slope,
                ));
                let warm = tone * (0.989 + ripple * 0.762 + axis[1] * 0.047);
                vertex(
                    m,
                    point,
                    normal,
                    [warm, warm * 0.944, warm * 0.871],
                    k as f64 / n + drift,
                    v + 0.021 * ripple,
                    layer,
                );
            }
            if j > 0 {
                stitch(m, old, ring)
            }
            if j == last || basal {
                for i in 1..ring.1 - 1 {
                    let b = start + i;
                    m.index.extend(if j < last {
                        [start, b + 1, b]
                    } else {
                        [start, b, b + 1]
                    });
                }
            }
            old = ring;
            before = after;
        }
    }
}

// Match Batch.at() at the identity, including the signs of zero.
fn vertex(m: &mut Mesh, p: V, n: V, tint: V, u: f64, v: f64, layer: f64) {
    m.vertex(
        [0. + p[0] - p[2] * 0., 0. + p[1], 0. + p[0] * 0. + p[2]],
        [n[0] - n[2] * 0., n[1], n[0] * 0. + n[2]],
        tint,
        [u as f32, v as f32],
        layer,
    );
}
