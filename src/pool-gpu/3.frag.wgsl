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
var<private> n_1: vec3<f32>;

fn main_1() {
    var s: f32;
    var N: vec3<f32>;
    var side: f32;
    var grain: f32;
    var pore: f32;
    var shine: f32;
    var silk: f32;
    var body: vec3<f32>;
    var local: vec3<f32>;
    var phase: f32;
    var dart: f32;
    var line: f32;
    var local_1: f32;
    var rim: f32;

    let _e15 = p_1;
    s = -(_e15.x);
    let _e19 = n_1;
    N = normalize(_e19);
    let _e22 = N;
    side = _e22.z;
    let _e25 = s;
    let _e28 = p_1;
    let _e35 = s;
    let _e37 = side;
    grain = sin((((_e25 * 22f) + (_e28.z * 1610f)) + (0.83f * cos(((7f * _e35) + _e37)))));
    let _e45 = grain;
    let _e49 = s;
    let _e55 = s;
    let _e58 = side;
    pore = ((0.4f * cos(((_e45 * 11f) + (36f * _e49)))) + (0.6f * sin(((_e55 * 28f) + (_e58 * 37f)))));
    let _e68 = side;
    shine = exp((-17f * abs((_e68 + 0.39f))));
    let _e78 = N;
    silk = (0.56f + (0.48f * max(0f, dot(_e78, normalize(vec3<f32>(0f, 1f, -0.38f))))));
    let _e96 = grain;
    let _e100 = pore;
    body = (vec3<f32>(0.966f, 0.772f, 0.484f) * ((0.998f + (0.055f * _e96)) + (0.03f * _e100)));
    let _e105 = s;
    if (_e105 < 0.007f) {
        let _e108 = s;
        if (_e108 < 0.003f) {
            local = vec3<f32>(0.094f, 0.6f, 0.687f);
        } else {
            local = vec3<f32>(0.097f, 0.168f, 0.168f);
        }
        let _e120 = local;
        body = _e120;
    } else {
        let _e121 = s;
        if (_e121 < 0.037f) {
            body = vec3<f32>(0.986f, 0.95f, 0.824f);
        } else {
            let _e128 = s;
            if (_e128 < 0.043f) {
                body = vec3<f32>(0.366f, 0.168f, 0.063f);
            } else {
                let _e135 = s;
                if (_e135 > 0.716f) {
                    {
                        let _e138 = N;
                        let _e140 = N;
                        phase = atan2(_e138.z, _e140.y);
                        let _e145 = phase;
                        dart = abs(sin(((2f * _e145) + 0.35f)));
                        let _e152 = s;
                        let _e156 = dart;
                        line = abs(((_e152 - 0.799f) - (0.157f * _e156)));
                        let _e161 = s;
                        let _e164 = dart;
                        if (_e161 > (0.799f + (0.157f * _e164))) {
                            let _e174 = pore;
                            body = (vec3<f32>(0.18f, 0.052f, 0.024f) * (0.87f + (0.19f * _e174)));
                        }
                        let _e178 = line;
                        if (_e178 < 0.006f) {
                            body = vec3<f32>(0.084f, 0.047f, 0.039f);
                        }
                        let _e185 = line;
                        if (_e185 < 0.0022f) {
                            body = vec3<f32>(0.92f, 0.696f, 0.36f);
                        }
                        let _e192 = s;
                        let _e195 = s;
                        if ((_e192 > 1.018f) && (_e195 < 1.305f)) {
                            let _e205 = s;
                            let _e208 = phase;
                            body = (vec3<f32>(0.084f, 0.112f, 0.147f) * (0.88f + (0.19f * cos(((_e205 * 1388f) + _e208)))));
                        }
                        let _e214 = s;
                        let _e217 = s;
                        let _e224 = s;
                        let _e231 = s;
                        if ((((_e214 < 0.752f) || (abs((_e217 - 1.013f)) < 0.009f)) || (abs((_e224 - 1.311f)) < 0.009f)) || (abs((_e231 - 1.411f)) < 0.008f)) {
                            let _e248 = side;
                            let _e255 = grain;
                            body = mix(vec3<f32>(0.326f, 0.216f, 0.087f), vec3<f32>(0.985f, 0.902f, 0.71f), vec3(((0.43f + (0.38f * sin((_e248 * 9f)))) + (0.125f * _e255))));
                        }
                        let _e260 = s;
                        if (_e260 > 1.424f) {
                            body = vec3(0.06f);
                        }
                    }
                }
            }
        }
    }
    let _e265 = body;
    let _e266 = silk;
    let _e272 = shine;
    let _e274 = s;
    if (_e274 > 0.715f) {
        local_1 = 0.41f;
    } else {
        local_1 = 0.22f;
    }
    let _e280 = local_1;
    body = ((_e265 * _e266) + ((vec3<f32>(1f, 0.93f, 0.84f) * _e272) * _e280));
    let _e284 = N;
    rim = (1f - abs(_e284.z));
    let _e289 = body;
    let _e290 = global.params;
    let _e294 = rim;
    let _e295 = fwidth(_e294);
    let _e299 = rim;
    result = vec4<f32>(_e289.x, _e289.y, _e289.z, (_e290.x * smoothstep(0f, max(0.02f, (_e295 * 0.71f)), _e299)));
    return;
}

@fragment
fn main(@location(0) p: vec3<f32>, @location(1) n: vec3<f32>) -> FragmentOutput {
    p_1 = p;
    n_1 = n;
    main_1();
    let _e23 = result;
    return FragmentOutput(_e23);
}
