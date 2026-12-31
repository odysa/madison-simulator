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
    @location(4) ba: vec3<f32>,
    @location(5) bb: vec3<f32>,
    @location(6) bc: vec3<f32>,
    @location(3) neighbours: vec4<f32>,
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
var<private> ba: vec3<f32>;
var<private> bb: vec3<f32>;
var<private> bc: vec3<f32>;
var<private> neighbours: vec4<f32>;
var<private> gl_Position: vec4<f32>;

fn main_1() {
    var p: vec3<f32>;

    let _e28 = ma_1;
    let _e29 = mb_1;
    let _e30 = mc_1;
    let _e31 = md_1;
    centre = mat4x4<f32>(vec4<f32>(_e28.x, _e28.y, _e28.z, _e28.w), vec4<f32>(_e29.x, _e29.y, _e29.z, _e29.w), vec4<f32>(_e30.x, _e30.y, _e30.z, _e30.w), vec4<f32>(_e31.x, _e31.y, _e31.z, _e31.w))[3].xz;
    let _e55 = data_1;
    info = _e55;
    let _e56 = ma_1;
    ba = _e56.xyz;
    let _e58 = mb_1;
    bb = _e58.xyz;
    let _e60 = mc_1;
    bc = _e60.xyz;
    let _e62 = closeBy_1;
    neighbours = _e62;
    let _e63 = position_1;
    let _e65 = position_1;
    uvBall = (vec2<f32>(_e63.x, -(_e65.y)) * 1.16f);
    let _e72 = ma_1;
    let _e73 = mb_1;
    let _e74 = mc_1;
    let _e75 = md_1;
    let _e99 = data_1;
    let _e101 = uvBall;
    let _e104 = uvBall;
    p = (mat4x4<f32>(vec4<f32>(_e72.x, _e72.y, _e72.z, _e72.w), vec4<f32>(_e73.x, _e73.y, _e73.z, _e73.w), vec4<f32>(_e74.x, _e74.y, _e74.z, _e74.w), vec4<f32>(_e75.x, _e75.y, _e75.z, _e75.w))[3].xyz + (_e99.y * vec3<f32>(_e101.x, 0f, _e104.y)));
    let _e111 = global.vp;
    let _e112 = p;
    gl_Position = (_e111 * vec4<f32>(_e112.x, _e112.y, _e112.z, 1f));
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
    let _e59 = uvBall;
    let _e61 = centre;
    let _e63 = info;
    let _e65 = ba;
    let _e67 = bb;
    let _e69 = bc;
    let _e71 = neighbours;
    let _e73 = gl_Position;
    return VertexOutput(_e59, _e61, _e63, _e65, _e67, _e69, _e71, _e73);
}
