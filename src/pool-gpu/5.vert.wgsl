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
    @location(0) coord: vec2<f32>,
    @location(1) attr: vec4<f32>,
    @location(2) len: f32,
    @builtin(position) gl_Position: vec4<f32>,
}

@group(0) @binding(0)
var<uniform> global: Pool;
var<private> position_1: vec3<f32>;
var<private> normal_1: vec3<f32>;
var<private> ends_1: vec4<f32>;
var<private> style_1: vec4<f32>;
var<private> coord: vec2<f32>;
var<private> attr: vec4<f32>;
var<private> len: f32;
var<private> gl_Position: vec4<f32>;

fn main_1() {
    var v: vec2<f32>;
    var local: vec2<f32>;
    var dir: vec2<f32>;
    var local_1: f32;
    var extent: f32;
    var p: vec2<f32>;

    let _e19 = ends_1;
    let _e21 = ends_1;
    v = (_e19.zw - _e21.xy);
    let _e25 = v;
    len = length(_e25);
    let _e27 = len;
    if (_e27 > 0.0001f) {
        let _e30 = v;
        let _e31 = len;
        local = (_e30 / vec2(_e31));
    } else {
        local = vec2<f32>(1f, 0f);
    }
    let _e38 = local;
    dir = _e38;
    let _e40 = style_1;
    if (_e40.w > 0f) {
        let _e44 = style_1;
        let _e47 = global.params;
        local_1 = (_e44.w + (8f * _e47.x));
    } else {
        let _e52 = global.params;
        local_1 = (5f * _e52.x);
    }
    let _e56 = local_1;
    extent = _e56;
    let _e59 = len;
    let _e63 = position_1;
    let _e65 = position_1;
    let _e70 = len;
    let _e72 = extent;
    let _e74 = extent;
    coord = (vec2<f32>((0.5f * _e59), 0f) + (vec2<f32>(_e63.x, -(_e65.y)) * vec2<f32>(((0.5f * _e70) + _e72), _e74)));
    let _e78 = ends_1;
    let _e80 = dir;
    let _e81 = coord;
    let _e85 = dir;
    let _e88 = dir;
    let _e91 = coord;
    p = ((_e78.xy + (_e80 * _e81.x)) + (vec2<f32>(-(_e85.y), _e88.x) * _e91.y));
    let _e96 = style_1;
    attr = _e96;
    let _e98 = global.vp;
    let _e99 = p;
    let _e102 = p;
    gl_Position = (_e98 * vec4<f32>(_e99.x, 0.06f, _e102.y, 1f));
    return;
}

@vertex
fn main(@location(0) position: vec3<f32>, @location(1) normal: vec3<f32>, @location(2) ends: vec4<f32>, @location(3) style: vec4<f32>) -> VertexOutput {
    position_1 = position;
    normal_1 = normal;
    ends_1 = ends;
    style_1 = style;
    main_1();
    let _e35 = coord;
    let _e37 = attr;
    let _e39 = len;
    let _e41 = gl_Position;
    return VertexOutput(_e35, _e37, _e39, _e41);
}
