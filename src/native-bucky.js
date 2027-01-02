// Native WebGPU pipeline helpers for Bucky Badger:
// - 16-bone GPU LBS skinning reuses NativeRenderer's shared `poses` storage buffer
//   and 44-byte packed vertex layout (0 extra vertex streams, 0 per-frame allocations).
// - Articulated sun-projected shadow + per-foot/paw contact AO packs 10 limb segments,
//   1 optional 3D Motion "W" sign segment, 4 contact discs, and sign alpha into exactly
//   4 mat4x4f slots (16 vec4f = 64 floats) in `poses`, matching native-contact.js.

export function writeBuckyShadow(renderer, data, k, m) {
  const slot = renderer.bones;
  if (slot + 4 > renderer.skin.length / 16) return false;
  const u = m.uniforms;
  const segs = u.buckySegs.value;
  const contacts = u.buckyContacts.value;
  const skin = renderer.skin;
  const base = slot * 16;
  // Row 0..1: limb segments 0..7 (8 vec4f)
  for (let i = 0; i < 8; i++) segs[i].toArray(skin, base + i * 4);
  // Row 2: limb segments 8..9, Motion W sign segment, sign alpha metadata (4 vec4f)
  segs[8].toArray(skin, base + 32);
  segs[9].toArray(skin, base + 36);
  u.buckySignSeg.value.toArray(skin, base + 40);
  skin[base + 44] = u.buckySignAlpha.value;
  skin[base + 45] = 0;
  skin[base + 46] = 0;
  skin[base + 47] = 0;
  // Row 3: per-foot and per-paw ground contact AO discs (4 vec4f)
  for (let i = 0; i < 4; i++) contacts[i].toArray(skin, base + 48 + i * 4);
  data[k + 32] = slot;
  renderer.bones += 4;
  return true;
}

