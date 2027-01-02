import * as T from 'three';
import {PI, inflate} from './geo.js';
import {asset, webp} from './game-assets.js';
import {common, relief, material} from './light.js';
import {physicallyBased} from './surface.js';
import {writeBlocker} from './penumbra.js';

export const BUCKY_JOINTS = [
  'root', 'torso', 'head', 'tail',
  'lUpperArm', 'lForearm', 'lPaw',
  'rUpperArm', 'rForearm', 'rPaw',
  'lThigh', 'lShin', 'lFoot',
  'rThigh', 'rShin', 'rFoot'
];

export const JOINT_INDEX = Object.fromEntries(BUCKY_JOINTS.map((name, i) => [name, i]));
export const BUCKY_JOINT_COUNT = BUCKY_JOINTS.length;

// Exact measured skeleton hierarchy for the 1.86 m sculpted Bucky Badger mesh.
// Pose frame convention: +Z forward, +Y up, +X Bucky's left, -X Bucky's right;
// at rot=[0,0,0], arms point straight along -Y (matching all animations in bucky-pose.js).
export const BUCKY_RIG = [
  {name: 'root', parent: -1, pos: [0, 0.68, 0.035]},
  {name: 'torso', parent: 0, pos: [0, 0.10, 0]},
  {name: 'head', parent: 1, pos: [0, 0.54, 0.010]},
  {name: 'tail', parent: 0, pos: [0, -0.01, -0.190]},
  {name: 'lUpperArm', parent: 1, pos: [0.268, 0.405, -0.020]},
  {name: 'lForearm', parent: 4, pos: [0, -0.232, 0]},
  {name: 'lPaw', parent: 5, pos: [0, -0.198, 0]},
  {name: 'rUpperArm', parent: 1, pos: [-0.268, 0.405, -0.020]},
  {name: 'rForearm', parent: 7, pos: [0, -0.232, 0]},
  {name: 'rPaw', parent: 8, pos: [0, -0.198, 0]},
  {name: 'lThigh', parent: 0, pos: [0.138, -0.020, 0]},
  {name: 'lShin', parent: 10, pos: [0.018, -0.280, 0.020]},
  {name: 'lFoot', parent: 11, pos: [0.016, -0.250, -0.020]},
  {name: 'rThigh', parent: 0, pos: [-0.138, -0.020, 0]},
  {name: 'rShin', parent: 13, pos: [-0.018, -0.280, 0.020]},
  {name: 'rFoot', parent: 14, pos: [-0.016, -0.250, -0.020]}
];

// Rest A-pose bind rotations so local -Y aligns exactly down the sculpted arms:
// measured arm axis (+-0.6206, -0.7670, +0.1627) -> Euler(-0.2090, 0, +-0.6696, 'YXZ').
const BIND_ROT = {
  lUpperArm: [-0.2090, 0, 0.6696],
  rUpperArm: [-0.2090, 0, -0.6696]
};

function computeInvBindMatrices() {
  const world = Array.from({length: BUCKY_JOINT_COUNT}, () => new T.Matrix4());
  const inv = Array.from({length: BUCKY_JOINT_COUNT}, () => new T.Matrix4());
  const euler = new T.Euler(0, 0, 0, 'YXZ');
  const quat = new T.Quaternion();
  const pos = new T.Vector3();
  const scl = new T.Vector3(1, 1, 1);
  const local = new T.Matrix4();

  for (let i = 0; i < BUCKY_JOINT_COUNT; i++) {
    const {name, parent, pos: p} = BUCKY_RIG[i];
    const r = BIND_ROT[name];
    if (r) euler.set(r[0], r[1], r[2], 'YXZ');
    else euler.set(0, 0, 0, 'YXZ');
    quat.setFromEuler(euler);
    pos.set(p[0], p[1], p[2]);
    local.compose(pos, quat, scl);
    if (parent >= 0) world[i].multiplyMatrices(world[parent], local);
    else world[i].copy(local);
    inv[i].copy(world[i]).invert();
  }
  return {world, inv};
}

const _bind = computeInvBindMatrices();
export const BUCKY_BIND_WORLD = _bind.world;
export const BUCKY_INV_BIND = _bind.inv;

