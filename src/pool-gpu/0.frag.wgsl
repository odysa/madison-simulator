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
@group(0) @binding(1)
var img: texture_2d<f32>;
@group(0) @binding(2)
var smp: sampler;
var<private> p_1: vec3<f32>;
var<private> n_1: vec3<f32>;

fn edge(a: f32, b: f32, x: f32) -> f32 {
    var a_1: f32;
    var b_1: f32;
    var x_1: f32;

    a_1 = a;
    b_1 = b;
    x_1 = x;
    let _e23 = a_1;
    let _e24 = b_1;
    let _e25 = x_1;
    return smoothstep(_e23, _e24, _e25);
}

fn rounded(v: vec2<f32>, dims: vec2<f32>, r: f32) -> f32 {
    var v_1: vec2<f32>;
    var dims_1: vec2<f32>;
    var r_1: f32;
    var q: vec2<f32>;

    v_1 = v;
    dims_1 = dims;
    r_1 = r;
    let _e23 = v_1;
    let _e25 = dims_1;
    let _e27 = r_1;
    q = ((abs(_e23) - _e25) + vec2(_e27));
    let _e31 = q;
    let _e36 = q;
    let _e38 = q;
    let _e44 = r_1;
    return ((length(max(_e31, vec2(0f))) + min(max(_e36.x, _e38.y), 0f)) - _e44);
}

fn gauss(v_2: vec2<f32>) -> f32 {
    var v_3: vec2<f32>;

    v_3 = v_2;
    let _e19 = v_3;
    let _e20 = v_3;
    return exp(-(dot(_e19, _e20)));
}

fn lightPool(pos: vec2<f32>) -> f32 {
    var pos_1: vec2<f32>;
    var d: vec2<f32>;

    pos_1 = pos;
    let _e19 = pos_1;
    d = (_e19 * vec2<f32>(1.8f, 1.44f));
    let _e25 = d;
    let _e26 = gauss(_e25);
    let _e27 = d;
    let _e32 = gauss((_e27 + vec2<f32>(1.27f, 0f)));
    let _e34 = d;
    let _e39 = gauss((_e34 - vec2<f32>(1.27f, 0f)));
    return ((_e26 + _e32) + _e39);
}

fn hollow(pos_2: vec2<f32>) -> f32 {
    var pos_3: vec2<f32>;
    var v_4: vec2<f32>;

    pos_3 = pos_2;
    let _e19 = pos_3;
    v_4 = abs(_e19);
    let _e22 = v_4;
    let _e23 = global.corner;
    let _e28 = global.corner;
    let _e32 = v_4;
    let _e33 = global.side;
    let _e38 = global.side;
    return min((length((_e22 - _e23.xy)) - _e28.z), (length((_e32 - _e33.xy)) - _e38.z));
}

