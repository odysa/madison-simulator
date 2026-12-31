diagnostic(off, derivative_uniformity);
struct Pool {
    vp: mat4x4<f32>,
    model: mat4x4<f32>,
    bed: vec4<f32>,
    corner: vec4<f32>,
    side: vec4<f32>,
    params: vec4<f32>,
}

struct VertexOutput {
    @location(0) p: vec3<f32>,
    @location(1) n: vec3<f32>,
    @builtin(position) gl_Position: vec4<f32>,
}

@group(0) @binding(0)
var<uniform> global: Pool;
var<private> position_1: vec3<f32>;
var<private> normal_1: vec3<f32>;
var<private> p: vec3<f32>;
var<private> n: vec3<f32>;
var<private> gl_Position: vec4<f32>;

fn main_1() {
    let _e16 = position_1;
    p = _e16;
    let _e17 = normal_1;
    n = _e17;
    let _e19 = global.vp;
    let _e20 = global.model;
    let _e22 = p;
    gl_Position = ((_e19 * _e20) * vec4<f32>(_e22.x, _e22.y, _e22.z, 1f));
    return;
}

@vertex
fn main(@location(0) position: vec3<f32>, @location(1) normal: vec3<f32>) -> VertexOutput {
    position_1 = position;
    normal_1 = normal;
    main_1();
    let _e25 = p;
    let _e27 = n;
    let _e29 = gl_Position;
    return VertexOutput(_e25, _e27, _e29);
}