/**
 * Decode Madverse's compact BCKY v1 binary rigged mesh (decompressed from public/art/bucky.gz).
 * Layout: 16-byte header ('BCKY', ver=1, nv, ni), then pos_i16*3, nrm_i8*3, uv_u16*2,
 * joint_u8*4, weight_u8*4, idx_u16*ni.
 */
export function decodeBuckyBinary(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 16 ||
      view.getUint8(0) !== 0x42 || view.getUint8(1) !== 0x43 ||
      view.getUint8(2) !== 0x4b || view.getUint8(3) !== 0x59) {
    throw new Error('Invalid Bucky binary header');
  }
  const version = view.getUint32(4, true);
  if (version !== 1) throw new Error(`Unsupported Bucky binary version ${version}`);
  const nv = view.getUint32(8, true);
  const ni = view.getUint32(12, true);
  const expected = 16 + nv * (6 + 3 + 4 + 4 + 4) + ni * 2;
  if (bytes.byteLength < expected) throw new Error('Truncated Bucky binary payload');

  let off = 16;
  const pos = new Float32Array(nv * 3);
  for (let i = 0; i < nv * 3; i++) {
    pos[i] = view.getInt16(off, true) * 1e-4;
    off += 2;
  }
  const nrm = new Float32Array(nv * 3);
  for (let i = 0; i < nv * 3; i++) {
    nrm[i] = view.getInt8(off++) / 127;
  }
  const uv = new Float32Array(nv * 2);
  for (let i = 0; i < nv * 2; i++) {
    uv[i] = view.getUint16(off, true) / 65535;
    off += 2;
  }
  const skinIndex = new Float32Array(nv * 4);
  for (let i = 0; i < nv * 4; i++) {
    skinIndex[i] = bytes[off++];
  }
  const skinWeight = new Float32Array(nv * 4);
  for (let i = 0; i < nv * 4; i++) {
    skinWeight[i] = bytes[off++] / 255;
  }
  const index = new Uint16Array(ni);
  for (let i = 0; i < ni; i++) {
    index[i] = view.getUint16(off, true);
    off += 2;
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new T.BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
  geo.setAttribute('skinIndex', new T.BufferAttribute(skinIndex, 4));
  geo.setAttribute('skinWeight', new T.BufferAttribute(skinWeight, 4));
  geo.setIndex(new T.BufferAttribute(index, 1));
  // Generous bounding sphere covering full animated reach (jump, pushups, arms overhead) for safe frustum culling
  geo.boundingSphere = new T.Sphere(new T.Vector3(0, 0.95, 0), 2.4);
  return geo;
}

let _cachedPromise = null;
/**
 * Load sculpted rigged Bucky geometry & baked albedo texture asynchronously via asset()
 * (works identically in hosted Vite builds and offline standalone Madverse.html bundles).
 */
export function loadBuckyAssets() {
  if (!_cachedPromise) {
    _cachedPromise = Promise.all([
      asset('art/bucky.gz', inflate).then(buf => decodeBuckyBinary(buf)),
      webp('art/bucky.webp').then(img => {
        const tex = new T.Texture(img);
        tex.flipY = true;
        tex.wrapS = T.ClampToEdgeWrapping;
        tex.wrapT = T.ClampToEdgeWrapping;
        tex.minFilter = T.LinearMipmapLinearFilter;
        tex.magFilter = T.LinearFilter;
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        return tex;
      })
    ]).then(([geometry, map]) => ({geometry, map})).catch(err => {
      _cachedPromise = null;
      throw err;
    });
  }
  return _cachedPromise;
}

// Placeholder 1x1 neutral cream texture while bucky.webp decodes asynchronously.
function placeholderTexture() {
  const data = new Uint8Array([240, 232, 220, 255]);
  const tex = new T.DataTexture(data, 1, 1);
  tex.needsUpdate = true;
  return tex;
}