fn floorFinish(pos_4: vec2<f32>) -> vec3<f32> {
    var pos_5: vec2<f32>;
    var q_1: vec2<f32>;
    var gap: f32;
    var shade: f32;
    var warm: f32;
    var stone: vec3<f32> = vec3<f32>(0.677f, 0.555f, 0.418f);
    var a_2: vec3<f32>;
    var b_2: vec3<f32>;
    var grain: f32;
    var grid: vec2<f32>;
    var corner2_: vec2<f32>;
    var spill: vec3<f32>;

    pos_5 = pos_4;
    let _e19 = pos_5;
    q_1 = (_e19 + vec2<f32>(0.21f, 0.13f));
    let _e25 = pos_5;
    let _e30 = rounded(_e25, vec2<f32>(1.3f, 0.735f), 0.127f);
    gap = _e30;
    let _e37 = gap;
    let _e38 = edge(-0.05f, 0.37f, _e37);
    shade = (0.42f + (0.58f * _e38));
    let _e44 = pos_5;
    let _e54 = gauss(((_e44 + vec2<f32>(0.55f, -0.25f)) * vec2<f32>(0.68f, 0.72f)));
    warm = (0.47f + (0.25f * _e54));
    let _e63 = q_1;
    let _e66 = textureSample(img, smp, (_e63 * 0.22f));
    a_2 = _e66.yzw;
    let _e69 = q_1;
    let _e72 = textureSample(img, smp, (_e69 * 0.53f));
    b_2 = _e72.yzw;
    let _e75 = q_1;
    let _e78 = textureSample(img, smp, (_e75 * 0.96f));
    grain = _e78.y;
    let _e81 = stone;
    let _e84 = grain;
    let _e88 = b_2;
    let _e93 = a_2;
    stone = (_e81 * (((0.91f + (0.067f * _e84)) + (0.08f * _e88.x)) + (0.069f * _e93.y)));
    let _e98 = stone;
    let _e105 = b_2;
    let _e107 = edge(0.65f, 0.88f, _e105.y);
    stone = (_e98 + (vec3<f32>(0.163f, 0.14f, 0.11f) * _e107));
    let _e110 = stone;
    let _e115 = a_2;
    let _e117 = edge(0.71f, 0.92f, _e115.z);
    let _e123 = b_2;
    let _e125 = edge(0.71f, 0.94f, _e123.z);
    stone = (_e110 * ((1f - (0.31f * _e117)) - (0.22f * _e125)));
    let _e129 = stone;
    let _e134 = gap;
    let _e136 = gap;
    let _e144 = grain;
    stone = (_e129 + ((vec3<f32>(0.16f, 0.122f, 0.079f) * exp(((-(_e134) * _e136) * 25f))) * (0.13f + (0.81f * _e144))));
    let _e149 = q_1;
    grid = abs((fract((_e149 * 1.6f)) - vec2(0.5f)));
    let _e158 = stone;
    let _e163 = grid;
    let _e165 = grid;
    let _e168 = edge(0.001f, 0.005f, min(_e163.x, _e165.y));
    stone = (_e158 * (0.84f + (0.16f * _e168)));
    let _e172 = pos_5;
    corner2_ = (abs(_e172) - vec2<f32>(1.446f, 0.625f));
    let _e183 = corner2_;
    let _e188 = gauss((_e183 * vec2<f32>(3f, 5.3f)));
    spill = (vec3<f32>(0.083f, 0.065f, 0.04f) * _e188);
    let _e191 = spill;
    let _e196 = pos_5;
    let _e207 = gauss(((_e196 - vec2<f32>(-1.78f, -0.16f)) * vec2<f32>(3f, 2.2f)));
    spill = (_e191 + (vec3<f32>(0.112f, 0.063f, 0.022f) * _e207));
    let _e210 = spill;
    let _e215 = pos_5;
    let _e224 = gauss(((_e215 - vec2<f32>(1.71f, 0.09f)) * vec2<f32>(3.5f, 2.1f)));
    spill = (_e210 + (vec3<f32>(0.083f, 0.058f, 0.036f) * _e224));
    let _e227 = stone;
    let _e228 = warm;
    let _e230 = spill;
    let _e232 = shade;
    let _e238 = gap;
    let _e239 = edge(0.16f, 1.26f, _e238);
    return ((((_e227 * _e228) + _e230) * _e232) * (1f - (0.59f * _e239)));
}

