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
var<private> uvBall_1: vec2<f32>;
var<private> centre_3: vec2<f32>;
var<private> info_1: vec4<f32>;
var<private> neighbours_1: vec4<f32>;
var<private> ba_1: vec3<f32>;
var<private> bb_1: vec3<f32>;
var<private> bc_1: vec3<f32>;

fn enamel(id: f32) -> vec3<f32> {
    var id_1: f32;
    var i: f32;

    id_1 = id;
    let _e24 = id_1;
    let _e26 = (_e24 - 1f);
    i = (_e26 - (floor((_e26 / 8f)) * 8f));
    let _e33 = i;
    if (_e33 < 0.5f) {
        return vec3<f32>(1f, 0.702f, 0.027f);
    }
    let _e40 = i;
    if (_e40 < 1.5f) {
        return vec3<f32>(0.055f, 0.204f, 0.679f);
    }
    let _e47 = i;
    if (_e47 < 2.5f) {
        return vec3<f32>(0.865f, 0.061f, 0.063f);
    }
    let _e54 = i;
    if (_e54 < 3.5f) {
        return vec3<f32>(0.353f, 0.093f, 0.568f);
    }
    let _e61 = i;
    if (_e61 < 4.5f) {
        return vec3<f32>(1f, 0.337f, 0.036f);
    }
    let _e68 = i;
    if (_e68 < 5.5f) {
        return vec3<f32>(0.035f, 0.455f, 0.218f);
    }
    let _e75 = i;
    if (_e75 < 6.5f) {
        return vec3<f32>(0.542f, 0.061f, 0.133f);
    }
    return vec3<f32>(0.044f, 0.035f, 0.045f);
}

fn disk(r: f32, centre_1: f32) -> f32 {
    var r_1: f32;
    var centre_2: f32;
    var w: f32;

    r_1 = r;
    centre_2 = centre_1;
    let _e26 = r_1;
    let _e27 = fwidth(_e26);
    w = clamp((_e27 * 0.53f), 0.003f, 0.12f);
    let _e35 = centre_2;
    let _e36 = w;
    let _e38 = centre_2;
    let _e39 = w;
    let _e41 = r_1;
    return (1f - smoothstep((_e35 - _e36), (_e38 + _e39), _e41));
}

fn paint(local: vec3<f32>, id_2: f32) -> vec3<f32> {
    var local_1: vec3<f32>;
    var id_3: f32;
    var ivory: vec3<f32> = vec3<f32>(0.99f, 0.965f, 0.885f);
    var q: vec3<f32>;
    var r_2: f32;
    var dye: vec3<f32>;
    var band: f32;
    var mark: vec2<f32>;
    var panel: f32;
    var uv: vec2<f32>;
    var ink: f32;

    local_1 = local;
    id_3 = id_2;
    let _e31 = id_3;
    if (_e31 < 0.5f) {
        {
            let _e34 = local_1;
            q = abs(_e34);
            let _e37 = q;
            let _e40 = q;
            let _e43 = q;
            r_2 = min(length(_e37.xy), min(length(_e40.xz), length(_e43.yz)));
            let _e49 = ivory;
            let _e54 = r_2;
            let _e56 = disk(_e54, 0.104f);
            return mix(_e49, vec3<f32>(0.69f, 0.033f, 0.062f), vec3(_e56));
        }
    }
    let _e59 = id_3;
    let _e60 = enamel(_e59);
    dye = _e60;
    let _e62 = local_1;
    let _e66 = disk(abs(_e62.z), 0.638f);
    band = _e66;
    let _e68 = id_3;
    if (_e68 > 8f) {
        let _e71 = ivory;
        let _e72 = dye;
        let _e73 = band;
        dye = mix(_e71, _e72, vec3(_e73));
    }
    let _e76 = local_1;
    let _e78 = local_1;
    let _e82 = local_1;
    mark = (vec2<f32>((_e76.x * sign(_e78.y)), _e82.z) / vec2(1.154f));
    let _e89 = mark;
    let _e92 = disk(length(_e89), 0.5f);
    panel = _e92;
    let _e94 = mark;
    uv = clamp((_e94 + vec2(0.5f)), vec2(0.012f), vec2(0.988f));
    let _e104 = uv;
    let _e105 = id_3;
    let _e111 = id_3;
    uv = ((_e104 + vec2<f32>((_e105 - (floor((_e105 / 4f)) * 4f)), floor((_e111 / 4f)))) * 0.25f);
    let _e119 = uv;
    let _e120 = textureSample(img, smp, _e119);
    ink = _e120.x;
    let _e123 = dye;
    let _e128 = ivory;
    let _e129 = ink;
    let _e132 = panel;
    return mix(_e123, mix(vec3<f32>(0.05f, 0.035f, 0.041f), _e128, vec3(_e129)), vec3(_e132));
}