const buckySkinSnippet = `
uniform mat4 pose[16];
attribute vec4 skinIndex;
attribute vec4 skinWeight;

mat4 computeSkinMatrix() {
  return skinWeight.x * pose[int(skinIndex.x + 0.5)]
       + skinWeight.y * pose[int(skinIndex.y + 0.5)]
       + skinWeight.z * pose[int(skinIndex.z + 0.5)]
       + skinWeight.w * pose[int(skinIndex.w + 0.5)];
}
`;

export const buckyVertex = `
${buckySkinSnippet}
varying vec3 vP, vN, vRest;
varying vec2 vUv;
void main() {
  mat4 skin = computeSkinMatrix();
  vec4 rigged = skin * vec4(position, 1.0);
  vec3 riggedN = normalize(mat3(skin) * normal);
  vec4 world = modelMatrix * rigged;
  vP = world.xyz;
  vN = normalize(mat3(modelMatrix) * riggedN);
  vUv = uv;
  vRest = position;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const buckyDepthVertex = `
${buckySkinSnippet}
void main() {
  mat4 skin = computeSkinMatrix();
  vec4 rigged = skin * vec4(position, 1.0);
  gl_Position = projectionMatrix * modelViewMatrix * rigged;
}
`;

export const buckyDepthFragment = writeBlocker + `
void main() {
  gl_FragColor = blockerDepth(0.0);
}
`;

export const buckyFragment = common + physicallyBased + relief + `
uniform sampler2D buckyMap;
uniform vec4 emote;
varying vec3 vP, vN, vRest;
varying vec2 vUv;

// Subtle tactile plush fur & knit micro-relief using Madverse's procedural noise tile.
vec2 microPlush(vec3 p, float scale, float fade) {
  vec2 uvA = vec2(p.x * 1.15 + p.z * 0.72, p.y * 0.62 - p.z * 0.35);
  vec2 uvB = vec2(p.x * 0.85 - p.z * 0.92, p.y * 0.52 + p.x * 0.31);
  vec3 t1 = tex(31.0, uvA * (7.5 * scale)).rgb - 0.5;
  vec3 t2 = tex(31.0, uvB * (21.0 * scale)).rgb - 0.5;
  float h = (t1.r * 0.55 + t2.g * 0.45) * fade;
  return vec2(t1.r * 0.5 + t2.b * 0.5, h);
}