fn baize(pos_6: vec2<f32>, lip: f32, cut: f32, rail: bool) -> vec3<f32> {
    var pos_7: vec2<f32>;
    var lip_1: f32;
    var cut_1: f32;
    var rail_1: bool;
    var q_2: vec2<f32>;
    var uv: vec2<f32>;
    var fuzz: vec3<f32>;
    var nap: vec3<f32>;
    var mottle: vec3<f32>;
    var lamp: f32;
    var wear: f32;
    var grain_1: f32;
    var glow: f32;
    var teal: vec3<f32> = vec3<f32>(0.043f, 0.534f, 0.543f);
    var N: vec3<f32>;
    var u: f32;
    var lighting: f32;
    var inset: f32;
    var opening: f32;
    var spot: f32;
    var chalk: f32;
    var thread: f32;

    pos_7 = pos_6;
    lip_1 = lip;
    cut_1 = cut;
    rail_1 = rail;
    let _e25 = pos_7;
    q_2 = abs(_e25);
    let _e28 = pos_7;
    uv = (_e28 * vec2<f32>(0.765f, 1.025f));
    let _e34 = uv;
    let _e35 = textureSample(img, smp, _e34);
    fuzz = _e35.yzw;
    let _e38 = uv;
    let _e41 = textureSample(img, smp, (_e38 * 0.47f));
    nap = _e41.yzw;
    let _e44 = uv;
    let _e47 = textureSample(img, smp, (_e44 * 0.025f));
    mottle = _e47.yzw;
    let _e50 = pos_7;
    let _e51 = lightPool(_e50);
    lamp = _e51;
    let _e54 = nap;
    let _e58 = mottle;
    let _e63 = mottle;
    wear = (((0.017f * _e54.x) + (0.018f * _e58.y)) + (0.012f * _e63.z));
    let _e68 = fuzz;
    let _e74 = fuzz;
    let _e81 = nap;
    grain_1 = ((((_e68.x - 0.5f) * 0.067f) + ((_e74.z - 0.5f) * 0.042f)) + ((_e81.z - 0.5f) * 0.032f));
    let _e91 = lamp;
    let _e95 = pos_7;
    let _e100 = gauss((_e95 + vec2<f32>(0.65f, 0.33f)));
    glow = ((0.618f + (0.305f * _e91)) + (0.067f * _e100));
    let _e109 = rail_1;
    if _e109 {
        {
            let _e110 = n_1;
            N = normalize(_e110);
            let _e113 = lip_1;
            u = clamp((-(_e113) / 0.061f), 0f, 1f);
            let _e123 = N;
            let _e128 = N;
            lighting = ((0.85f + (0.09f * _e123.y)) - (0.18f * dot(_e128.xz, vec2<f32>(0.42f, 0.86f))));
            let _e144 = u;
            let _e150 = gauss(vec2<f32>((6f * (_e144 - 0.19f)), 0f));
            let _e154 = u;
            teal = (vec3<f32>(0.053f, 0.471f, 0.463f) * ((0.97f + (0.245f * _e150)) - (0.34f * pow(_e154, 3f))));
            let _e160 = teal;
            let _e161 = lighting;
            let _e165 = N;
            teal = (_e160 * (_e161 * max(0.56f, (0.95f + (0.12f * _e165.y)))));
            let _e172 = teal;
            let _e177 = N;
            teal = (_e172 + (vec3<f32>(0.15f, 0.17f, 0.151f) * pow(max(dot(_e177, normalize(vec3<f32>(-0.185f, 0.88f, -0.5f))), 0f), 15f)));
            let _e192 = teal;
            let _e197 = u;
            let _e203 = edge(0.0002f, 0.0025f, (abs((_e197 - 0.88f)) * 0.062f));
            teal = (_e192 * (0.72f + (0.28f * _e203)));
            let _e207 = teal;
            let _e212 = cut_1;
            let _e213 = edge(0.002f, 0.017f, _e212);
            teal = (_e207 * (0.55f + (0.45f * _e213)));
        }
    } else {
        {
            let _e217 = lip_1;
            inset = max(_e217, 0f);
            let _e224 = cut_1;
            let _e225 = edge(-0.005f, 0.026f, _e224);
            opening = _e225;
            let _e227 = glow;
            let _e230 = inset;
            let _e237 = inset;
            let _e244 = opening;
            glow = (_e227 * (1f - (((0.56f * exp((-(_e230) * 114f))) + (0.19f * exp((-(_e237) * 30f)))) * _e244)));
            let _e248 = glow;
            let _e254 = cut_1;
            let _e255 = edge(-0.003f, 0.016f, _e254);
            glow = (_e248 * (0.26f + (0.74f * _e255)));
            let _e259 = pos_7;
            spot = length((_e259 - vec2<f32>(0.565f, 0f)));
            let _e270 = teal;
            let _e273 = spot;
            let _e274 = edge(0.009f, 0.0105f, _e273);
            teal = mix(vec3<f32>(0.028f, 0.153f, 0.15f), _e270, vec3(_e274));
            let _e277 = wear;
            let _e279 = q_2;
            let _e285 = pos_7;
            let _e290 = gauss(vec2<f32>(((_e279.x - 0.565f) * 8f), (_e285.y * 12f)));
            wear = (_e277 + (0.019f * _e290));
            let _e293 = wear;
            let _e295 = pos_7;
            let _e301 = pos_7;
            let _e308 = gauss(vec2<f32>(((_e295.x + 0.6f) * 3f), ((_e301.y + 0.036f) * 115f)));
            wear = (_e293 + (0.016f * _e308));
            let _e311 = pos_7;
            let _e316 = textureSample(img, smp, (_e311 * vec2<f32>(0.019f, 0.044f)));
            chalk = _e316.y;
            let _e319 = wear;
            let _e323 = chalk;
            let _e324 = edge(0.746f, 0.916f, _e323);
            let _e326 = nap;
            wear = (_e319 + ((0.052f * _e324) * _e326.x));
            let _e330 = teal;
            let _e335 = pos_7;
            let _e340 = gauss((_e335 * vec2<f32>(2f, 2.41f)));
            teal = (_e330 + (vec3<f32>(0.046f, 0.037f, 0.021f) * _e340));
            let _e344 = pos_7;
            let _e348 = pos_7;
            thread = sin(((2310f * _e344.x) + (2110f * _e348.y)));
            let _e354 = grain_1;
            let _e355 = thread;
            let _e361 = pos_7;
            let _e363 = fwidth(_e361.x);
            let _e364 = edge(0.0011f, 0.0018f, _e363);
            grain_1 = (_e354 + ((_e355 * 0.009f) * (1f - _e364)));
        }
    }
    let _e368 = teal;
    let _e369 = glow;
    let _e371 = grain_1;
    let _e379 = wear;
    let _e388 = grain_1;
    return (((_e368 * (_e369 + (0.72f * _e371))) + (vec3<f32>(0.65f, 0.75f, 0.68f) * (_e379 - 0.024f))) + (vec3<f32>(0.38f, 0.52f, 0.49f) * _e388));
}

