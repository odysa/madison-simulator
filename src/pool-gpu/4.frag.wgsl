diagnostic(off, derivative_uniformity);
struct Pool {
    vp: mat4x4<f32>,
    model: mat4x4<f32>,
    bed: vec4<f32>,
    corner: vec4<f32>,
    side: vec4<f32>,
    params: vec4<f32>,
}

struct FragmentOutput {
    @location(0) result: vec4<f32>,
}

@group(0) @binding(0)
var<uniform> global: Pool;
var<private> result: vec4<f32>;
var<private> p_1: vec3<f32>;
var<private> table_1: vec2<f32>;

fn main_1() {
    var s: f32;
    var r: f32;
    var t: f32;
    var d: f32;
    var shade: f32;
    var q: vec2<f32>;

    let _e15 = p_1;
    s = clamp(-(_e15.x), 0f, 1.44f);
    let _e24 = s;
    r = (0.01f + (0.021f * _e24));
    let _e28 = p_1;
    let _e33 = s;
    let _e36 = r;
    t = (((_e28.z - 0.012f) - (0.024f * _e33)) / _e36);
    let _e39 = p_1;
    let _e43 = r;
    d = ((_e39.z - 0.008f) / _e43);
    let _e47 = t;
    let _e49 = t;
    let _e56 = d;
    let _e58 = d;
    shade = ((0.23f * exp(((-(_e47) * _e49) * 0.82f))) + (0.15f * exp(((-(_e56) * _e58) * 0.46f))));
    let _e66 = shade;
    let _e70 = p_1;
    let _e77 = p_1;
    shade = (_e66 * (smoothstep(-0.005f, 0.015f, -(_e70.x)) * (1f - smoothstep(1.42f, 1.49f, -(_e77.x)))));
    let _e84 = table_1;
    q = ((abs(_e84) - vec2<f32>(1.307f, 0.735f)) + vec2(0.114f));
    let _e94 = shade;
    let _e99 = q;
    shade = (_e94 * (1f - (0.93f * smoothstep(0.112f, 0.12f, length(max(_e99, vec2(0f)))))));
    let _e111 = shade;
    let _e112 = global.params;
    result = vec4<f32>(0.032f, 0.022f, 0.021f, (_e111 * _e112.x));
    return;
}

@fragment
fn main(@location(0) p: vec3<f32>, @location(2) table: vec2<f32>) -> FragmentOutput {
    p_1 = p;
    table_1 = table;
    main_1();
    let _e23 = result;
    return FragmentOutput(_e23);
}