void main() {
  exposedSurface = 0.0;
  vec3 n = normalize(vN);
  vec3 view = normalize(cameraPosition - vP);
  float d = distance(cameraPosition, vP);
  float fade = 1.0 - smoothstep(3.5, 26.0, d);

  vec3 base = texture2D(buckyMap, vUv).rgb;
  float lum = dot(base, vec3(0.299, 0.587, 0.114));
  float ax = abs(vRest.x);
  float ry = vRest.y;
  float rz = vRest.z;

  // Material-aware PBR roughness, gloss, velvet sheen, and micro-bump by anatomical region:
  // Follow the A-pose sleeve axis so knitted bands bend with the elbow.
  float along = dot(vec3(ax-.268, ry-1.185, rz-.015), vec3(.621,-.767,.163));
  float sleeve = smoothstep(.262,.303,ax)*(1.0-smoothstep(.379,.418,along))*smoothstep(-.045,.015,along);
  float band = cos(78.54*along);
  float aa = clamp(fwidth(band)*.55,.07,1.0);
  vec3 yarn = mix(vec3(.70,.059,.104),vec3(.93,.918,.89),smoothstep(-aa,aa,band));
  base = mix(base,yarn,sleeve);

  float rough = 0.92;
  float gloss = 0.08;
  float fuzz = 0.28;
  float softWrap = 0.14;
  float bumpStrength = 0.0038;
  float bumpScale = 1.35;

  bool isNose = ry > 1.50 && ry < 1.64 && ax < 0.085 && rz > 0.31 && lum < 0.22;
  bool isEye  = ry > 1.61 && ry < 1.72 && ax > 0.06 && ax < 0.19 && rz > 0.18 && lum < 0.14;
  bool isShoe = ry < 0.145;
  bool isSweater = ry >= 0.72 && ry <= 1.34;

  if (isNose) {
    rough = 0.28; gloss = 0.85; fuzz = 0.03; softWrap = 0.02; bumpStrength = 0.0012;
  } else if (isEye) {
    // Expressive blink & lively specular catchlight on Bucky's dark almond eyes
    float lid = smoothstep(1.69 - emote.x * 0.06, 1.71 - emote.x * 0.06, ry);
    base = mix(base, vec3(0.19, 0.10, 0.05), lid * emote.x);
    rough = mix(0.22, 0.88, lid * emote.x);
    gloss = mix(0.92, 0.10, lid * emote.x);
    fuzz = 0.0; softWrap = 0.0; bumpStrength = 0.0;
  } else if (isShoe) {
    rough = 0.56; gloss = 0.36; fuzz = 0.05; softWrap = 0.04; bumpStrength = 0.0020; bumpScale = 2.0;
  } else if (isSweater) {
    rough = 0.88; gloss = 0.11; fuzz = 0.22; softWrap = 0.10; bumpStrength = 0.0032; bumpScale = 1.75;
  } else {
    // Plush fleece head, shaggy trousers, paws, and tail
    rough = 0.93; gloss = 0.07; fuzz = 0.32; softWrap = 0.16; bumpStrength = 0.0046; bumpScale = 1.25;
  }

  float ao = 1.0;
  if (bumpStrength > 0.0001 && fade > 0.01) {
    vec2 mp = microPlush(vRest, bumpScale, fade);
    n = surfaceNormal(vP, n, mp.y, bumpStrength * fade);
    ao *= 0.94 + 0.08 * clamp(mp.x + 0.5, 0.0, 1.0);
  }

  float sh = visibility(vP, n);
  vec3 col = daylight(base, n, vP, sh, rough, ao, gloss);
  // Soft fleece wrap-diffuse bounce so mascot shadows stay warm & velvety
  if (softWrap > 0.001) {
    float wrapN = clamp((dot(n, sun) + 0.45) / 1.45, 0.0, 1.0);
    col += base * softWrap * wrapN * (0.12 + 0.16 * sh) * (1.0 - 0.65 * climate.y);
  }
  // Grazing velvet plush rim fuzz
  float fres = pow(1.0 - clamp(dot(view, n), 0.0, 1.0), 2.4);
  col += fuzz * fres * mix(vec3(0.96, 0.93, 0.88), vec3(1.0, 0.91, 0.79), lowSun())
       * (0.24 + 0.42 * sh) * (1.0 - 0.68 * climate.y);
  gl_FragColor = vec4(fogged(col, vP), 1.0);
}
`;

export function createBuckyMaterials(light) {
  const pose = Array.from({length: BUCKY_JOINT_COUNT}, () => new T.Matrix4());
  const emote = new T.Vector4(0, 0, 0, 0);
  const map = placeholderTexture();
  const uniforms = {
    ...light.u,
    pose: {value: pose},
    emote: {value: emote},
    buckyMap: {value: map}
  };
  const surface = material(uniforms, buckyVertex, buckyFragment, {side: T.FrontSide});
  return {surface, pose, emote, placeholderMap: map};
}

// 60-FPS sun-projected articulated mascot shadow + per-foot/per-paw contact AO
// modeled directly on src/life-shadows.js (1 draw call, 128 tris, zero world shadow-map rebuilds).
export function createBuckyShadow(light) {
  const segs = 8;
  const g = new T.PlaneGeometry(1, 1, segs, segs);
  g.rotateX(-PI * 0.5);
  const buckySegs = Array.from({length: 10}, () => new T.Vector4());
  const buckyContacts = Array.from({length: 4}, () => new T.Vector4());
  const buckySignSeg = new T.Vector4();
  const shadowUniforms = {
    ...light.u,
    buckySegs: {value: buckySegs},
    buckyContacts: {value: buckyContacts},
    buckySignSeg: {value: buckySignSeg},
    buckySignAlpha: {value: 0.0}
  };
  const mat = material(
    shadowUniforms,
    `
    varying vec3 vWorldPos;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.0);
      vWorldPos = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
    common + `
    uniform vec4 buckySegs[10];
    uniform vec4 buckyContacts[4];
    uniform vec4 buckySignSeg;
    uniform float buckySignAlpha;
    varying vec3 vWorldPos;

    float segDist(vec2 p, vec4 s) {
      vec2 a = p - s.xy;
      vec2 b = s.zw - s.xy;
      return length(a - b * clamp(dot(a, b) / max(1e-6, dot(b, b)), 0.0, 1.0));
    }

    void main() {
      vec2 p = vWorldPos.xz;
      // Compress silhouette slightly along the sun axis at low sun angles (matching life-shadows.js)
      vec2 axis = normalize(sun.xz + vec2(1e-6));
      mat2 squash = mat2(1.0) - 0.50 * lowSun() * outerProduct(axis, axis);
      vec2 sp = squash * p;

      float d = segDist(sp, vec4(squash * buckySegs[0].xy, squash * buckySegs[0].zw)) - 0.255; // torso
      d = min(d, segDist(sp, vec4(squash * buckySegs[1].xy, squash * buckySegs[1].zw)) - 0.235); // head
      d = min(d, segDist(sp, vec4(squash * buckySegs[2].xy, squash * buckySegs[2].zw)) - 0.105); // L upper arm
      d = min(d, segDist(sp, vec4(squash * buckySegs[3].xy, squash * buckySegs[3].zw)) - 0.092); // L forearm/paw
      d = min(d, segDist(sp, vec4(squash * buckySegs[4].xy, squash * buckySegs[4].zw)) - 0.105); // R upper arm
      d = min(d, segDist(sp, vec4(squash * buckySegs[5].xy, squash * buckySegs[5].zw)) - 0.092); // R forearm/paw
      d = min(d, segDist(sp, vec4(squash * buckySegs[6].xy, squash * buckySegs[6].zw)) - 0.130); // L thigh
      d = min(d, segDist(sp, vec4(squash * buckySegs[7].xy, squash * buckySegs[7].zw)) - 0.108); // L shin/foot
      d = min(d, segDist(sp, vec4(squash * buckySegs[8].xy, squash * buckySegs[8].zw)) - 0.130); // R thigh
      d = min(d, segDist(sp, vec4(squash * buckySegs[9].xy, squash * buckySegs[9].zw)) - 0.108); // R shin/foot
      if (buckySignAlpha > 0.05) {
        float sd = segDist(sp, vec4(squash * buckySignSeg.xy, squash * buckySignSeg.zw)) - 0.165 * buckySignAlpha;
        d = min(d, sd);
      }

      float shadow = 1.0 - smoothstep(-0.07, 0.11, d);

      // Per-foot & per-paw ground contact AO in world meters (raised limbs lose contact AO cleanly)
      float occ = 0.0;
      float minDist = 9.0;
      for (int i = 0; i < 4; i++) {
        vec4 c = buckyContacts[i];
        if (c.w > 0.001) {
          float len = length(p - c.xy);
          float r = len / max(0.05, c.z);
          float closeAO = 1.0 - smoothstep(0.28, 0.95, r);
          float softAO = 1.0 - smoothstep(0.35, 1.85, r);
          occ = max(occ, (0.44 * closeAO + 0.15 * softAO) * c.w);
          minDist = min(minDist, len);
        }
      }
      float penumbra = 0.07 * (1.0 - smoothstep(0.05, 0.42, minDist));

      float sh = visibility(vWorldPos, vec3(0.0, 1.0, 0.0));
      float castAlpha = 0.50 * shadow * (0.07 + 0.93 * sh) * (1.0 - 0.55 * climate.y);
      float contactAlpha = (1.0 - (1.0 - occ) * (1.0 - penumbra)) * (1.0 - 0.45 * climate.y);
      float alpha = 1.0 - (1.0 - castAlpha) * (1.0 - contactAlpha);
      if (alpha < 0.003) discard;
      gl_FragColor = vec4(0.039, 0.042, 0.059, alpha);
    }`,
    {
      transparent: true,
      depthWrite: false,
      forceSinglePass: true,
      polygonOffset: true,
      polygonOffsetFactor: -1.5,
      polygonOffsetUnits: -3,
      side: T.FrontSide
    }
  );
  const mesh = new T.Mesh(g, mat);
  g.boundingSphere = new T.Sphere(new T.Vector3(), 4.2);
  mesh.name = 'Bucky articulated shadow';
  mesh.frustumCulled = true;
  mesh.renderOrder = 10;
  return {mesh, uniforms: shadowUniforms, segs};
}