fn nickel(pos_8: vec2<f32>, N_1: vec3<f32>, border: f32, joint: f32) -> vec3<f32> {
    var pos_9: vec2<f32>;
    var N_2: vec3<f32>;
    var border_1: f32;
    var joint_1: f32;
    var q_3: vec2<f32>;
    var v_5: vec2<f32>;
    var brush: f32;
    var turn: f32;
    var wave: f32;
    var s: f32;
    var metal: vec3<f32>;
    var local: vec2<f32>;
    var local_1: vec2<f32>;
    var slot: vec2<f32>;
    var r_2: f32;
    var bar: f32;
    var head: f32;

    pos_9 = pos_8;
    N_2 = N_1;
    border_1 = border;
    joint_1 = joint;
    let _e25 = pos_9;
    q_3 = abs(_e25);
    let _e28 = pos_9;
    let _e30 = pos_9;
    v_5 = vec2<f32>(_e28.x, _e30.y);
    let _e34 = q_3;
    let _e36 = q_3;
    if ((_e34.x - _e36.y) > 0.54f) {
        let _e41 = v_5;
        v_5 = _e41.yx;
    }
    let _e43 = v_5;
    let _e48 = textureSample(img, smp, (_e43 * vec2<f32>(0.62f, 1.1f)));
    brush = _e48.x;
    let _e51 = q_3;
    let _e56 = q_3;
    turn = atan2((_e51.y - 0.598f), max(0.002f, (_e56.x - 1.149f)));
    let _e63 = v_5;
    let _e67 = v_5;
    wave = sin(((_e63.x * 24f) + (_e67.y * 8.4f)));
    let _e75 = pos_9;
    let _e79 = pos_9;
    let _e87 = pos_9;
    let _e91 = pos_9;
    s = ((0.24f * sin(((_e75.x * 7f) + (_e79.y * 5f)))) + (0.11f * cos(((_e87.y * 19f) + (_e91.x * 8f)))));
    let _e100 = s;
    let _e102 = wave;
    let _e106 = border_1;
    s = (_e100 + ((0.14f * _e102) + (0.11f * cos((95f * _e106)))));
    let _e112 = s;
    let _e115 = turn;
    let _e121 = q_3;
    let _e123 = edge(1.132f, 1.23f, _e121.x);
    s = (_e112 + ((0.4f * cos((3f * _e115))) * _e123));
    let _e126 = s;
    let _e128 = N_2;
    let _e139 = N_2;
    s = (_e126 + ((0.41f * dot(_e128.xz, vec2<f32>(-0.56f, -0.61f))) - (0.39f * (1f - _e139.y))));
    let _e145 = s;
    let _e147 = border_1;
    let _e155 = border_1;
    let _e156 = edge(0.003f, 0.023f, _e155);
    s = (_e145 + ((0.24f * sin((_e147 * 307f))) * (1f - _e156)));
    let _e171 = s;
    let _e172 = edge(-0.68f, 0.64f, _e171);
    metal = mix(vec3<f32>(0.201f, 0.182f, 0.162f), vec3<f32>(0.866f, 0.833f, 0.774f), vec3(_e172));
    let _e176 = metal;
    let _e182 = s;
    metal = mix(_e176, vec3<f32>(0.18f, 0.236f, 0.218f), vec3((0.43f * exp((-(abs((_e182 + 0.13f))) * 15f)))));
    let _e193 = metal;
    let _e198 = s;
    metal = (_e193 + (vec3<f32>(0.196f, 0.2f, 0.218f) * exp((-(abs((_e198 - 0.05f))) * 19f))));
    let _e208 = metal;
    let _e213 = s;
    metal = (_e208 + (vec3<f32>(0.208f, 0.183f, 0.157f) * exp((-(abs((_e213 - 0.31f))) * 10f))));
    let _e223 = metal;
    let _e224 = brush;
    metal = (_e223 + vec3(((_e224 - 0.5f) * 0.127f)));
    let _e231 = metal;
    let _e233 = border_1;
    let _e243 = border_1;
    metal = (_e231 + vec3(((0.21f * exp((-(abs((_e233 - 0.0055f))) * 435f))) - (0.27f * exp((-(abs((_e243 - 0.012f))) * 910f))))));
    let _e255 = metal;
    let _e260 = joint_1;
    let _e261 = edge(0f, 0.004f, _e260);
    metal = (_e255 * (0.29f + (0.71f * _e261)));
    let _e265 = q_3;
    let _e266 = q_3;
    if (_e266.x < 0.38f) {
        local_1 = vec2<f32>(0.066f, 0.708f);
    } else {
        let _e273 = q_3;
        if (_e273.x > 1.225f) {
            local = vec2<f32>(1.267f, 0.529f);
        } else {
            local = vec2<f32>(1.095f, 0.705f);
        }
        let _e284 = local;
        local_1 = _e284;
    }
    let _e286 = local_1;
    slot = (_e265 - _e286);
    let _e289 = slot;
    r_2 = length(_e289);
    let _e292 = slot;
    bar = dot(_e292, vec2<f32>(0.832f, 0.555f));
    let _e300 = bar;
    let _e307 = bar;
    let _e309 = edge(0.00032f, 0.0015f, abs(_e307));
    head = ((0.53f + (39f * _e300)) - (0.42f * (1f - _e309)));
    let _e314 = metal;
    let _e319 = r_2;
    let _e320 = edge(0.0055f, 0.008f, _e319);
    metal = (_e314 * (0.19f + (0.81f * _e320)));
    let _e324 = metal;
    let _e329 = head;
    let _e334 = r_2;
    let _e335 = edge(0.0045f, 0.0057f, _e334);
    metal = (_e324 + ((vec3<f32>(0.94f, 0.919f, 0.846f) * _e329) * (1f - _e335)));
    let _e339 = metal;
    return _e339;
}