fn lamp(ray: vec3<f32>, x: f32) -> vec3<f32> {
    var ray_1: vec3<f32>;
    var x_1: f32;
    var axis: vec3<f32>;
    var d: f32;
    var w_1: f32;
    var body: f32;
    var rim: f32;

    ray_1 = ray;
    x_1 = x;
    let _e26 = x_1;
    let _e27 = centre_3;
    let _e33 = centre_3;
    axis = normalize(vec3<f32>((_e26 - _e27.x), 1.14f, (-0.19f - _e33.y)));
    let _e39 = ray_1;
    let _e40 = axis;
    d = length((_e39 - _e40));
    let _e44 = d;
    let _e45 = fwidth(_e44);
    w_1 = clamp((_e45 * 0.5f), 0.009f, 0.14f);
    let _e54 = w_1;
    let _e57 = w_1;
    let _e59 = d;
    body = (1f - smoothstep((0.115f - _e54), (0.115f + _e57), _e59));
    let _e66 = w_1;
    let _e68 = d;
    rim = (1f - smoothstep(0.016f, (0.016f + _e66), abs((_e68 - 0.195f))));
    let _e80 = body;
    let _e83 = d;
    let _e85 = d;
    let _e93 = rim;
    return (vec3<f32>(1f, 0.93f, 0.735f) * (((0.54f * _e80) + (0.23f * exp(((-(_e83) * _e85) * 16f)))) + (0.24f * _e93)));
}

fn contact(offset: vec2<f32>) -> f32 {
    var offset_1: vec2<f32>;
    var s: f32;

    offset_1 = offset;
    let _e24 = offset_1;
    let _e25 = uvBall_1;
    s = length((_e24 - _e25));
    let _e33 = s;
    return (0.56f + (0.44f * smoothstep(0.87f, 1.54f, _e33)));
}