// Offset a simple CCW 2D polygon outward by `pad` meters along clamped miter normals.
function offsetPolygonCCW(pts, pad) {
  const n = pts.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const prev = pts[(i + n - 1) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    const e1x = curr[0] - prev[0], e1y = curr[1] - prev[1];
    const e2x = next[0] - curr[0], e2y = next[1] - curr[1];
    const l1 = Math.hypot(e1x, e1y) || 1;
    const l2 = Math.hypot(e2x, e2y) || 1;
    // Outward normals for CCW polygon: (ey, -ex) / len
    const n1x = e1y / l1, n1y = -e1x / l1;
    const n2x = e2y / l2, n2y = -e2x / l2;
    let mx = n1x + n2x, my = n1y + n2y;
    const ml = Math.hypot(mx, my) || 1;
    mx /= ml; my /= ml;
    const denom = Math.max(0.45, mx * n1x + my * n1y);
    const scale = Math.min(pad * 1.9, pad / denom);
    out.push([curr[0] + mx * scale, curr[1] + my * scale]);
  }
  return out;
}

// Append an extruded 2D CCW polygon layer into flat position/normal/color arrays.
function pushExtrudedLayer(pts, halfDepth, color, pos, nrm, col) {
  const shape = pts.map(([x, y]) => new T.Vector2(x, y));
  const tris = T.ShapeUtils.triangulateShape(shape, []);
  const pushV = (x, y, z, nx, ny, nz) => {
    pos.push(x, y, z);
    nrm.push(nx, ny, nz);
    col.push(color[0], color[1], color[2]);
  };
  // Front (+Z) face (CCW)
  for (const [a, b, c] of tris) {
    pushV(pts[a][0], pts[a][1], halfDepth, 0, 0, 1);
    pushV(pts[b][0], pts[b][1], halfDepth, 0, 0, 1);
    pushV(pts[c][0], pts[c][1], halfDepth, 0, 0, 1);
  }
  // Back (-Z) face (reversed winding -> -Z normal)
  for (const [a, b, c] of tris) {
    pushV(pts[a][0], pts[a][1], -halfDepth, 0, 0, -1);
    pushV(pts[c][0], pts[c][1], -halfDepth, 0, 0, -1);
    pushV(pts[b][0], pts[b][1], -halfDepth, 0, 0, -1);
  }
  // Side walls (outward normals)
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = dy / len, ny = -dx / len;
    pushV(a[0], a[1], halfDepth, nx, ny, 0);
    pushV(a[0], a[1], -halfDepth, nx, ny, 0);
    pushV(b[0], b[1], halfDepth, nx, ny, 0);
    pushV(b[0], b[1], halfDepth, nx, ny, 0);
    pushV(a[0], a[1], -halfDepth, nx, ny, 0);
    pushV(b[0], b[1], -halfDepth, nx, ny, 0);
  }
}

