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
var<private> coord_1: vec2<f32>;
var<private> attr_1: vec4<f32>;
var<private> len_1: f32;

fn main_1() {
    var k: f32;
    var ink: vec3<f32>;
    var d: f32;
    var fade: f32 = 0.87f;
    var r: f32;
    var q: vec2<f32>;
    var a: f32;
    var b: f32;
    var period: f32;
    var dots: f32;
    var tip: f32;
    var arrow: f32;
    var t: f32;
    var halo: f32;
    var body: f32;

    let _e16 = attr_1;
    k = _e16.w;
    let _e19 = attr_1;
    ink = _e19.xyz;
    let _e25 = k;
    if (_e25 > 0f) {
        {
            let _e28 = coord_1;
            r = length(_e28);
            let _e31 = r;
            let _e32 = k;
            d = abs((_e31 - _e32));
            let _e35 = k;
            if (_e35 > 0.031f) {
                {
                    let _e38 = coord_1;
                    q = abs(_e38);
                    let _e41 = d;
                    let _e42 = q;
                    let _e44 = q;
                    let _e47 = k;
                    let _e50 = global.params;
                    let _e56 = global.params;
                    let _e60 = q;
                    let _e62 = q;
                    d = min(_e41, max((abs(((max(_e42.x, _e44.y) - _e47) - (3f * _e50.x))) - (2f * _e56.x)), min(_e60.x, _e62.y)));
                }
            } else {
                {
                    let _e67 = d;
                    let _e68 = r;
                    d = min(_e67, (_e68 - 0.001f));
                }
            }
        }
    } else {
        {
            let _e72 = coord_1;
            a = _e72.x;
            let _e75 = coord_1;
            b = abs(_e75.y);
            let _e79 = b;
            let _e80 = a;
            let _e82 = a;
            let _e83 = len_1;
            d = max(_e79, max(-(_e80), (_e82 - _e83)));
            let _e87 = k;
            let _e91 = k;
            if ((_e87 < -0.5f) && (_e91 > -1.5f)) {
                {
                    let _e97 = global.params;
                    period = (0.023f + (_e97.x * 4f));
                    let _e103 = a;
                    let _e104 = period;
                    let _e109 = period;
                    let _e113 = coord_1;
                    dots = length(vec2<f32>(((_e103 - (floor((_e103 / _e104)) * _e104)) - (_e109 * 0.5f)), _e113.y));
                    let _e122 = global.params;
                    let _e126 = global.params;
                    let _e129 = dots;
                    fade = (0.74f + (0.24f * (1f - smoothstep((0.84f * _e122.x), (1.91f * _e126.x), _e129))));
                    let _e134 = b;
                    let _e135 = dots;
                    let _e136 = global.params;
                    let _e142 = a;
                    let _e144 = a;
                    let _e145 = len_1;
                    d = max(min(_e134, (_e135 - (_e136.x * 0.83f))), max(-(_e142), (_e144 - _e145)));
                }
            } else {
                let _e149 = k;
                if (_e149 < -1.5f) {
                    {
                        fade = 0.49f;
                        let _e154 = d;
                        let _e155 = a;
                        d = max(_e154, ((_e155 - (floor((_e155 / 0.044f)) * 0.044f)) - 0.022f));
                    }
                } else {
                    {
                        let _e164 = len_1;
                        let _e165 = a;
                        let _e169 = b;
                        tip = abs((((_e164 - _e165) * 0.5f) - _e169));
                        let _e173 = tip;
                        let _e174 = len_1;
                        let _e175 = a;
                        let _e177 = global.params;
                        arrow = max(_e173, ((_e174 - _e175) - (_e177.x * 6f)));
                        let _e184 = b;
                        let _e185 = arrow;
                        let _e187 = a;
                        let _e189 = a;
                        let _e190 = len_1;
                        d = max(min(_e184, _e185), max(-(_e187), (_e189 - _e190)));
                    }
                }
            }
        }
    }
    let _e194 = d;
    let _e195 = global.params;
    t = (_e194 / _e195.x);
    let _e203 = t;
    halo = (0.41f * (1f - smoothstep(0.66f, 1.94f, _e203)));
    let _e211 = t;
    body = (1f - smoothstep(0.22f, 1.17f, _e211));
    let _e219 = ink;
    let _e220 = body;
    let _e222 = mix(vec3<f32>(0.013f, 0.06f, 0.065f), _e219, vec3(_e220));
    let _e223 = fade;
    let _e224 = halo;
    let _e225 = body;
    result = vec4<f32>(_e222.x, _e222.y, _e222.z, (_e223 * max(_e224, _e225)));
    return;
}

@fragment
fn main(@location(0) coord: vec2<f32>, @location(1) attr: vec4<f32>, @location(2) len: f32) -> FragmentOutput {
    coord_1 = coord;
    attr_1 = attr;
    len_1 = len;
    main_1();
    let _e27 = result;
    return FragmentOutput(_e27);
}
