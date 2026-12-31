// Pack moved triangles, then refit the same threaded hierarchy in reverse.
// Input words: transformed XYZ, triangle offsets, colors, rest nodes.
// Output floats: refitted nodes followed by 16-float triangle records.
use std::cell::RefCell;

#[derive(Default)]
struct Scratch {
    input: Vec<u32>,
    words: usize,
    output: Vec<f32>,
}

thread_local! {static MOTION:RefCell<Scratch> = RefCell::default();}

#[no_mangle]
pub extern "C" fn motion_input(words: usize) -> *mut u32 {
    MOTION.with_borrow_mut(|s| {
        // Rotating between differently sized meshes should not clear
        // buffers which the caller or this kernel overwrites in full.
        if words > s.input.len() {
            s.input.resize(words, 0);
        }
        s.words = words;
        s.input.as_mut_ptr()
    })
}

#[no_mangle]
pub extern "C" fn motion_refit(
    coords: usize,
    count: usize,
    start: usize,
    first: usize,
) -> *const f32 {
    MOTION.with_borrow_mut(|s| {
        let (xyz, rest) = s.input[..s.words].split_at(coords);
        let (faces, rest) = rest.split_at(count * 3);
        let (colors, nodes) = rest.split_at(count);
        let out = &mut s.output;
        let len = nodes.len() + 16 * count;
        if len > out.len() {
            out.resize(len, 0.);
        }
        let (tree, records) = out.split_at_mut(nodes.len());
        let point = |v: u32, axis: usize| f32::from_bits(xyz[v as usize + axis]);
        for ((face, color), row) in faces
            .chunks_exact(3)
            .zip(colors)
            .zip(records.chunks_exact_mut(16))
        {
            for axis in 0..3 {
                let origin = point(face[0], axis);
                row[axis] = origin;
                row[4 + axis] = point(face[1], axis) - origin;
                row[8 + axis] = point(face[2], axis) - origin;
            }
            row[3] = *color as f32;
            row[7] = 0.;
            row[11..].fill(0.);
        }
        for (idx, node) in nodes.chunks_exact(8).enumerate().rev() {
            let k = 8 * idx;
            let f = f32::from_bits(node[7]) as usize;
            tree[k + 3] = f32::from_bits(node[3]) + start as f32;
            if f == 0 {
                tree[k + 7] = 0.;
                let left = k + 8;
                let right = (tree[left + 3] as usize - start) * 4;
                for axis in 0..3 {
                    tree[k + axis] = tree[left + axis].min(tree[right + axis]);
                    tree[k + axis + 4] = tree[left + axis + 4].max(tree[right + axis + 4]);
                }
            } else {
                tree[k + 7] = (f + 8 * first) as f32;
                let begin = 3 * (f >> 3);
                let vertices = &faces[begin..begin + 3 * (f & 7)];
                let mut low = [f32::INFINITY; 3];
                let mut high = [f32::NEG_INFINITY; 3];
                for &vertex in vertices {
                    for axis in 0..3 {
                        let value = point(vertex, axis);
                        if value < low[axis] {
                            low[axis] = value;
                        }
                        if value > high[axis] {
                            high[axis] = value;
                        }
                    }
                }
                for axis in 0..3 {
                    // Apply the same f64 edge padding as the JS shader input.
                    tree[k + axis] = (low[axis] as f64 - 0.00075) as f32;
                    tree[k + axis + 4] = (high[axis] as f64 + 0.00075) as f32;
                }
            }
        }
        out.as_ptr()
    })
}