fn wood(pos_10: vec2<f32>, gap_1: f32, bore: f32) -> vec3<f32> {
    var pos_11: vec2<f32>;
    var gap_2: f32;
    var bore_1: f32;
    var q_4: vec2<f32>;
    var N_3: vec3<f32>;
    var seam: f32;
    var joint_2: f32;
    var local_2: vec2<f32>;
    var uv_1: vec2<f32>;
    var grain_2: f32;
    var ring: f32;
    var mahogany: vec3<f32>;
    var l: f32;
    var glaze: f32;
    var edgeLine: f32;
    var powder: f32;
    var dust: f32;

    pos_11 = pos_10;
    gap_2 = gap_1;
    bore_1 = bore;
    let _e23 = pos_11;
    q_4 = abs(_e23);
    let _e26 = n_1;
    N_3 = normalize(_e26);
    let _e29 = q_4;
    let _e33 = q_4;
    let _e39 = q_4;
    seam = max(min((_e29.x - 1.071f), (_e33.y - 0.505f)), (0.087f - _e39.x));
    let _e44 = seam;
    let _e46 = gap_2;
    joint_2 = max(_e44, (0.012f - _e46));
    let _e50 = joint_2;
    if (_e50 > 0f) {
        let _e53 = pos_11;
        let _e54 = N_3;
        let _e55 = gap_2;
        let _e56 = joint_2;
        let _e57 = nickel(_e53, _e54, _e55, _e56);
        let _e62 = bore_1;
        let _e63 = edge(0.009f, 0.021f, _e62);
        return (_e57 * (0.3f + (0.7f * _e63)));
    }
    let _e67 = q_4;
    if (_e67.x > 1.155f) {
        let _e71 = pos_11;
        local_2 = _e71.yx;
    } else {
        let _e73 = pos_11;
        local_2 = _e73;
    }
    let _e75 = local_2;
    uv_1 = _e75;
    let _e77 = uv_1;
    let _e82 = textureSample(img, smp, (_e77 * vec2<f32>(0.758f, 2.05f)));
    grain_2 = _e82.x;
    let _e85 = uv_1;
    let _e90 = textureSample(img, smp, (_e85 * vec2<f32>(0.19f, 0.962f)));
    ring = _e90.x;
    let _e102 = grain_2;
    let _e105 = ring;
    mahogany = mix(vec3<f32>(0.208f, 0.081f, 0.035f), vec3<f32>(0.642f, 0.333f, 0.147f), vec3(((0.68f * _e102) + (0.32f * _e105))));
    let _e111 = mahogany;
    let _e114 = pos_11;
    let _e115 = lightPool(_e114);
    mahogany = (_e111 * (0.827f + (0.18f * _e115)));
    let _e120 = N_3;
    l = pow(max(0f, dot(_e120, normalize(vec3<f32>(-0.15f, 0.914f, -0.27f)))), 24f);
    let _e133 = mahogany;
    let _e134 = l;
    let _e142 = uv_1;
    let _e144 = uv_1;
    mahogany = (_e133 + ((_e134 * vec3<f32>(0.156f, 0.11f, 0.075f)) * (0.6f + (0.31f * cos(((_e142.x + _e144.y) * 8f))))));
    let _e154 = gap_2;
    let _e159 = pos_11;
    let _e163 = pos_11;
    let _e170 = gauss(vec2<f32>(((_e154 - 0.078f) * 132f), sin(((_e159.x * 5f) + (_e163.y * 9f)))));
    glaze = _e170;
    let _e172 = glaze;
    let _e174 = gap_2;
    let _e179 = pos_11;
    let _e183 = pos_11;
    let _e190 = gauss(vec2<f32>(((_e174 - 0.031f) * 379f), cos(((_e179.x * 8f) + (_e183.y * 7f)))));
    glaze = (_e172 + (0.57f * _e190));
    let _e193 = mahogany;
    let _e194 = glaze;
    mahogany = (_e193 + (_e194 * vec3<f32>(0.158f, 0.096f, 0.046f)));
    let _e201 = gap_2;
    let _e205 = gap_2;
    edgeLine = min(abs((_e201 - 0.022f)), abs((_e205 - 0.082f)));
    let _e211 = mahogany;
    let _e216 = edgeLine;
    let _e217 = edge(0.00025f, 0.0016f, _e216);
    mahogany = (_e211 * (0.64f + (0.36f * _e217)));
    let _e225 = mahogany;
    let _e228 = gap_2;
    let _e232 = edge(0.00022f, 0.00135f, abs((_e228 - 0.025f)));
    mahogany = mix(vec3<f32>(0.83f, 0.64f, 0.36f), _e225, vec3(_e232));
    let _e235 = mahogany;
    let _e240 = joint_2;
    let _e242 = edge(0.0004f, 0.005f, -(_e240));
    mahogany = (_e235 * (0.42f + (0.58f * _e242)));
    let _e246 = mahogany;
    let _e251 = bore_1;
    let _e252 = edge(0.006f, 0.02f, _e251);
    mahogany = (_e246 * (0.32f + (0.68f * _e252)));
    let _e256 = pos_11;
    let _e264 = gauss(((_e256 - vec2<f32>(-0.343f, 0.679f)) * 29f));
    powder = _e264;
    let _e268 = pos_11;
    let _e271 = textureSample(img, smp, (_e268 * 0.81f));
    let _e273 = edge(0.67f, 0.876f, _e271.y);
    dust = _e273;
    let _e275 = mahogany;
    let _e280 = powder;
    let _e281 = dust;
    mahogany = mix(_e275, vec3<f32>(0.18f, 0.494f, 0.55f), vec3(((_e280 * _e281) * 0.8f)));
    let _e287 = mahogany;
    let _e290 = pos_11;
    let _e298 = gauss(((_e290 - vec2<f32>(-0.351f, 0.692f)) * 49f));
    mahogany = (_e287 * (1f - (0.84f * _e298)));
    let _e302 = mahogany;
    return _e302;
}