// Lightweight 3D crimson-and-white Wisconsin Motion "W" stadium sign (~100 tris, 1 draw call).
// Hidden in all states except wiscPose so idle mascot draw calls remain 2.
export function buildWiscSignGeometry() {
  // Bold athletic 13-vertex CCW Motion "W" (~0.52 m wide x 0.35 m tall) with forward-right slant
  const baseW = [
    [-0.255, 0.165],
    [-0.172, -0.165],
    [-0.084, -0.165],
    [0.000, -0.010],
    [0.084, -0.165],
    [0.172, -0.165],
    [0.255, 0.165],
    [0.168, 0.165],
    [0.114, -0.045],
    [0.038, 0.115],
    [-0.038, 0.115],
    [-0.114, -0.045],
    [-0.168, 0.165]
  ];
  const slant = pts => pts.map(([x, y]) => [x + 0.026 * (y / 0.165), y]);
  const crimsonPts = slant(baseW);
  const whitePts = slant(offsetPolygonCCW(baseW, 0.028));
  // Center horizontally so the slanted Motion "W" sits symmetrically between Bucky's paws
  let minX = Infinity, maxX = -Infinity;
  for (const [x] of whitePts) { if (x < minX) minX = x; if (x > maxX) maxX = x; }
  const cx = (minX + maxX) * 0.5;
  for (const p of crimsonPts) p[0] -= cx;
  for (const p of whitePts) p[0] -= cx;

  const pos = [], nrm = [], col = [];
  // Crisp white outline backing (0.052 m deep)
  pushExtrudedLayer(whitePts, 0.026, [0.96, 0.96, 0.97], pos, nrm, col);
  // Twin integrated white stadium-sign grip handles extending cleanly into Bucky's left & right paws
  const leftHandle = [
    [-0.195, -0.150],
    [-0.295, -0.355],
    [-0.252, -0.365],
    [-0.148, -0.165]
  ];
  const rightHandle = [
    [0.148, -0.165],
    [0.252, -0.365],
    [0.295, -0.355],
    [0.195, -0.150]
  ];
  pushExtrudedLayer(leftHandle, 0.020, [0.93, 0.93, 0.95], pos, nrm, col);
  pushExtrudedLayer(rightHandle, 0.020, [0.93, 0.93, 0.95], pos, nrm, col);
  // Proud Badger Crimson inner relief (+5 mm proud front & back -> 0.062 m deep)
  pushExtrudedLayer(crimsonPts, 0.031, [0.79, 0.045, 0.085], pos, nrm, col);

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('tint', new T.Float32BufferAttribute(col, 3));
  geo.computeBoundingSphere();
  return geo;
}

