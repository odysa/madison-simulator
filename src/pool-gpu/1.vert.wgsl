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
    @location(0) uvBall: vec2<f32>,
    @location(1) centre: vec2<f32>,
    @location(2) info: vec4<f32>,
    @builtin(position) gl_Position: vec4<f32>,
}

@group(0) @binding(0)
var<uniform> global: Pool;
var<private> position_1: vec3<f32>;
var<private> normal_1: vec3<f32>;
var<private> ma_1: vec4<f32>;
var<private> mb_1: vec4<f32>;
var<private> mc_1: vec4<f32>;
var<private> md_1: vec4<f32>;
var<private> data_1: vec4<f32>;
var<private> closeBy_1: vec4<f32>;
var<private> uvBall: vec2<f32>;
var<private> centre: vec2<f32>;
var<private> info: vec4<f32>;
var<private> gl_Position: vec4<f32>;

fn main_1() {
    var p: vec3<f32>;

    let _e24 = ma_1;
    let _e25 = mb_1;
    let _e26 = mc_1;
    let _e27 = md_1;
    centre = mat4x4<f32>(vec4<f32>(_e24.x, _e24.y, _e24.z, _e24.w), vec4<f32>(_e25.x, _e25.y, _e25.z, _e25.w), vec4<f32>(_e26.x, _e26.y, _e26.z, _e26.w), vec4<f32>(_e27.x, _e27.y, _e27.z, _e27.w))[3].xz;
    let _e51 = data_1;
    info = _e51;
    let _e52 = position_1;
    let _e54 = position_1;
    uvBall = (vec2<f32>(_e52.x, -(_e54.y)) * 2.65f);
    let _e61 = ma_1;
    let _e62 = mb_1;
    let _e63 = mc_1;
    let _e64 = md_1;
    let _e88 = data_1;
    let _e90 = uvBall;
    let _e93 = uvBall;
    p = (mat4x4<f32>(vec4<f32>(_e61.x, _e61.y, _e61.z, _e61.w), vec4<f32>(_e62.x, _e62.y, _e62.z, _e62.w), vec4<f32>(_e63.x, _e63.y, _e63.z, _e63.w), vec4<f32>(_e64.x, _e64.y, _e64.z, _e64.w))[3].xyz + (_e88.y * vec3<f32>(_e90.x, 0f, _e93.y)));
    let _e100 = global.vp;
    let _e101 = p;
    gl_Position = (_e100 * vec4<f32>(_e101.x, _e101.y, _e101.z, 1f));
    return;
}

@vertex
fn main(@location(0) position: vec3<f32>, @location(1) normal: vec3<f32>, @location(4) ma: vec4<f32>, @location(5) mb: vec4<f32>, @location(6) mc: vec4<f32>, @location(7) md: vec4<f32>, @location(2) data: vec4<f32>, @location(3) closeBy: vec4<f32>) -> VertexOutput {
    position_1 = position;
    normal_1 = normal;
    ma_1 = ma;
    mb_1 = mb;
    mc_1 = mc;
    md_1 = md;
    data_1 = data;
    closeBy_1 = closeBy;
    main_1();
    let _e51 = uvBall;
    let _e53 = centre;
    let _e55 = info;
    let _e57 = gl_Position;
    return VertexOutput(_e51, _e53, _e55, _e57);
}
