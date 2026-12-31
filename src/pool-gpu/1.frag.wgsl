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
var<private> uvBall_1: vec2<f32>;
var<private> centre_1: vec2<f32>;
var<private> info_1: vec4<f32>;

fn penumbra(lightX: f32) -> f32 {
    var lightX_1: f32;
    var q: vec2<f32>;

    lightX_1 = lightX;
    let _e18 = uvBall_1;
    let _e19 = centre_1;
    let _e20 = lightX_1;
    q = (_e18 - ((_e19 - vec2<f32>(_e20, -0.22f)) * 0.78f));
    let _e32 = q;
    let _e33 = q;
    return (1f - smoothstep(0.49f, 1.56f, dot(_e32, _e33)));
}

fn main_1() {
    var d: f32;
    var opacity: f32;
    var lip: vec2<f32>;

    let _e16 = uvBall_1;
    let _e17 = uvBall_1;
    d = dot(_e16, _e17);
    let _e21 = d;
    let _e30 = penumbra(-0.706f);
    let _e32 = penumbra(0.706f);
    let _e35 = penumbra(0f);
    opacity = ((0.82f * exp((-(_e21) * 0.91f))) + (0.204f * ((_e30 + _e32) + _e35)));
    let _e40 = global.bed;
    let _e42 = centre_1;
    let _e43 = info_1;
    let _e45 = uvBall_1;
    lip = (_e40.xy - abs((_e42 + (_e43.y * _e45))));
    let _e51 = opacity;
    let _e57 = lip;
    let _e59 = lip;
    opacity = (_e51 * (0.28f + (0.72f * smoothstep(-0.008f, 0.005f, min(_e57.x, _e59.y)))));
    let _e69 = opacity;
    let _e70 = info_1;
    let _e73 = info_1;
    result = vec4<f32>(0.002f, 0.025f, 0.022f, ((_e69 * _e70.z) * _e73.w));
    return;
}

@fragment
fn main(@location(0) uvBall: vec2<f32>, @location(1) centre: vec2<f32>, @location(2) info: vec4<f32>) -> FragmentOutput {
    uvBall_1 = uvBall;
    centre_1 = centre;
    info_1 = info;
    main_1();
    let _e27 = result;
    return FragmentOutput(_e27);
}