fn main_1() {
    var r_3: f32;
    var coverage: f32;
    var N: vec3<f32>;
    var paintColor: vec3<f32>;
    var ray_2: vec3<f32>;
    var key: vec3<f32>;
    var light: f32;
    var coat: vec3<f32>;
    var fresnel: f32;
    var horiz: f32;
    var window: f32;
    var glint: f32;
    var lip: vec2<f32>;
    var shade: f32;
    var spec: vec3<f32>;

    let _e22 = uvBall_1;
    r_3 = length(_e22);
    let _e25 = r_3;
    let _e27 = disk(_e25, 1f);
    coverage = _e27;
    let _e29 = coverage;
    if (_e29 < 0.003f) {
        discard;
    }
    let _e32 = uvBall_1;
    let _e36 = r_3;
    let _e37 = r_3;
    let _e42 = uvBall_1;
    N = vec3<f32>(_e32.x, sqrt(max(0f, (1f - (_e36 * _e37)))), _e42.y);
    let _e46 = N;
    let _e47 = ba_1;
    let _e48 = bb_1;
    let _e49 = bc_1;
    let _e64 = info_1;
    let _e66 = paint((_e46 * mat3x3<f32>(vec3<f32>(_e47.x, _e47.y, _e47.z), vec3<f32>(_e48.x, _e48.y, _e48.z), vec3<f32>(_e49.x, _e49.y, _e49.z))), _e64.x);
    paintColor = _e66;
    let _e73 = N;
    ray_2 = reflect(vec3<f32>(0f, -1f, 0f), _e73);
    let _e78 = centre_3;
    let _e86 = centre_3;
    key = normalize(vec3<f32>(((-0.36f * _e78.x) - 0.27f), 1f, ((-0.64f * _e86.y) - 0.49f)));
    let _e96 = key;
    let _e97 = N;
    let _e104 = N;
    light = ((0.296f + (0.547f * max(dot(_e96, _e97), 0f))) + (0.303f * _e104.y));
    let _e109 = paintColor;
    let _e110 = light;
    coat = (_e109 * _e110);
    let _e114 = N;
    fresnel = pow((1f - _e114.y), 2f);
    let _e120 = ray_2;
    horiz = exp(-(pow((abs((_e120.y + 0.24f)) * 8f), 2f)));
    let _e132 = coat;
    let _e137 = horiz;
    coat = (_e132 + (vec3<f32>(0.099f, 0.065f, 0.043f) * _e137));
    let _e140 = coat;
    let _e146 = fresnel;
    let _e151 = ray_2;
    coat = (_e140 + ((vec3<f32>(0.031f, 0.2f, 0.19f) * (0.24f + _e146)) * smoothstep(0.35f, 0.92f, -(_e151.y))));
    let _e159 = ray_2;
    let _e169 = ray_2;
    window = (exp((-16f * abs((_e159.z + 0.831f)))) * smoothstep(-0.17f, 0.05f, _e169.y));
    let _e174 = window;
    let _e177 = ray_2;
    window = (_e174 * (0.62f + (0.38f * sin((_e177.x * 24f)))));
    let _e185 = coat;
    let _e190 = window;
    coat = (_e185 + (vec3<f32>(0.68f, 0.706f, 0.66f) * _e190));
    let _e193 = ray_2;
    glint = distance(_e193, normalize(vec3<f32>(-0.56f, 0.38f, -0.83f)));
    let _e203 = coat;
    let _e211 = glint;
    let _e213 = glint;
    let _e220 = glint;
    let _e222 = glint;
    coat = (_e203 + (vec3<f32>(1f, 0.98f, 0.94f) * ((0.76f * exp(((-68f * _e211) * _e213))) + (0.15f * exp(((-7f * _e220) * _e222))))));
    let _e229 = global.bed;
    let _e231 = centre_3;
    let _e232 = info_1;
    let _e234 = uvBall_1;
    lip = (_e229.xy - abs((_e231 + (_e232.y * _e234))));
    let _e244 = lip;
    let _e246 = lip;
    shade = (0.52f + (0.48f * smoothstep(0f, 0.026f, min(_e244.x, _e246.y))));
    let _e253 = shade;
    let _e254 = neighbours_1;
    let _e256 = contact(_e254.xy);
    let _e257 = neighbours_1;
    let _e259 = contact(_e257.zw);
    shade = (_e253 * (_e256 * _e259));
    let _e262 = coat;
    let _e263 = shade;
    coat = (_e262 * _e263);
    let _e265 = ray_2;
    let _e268 = lamp(_e265, -0.706f);
    let _e269 = ray_2;
    let _e271 = lamp(_e269, 0f);
    let _e273 = ray_2;
    let _e275 = lamp(_e273, 0.706f);
    spec = ((_e268 + _e271) + _e275);
    let _e278 = spec;
    let _e283 = r_3;
    spec = (_e278 * mix(0.36f, 1f, smoothstep(0.17f, 0.41f, _e283)));
    let _e287 = coat;
    let _e288 = spec;
    let _e289 = shade;
    let _e295 = paintColor;
    let _e297 = paintColor;
    let _e300 = paintColor;
    coat = (_e287 + ((_e288 * _e289) * (0.32f + (0.68f * smoothstep(0.12f, 0.34f, max(max(_e295.x, _e297.y), _e300.z))))));
    let _e308 = coat;
    let _e309 = info_1;
    let _e311 = (_e308 * _e309.z);
    let _e312 = coverage;
    let _e313 = info_1;
    result = vec4<f32>(_e311.x, _e311.y, _e311.z, (_e312 * _e313.w));
    return;
}

@fragment
fn main(@location(0) uvBall: vec2<f32>, @location(1) centre: vec2<f32>, @location(2) info: vec4<f32>, @location(3) neighbours: vec4<f32>, @location(4) ba: vec3<f32>, @location(5) bb: vec3<f32>, @location(6) bc: vec3<f32>) -> FragmentOutput {
    uvBall_1 = uvBall;
    centre_3 = centre;
    info_1 = info;
    neighbours_1 = neighbours;
    ba_1 = ba;
    bb_1 = bb;
    bc_1 = bc;
    main_1();
    let _e47 = result;
    return FragmentOutput(_e47);
}