fn leather(pos_12: vec2<f32>) -> vec3<f32> {
    var pos_13: vec2<f32>;
    var v_6: vec2<f32>;
    var local_3: vec3<f32>;
    var c: vec3<f32>;
    var q_5: vec2<f32>;
    var d_1: f32;
    var N_4: vec3<f32>;
    var radiance: f32;
    var wall: f32;
    var studs: f32;
    var leather_1: vec3<f32>;

    pos_13 = pos_12;
    let _e19 = pos_13;
    v_6 = abs(_e19);
    let _e22 = v_6;
    if (_e22.x < 0.5f) {
        let _e26 = global.side;
        local_3 = _e26.xyz;
    } else {
        let _e28 = global.corner;
        local_3 = _e28.xyz;
    }
    let _e31 = local_3;
    c = _e31;
    let _e33 = v_6;
    let _e34 = c;
    q_5 = (_e33 - _e34.xy);
    let _e38 = q_5;
    let _e40 = c;
    d_1 = (length(_e38) - _e40.z);
    let _e44 = n_1;
    N_4 = normalize(_e44);
    let _e50 = N_4;
    radiance = (0.063f + (0.19f * pow(max(0f, dot(_e50, normalize(vec3<f32>(-0.34f, 0.89f, -0.26f)))), 9f)));
    let _e66 = p_1;
    wall = clamp((0.71f + (_e66.y * 12f)), 0f, 1f);
    let _e79 = q_5;
    let _e81 = q_5;
    let _e90 = edge(0.19f, 0.46f, abs((fract((atan2(_e79.y, _e81.x) * 41f)) - 0.5f)));
    studs = (0.7f + (0.3f * _e90));
    let _e102 = wall;
    leather_1 = mix(vec3<f32>(0.026f, 0.018f, 0.014f), vec3<f32>(0.124f, 0.102f, 0.092f), vec3(_e102));
    let _e106 = leather_1;
    let _e107 = radiance;
    let _e108 = wall;
    leather_1 = (_e106 + ((_e107 * _e108) * vec3<f32>(0.88f, 0.93f, 0.94f)));
    let _e116 = leather_1;
    let _e119 = d_1;
    let _e128 = studs;
    leather_1 = (_e116 * (1f - ((0.73f * exp((-(abs((_e119 - 0.009f))) * 590f))) * _e128)));
    let _e132 = leather_1;
    let _e137 = d_1;
    let _e146 = studs;
    leather_1 = (_e132 + ((vec3<f32>(0.131f, 0.113f, 0.094f) * exp((-(abs((_e137 - 0.013f))) * 631f))) * _e146));
    let _e149 = leather_1;
    let _e152 = pos_13;
    let _e155 = textureSample(img, smp, (_e152 * 0.86f));
    return (_e149 * (0.76f + (0.3f * _e155.y)));
}

