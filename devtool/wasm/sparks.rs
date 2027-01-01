// Analytic spark trails. The shell scheduler, launch, audio, smoke and the
// order of reflection bands stay in FireworksShow. Every record has the
// 12 float lanes used by both the WebGL and WebGPU instance streams.
use std::cell::RefCell;

#[link(wasm_import_module = "math")]
unsafe extern "C" {
    safe fn exp(x: f64) -> f64;
    safe fn sin(x: f64) -> f64;
    safe fn pow(x: f64, y: f64) -> f64;
}
#[link(wasm_import_module = "vectors")]
unsafe extern "C" {
    safe fn len3(x: f64, y: f64, z: f64) -> f64;
}

const SPARKS: usize = 144;
const STEPS: usize = 5;
const AXES: usize = 26;
type V = [f64; 3];

#[derive(Default)]
struct Burst {
    input: Vec<f32>,
    records: Vec<[f32; 12]>,
    energy: f64,
}
thread_local! {static BURST: RefCell<Burst>=RefCell::default();}

#[no_mangle]
pub extern "C" fn spark_input() -> *mut f32 {
    BURST.with_borrow_mut(|s| {
        s.input.resize(9 * SPARKS + 3 * AXES, 0.);
        s.input.as_mut_ptr()
    })
}
#[no_mangle]
pub extern "C" fn spark_output() -> *const [f32; 12] {
    BURST.with_borrow(|s| s.records.as_ptr())
}
#[no_mangle]
pub extern "C" fn spark_energy() -> f64 {
    BURST.with_borrow(|s| s.energy)
}

fn smooth(x: f64, end: f64) -> f64 {
    let t = (x / end).clamp(0., 1.);
    t * t * (3. - 2. * t)
}
fn diff(a: V, b: V) -> V {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}
fn star(out: &mut Vec<[f32; 12]>, p: V, size: f64, tail: V, mode: f32, color: V, alpha: f64) {
    if alpha <= 0.002 {
        return;
    }
    out.push([
        p[0] as f32,
        p[1] as f32,
        p[2] as f32,
        size as f32,
        tail[0] as f32,
        tail[1] as f32,
        tail[2] as f32,
        mode,
        color[0] as f32,
        color[1] as f32,
        color[2] as f32,
        alpha as f32,
    ])
}

struct Arc {
    origin: V,
    gravity: f64,
}
impl Arc {
    fn at(&self, vel: V, d: f64, t: f64) -> V {
        [
            self.origin[0] + vel[0] * d,
            self.origin[1] + (vel[1] + self.gravity) * d - self.gravity * t,
            self.origin[2] + vel[2] * d,
        ]
    }
    fn speed(&self, vel: V, drag: f64, scale: f64) -> V {
        [
            vel[0] * drag * scale,
            ((vel[1] + self.gravity) * drag - self.gravity) * scale,
            vel[2] * drag * scale,
        ]
    }
}

#[derive(Clone, Copy, Default)]
struct Trail {
    time: f64,
    drag: f64,
    decay: f64,
    ember: f64,
    size: f64,
}