// Rounded extensions of the sculpted mittens. The two inner digits meet
// above the centreline. Share the sign's tint pipeline and material.
export function buildHandW(){
  const pos=[], nrm=[], tint=[];
  const up=new T.Vector3(0,1,0);
  for(const side of [-1,1]){
    for(const inner of [true,false]){
      const start=new T.Vector3(side*(inner ? .068 : .114),.015,0);
      const end=new T.Vector3(side*(inner ? .014 : .184),inner ? .119 : .166,.013);
      const axis=end.clone().sub(start);
      const capsule=new T.CapsuleGeometry(inner ? .022 : .024,axis.length(),3,9);
      capsule.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,axis.normalize()));
      const mid=start.lerp(end,.5);
      capsule.translate(mid.x,mid.y,mid.z);
      const g=capsule.toNonIndexed();
      pos.push(...g.attributes.position.array);
      nrm.push(...g.attributes.normal.array);
      for(let i=0;i<g.attributes.position.count;i++)tint.push(.23,.126,.071);
      capsule.dispose();g.dispose()
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(nrm,3));
  geo.setAttribute('tint',new T.Float32BufferAttribute(tint,3));
  return geo
}

export function createWiscSign(light) {
  const geo = buildWiscSignGeometry();
  const mat = material(
    {...light.u},
    `
    attribute vec3 tint;
    varying vec3 vP, vN, vColor;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.0);
      vP = w.xyz;
      vN = normalize(mat3(modelMatrix) * normal);
      vColor = tint;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
    common + physicallyBased + `
    varying vec3 vP, vN, vColor;
    void main() {
      exposedSurface = 0.0;
      vec3 n = normalize(vN);
      float sh = visibility(vP, n);
      vec3 col = daylight(vColor, n, vP, sh, 0.44, 1.0, 0.36);
      float wrapN = clamp((dot(n, sun) + 0.35) / 1.35, 0.0, 1.0);
      col += vColor * 0.08 * wrapN * (0.14 + 0.16 * sh) * (1.0 - 0.65 * climate.y);
      gl_FragColor = vec4(fogged(col, vP), 1.0);
    }`,
    {side: T.FrontSide}
  );
  mat.userData.buckySign = true;
  const mesh = new T.Mesh(geo, mat);
  mesh.name = 'Bucky Motion W sign';
  mesh.visible = false;
  mesh.frustumCulled = false;
  const hands=new T.Mesh(buildHandW(),mat);
  hands.name='Wisconsin hand gesture';
  hands.visible=false;
  return {mesh,hands};
}