fn main_1() {
    var col: vec3<f32>;
    var pos_14: vec2<f32>;
    var bore_2: f32;
    var lip_2: f32;
    var v_7: vec2<f32>;
    var q_6: vec2<f32>;
    var r_3: f32;
    var grain_3: f32;
    var local_4: vec3<f32>;

    let _e18 = p_1;
    pos_14 = _e18.xz;
    let _e21 = pos_14;
    let _e22 = hollow(_e21);
    bore_2 = _e22;
    let _e24 = global.bed;
    let _e27 = pos_14;
    let _e31 = global.bed;
    let _e34 = pos_14;
    lip_2 = min((_e24.x - abs(_e27.x)), (_e31.y - abs(_e34.y)));
    let _e40 = global.params;
    if (_e40.x < 0.5f) {
        let _e44 = pos_14;
        let _e45 = floorFinish(_e44);
        col = _e45;
    } else {
        let _e46 = global.params;
        if (_e46.x < 2.5f) {
            {
                let _e50 = bore_2;
                let _e53 = global.params;
                if ((_e50 < 0f) && (_e53.x < 1.5f)) {
                    discard;
                }
                let _e58 = pos_14;
                let _e59 = lip_2;
                let _e60 = bore_2;
                let _e61 = global.params;
                let _e65 = baize(_e58, _e59, _e60, (_e61.x > 1.5f));
                col = _e65;
            }
        } else {
            let _e66 = global.params;
            if (_e66.x < 3.5f) {
                {
                    let _e70 = bore_2;
                    if (_e70 < 0.008f) {
                        discard;
                    }
                    let _e73 = pos_14;
                    let _e74 = pos_14;
                    let _e79 = rounded(_e74, vec2<f32>(1.307f, 0.735f), 0.114f);
                    let _e81 = bore_2;
                    let _e82 = wood(_e73, -(_e79), _e81);
                    col = _e82;
                }
            } else {
                let _e83 = global.params;
                if (_e83.x < 4.5f) {
                    let _e87 = pos_14;
                    let _e88 = leather(_e87);
                    col = _e88;
                } else {
                    let _e89 = global.params;
                    if (_e89.x < 5.5f) {
                        {
                            let _e93 = pos_14;
                            v_7 = (_e93 - vec2<f32>(-0.343f, 0.679f));
                            let _e108 = v_7;
                            q_6 = (mat2x2<f32>(vec2<f32>(0.955f, -0.296f), vec2<f32>(0.296f, 0.955f)) * _e108);
                            let _e111 = q_6;
                            r_3 = length(_e111);
                            let _e114 = pos_14;
                            let _e117 = textureSample(img, smp, (_e114 * 0.875f));
                            grain_3 = _e117.y;
                            let _e130 = r_3;
                            let _e131 = edge(0.006f, 0.009f, _e130);
                            col = mix(vec3<f32>(0.079f, 0.2f, 0.34f), vec3<f32>(0.211f, 0.669f, 0.758f), vec3(_e131));
                            let _e134 = col;
                            let _e137 = grain_3;
                            let _e144 = q_6;
                            let _e146 = edge(-0.006f, 0.007f, _e144.y);
                            col = (_e134 * ((0.75f + (0.22f * _e137)) + (0.36f * _e146)));
                            let _e150 = col;
                            let _e157 = q_6;
                            let _e160 = q_6;
                            let _e164 = edge(0.01f, 0.013f, max(abs(_e157.x), abs(_e160.y)));
                            col = (_e150 + (vec3<f32>(0.23f, 0.173f, 0.13f) * _e164));
                            let _e167 = col;
                            let _e170 = n_1;
                            col = (_e167 * (0.61f + (0.39f * normalize(_e170).y)));
                        }
                    } else {
                        {
                            let _e176 = global.params;
                            if (_e176.x > 6.5f) {
                                let _e185 = pos_14;
                                let _e189 = pos_14;
                                local_4 = (vec3<f32>(0.94f, 0.914f, 0.784f) + vec3((0.107f * sin(((_e185.x * 460f) + (_e189.y * 30f))))));
                            } else {
                                local_4 = vec3<f32>(0.254f, 0.147f, 0.079f);
                            }
                            let _e203 = local_4;
                            col = _e203;
                        }
                    }
                }
            }
        }
    }
    let _e204 = col;
    result = vec4<f32>(_e204.x, _e204.y, _e204.z, 1f);
    return;
}

@fragment
fn main(@location(0) p: vec3<f32>, @location(1) n: vec3<f32>) -> FragmentOutput {
    p_1 = p;
    n_1 = n;
    main_1();
    let _e27 = result;
    return FragmentOutput(_e27);
}