#[no_mangle]
pub extern "C" fn spark_trails(
    n: usize,
    kind: usize,
    steps: usize,
    dt: f64,
    bt: f64,
    k: f64,
    gravity: f64,
    x: f64,
    y: f64,
    z: f64,
    fade: f64,
    crackle: bool,
    reduce: bool,
    split: f64,
    r: f64,
    g: f64,
    b: f64,
) -> usize {
    assert!(steps <= STEPS && n <= SPARKS && (kind != 3 || n <= AXES));
    BURST.with_borrow_mut(|s| {
        let a = &s.input;
        let out = &mut s.records;
        out.clear();
        let mut live = 0.;
        let cross = kind == 3;
        let inv = 1. / k;
        let arc = Arc {
            origin: [x, y, z],
            gravity: gravity * inv,
        };
        let t = if cross { bt.min(split) } else { bt };
        let drag = exp(-k * t);
        let distance = (1. - drag) * inv;
        // All stars in a shell share segment times, drag and falloff.
        let mut trail = [Trail::default(); STEPS];
        let mut len = 0;
        for (i, seg) in trail.iter_mut().take(steps).enumerate() {
            let time = bt - (i + 1) as f64 * dt;
            if time < 0. || (!cross && time == 0.) {
                break;
            }
            let f = i as f64 / steps as f64;
            let power = if cross {
                1.45
            } else if kind == 1 {
                1.15
            } else {
                1.55
            };
            *seg = Trail {
                time,
                drag: (1. - exp(-k * time)) * inv,
                decay: pow(1. - f, power),
                ember: f * if kind == 1 { 0.55 } else { 0.32 },
                size: 1. - 0.32 * f,
            };
            len += 1;
        }
        let st = bt - split;
        let prev = (st - 0.085).max(0.);
        let sub_inv = 1. / 1.95;
        let (sub, old) = if cross && st >= 0. {
            (
                (1. - exp(-1.95 * st)) * sub_inv,
                (1. - exp(-1.95 * prev)) * sub_inv,
            )
        } else {
            (0., 0.)
        };
        let flash = if cross && (0.0..0.16).contains(&st) {
            exp(-st * 18.) * 1.1 * fade
        } else {
            0.
        };
        for i in 0..n {
            let value = |c: usize| a[i + c * SPARKS] as f64;
            let life = value(6);
            if bt >= life {
                continue;
            }
            let vel = [value(0), value(1), value(2)];
            let mut color = [value(3), value(4), value(5)];
            let size = value(7);
            let phase = value(8);
            let mut head = arc.at(vel, distance, t);
            if head[1] < (if cross { 2. } else { 1.5 }) {
                continue;
            }
            if cross && st >= 0. {
                let life = (life - split).max(0.55);
                if st >= life {
                    continue;
                }
                let u = st / life;
                if st < 0.16 {
                    star(out, head, 5.5 + st * 20., [0.; 3], 1., color, flash)
                }
                let child = Arc {
                    origin: head,
                    gravity: 7.4 * sub_inv,
                };
                let base = arc.speed(vel, drag, 0.35);
                let axis = |d: usize| a[9 * SPARKS + i + d * AXES] as f64;
                let ax = [axis(0), axis(1), axis(2)];
                let l = len3(vel[0], vel[1], vel[2]);
                let dir = vel.map(|f| f / if l == 0. { 1. } else { l });
                let ortho = [
                    dir[1] * ax[2] - dir[2] * ax[1],
                    dir[2] * ax[0] - dir[0] * ax[2],
                    dir[0] * ax[1] - dir[1] * ax[0],
                ];
                for c in 0..4 {
                    let axis = if c < 2 { ax } else { ortho };
                    let mul = if c % 2 == 0 { 18. } else { -18. };
                    let velocity = std::array::from_fn(|j| base[j] + axis[j] * mul);
                    let point = child.at(velocity, sub, st);
                    if point[1] < 1.5 {
                        continue;
                    }
                    let before = child.at(velocity, old, prev);
                    let mut gain = (1. - u * u) * smooth(u, 0.06) * 1.75 * fade;
                    if crackle && u > 0.55 {
                        gain *= if 0.5 + 0.5 * sin(st * 36. + phase * 4. + c as f64 * 1.9) > 0.74 {
                            1.65
                        } else {
                            0.28
                        }
                    }
                    live += gain * 0.7;
                    star(
                        out,
                        point,
                        0.76 * (1. - 0.28 * u),
                        diff(point, before),
                        0.,
                        if c % 2 == 0 { color } else { [r, g, b] },
                        gain,
                    )
                }
                continue;
            }
            let u = bt / if cross { split } else { life };
            let mut gain = (1. - u * u) * smooth(u, 0.05) * 1.82 * fade;
            if !cross {
                if kind == 4 && crackle && u > 0.54 {
                    if 0.5 + 0.5 * sin(bt * 34. + phase * 5.3) > 0.78 {
                        gain *= 1.8;
                        color = [1., 0.96, 0.88]
                    } else {
                        gain *= 0.24
                    }
                } else if kind == 1 && u > 0.38 && !reduce {
                    gain *= 0.68 + 0.42 * sin(bt * 16. + phase * 3.3)
                }
                live += gain;
                if len == 0 {
                    star(
                        out,
                        head,
                        size * (0.7 + 0.35 * (1. - u)),
                        arc.speed(vel, drag, bt.min(0.08)),
                        0.,
                        color,
                        gain,
                    )
                }
            }
            for (j, seg) in trail.iter().take(len).enumerate() {
                let end = arc.at(vel, seg.drag, seg.time);
                let (alpha, sz, tint) = if cross {
                    let alpha = seg.decay * (1.85 - 0.25 * u) * smooth(u, 0.06) * fade;
                    if j == 0 {
                        live += alpha * 2.2
                    }
                    let tint = if j == 0 {
                        color
                    } else {
                        [
                            color[0] * 0.75 + 0.25,
                            color[1] * 0.65 + 0.22,
                            color[2] * 0.55 + 0.12,
                        ]
                    };
                    (alpha, size * (1. - 0.22 * j as f64), tint)
                } else {
                    let e = seg.ember;
                    let tint = [
                        color[0] * (1. - e) + e,
                        color[1] * (1. - e) + 0.62 * e,
                        color[2] * (1. - e) + 0.18 * e,
                    ];
                    (
                        gain * seg.decay * if j == 0 { 1. } else { 0.78 },
                        size * (0.68 + 0.38 * (1. - u)) * seg.size,
                        tint,
                    )
                };
                star(out, head, sz, diff(head, end), 0., tint, alpha);
                head = end
            }
        }
        s.energy = live;
        out.len()
    })
}