export const buckyWGSL = `
struct BuckySample {
  color: vec3f,
  normal: vec3f,
  rough: f32,
  gloss: f32,
  ao: f32,
  sheen: vec2f,
}

fn buckyMicroPlush(p: vec3f, scale: f32, fade: f32) -> vec2f {
  let uvA = vec2f(p.x * 1.15 + p.z * 0.72, p.y * 0.62 - p.z * 0.35);
  let uvB = vec2f(p.x * 0.85 - p.z * 0.92, p.y * 0.52 + p.x * 0.31);
  let t1 = paletteAt(31, uvA * (7.5 * scale)).rgb - 0.5;
  let t2 = paletteAt(31, uvB * (21.0 * scale)).rgb - 0.5;
  let h = (t1.r * 0.55 + t2.g * 0.45) * fade;
  return vec2f(t1.r * 0.5 + t2.b * 0.5, h);
}

fn buckySurface(i: Vary, nIn: vec3f, dist: f32) -> BuckySample {
  // Overhead 3D crimson-and-white Wisconsin Motion "W" sign shares specialized pipeline 66.
  if (obj.extra.y > 0.5) {
    return BuckySample(i.tint, nIn, 0.44, 0.36, 1.0, vec2f(0.08, 0.0));
  }
  var n = nIn;
  let fade = 1.0 - smoothstep(3.5, 26.0, dist);
  var base = textureSample(detailSheet, clamped, i.uv).rgb;
  let lum = dot(base, vec3f(0.299, 0.587, 0.114));
  let ax = abs(i.local.x);
  let ry = i.local.y;
  let rz = i.local.z;

  // Follow the A-pose sleeve axis so knitted bands bend with the elbow.
  let along = dot(vec3f(ax-.268, ry-1.185, rz-.015), vec3f(.621,-.767,.163));
  let sleeve = smoothstep(.262,.303,ax)*(1.0-smoothstep(.379,.418,along))*smoothstep(-.045,.015,along);
  let band = cos(78.54*along);
  let aa = clamp(fwidth(band)*.55,.07,1.0);
  let yarn = mix(vec3f(.70,.059,.104),vec3f(.93,.918,.89),smoothstep(-aa,aa,band));
  base = mix(base,yarn,sleeve);

  var rough = 0.93;
  var gloss = 0.07;
  var fuzz = 0.32;
  var softWrap = 0.16;
  var bumpStrength = 0.0046;
  var bumpScale = 1.25;

  let isNose = ry > 1.50 && ry < 1.64 && ax < 0.085 && rz > 0.31 && lum < 0.22;
  let isEye = ry > 1.61 && ry < 1.72 && ax > 0.06 && ax < 0.19 && rz > 0.18 && lum < 0.14;
  let isShoe = ry < 0.145;
  let isSweater = ry >= 0.72 && ry <= 1.34;

  if (isNose) {
    rough = 0.28; gloss = 0.85; fuzz = 0.03; softWrap = 0.02; bumpStrength = 0.0012;
  } else if (isEye) {
    let blink = obj.extra.x;
    let lid = smoothstep(1.69 - blink * 0.06, 1.71 - blink * 0.06, ry);
    base = mix(base, vec3f(0.19, 0.10, 0.05), lid * blink);
    rough = mix(0.22, 0.88, lid * blink);
    gloss = mix(0.92, 0.10, lid * blink);
    fuzz = 0.0; softWrap = 0.0; bumpStrength = 0.0;
  } else if (isShoe) {
    rough = 0.56; gloss = 0.36; fuzz = 0.05; softWrap = 0.04; bumpStrength = 0.0020; bumpScale = 2.0;
  } else if (isSweater) {
    rough = 0.88; gloss = 0.11; fuzz = 0.22; softWrap = 0.10; bumpStrength = 0.0032; bumpScale = 1.75;
  }

  var ao = 1.0;
  let mp = buckyMicroPlush(i.local, bumpScale, fade);
  let dp = dpdx(i.world);
  let dq = dpdy(i.world);
  let dhx = dpdx(mp.y);
  let dhy = dpdy(mp.y);
  if (bumpStrength > 0.0001 && fade > 0.01) {
    let a = cross(dq, n);
    let b = cross(n, dp);
    let det = dot(dp, a);
    if (abs(det) > 1e-9) {
      let slope = (a * dhx + b * dhy) / det;
      n = normalize(n - clamp(slope * (bumpStrength * fade), vec3f(-0.22), vec3f(0.22)));
    }
    ao *= 0.94 + 0.08 * saturate(mp.x + 0.5);
  }
  return BuckySample(base, n, rough, gloss, ao, vec2f(softWrap, fuzz));
}

fn buckyVelvet(base: vec3f, n: vec3f, view: vec3f, sunDir: vec3f, sh: f32, sheen: vec2f) -> vec3f {
  let night = frame.climate.w;
  let late = (1.0 - smoothstep(0.275637, 0.601815, sunDir.y)) * (1.0 - frame.weather.w) * (1.0 - frame.climate.x);
  var out = vec3f(0.0);
  if (sheen.x > 0.001) {
    let wrapN = saturate((dot(n, sunDir) + 0.45) / 1.45);
    out += base * sheen.x * wrapN * (0.12 + 0.16 * sh) * (1.0 - 0.65 * night);
  }
  if (sheen.y > 0.001) {
    let fres = pow(1.0 - saturate(dot(view, n)), 2.4);
    let rimTint = mix(vec3f(0.96, 0.93, 0.88), vec3f(1.0, 0.91, 0.79), late);
    out += sheen.y * fres * rimTint * (0.24 + 0.42 * sh) * (1.0 - 0.68 * night);
  }
  return out;
}

fn buckySegDist(p: vec2f, s: vec4f) -> f32 {
  let a = p - s.xy;
  let b = s.zw - s.xy;
  return length(a - b * saturate(dot(a, b) / max(1e-6, dot(b, b))));
}

fn buckyShadow(i: Vary) -> vec4f {
  let at = u32(obj.ride.x);
  let row0 = poses[at];
  let row1 = poses[at + 1u];
  let row2 = poses[at + 2u];
  let contacts = poses[at + 3u];
  let p = i.world.xz;
  let sun = frame.dir.xyz;
  let axis = normalize(sun.xz + vec2f(1e-6));
  let late = 1.0 - smoothstep(0.275637, 0.601815, sun.y);
  let a = axis * (0.50 * late);
  let squash = mat2x2f(vec2f(1.0, 0.0) - a * axis.x, vec2f(0.0, 1.0) - a * axis.y);
  let sp = squash * p;

  var d = buckySegDist(sp, vec4f(squash * row0[0].xy, squash * row0[0].zw)) - 0.255;
  d = min(d, buckySegDist(sp, vec4f(squash * row0[1].xy, squash * row0[1].zw)) - 0.235);
  d = min(d, buckySegDist(sp, vec4f(squash * row0[2].xy, squash * row0[2].zw)) - 0.105);
  d = min(d, buckySegDist(sp, vec4f(squash * row0[3].xy, squash * row0[3].zw)) - 0.092);
  d = min(d, buckySegDist(sp, vec4f(squash * row1[0].xy, squash * row1[0].zw)) - 0.105);
  d = min(d, buckySegDist(sp, vec4f(squash * row1[1].xy, squash * row1[1].zw)) - 0.092);
  d = min(d, buckySegDist(sp, vec4f(squash * row1[2].xy, squash * row1[2].zw)) - 0.130);
  d = min(d, buckySegDist(sp, vec4f(squash * row1[3].xy, squash * row1[3].zw)) - 0.108);
  d = min(d, buckySegDist(sp, vec4f(squash * row2[0].xy, squash * row2[0].zw)) - 0.130);
  d = min(d, buckySegDist(sp, vec4f(squash * row2[1].xy, squash * row2[1].zw)) - 0.108);

  let signAlpha = row2[3].x;
  if (signAlpha > 0.05) {
    let signSeg = row2[2];
    let sd = buckySegDist(sp, vec4f(squash * signSeg.xy, squash * signSeg.zw)) - 0.165 * signAlpha;
    d = min(d, sd);
  }

  let shadow = 1.0 - smoothstep(-0.07, 0.11, d);
  var occ = 0.0;
  var minDist = 9.0;
  for (var idx = 0u; idx < 4u; idx++) {
    let c = contacts[idx];
    if (c.w > 0.001) {
      let len = length(p - c.xy);
      let r = len / max(0.05, c.z);
      let closeAO = 1.0 - smoothstep(0.28, 0.95, r);
      let softAO = 1.0 - smoothstep(0.35, 1.85, r);
      occ = max(occ, (0.44 * closeAO + 0.15 * softAO) * c.w);
      minDist = min(minDist, len);
    }
  }
  let penumbra = 0.07 * (1.0 - smoothstep(0.05, 0.42, minDist));
  let night = frame.climate.w;
  let sh = visibility(i.world, vec3f(0.0, 1.0, 0.0)) * frame.sun.w;
  let castAlpha = 0.50 * shadow * (0.07 + 0.93 * sh) * (1.0 - 0.55 * night);
  let contactAlpha = (1.0 - (1.0 - occ) * (1.0 - penumbra)) * (1.0 - 0.45 * night);
  let alpha = 1.0 - (1.0 - castAlpha) * (1.0 - contactAlpha);
  if (alpha < 0.003) { discard; }
  return vec4f(0.0015, 0.0018, 0.0035, alpha * (2.0 - alpha));
}
`;
