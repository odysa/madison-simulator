// Middle-distance trunks share the existing bark arena and normal packing.
// Each record is two insertion offsets, the endpoints/radii, then either
// a tube with its material or two intersecting strips and up to three tips.
use super::super::{add, cos, cross, dot, pine_unit, scale, sin, unit, Mesh, STAND, V};
use super::{diff, BARK};
use std::f64::consts::TAU;

#[no_mangle]
pub extern "C" fn stem_mesh(vertices: usize) -> *const usize {
    BARK.with_borrow(|b| {
        STAND.with_borrow_mut(|s| {
            let m = &mut s.mesh;
            m.close = false;
            m.reset(vertices, vertices / 3);
            let (mut v, mut e) = (0, 0);
            for d in b.commands.chunks_exact(20) {
                let (vp, ep) = (d[0] as usize, d[1] as usize);
                b.insert(m, v, vp, e, ep);
                (v, e) = (vp, ep);
                let a = [d[2], d[3], d[4]];
                let z = [d[5], d[6], d[7]];
                if d[10] < 0. {
                    tube(m, a, z, d)
                } else {
                    stem(m, a, z, d)
                }
            }
            b.insert(m, v, b.attributes.len() / 12, e, b.indices.len());
            s.output()
        })
    })
}

fn tube(m: &mut Mesh, a: V, b: V, d: &[f64]) {
    let dir = pine_unit(diff(a, b));
    let right = pine_unit(cross(
        dir,
        if dir[1].abs() > 0.98 {
            [0., 0., 1.]
        } else {
            [0., 1., 0.]
        },
    ));
    let up = cross(dir, right);
    let color = [d[13], d[14], d[15]];
    let sides = (-d[10]) as usize;
    for i in 0..=sides {
        let f = i as f64 / sides as f64;
        let (c, s) = (cos(f * TAU), sin(f * TAU));
        let n = add(scale(right, c), up, s);
        let j = m.pos.len() as u32;
        m.vertex(add(a, n, d[8]), n, color, [f as f32, 0.], d[11]);
        m.vertex(add(b, n, d[9]), n, color, [f as f32, d[12] as f32], d[11]);
        if i != 0 {
            m.index.extend([j - 2, j, j + 1, j - 2, j + 1, j - 1]);
        }
    }
}

fn stem(m: &mut Mesh, p: V, q: V, d: &[f64]) {
    let color = [0.784, 0.726, 0.641];
    let u = unit(diff(p, q));
    let l = unit(cross(
        u,
        if u[1].abs() > 0.96 {
            [1., 0., 0.]
        } else {
            [0., 1., 0.]
        },
    ));
    let v = cross(u, l);
    let base = m.pos.len() as u32 + 2;
    for (k, axis) in [l, v].into_iter().enumerate() {
        let a = add(p, axis, -d[8]);
        let b = add(p, axis, d[8]);
        let c = add(q, axis, d[9]);
        let end = add(q, axis, -d[9]);
        let n = if k == 0 {
            pine_unit(cross(diff(a, b), diff(a, end)))
        } else {
            l
        };
        let s = if k == 0 { 0. } else { 0.47 };
        if k == 0 {
            m.faces([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7])
        }
        for (pt, uv) in [
            (a, [s, 0.]),
            (b, [s + 0.53, 0.]),
            (c, [s + 0.53, 1.]),
            (end, [s, 1.]),
        ] {
            m.vertex(pt, n, color, uv, 11.);
        }
    }
    for t in d[11..].chunks_exact(3).take(d[10] as usize) {
        let point = [t[0], t[1], t[2]];
        let delta = diff(q, point);
        let loss = |axis: V| {
            let s = dot(axis, delta);
            let h = axis[2] * delta[0] - axis[0] * delta[2];
            s * s + 0.79 * (h * h)
        };
        let side = loss(l) < loss(v);
        let start = if side { base } else { base + 4 };
        let j = m.pos.len() as u32;
        m.vertex(
            point,
            if side { scale(v, -1.) } else { l },
            color,
            [if side { 0.265 } else { 0.735 }, 1.37],
            11.,
        );
        if dot(u, delta) > 0. {
            m.index.extend([start + 1, start, j])
        } else {
            m.index.extend([start, start + 1, j])
        }
    }
}
