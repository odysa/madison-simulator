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
    @location(2) table: vec2<f32>,
    @builtin(position) gl_Position: vec4<f32>,
}

@group(0) @binding(0)
var<uniform> global: Pool;
var<private> position_1: vec3<f32>;
var<private> normal_1: vec3<f32>;
var<private> p: vec3<f32>;
var<private> n: vec3<f32>;
var<private> table: vec2<f32>;
var<private> gl_Position: vec4<f32>;

fn main_1() {
    let _e17 = position_1;
    p = _e17;
    let _e18 = normal_1;
    n = _e18;
    let _e19 = global.model;
    let _e20 = position_1;
    table = (_e19 * vec4<f32>(_e20.x, _e20.y, _e20.z, 1f)).xz;
    let _e29 = global.vp;
    let _e30 = global.model;
    let _e32 = p;
    gl_Position = ((_e29 * _e30) * vec4<f32>(_e32.x, _e32.y, _e32.z, 1f));
    return;
}

@vertex
fn main(@location(0) position: vec3<f32>, @location(1) normal: vec3<f32>) -> VertexOutput {
    position_1 = position;
    normal_1 = normal;
    main_1();
    let _e27 = p;
    let _e29 = n;
    let _e31 = table;
    let _e33 = gl_Position;
    return VertexOutput(_e27, _e29, _e31, _e33);
}
