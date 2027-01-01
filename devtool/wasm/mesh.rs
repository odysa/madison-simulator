// WebGPU's vertex ABI in native-mesh.js. Keep the two float32 UVs on the
// eye path and use exactly Three's *truncating* half conversion (including
// negative zero and denormals). Rust's normal f16 conversion rounds instead.
use std::cell::RefCell;

#[inline]
pub(super) fn half(v: f32) -> u32 {
    let bits = v.to_bits();
    let sign = (bits >> 16) & 0x8000;
    let mag = bits & 0x7fff_ffff;
    let e = mag >> 23;
    let m = mag & 0x7f_ffff;
    sign | if (113..=142).contains(&e) {
        (mag >> 13) - (112 << 10)
    } else if e < 103 {
        0
    } else if e <= 112 {
        (0x80_0000 | m) >> (126 - e)
    } else if mag > 0x7f80_0000 {
        0x7c00 | (m >> 13)
    } else {
        0x7bff
    }
}

#[inline]
fn pair(x: f32, y: f32) -> u32 {
    half(x) | (half(y) << 16)
}

#[derive(Default)]
struct Mesh {
    // Each 8192-vertex page holds XYZ, UV, layer, normal, tint, hinge
    // and up to four packed byte streams. Only used planes are copied.
    data: Vec<f32>,
    packed: Vec<u32>,
}
thread_local! { static MESH:RefCell<Mesh> = RefCell::default(); }

#[no_mangle]
pub extern "C" fn mesh_input(page: usize, words: usize) -> *mut f32 {
    MESH.with_borrow_mut(|s| {
        if s.data.len() < 20 * page {
            s.data.resize(20 * page, 0.0)
        }
        if s.packed.len() < words {
            s.packed.resize(words, 0)
        }
        s.data.as_mut_ptr()
    })
}

#[inline]
fn scaled(x: f32, scale: f32) -> f32 {
    if scale == 1.0 {
        x
    } else {
        (x / scale).max(-1.0)
    }
}

#[inline]
fn byte(word: u32, i: u32) -> f32 {
    ((word >> (8 * i)) & 255) as f32
}

// A pair of five-bit mimic weights fits exactly in one half.
#[inline]
fn mimic(word: u32, i: u32) -> f32 {
    let weight = |j| ((byte(word, j) as u32 * 31 + 127) / 255) as f32;
    weight(i) + 32.0 * weight(i + 1)
}

#[no_mangle]
pub extern "C" fn mesh_pack(
    start: usize,
    count: usize,
    flags: u32,
    normal: f32,
    tint: f32,
    hinge: f32,
) -> *const u32 {
    MESH.with_borrow_mut(|s| {
        let a = &s.data;
        let n = a.len() / 20;
        let out = &mut s.packed[start..];
        let coords = &a[..3 * n];
        let uv = &a[3 * n..5 * n];
        let layer = &a[5 * n..6 * n];
        let normal_in = &a[6 * n..9 * n];
        let tint_in = &a[9 * n..13 * n];
        let hinge_in = &a[13 * n..16 * n];
        let extra = &a[16 * n..];
        let has_uv = flags & 1 != 0;
        let has_layer = flags & 2 != 0;
        let t_size = ((flags >> 2) & 7) as usize;
        let h_size = ((flags >> 5) & 3) as usize;
        let cut = flags & 128 != 0;
        let stride = if cut { 5 } else { 11 };
        for (i, dst) in out[..count * stride].chunks_exact_mut(stride).enumerate() {
            let k = i * 3;
            dst[0] = coords[k].to_bits();
            dst[1] = coords[k + 1].to_bits();
            dst[2] = coords[k + 2].to_bits();
            let u = if has_uv { uv[i * 2] } else { 0. };
            let v = if has_uv { uv[i * 2 + 1] } else { 0. };
            let mut tile = if has_layer { layer[i] } else { 0. };
            if cut {
                dst[3] = pair(u, v);
                dst[4] = half(tile);
                continue;
            }
            dst[3] = u.to_bits();
            dst[4] = v.to_bits();
            let mut code = 0.;
            let mut fourth = 0.;
            if flags & 256 != 0 {
                let opening = extra[i].to_bits();
                code = byte(opening, 2);
                let height = byte(opening, 3);
                fourth = if byte(opening, 1) == 0. {
                    -height
                } else {
                    height
                };
            }
            let mut rgb = [1.; 3];
            let mut offset = [0.; 3];
            if flags & 512 != 0 {
                let ids = extra[n + i].to_bits();
                let w = extra[2 * n + i].to_bits();
                rgb = [byte(w, 0) / 255., byte(w, 1) / 255., byte(w, 2) / 255.];
                offset = [
                    byte(ids, 0) + 16. * byte(ids, 1),
                    byte(ids, 2) + 16. * byte(ids, 3),
                    byte(w, 3) / 255.,
                ];
                if flags & 1024 != 0 {
                    let face = extra[3 * n + i].to_bits();
                    code = mimic(face, 0);
                    fourth = mimic(face, 2);
                    if tile == 0. && byte(face, 3) > 127. {
                        tile = 128. - byte(face, 3);
                    }
                }
            } else {
                if t_size != 0 {
                    let j = t_size * i;
                    rgb = [
                        scaled(tint_in[j], tint),
                        scaled(tint_in[j + 1], tint),
                        scaled(tint_in[j + 2], tint),
                    ];
                }
                if h_size != 0 {
                    let j = h_size * i;
                    offset[0] = scaled(hinge_in[j], hinge);
                    if h_size > 1 {
                        offset[1] = scaled(hinge_in[j + 1], hinge);
                    }
                    if h_size > 2 {
                        offset[2] = scaled(hinge_in[j + 2], hinge);
                    }
                }
            }
            if normal == 0. {
                dst[5] = pair(0., 1.);
                dst[6] = pair(0., code);
            } else {
                dst[5] = pair(
                    scaled(normal_in[k], normal),
                    scaled(normal_in[k + 1], normal),
                );
                dst[6] = pair(scaled(normal_in[k + 2], normal), code);
            }
            dst[7] = pair(rgb[0], rgb[1]);
            dst[8] = pair(rgb[2], tile);
            dst[9] = pair(offset[0], offset[1]);
            dst[10] = pair(offset[2], fourth);
        }
        s.packed.as_ptr()
    })
}
