// Detailed 3D interior of the University Book Store (711 State St., Madison):
// authentic main-floor Badger apparel racks & tables, MOKA Coffee Bar (Suite 100),
// centralized checkout bank, open central stairwell to Lower Level textbooks,
// General Books & UW Press gondolas, and Campus Tech / Fine Art Supplies corner.
//
// Uses a shared analytical PBR + directional retail track-spot + signed-box AO
// shader mirrored verbatim in WebGPU (src/native-surface.js) for >37 dB PSNR parity.
import * as T from 'three';
import {angle, BOOKSTORE_AO_BOXES, BOOKSTORE_LIGHTS, floor, origin, pose, Walkable} from './bookstore-plan.js';

const srgbChannel = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const glslLightPos = BOOKSTORE_LIGHTS.map(([x, y, z, , , range]) => `vec4(${x},${y},${z},${range})`).join(',');
const glslLightCol = BOOKSTORE_LIGHTS.map(([, , , hex, intensity]) => {
  const r = (srgbChannel(((hex >> 16) & 255) / 255) * intensity).toFixed(3);
  const g = (srgbChannel(((hex >> 8) & 255) / 255) * intensity).toFixed(3);
  const b = (srgbChannel((hex & 255) / 255) * intensity).toFixed(3);
  return `vec3(${r},${g},${b})`;
}).join(',');
const glslAoBoxes = BOOKSTORE_AO_BOXES.map(([x, z, hw, hd]) => `vec4(${x},${z},${hw},${hd})`).join(',');

const bookstoreVertex = `
varying vec3 vWorld;
varying vec3 vNorm;
varying vec2 vUv;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vNorm = normalize(mat3(modelMatrix) * normal);
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

// Mirrors native-surface.js bookstoreLit() + native-sky.js develop() verbatim.
const bookstoreFragment = `
uniform vec3 baseColor;
uniform float opacity;
uniform vec2 roughMetal;
uniform vec3 emissiveCol;
uniform float hasEmMap;
uniform float hasMap;
uniform vec2 uvRepeat;
uniform sampler2D map;
varying vec3 vWorld;
varying vec3 vNorm;
varying vec2 vUv;

vec3 shoulder(vec3 c) {
  float peak = max(c.r, max(c.g, c.b));
  if (peak <= 0.844) return c;
  vec3 knee = vec3(0.844);
  vec3 rolled = min(c, knee) + 0.156 * (vec3(1.0) - exp(-max(c - knee, vec3(0.0)) / 0.156));
  float ratio = max(rolled.r, max(rolled.g, rolled.b)) / peak;
  return mix(c * ratio, rolled, 0.63 + 0.257 * smoothstep(0.887, 1.51, peak));
}

vec3 linearToSrgb(vec3 c) {
  vec3 lo = 12.92 * c;
  vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - vec3(0.055);
  return mix(lo, hi, step(vec3(0.0031308), c));
}

float bookstoreAO(vec3 p, vec3 ln) {
  // Architectural room-edge & cove ambient occlusion (baseboards, corners, ceiling)
  float edgeX = min(p.x + 13.0, 13.0 - p.x);
  float edgeZ = min(p.z, 20.0 - p.z);
  float edgeW = min(edgeX, edgeZ);
  float wallCove = mix(0.68, 1.0, smoothstep(0.0, 0.72, edgeW));
  float floorCove = mix(0.74, 1.0, smoothstep(0.0, 0.42, max(p.y, 0.0)));
  float ceilCove = mix(0.66, 1.0, smoothstep(0.0, 0.65, max(4.35 - p.y, 0.0)));
  float ao = wallCove * mix(1.0, floorCove, 1.0 - abs(ln.y) * 0.45) * ceilCove;
  // Soft contact shadows under every retail fixture on the main floor
  if (p.y > -0.15 && p.y < 1.15) {
    vec4 boxes[${BOOKSTORE_AO_BOXES.length}] = vec4[${BOOKSTORE_AO_BOXES.length}](${glslAoBoxes});
    float hFade = exp(-max(p.y, 0.0) * 2.4);
    float fixShadow = 1.0;
    for (int i = 0; i < ${BOOKSTORE_AO_BOXES.length}; i++) {
      vec2 q = abs(p.xz - boxes[i].xy) - boxes[i].zw;
      float d = length(max(q, vec2(0.0)));
      float insideFade = smoothstep(-0.22, 0.48, max(q.x, q.y));
      float s = mix(0.42, 1.0, clamp(d / 0.58, 0.0, 1.0) * 0.65 + insideFade * 0.35);
      fixShadow = min(fixShadow, mix(1.0, s, hFade));
    }
    ao *= fixShadow;
  }
  return ao;
}

vec3 bookstoreLit(vec3 point, vec3 n, vec3 view, vec3 albedo, float rough, float metal) {
  const float c = ${Math.cos(angle).toFixed(8)};
  const float s = ${Math.sin(angle).toFixed(8)};
  vec3 d = point - vec3(${origin.x.toFixed(4)}, ${floor.toFixed(4)}, ${origin.z.toFixed(4)});
  vec3 p = vec3(d.x * c + d.z * s, d.y, d.z * c - d.x * s);
  vec3 ln = vec3(n.x * c + n.z * s, n.y, n.z * c - n.x * s);
  vec3 lv = vec3(view.x * c + view.z * s, view.y, view.z * c - view.x * s);
  vec3 diff = albedo * (1.0 - metal);
  float ao = bookstoreAO(p, ln);
  // Grounded natural ambient + soft cool-north storefront daylight bleed near z = 0
  float daylight = smoothstep(7.5, 0.4, p.z) * smoothstep(-0.5, 0.6, -ln.z * 0.45 + 0.55);
  vec3 amb = vec3(0.27, 0.25, 0.23) + vec3(0.16, 0.19, 0.23) * daylight;
  vec3 hemi = mix(vec3(0.06, 0.05, 0.045), vec3(0.32, 0.30, 0.27), 0.5 * ln.y + 0.5);
  vec3 lit = diff * (amb + hemi) * ao * 0.31831;
  float r = max(0.08, rough);
  float a2 = r * r * r * r;
  float nv = max(0.001, clamp(dot(ln, lv), 0.0, 1.0));
  vec3 f0 = mix(vec3(0.04), albedo, metal);
  vec4 pos[${BOOKSTORE_LIGHTS.length}] = vec4[${BOOKSTORE_LIGHTS.length}](${glslLightPos});
  vec3 col[${BOOKSTORE_LIGHTS.length}] = vec3[${BOOKSTORE_LIGHTS.length}](${glslLightCol});
  for (int idx = 0; idx < ${BOOKSTORE_LIGHTS.length}; idx++) {
    vec3 toL = pos[idx].xyz - p;
    float dist = length(toL);
    float range = pos[idx].w;
    if (dist >= range) continue;
    vec3 l = toL / max(0.001, dist);
    float nl = clamp(dot(ln, l), 0.0, 1.0);
    if (nl <= 0.0) continue;
    // Downward-focused retail track-spot cone so merchandise pops & ceiling stays calm
    float spot = mix(0.24, 1.0, smoothstep(0.12, 0.72, l.y));
    float ratio = dist / range;
    float fade = clamp(1.0 - ratio * ratio * ratio * ratio, 0.0, 1.0);
    float atten = fade * fade / pow(max(dist, 0.28), 1.55);
    vec3 irr = col[idx] * atten * nl * spot * mix(0.55, 1.0, ao);
    vec3 h = normalize(lv + l);
    float nh = clamp(dot(ln, h), 0.0, 1.0);
    float denom = nh * nh * (a2 - 1.0) + 1.0;
    float spec = a2 / (3.14159 * denom * denom);
    vec3 fres = f0 + (1.0 - f0) * pow(1.0 - clamp(dot(h, lv), 0.0, 1.0), 5.0);
    lit += diff * irr * 0.31831 + min(vec3(2.8), spec * fres * irr / (0.26 + 3.5 * max(nl, nv)));
  }
  vec3 refl = reflect(-lv, ln);
  vec3 env = mix(vec3(0.10, 0.09, 0.08), vec3(0.36, 0.33, 0.30), smoothstep(-0.3, 0.8, refl.y));
  vec3 fresEnv = f0 + (1.0 - f0) * pow(1.0 - nv, 4.0) * (1.0 - 0.65 * r);
  lit += env * fresEnv * ao * (metal * 0.75 + (1.0 - r) * 0.24);
  return lit;
}

void main() {
  vec3 view = normalize(cameraPosition - vWorld);
  vec3 n = normalize(vNorm);
  if (dot(n, view) < 0.0) n = -n;
  vec3 texLin = vec3(1.0);
  if (hasMap > 0.5) {
    vec4 texel = texture2D(map, vUv * uvRepeat);
    texLin = texel.rgb * texel.rgb;
  }
  vec3 albedo = baseColor * texLin;
  vec3 em = emissiveCol * mix(vec3(1.0), texLin, hasEmMap);
  vec3 color = max(bookstoreLit(vWorld, n, view, albedo, roughMetal.x, roughMetal.y) + em, vec3(0.0));
  float y = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color *= mix(vec3(0.951, 0.99, 1.057), vec3(1.015, 1.0, 0.987), smoothstep(0.08, 0.54, y));
  vec3 s = linearToSrgb(shoulder(color));
  s += 0.16 * s * (vec3(1.0) - s) * (s * 2.0 - vec3(0.867));
  gl_FragColor = vec4(s, opacity);
}`;

function createBookstoreMaterial({
  color = 0xffffff,
  map = null,
  roughness = 0.55,
  metalness = 0.0,
  emissive = 0x000000,
  emissiveIntensity = 0.0,
  emissiveMap = null,
  transparent = false,
  opacity = 1.0
}) {
  const baseColor = new T.Color(color);
  const emColor = new T.Color(emissive);
  const tex = map || emissiveMap || null;
  const rx = tex ? Math.max(1, Math.min(15, Math.round(tex.repeat.x))) : 1;
  const ry = tex ? Math.max(1, Math.min(15, Math.round(tex.repeat.y))) : 1;
  const uniforms = {
    baseColor: { value: baseColor },
    opacity: { value: opacity },
    roughMetal: { value: new T.Vector2(roughness, metalness) },
    emissiveCol: { value: emColor.clone().multiplyScalar(emissiveIntensity) },
    hasEmMap: { value: emissiveMap ? 1.0 : 0.0 },
    hasMap: { value: tex ? 1.0 : 0.0 },
    uvRepeat: { value: new T.Vector2(rx, ry) }
  };
  if (tex) uniforms.map = { value: tex };
  const m = new T.ShaderMaterial({
    uniforms,
    vertexShader: bookstoreVertex,
    fragmentShader: bookstoreFragment,
    transparent,
    depthWrite: !transparent,
    side: T.FrontSide
  });
  m.color = baseColor;
  m.opacity = opacity;
  m.roughness = roughness;
  m.metalness = metalness;
  m.emissive = emColor;
  m.emissiveIntensity = emissiveIntensity;
  m.emissiveMap = emissiveMap;
  m.userData = { bookstore: true };
  return m;
}

export function buildBookstoreRoom(textures) {
  const group = new T.Group();
  group.name = 'University Book Store Interior';

  const stage = new Walkable();
  stage.area(-12.6, 0.55, 12.6, 19.55);

  const seats = [];
  const animated = { signs: [] };
  const geometries = new Map();
  const materials = [];

  // Identical shelves, lights and fixtures share geometry and GPU buffers.
  // Keep each object's material, submission order and model matrix intact.
  const geo = (Type, ...args) => {
    let cache = geometries.get(Type);
    if (!cache) geometries.set(Type, cache = new Map());
    const key = args.join(',');
    if (!cache.has(key)) cache.set(key, new Type(...args));
    return cache.get(key);
  };
  const mat = opts => { const m = createBookstoreMaterial(opts); materials.push(m); return m; };

  // Grounded architectural & collegiate retail material palette
  const mFloor = mat({ map: textures.retailFloor, roughness: 0.42, metalness: 0.04 });
  const mTerrazzo = mat({ map: textures.terrazzo, roughness: 0.34, metalness: 0.06 });
  const mMaple = mat({ map: textures.lightMaple, roughness: 0.46, metalness: 0.03 });
  const mWalnut = mat({ color: 0x4b3423, roughness: 0.48, metalness: 0.04 });
  const mPlasterWall = mat({ map: textures.plasterWall, roughness: 0.86, metalness: 0.0 });
  const mOffWhite = mat({ color: 0xddd7cc, roughness: 0.78, metalness: 0.0 });
  const mCloudPanel = mat({ color: 0xc9c4ba, roughness: 0.86, metalness: 0.0 });
  const mCeiling = mat({ map: textures.ceilingPlenum, roughness: 0.9, metalness: 0.08 });
  const mBadgerRed = mat({ color: 0xa80c14, roughness: 0.52, metalness: 0.04 });
  const mCharcoal = mat({ color: 0x26292e, roughness: 0.46, metalness: 0.35 });
  const mSlate = mat({ color: 0x3f444b, roughness: 0.58, metalness: 0.14 });
  const mAluminum = mat({ color: 0xbcc3ca, roughness: 0.28, metalness: 0.82 });
  const mChrome = mat({ color: 0xd2d7dc, roughness: 0.18, metalness: 0.88 });
  const mBrass = mat({ color: 0xc59a4e, roughness: 0.32, metalness: 0.76 });
  const mCream = mat({ color: 0xe7e2d7, roughness: 0.74, metalness: 0.0 });
  const mGrayCloth = mat({ color: 0x868b92, roughness: 0.82, metalness: 0.0 });
  const mBlackCloth = mat({ color: 0x202328, roughness: 0.82, metalness: 0.0 });
  const mGlass = mat({ color: 0xb2ccd8, roughness: 0.1, metalness: 0.12, transparent: true, opacity: 0.2 });
  const mStairGlass = mat({ color: 0xa6c4d4, roughness: 0.08, metalness: 0.14, transparent: true, opacity: 0.24 });
  const mVista = mat({
    map: textures.windowVista, emissive: 0xffffff, emissiveMap: textures.windowVista,
    emissiveIntensity: 0.38, roughness: 0.9
  });
  const mWarmGlow = mat({
    color: 0xfff2d8, emissive: 0xffd28e, emissiveIntensity: 1.45, roughness: 0.25
  });
  const mTrackGlow = mat({
    color: 0xfff6e6, emissive: 0xffe4be, emissiveIntensity: 1.35, roughness: 0.22
  });
  const mScreen = mat({
    color: 0xa4d2f2, emissive: 0x458fc4, emissiveIntensity: 0.65, roughness: 0.22
  });
  const mBooks = mat({ map: textures.bookshelf, roughness: 0.76, metalness: 0.02 });
  const mSupplies = mat({ map: textures.suppliesWall, roughness: 0.74, metalness: 0.02 });
  const mHoodieRed = mat({ map: textures.foldedHoodieRed, roughness: 0.84 });
  const mTeeWhite = mat({ map: textures.foldedTeeWhite, roughness: 0.84 });
  const mCrewGray = mat({ map: textures.foldedGray, roughness: 0.84 });
  const mBannerMain = mat({
    map: textures.bannerMain, emissive: 0xffece4, emissiveMap: textures.bannerMain,
    emissiveIntensity: 0.16, roughness: 0.48
  });
  const mMokaBoard = mat({
    map: textures.mokaBoard, emissive: 0xffe4be, emissiveMap: textures.mokaBoard,
    emissiveIntensity: 0.22, roughness: 0.5
  });
  const mSignBadger = mat({
    map: textures.signBadger, emissive: 0xffece8, emissiveMap: textures.signBadger,
    emissiveIntensity: 0.16, roughness: 0.48
  });
  const mSignStairs = mat({
    map: textures.signStairs, emissive: 0xe6ecf2, emissiveMap: textures.signStairs,
    emissiveIntensity: 0.2, roughness: 0.48
  });
  const mSignBooks = mat({
    map: textures.signBooks, emissive: 0xe4eef6, emissiveMap: textures.signBooks,
    emissiveIntensity: 0.16, roughness: 0.48
  });
  const mSignTech = mat({
    map: textures.signTech, emissive: 0xe4eef6, emissiveMap: textures.signTech,
    emissiveIntensity: 0.16, roughness: 0.48
  });
  const mNavyBook = mat({ color: 0x1d3b5e, roughness: 0.68 });
  const mGoldBook = mat({ color: 0xc28622, roughness: 0.68 });
  const mTealBook = mat({ color: 0x22605a, roughness: 0.68 });
  const mBuckyWhite = mat({ color: 0xece8de, roughness: 0.8 });
  const mBuckyDark = mat({ color: 0x1e2024, roughness: 0.78 });
  const mCushionRed = mat({ color: 0x99121a, roughness: 0.74 });
  const mEspresso = mat({ color: 0x3b2416, roughness: 0.32, metalness: 0.1 });
  const mPastry = mat({ color: 0xc89352, roughness: 0.75 });

  const add = (g, m, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const mesh = new T.Mesh(g, m);
    mesh.position.set(x, y, z);
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
    group.add(mesh);
    return mesh;
  };
  const box = (w, h, d, m, x, y, z, ry = 0) => add(geo(T.BoxGeometry, w, h, d), m, x, y, z, 0, ry, 0);
  const cyl = (rt, rb, h, seg, m, x, y, z, rx = 0, rz = 0) =>
    add(geo(T.CylinderGeometry, rt, rb, h, seg), m, x, y, z, rx, 0, rz);

  const registerSeat = (u, v, localYaw, tableH = 0.76, seatH = 0.46, radius = 0.24) => {
    stage.circle(u, v, radius);
    const idx = seats.length;
    seats.push({ ...pose(u, v, localYaw), y: floor + seatH, tableY: floor + tableH });
    return idx;
  };

  // =========================================================================
  // 1. ARCHITECTURAL SHELL (Warm Oak + Brushed Concrete Floor, Exposed Plenum Ceiling)
  // =========================================================================
  const W = 26.0, D = 20.0, H = 4.35;

  // Main floor around open central stairwell (opening: x in [-1.2, +3.2], z in [12.6, 17.8])
  add(geo(T.PlaneGeometry, W, 12.6), mFloor, 0, 0, 6.3, -Math.PI / 2, 0, 0);
  add(geo(T.PlaneGeometry, W, 2.2), mFloor, 0, 0, 18.9, -Math.PI / 2, 0, 0);
  add(geo(T.PlaneGeometry, 11.8, 5.2), mFloor, -7.1, 0, 15.2, -Math.PI / 2, 0, 0);
  add(geo(T.PlaneGeometry, 9.8, 5.2), mFloor, 8.1, 0, 15.2, -Math.PI / 2, 0, 0);

  // Grounded architectural polished concrete / terrazzo circulation paths (entry + east checkout/MOKA lane)
  add(geo(T.PlaneGeometry, W - 0.6, 2.55), mTerrazzo, 0, 0.007, 1.95, -Math.PI / 2, 0, 0);
  add(geo(T.PlaneGeometry, 5.6, 10.6), mTerrazzo, 7.6, 0.007, 8.4, -Math.PI / 2, 0, 0);

  // Exposed architectural dark-slate ceiling plenum + suspended acoustic clouds + matte-black track lights
  add(geo(T.PlaneGeometry, W, D), mCeiling, 0, H, D / 2, Math.PI / 2, 0, 0);
  // Exposed structural steel ceiling girders & round matte-charcoal HVAC ducting
  for (const gz of [2.6, 7.2, 11.8, 16.4]) {
    box(W, 0.24, 0.16, mCharcoal, 0, H - 0.12, gz);
  }
  cyl(0.22, 0.22, D - 1.6, 10, mSlate, -6.2, H - 0.34, D / 2, Math.PI / 2, 0);
  cyl(0.22, 0.22, D - 1.6, 10, mSlate, 6.2, H - 0.34, D / 2, Math.PI / 2, 0);

  // Suspended warm-gray acoustic retail ceiling cloud baffles with focused track-spot cans
  for (const cz of [4.8, 9.4, 14.8]) {
    for (const cx of [-6.8, 0.6, 8.2]) {
      box(4.6, 0.06, 2.4, mCloudPanel, cx, H - 0.52, cz);
      // Matte-black track lighting rail + 3 focused directional spotlight cans per cloud
      box(4.4, 0.045, 0.06, mCharcoal, cx, H - 0.59, cz);
      for (const ox of [-1.5, 0.0, 1.5]) {
        cyl(0.055, 0.065, 0.15, 8, mCharcoal, cx + ox, H - 0.69, cz);
        cyl(0.05, 0.05, 0.02, 8, mTrackGlow, cx + ox, H - 0.77, cz);
      }
    }
  }

  // Warm architectural plaster walls with dark charcoal baseboard & Badger Red architectural frieze
  add(geo(T.PlaneGeometry, D, H), mPlasterWall, -W / 2, H / 2, D / 2, 0, Math.PI / 2, 0);
  box(0.14, 0.44, D, mBadgerRed, -W / 2 + 0.07, H - 0.48, D / 2);
  box(0.06, 0.14, D, mCharcoal, -W / 2 + 0.03, 0.07, D / 2);

  add(geo(T.PlaneGeometry, D, H), mPlasterWall, W / 2, H / 2, D / 2, 0, -Math.PI / 2, 0);
  box(0.14, 0.44, D, mBadgerRed, W / 2 - 0.07, H - 0.48, D / 2);
  box(0.06, 0.14, D, mCharcoal, W / 2 - 0.03, 0.07, D / 2);

  add(geo(T.PlaneGeometry, W, H), mPlasterWall, 0, H / 2, D, 0, Math.PI, 0);
  box(W, 0.44, 0.14, mBadgerRed, 0, H - 0.48, D - 0.07);
  box(W, 0.14, 0.06, mCharcoal, 0, 0.07, D - 0.03);

  // North storefront wall (z = 0): commercial aluminum glazing + autumn Library Mall vista
  add(geo(T.PlaneGeometry, W + 0.4, 3.75), mVista, 0, 2.02, -0.24, 0, 0, 0);
  add(geo(T.PlaneGeometry, W - 0.2, 3.35), mGlass, 0, 2.02, 0.04, 0, 0, 0);
  box(W, 0.36, 0.16, mCharcoal, 0, 0.18, 0.08);
  box(W, 0.64, 0.2, mCharcoal, 0, H - 0.32, 0.1);
  box(W, 0.16, 0.22, mBadgerRed, 0, H - 0.72, 0.1);
  for (const mx of [-12.9, -10.6, -8.4, -5.2, -2.0, -1.1, 1.1, 4.8, 8.4, 10.6, 12.9]) {
    box(0.09, 3.68, 0.14, mCharcoal, mx, 1.84, 0.08);
  }
  for (const dx of [-9.5, 0.0, 9.5]) {
    box(2.2, 0.08, 0.14, mCharcoal, dx, 2.52, 0.09);
    box(0.05, 2.48, 0.1, mCharcoal, dx, 1.24, 0.09);
    box(0.84, 0.04, 0.05, mAluminum, dx - 0.52, 1.04, 0.16);
    box(0.84, 0.04, 0.05, mAluminum, dx + 0.52, 1.04, 0.16);
    box(2.15, 0.014, 1.2, mCharcoal, dx, 0.014, 0.82);
  }

  // Dressed storefront window display bays (torso forms wearing Badger hoodies + caps)
  for (const wx of [-4.8, 4.8]) {
    stage.obstacle(wx, 0.88, 3.5, 0.88);
    box(3.4, 0.42, 0.78, mWalnut, wx, 0.21, 0.86);
    box(3.48, 0.05, 0.84, mMaple, wx, 0.445, 0.86);
    // Stylized hoodie display busts on brushed-steel stands facing State Street
    for (const [ox, mBust] of [[-1.05, mHoodieRed], [0.0, mTeeWhite], [1.05, mCrewGray]]) {
      cyl(0.018, 0.018, 0.42, 8, mChrome, wx + ox, 0.68, 0.86);
      box(0.42, 0.56, 0.16, mBust, wx + ox, 1.08, 0.86);
      box(0.11, 0.36, 0.12, mBust, wx + ox - 0.25, 1.0, 0.86);
      box(0.11, 0.36, 0.12, mBust, wx + ox + 0.25, 1.0, 0.86);
    }
  }

  // Structural architectural columns (warm off-white plaster with walnut base & Badger Red collar)
  const columns = [
    [-11.4, 3.8], [5.4, 3.5], [-1.55, 12.6], [3.55, 12.6]
  ];
  for (const [cx, cz] of columns) {
    stage.obstacle(cx, cz, 0.64, 0.64);
    box(0.56, H, 0.56, mOffWhite, cx, H / 2, cz);
    box(0.6, 0.65, 0.6, mWalnut, cx, 0.325, cz);
    box(0.6, 0.22, 0.6, mBadgerRed, cx, H - 0.72, cz);
  }

  const addHangingSign = (sx, sy, sz, w, h, signMat, ry = 0) => {
    const sg = new T.Group();
    sg.position.set(sx, sy, sz);
    sg.rotation.y = ry;
    const frame = new T.Mesh(geo(T.BoxGeometry, w + 0.06, h + 0.06, 0.07), mCharcoal);
    sg.add(frame);
    const front = new T.Mesh(geo(T.PlaneGeometry, w, h), signMat);
    front.position.z = -0.04;
    front.rotation.y = Math.PI;
    sg.add(front);
    const back = new T.Mesh(geo(T.PlaneGeometry, w, h), signMat);
    back.position.z = 0.04;
    sg.add(back);
    for (const side of [-w * 0.38, w * 0.38]) {
      const rodH = H - sy - h * 0.5;
      const rod = new T.Mesh(geo(T.CylinderGeometry, 0.008, 0.008, rodH, 6), mCharcoal);
      rod.position.set(side, h * 0.5 + rodH * 0.5, 0);
      sg.add(rod);
    }
    group.add(sg);
    animated.signs.push(sg);
  };

  // =========================================================================
  // 2. MOKA COFFEE BAR (Real 711 State St Suite 100 Front-East Café Corner!)
  // =========================================================================
  {
    // Counter runs z = 2.6..6.2, front edge at x = 9.55, barista aisle at x = 10.95
    stage.obstacle(11.2, 4.4, 3.5, 3.7);
    box(0.86, 0.96, 3.5, mWalnut, 9.95, 0.48, 4.4);
    for (let sz = 2.8; sz <= 6.0; sz += 0.18) {
      box(0.03, 0.88, 0.05, mMaple, 9.51, 0.48, sz);
    }
    box(1.02, 0.06, 3.64, mCharcoal, 9.94, 0.99, 4.4);
    box(2.7, 0.96, 0.32, mWalnut, 11.4, 0.48, 2.74);
    box(2.76, 0.06, 0.38, mCharcoal, 11.4, 0.99, 2.74);
    box(2.7, 0.96, 0.32, mWalnut, 11.4, 0.48, 6.06);
    box(2.76, 0.06, 0.38, mCharcoal, 11.4, 0.99, 6.06);

    // Stainless commercial 2-group espresso machine + grinder
    box(0.54, 0.42, 0.72, mAluminum, 9.95, 1.23, 3.45);
    box(0.46, 0.08, 0.64, mCharcoal, 9.92, 1.48, 3.45);
    cyl(0.08, 0.05, 0.24, 10, mEspresso, 9.95, 1.38, 4.1);
    // Glass bakery & pastry display case (muffins & croissants)
    box(0.52, 0.36, 1.15, mGlass, 9.82, 1.2, 5.2);
    box(0.54, 0.035, 1.18, mCharcoal, 9.82, 1.39, 5.2);
    for (let i = 0; i < 4; i++) {
      cyl(0.06, 0.05, 0.07, 8, mPastry, 9.82, 1.06, 4.78 + i * 0.28);
      cyl(0.05, 0.045, 0.06, 8, mWalnut, 9.82, 1.22, 4.78 + i * 0.28);
    }
    // Back coffee counter + illuminated MOKA chalkboard menu + 3 warm brass pendants
    box(0.55, 1.1, 3.4, mWalnut, 12.68, 0.55, 4.4);
    box(0.08, 1.28, 2.56, mWalnut, 12.92, 2.55, 4.4);
    add(geo(T.PlaneGeometry, 2.44, 1.16), mMokaBoard, 12.85, 2.55, 4.4, 0, -Math.PI / 2, 0);
    for (const pz of [3.3, 4.4, 5.5]) {
      cyl(0.008, 0.008, 1.4, 6, mCharcoal, 9.9, H - 0.7, pz);
      cyl(0.05, 0.16, 0.14, 10, mBrass, 9.9, H - 1.42, pz);
      add(geo(T.SphereGeometry, 0.075, 10, 8), mWarmGlow, 9.9, H - 1.5, pz);
    }
  }

  // =========================================================================
  // 3. DENSE BADGER GEAR APPAREL FLOOR (West & Center Front)
  // =========================================================================
  const addBuckyPlush = (bx, by, bz, ry = 0) => {
    const bg = new T.Group();
    bg.position.set(bx, by, bz);
    bg.rotation.y = ry;
    const torso = new T.Mesh(geo(T.CylinderGeometry, 0.08, 0.1, 0.17, 10), mBadgerRed);
    torso.position.y = 0.085;
    bg.add(torso);
    const stripe = new T.Mesh(geo(T.BoxGeometry, 0.075, 0.085, 0.04), mCream);
    stripe.position.set(0, 0.095, 0.08);
    bg.add(stripe);
    const head = new T.Mesh(geo(T.SphereGeometry, 0.09, 10, 8), mBuckyWhite);
    head.position.y = 0.23;
    bg.add(head);
    for (const side of [-1, 1]) {
      const patch = new T.Mesh(geo(T.BoxGeometry, 0.034, 0.085, 0.075), mBuckyDark);
      patch.position.set(side * 0.052, 0.235, 0.032);
      bg.add(patch);
      const ear = new T.Mesh(geo(T.SphereGeometry, 0.024, 8, 6), mBuckyDark);
      ear.position.set(side * 0.068, 0.305, -0.01);
      bg.add(ear);
    }
    const snout = new T.Mesh(geo(T.SphereGeometry, 0.034, 8, 6), mBuckyWhite);
    snout.position.set(0, 0.21, 0.088);
    bg.add(snout);
    const nose = new T.Mesh(geo(T.SphereGeometry, 0.015, 6, 6), mBuckyDark);
    nose.position.set(0, 0.218, 0.118);
    bg.add(nose);
    group.add(bg);
  };

  // Heavily stocked tiered wood & charcoal-steel folded apparel table
  const buildApparelTable = (tx, tz, variant = 0) => {
    stage.obstacle(tx, tz, 2.4, 1.38);
    for (const lx of [-1.04, 1.04]) {
      for (const lz of [-0.54, 0.54]) {
        box(0.055, 0.78, 0.055, mCharcoal, tx + lx, 0.39, tz + lz);
      }
    }
    // Lower maple shelf packed with extra folded sweater stock!
    box(2.12, 0.045, 1.08, mWalnut, tx, 0.24, tz);
    for (let sx = -0.75; sx <= 0.76; sx += 0.5) {
      box(0.38, 0.18, 0.38, sx < 0 ? mBadgerRed : mSlate, tx + sx, 0.35, tz);
    }
    // Main honey-maple tabletop + stepped riser
    box(2.28, 0.06, 1.26, mMaple, tx, 0.8, tz);
    box(1.22, 0.18, 0.56, mWalnut, tx, 0.92, tz);
    box(1.26, 0.035, 0.6, mBadgerRed, tx, 1.02, tz);
    // Varied-height folded apparel stacks (dense retail merchandising!)
    const stacks = [
      [-0.82, -0.34, mHoodieRed, 4], [-0.82, 0.32, mTeeWhite, 3],
      [0.82, -0.34, variant === 0 ? mTeeWhite : mCrewGray, 5],
      [0.82, 0.32, mHoodieRed, 4],
      [-0.3, -0.38, mCrewGray, 2], [0.3, 0.38, mHoodieRed, 3],
      [-0.3, 0, variant === 0 ? mHoodieRed : mCrewGray, 3, 0.2],
      [0.3, 0, mTeeWhite, 2, 0.2]
    ];
    for (const [dx, dz, mTop, count, lift = 0] of stacks) {
      for (let k = 0; k < count; k++) {
        const layerMat = k === count - 1
          ? mTop
          : (mTop === mHoodieRed ? mBadgerRed : mTop === mCrewGray ? mSlate : mCream);
        box(0.4, 0.052, 0.36, layerMat, tx + dx, 0.855 + lift + k * 0.054, tz + dz, (k - 1) * 0.025);
      }
    }
    // Angled graphic display tees + slim brand standee card
    add(geo(T.BoxGeometry, 0.4, 0.36, 0.04), mHoodieRed, tx - 0.32, 1.28, tz, -0.28, 0, 0);
    add(geo(T.BoxGeometry, 0.4, 0.36, 0.04), variant === 0 ? mTeeWhite : mCrewGray, tx + 0.32, 1.28, tz, -0.28, 0, 0);
  };

  buildApparelTable(-4.4, 4.6, 0);
  buildApparelTable(-8.8, 8.3, 1);

  // Threshold Seasonal & Greeting-Card / Bestseller Display Table (right inside center entrance!)
  {
    const tx = -1.2, tz = 4.1;
    stage.obstacle(tx, tz, 1.45, 0.98);
    box(1.36, 0.72, 0.9, mWalnut, tx, 0.36, tz);
    box(1.42, 0.05, 0.96, mMaple, tx, 0.745, tz);
    // Stacked UW coffee-table hardcovers, Madison greeting cards & red knit beanies
    const cols = [mBadgerRed, mNavyBook, mGoldBook, mCream, mTealBook];
    for (let i = 0; i < 5; i++) {
      const gx = tx - 0.48 + i * 0.24;
      box(0.19, 0.09 + (i % 3) * 0.05, 0.24, cols[i], gx, 0.81 + (i % 3) * 0.025, tz - 0.2);
      add(geo(T.BoxGeometry, 0.18, 0.24, 0.03), cols[(i + 2) % 5], gx, 0.89, tz + 0.2, -0.25, 0, 0);
    }
  }

  // Sculpted Double-Bar Hanging Garment Rack (dense row of tapered-shoulder hoodies/jerseys!)
  const buildGarmentRack = (rx, rz, rotY = 0) => {
    stage.obstacle(rx, rz, rotY ? 1.15 : 1.75, rotY ? 1.75 : 1.15);
    const rg = new T.Group();
    rg.position.set(rx, 0, rz);
    rg.rotation.y = rotY;
    // Honey-maple plinth base + matte-charcoal & chrome A-frame garment rail
    const mk = (w, h, d, m, x, y, z) => {
      const mesh = new T.Mesh(geo(T.BoxGeometry, w, h, d), m);
      mesh.position.set(x, y, z);
      rg.add(mesh);
    };
    mk(1.66, 0.09, 0.88, mMaple, 0, 0.045, 0);
    for (const sx of [-0.76, 0.76]) {
      mk(0.045, 1.52, 0.045, mCharcoal, sx, 0.85, -0.22);
      mk(0.045, 1.52, 0.045, mCharcoal, sx, 0.85, 0.22);
      mk(0.045, 0.045, 0.48, mCharcoal, sx, 1.59, 0);
    }
    // Two parallel chrome hang-bars packed with 10 hanging Badger hoodies/jerseys each!
    const gMats = [mBadgerRed, mBadgerRed, mCream, mGrayCloth, mBlackCloth, mBadgerRed, mCream, mSlate, mBadgerRed, mBlackCloth];
    for (const bz of [-0.22, 0.22]) {
      const bar = new T.Mesh(geo(T.CylinderGeometry, 0.016, 0.016, 1.54, 8), mChrome);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, 1.54, bz);
      rg.add(bar);
      for (let i = 0; i < 10; i++) {
        const hx = -0.63 + i * 0.14;
        const gm = gMats[(i + (bz > 0 ? 3 : 0)) % gMats.length];
        // Garment shoulder yoke + torso drape + chrome hanger neck
        mk(0.055, 0.64, 0.34, gm, hx, 1.15, bz);
        mk(0.04, 0.14, 0.4, gm, hx, 1.4, bz);
        mk(0.012, 0.09, 0.012, mChrome, hx, 1.5, bz);
      }
    }
    // Endcap face-out featured Wisconsin hoodie on both ends
    mk(0.045, 0.62, 0.44, mHoodieRed, -0.81, 1.18, 0);
    mk(0.045, 0.62, 0.44, mTeeWhite, 0.81, 1.18, 0);
    group.add(rg);
  };

  buildGarmentRack(-9.2, 4.7, 0);
  buildGarmentRack(-4.4, 8.6, Math.PI / 2);

  // Featured Bucky Badger Plush, Baseball Cap & Glass Gift Showcase Island (x = +1.6, z = 6.7)
  {
    const tx = 1.6, tz = 6.7;
    stage.obstacle(tx, tz, 2.7, 1.42);
    box(2.56, 0.64, 1.2, mWalnut, tx, 0.32, tz);
    box(2.64, 0.05, 1.28, mMaple, tx, 0.665, tz);
    // Glazed retail gift showcase + tiered crimson Bucky plush & drinkware top
    box(2.5, 0.32, 1.14, mGlass, tx, 0.85, tz);
    box(2.56, 0.04, 1.2, mCharcoal, tx, 1.02, tz);
    // Inside glass showcase: UW watches, lapel pins, gift boxes
    for (let i = 0; i < 6; i++) {
      box(0.24, 0.08, 0.24, i % 2 ? mBadgerRed : mCream, tx - 0.95 + i * 0.38, 0.74, tz);
    }
    box(1.56, 0.16, 0.54, mBadgerRed, tx, 1.12, tz);
    for (let i = 0; i < 4; i++) {
      addBuckyPlush(tx - 0.54 + i * 0.36, 1.2, tz - 0.04, i % 2 ? 0.14 : -0.14);
    }
    // Red, white & black Badger baseball caps on chrome stands
    for (let i = 0; i < 6; i++) {
      const cx = tx - 1.0 + i * 0.4;
      const capMat = i % 3 === 0 ? mBadgerRed : i % 3 === 1 ? mCream : mBlackCloth;
      cyl(0.01, 0.01, 0.12, 6, mChrome, cx, 1.08, tz + 0.38);
      add(geo(T.SphereGeometry, 0.09, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), capMat, cx, 1.14, tz + 0.38);
      box(0.13, 0.016, 0.095, capMat, cx, 1.14, tz + 0.46);
    }
    // UW stainless tumblers along north side
    for (let i = 0; i < 6; i++) {
      cyl(0.04, 0.035, 0.21, 10, i % 2 ? mChrome : mBadgerRed, tx - 1.0 + i * 0.4, 1.13, tz - 0.38);
    }
  }

  // West Perimeter Floor-to-Ceiling Slatted Apparel Wall & Wall-to-Wall Cap Wall (z = 2.8..12.2)
  stage.obstacle(-12.45, 7.6, 0.9, 9.4);
  box(0.56, 0.7, 9.2, mWalnut, -12.68, 0.35, 7.6);
  box(0.62, 0.05, 9.28, mMaple, -12.66, 0.725, 7.6);
  box(0.46, 0.06, 9.2, mMaple, -12.74, 2.74, 7.6);
  // Badger Cap Wall (z = 3.1..5.4): 3 tiers × 6 caps = 18 caps!
  for (let row = 0; row < 3; row++) {
    const cy = 1.18 + row * 0.44;
    box(0.28, 0.03, 2.3, mCharcoal, -12.82, cy - 0.05, 4.25);
    for (let c = 0; c < 6; c++) {
      const cz = 3.28 + c * 0.38;
      const capM = (row + c) % 3 === 0 ? mBadgerRed : (row + c) % 3 === 1 ? mCream : mBlackCloth;
      add(geo(T.SphereGeometry, 0.088, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58), capM, -12.76, cy, cz);
    }
  }
  // Dense hanging face-out hoodies & upper folded sweatshirt cubbies (z = 5.8..12.0)
  for (let hz = 5.85; hz <= 11.95; hz += 0.62) {
    const idx = Math.round(hz * 2);
    const m1 = idx % 3 === 0 ? mHoodieRed : idx % 3 === 1 ? mTeeWhite : mCrewGray;
    const m2 = idx % 3 === 0 ? mTeeWhite : idx % 3 === 1 ? mCrewGray : mHoodieRed;
    box(0.14, 0.62, 0.48, m1, -12.82, 1.38, hz);
    box(0.14, 0.62, 0.48, m2, -12.82, 2.18, hz);
    box(0.34, 0.24, 0.44, idx % 2 ? mBadgerRed : mCream, -12.75, 2.89, hz);
  }
  addHangingSign(-5.2, 3.35, 6.2, 2.45, 0.78, mSignBadger, 0);

  // =========================================================================
  // 4. CENTRALIZED MAIN CHECKOUT BANK (East Center, z = 7.0..12.6)
  // =========================================================================
  stage.obstacle(11.2, 9.8, 3.5, 5.7);
  box(0.88, 0.94, 5.4, mWalnut, 9.9, 0.47, 9.8);
  box(0.06, 0.14, 5.42, mBadgerRed, 9.44, 0.84, 9.8);
  box(1.04, 0.06, 5.56, mMaple, 9.88, 0.97, 9.8);
  box(2.8, 0.94, 0.34, mWalnut, 11.45, 0.47, 7.25);
  box(2.88, 0.06, 0.42, mMaple, 11.45, 0.97, 7.25);
  box(2.8, 0.94, 0.34, mWalnut, 11.45, 0.47, 12.35);
  box(2.88, 0.06, 0.42, mMaple, 11.45, 0.97, 12.35);

  // Three POS checkout lanes + scanners + impulse notebooks/mugs
  for (const rz of [8.1, 9.8, 11.5]) {
    box(0.32, 0.09, 0.4, mCharcoal, 9.82, 1.045, rz);
    box(0.04, 0.25, 0.34, mCharcoal, 9.8, 1.24, rz);
    box(0.02, 0.19, 0.28, mScreen, 9.84, 1.25, rz);
    box(0.12, 0.08, 0.09, mCharcoal, 9.52, 1.04, rz + 0.32);
  }
  for (let i = 0; i < 4; i++) {
    box(0.22, 0.045, 0.18, i % 2 ? mBadgerRed : mNavyBook, 9.66, 1.025, 8.6 + i * 0.22);
    cyl(0.042, 0.038, 0.11, 10, i % 2 ? mBadgerRed : mCream, 9.64, 1.055, 10.35 + i * 0.21);
  }

  // Back-counter pickup shelves & bold "THE UNIVERSITY BOOK STORE · EST. 1894" feature wall
  box(0.55, 1.95, 5.2, mWalnut, 12.68, 0.975, 9.8);
  box(0.58, 0.05, 5.26, mMaple, 12.66, 1.97, 9.8);
  for (let i = 0; i < 10; i++) {
    box(0.24, 0.3, 0.28, i % 3 === 0 ? mBadgerRed : i % 3 === 1 ? mCream : mCharcoal, 12.52, 1.48, 7.6 + i * 0.48);
  }
  box(0.1, 1.32, 5.2, mCharcoal, 12.92, 3.02, 9.8);
  add(geo(T.PlaneGeometry, 5.06, 1.22), mBannerMain, 12.84, 3.02, 9.8, 0, -Math.PI / 2, 0);

  // =========================================================================
  // 5. OPEN CENTRAL STAIRWELL TO LOWER LEVEL (Textbooks, Course Materials & Art Kits)
  // =========================================================================
  stage.obstacle(1.0, 15.2, 4.9, 5.7);
  const swX0 = -1.2, swX1 = 3.2, swZ0 = 12.6, swZ1 = 17.8, swDepth = 3.4;

  add(geo(T.PlaneGeometry, 4.4, 5.2), mTerrazzo, 1.0, -swDepth, 15.2, -Math.PI / 2, 0, 0);
  add(geo(T.PlaneGeometry, 5.2, swDepth), mOffWhite, swX0, -swDepth / 2, 15.2, 0, Math.PI / 2, 0);
  add(geo(T.PlaneGeometry, 5.2, swDepth), mOffWhite, swX1, -swDepth / 2, 15.2, 0, -Math.PI / 2, 0);
  add(geo(T.PlaneGeometry, 4.4, swDepth), mBadgerRed, 1.0, -swDepth / 2, swZ1, 0, Math.PI, 0);
  add(geo(T.PlaneGeometry, 4.4, swDepth), mOffWhite, 1.0, -swDepth / 2, swZ0, 0, 0, 0);

  // Visible lower-level textbook shelves & Badger Red wall signage
  box(3.8, 1.7, 0.42, mCharcoal, 1.0, -swDepth + 0.85, swZ1 - 0.24);
  add(geo(T.PlaneGeometry, 3.6, 1.5), mBooks, 1.0, -swDepth + 0.88, swZ1 - 0.46, 0, Math.PI, 0);
  add(geo(T.PlaneGeometry, 2.6, 0.82), mSignStairs, 1.0, -0.82, swZ1 - 0.04, 0, Math.PI, 0);

  // Wide descending maple-tread staircase with charcoal safety nosings & flush handrail
  const stepCount = 14;
  const stepH = swDepth / stepCount;
  for (let i = 0; i < stepCount; i++) {
    const sy = -(i + 0.5) * stepH;
    const sz = swZ0 + 0.25 + i * 0.31;
    box(4.28, stepH, 0.34, mOffWhite, 1.0, sy, sz);
    box(4.28, 0.045, 0.35, mMaple, 1.0, sy + stepH * 0.5, sz);
    box(4.28, 0.024, 0.06, mCharcoal, 1.0, sy + stepH * 0.5 + 0.015, sz - 0.145);
  }
  const stairSlope = Math.atan2(swDepth, stepCount * 0.31);
  const railLen = Math.hypot(swDepth, stepCount * 0.31);
  add(geo(T.BoxGeometry, 0.06, 0.055, railLen), mAluminum, 1.0, -swDepth * 0.5 + 0.72, swZ0 + 0.25 + stepCount * 0.155, stairSlope, 0, 0);
  for (let i = 0; i < 4; i++) {
    const t = (i + 0.35) / 3.8;
    const pz = swZ0 + 0.25 + t * stepCount * 0.31;
    const stepTop = -t * swDepth;
    cyl(0.022, 0.022, 0.74, 8, mAluminum, 1.0, stepTop + 0.35, pz);
  }

  const buildRailing = (x, z, len, rotY) => {
    const rg = new T.Group();
    rg.position.set(x, 0, z);
    rg.rotation.y = rotY;
    const curb = new T.Mesh(geo(T.BoxGeometry, len, 0.14, 0.14), mWalnut);
    curb.position.y = 0.07;
    rg.add(curb);
    const glass = new T.Mesh(geo(T.BoxGeometry, len - 0.12, 0.88, 0.03), mStairGlass);
    glass.position.y = 0.58;
    rg.add(glass);
    const rail = new T.Mesh(geo(T.BoxGeometry, len + 0.04, 0.055, 0.08), mMaple);
    rail.position.y = 1.05;
    rg.add(rail);
    const posts = Math.max(2, Math.round(len / 1.4) + 1);
    for (let i = 0; i < posts; i++) {
      const px = -len / 2 + (i * len) / (posts - 1);
      const post = new T.Mesh(geo(T.BoxGeometry, 0.055, 1.04, 0.055), mCharcoal);
      post.position.set(px, 0.52, 0);
      rg.add(post);
    }
    group.add(rg);
  };
  buildRailing(swX0, 15.2, 5.2, Math.PI / 2);
  buildRailing(swX1, 15.2, 5.2, Math.PI / 2);
  buildRailing(1.0, swZ1, 4.4, 0);
  buildRailing(swX0 + 0.55, swZ0, 1.1, 0);
  buildRailing(swX1 - 0.55, swZ0, 1.1, 0);
  addHangingSign(1.0, 3.35, 12.0, 2.75, 0.82, mSignStairs, 0);

  // =========================================================================
  // 6. GENERAL TRADE BOOKS & UW PRESS (Rear-West, Maple & Charcoal-Steel Gondolas)
  // =========================================================================
  const gondolaXs = [-10.2, -7.0, -3.8];
  const gondolaZ = 15.8, gondolaLen = 4.4, gondolaH = 1.94, gondolaW = 0.88;

  for (const [gi, gx] of gondolaXs.entries()) {
    stage.obstacle(gx, gondolaZ, gondolaW + 0.12, gondolaLen + 0.56);
    box(gondolaW, gondolaH, gondolaLen, mCharcoal, gx, gondolaH / 2, gondolaZ);
    box(gondolaW + 0.06, 0.07, gondolaLen + 0.06, mMaple, gx, gondolaH + 0.035, gondolaZ);
    add(geo(T.PlaneGeometry, gondolaLen - 0.16, gondolaH - 0.24), mBooks,
      gx - gondolaW / 2 - 0.008, gondolaH / 2 + 0.02, gondolaZ, 0, -Math.PI / 2, 0);
    add(geo(T.PlaneGeometry, gondolaLen - 0.16, gondolaH - 0.24), mBooks,
      gx + gondolaW / 2 + 0.008, gondolaH / 2 + 0.02, gondolaZ, 0, Math.PI / 2, 0);

    // North-facing Bestsellers & UW Press Endcap
    const ez = gondolaZ - gondolaLen / 2 - 0.18;
    box(gondolaW - 0.02, 1.52, 0.34, mMaple, gx, 0.76, ez);
    box(gondolaW, 0.2, 0.36, mBadgerRed, gx, 1.62, ez);
    const coverMats = [mBadgerRed, mNavyBook, mGoldBook, mTealBook, mCream];
    for (let tier = 0; tier < 3; tier++) {
      const ty = 0.5 + tier * 0.36;
      box(gondolaW - 0.06, 0.035, 0.18, mCharcoal, gx, ty - 0.13, ez - 0.14);
      for (let b = -1; b <= 1; b++) {
        const bm = coverMats[(gi * 3 + tier + b + 5) % coverMats.length];
        add(geo(T.BoxGeometry, 0.21, 0.27, 0.04), bm, gx + b * 0.26, ty, ez - 0.16, -0.16, 0, 0);
      }
    }
  }

  for (const [bx, bw] of [[-7.0, 10.6], [8.2, 8.6]]) {
    box(bw, 2.38, 0.42, mCharcoal, bx, 1.19, D - 0.21);
    box(bw + 0.08, 0.08, 0.48, mMaple, bx, 2.41, D - 0.23);
    const panels = Math.round(bw / 3.4);
    const pw = (bw - 0.4) / panels;
    for (let i = 0; i < panels; i++) {
      const px = bx - bw / 2 + 0.2 + (i + 0.5) * pw;
      add(geo(T.PlaneGeometry, pw - 0.14, 2.12), mBooks, px, 1.2, D - 0.43, 0, Math.PI, 0);
    }
  }
  addHangingSign(-7.0, 3.35, 12.6, 2.55, 0.78, mSignBooks, 0);

  // =========================================================================
  // 7. CAMPUS TECH CENTER & FINE ART / SCHOOL SUPPLIES (Rear-East)
  // =========================================================================
  {
    const tx = 8.4, tz = 14.5;
    stage.obstacle(tx, tz, 2.4, 1.15);
    for (const lx of [-1.05, 1.05]) {
      for (const lz of [-0.44, 0.44]) {
        box(0.055, 0.84, 0.055, mCharcoal, tx + lx, 0.42, tz + lz);
      }
    }
    box(2.3, 0.06, 1.06, mMaple, tx, 0.86, tz);
    for (let i = 0; i < 4; i++) {
      const lx = tx - 0.82 + i * 0.55;
      const side = i % 2 === 0 ? -1 : 1;
      box(0.32, 0.018, 0.22, mAluminum, lx, 0.9, tz + side * 0.22);
      add(geo(T.BoxGeometry, 0.32, 0.22, 0.014), mAluminum, lx, 1.0, tz + side * 0.32, side * -0.25, 0, 0);
      add(geo(T.BoxGeometry, 0.28, 0.18, 0.01), mScreen, lx, 1.0, tz + side * 0.305, side * -0.25, 0, 0);
    }
  }
  addHangingSign(8.4, 3.35, 13.4, 2.65, 0.78, mSignTech, 0);

  // East wall Fine Art, Graphics & School Supplies shelving (z = 12.8..18.8)
  stage.obstacle(12.6, 15.8, 0.65, 6.2);
  box(0.46, 2.35, 6.0, mCharcoal, 12.74, 1.175, 15.8);
  box(0.52, 0.08, 6.08, mMaple, 12.72, 2.38, 15.8);
  for (const sz of [14.3, 17.3]) {
    add(geo(T.PlaneGeometry, 2.8, 2.08), mSupplies, 12.49, 1.18, sz, 0, -Math.PI / 2, 0);
  }

  // Modern Browsing Table + Chairs & Free Maple-and-Crimson Benches
  const buildModernChair = (cx, cz, localYaw, tableH = 0.76) => {
    const a = localYaw * Math.PI / 180;
    const cg = new T.Group();
    cg.position.set(cx, 0, cz);
    cg.rotation.y = Math.PI - a;
    const mk = (w, h, d, m, x, y, z) => {
      const mesh = new T.Mesh(geo(T.BoxGeometry, w, h, d), m);
      mesh.position.set(x, y, z);
      cg.add(mesh);
    };
    mk(0.44, 0.055, 0.44, mCushionRed, 0, 0.45, 0);
    for (const lx of [-0.18, 0.18]) {
      for (const lz of [-0.18, 0.18]) {
        mk(0.036, 0.44, 0.036, mCharcoal, lx, 0.22, lz);
      }
    }
    mk(0.036, 0.44, 0.036, mCharcoal, -0.18, 0.66, -0.18);
    mk(0.036, 0.44, 0.036, mCharcoal, 0.18, 0.66, -0.18);
    mk(0.42, 0.2, 0.038, mMaple, 0, 0.8, -0.18);
    group.add(cg);
    return registerSeat(cx, cz, localYaw, tableH, 0.46, 0.24);
  };

  {
    const tx = 8.4, tz = 17.5;
    stage.obstacle(tx, tz, 1.48, 0.9);
    box(1.4, 0.055, 0.84, mMaple, tx, 0.74, tz);
    for (const lx of [-0.6, 0.6]) {
      for (const lz of [-0.32, 0.32]) {
        box(0.05, 0.72, 0.05, mCharcoal, tx + lx, 0.36, tz + lz);
      }
    }
    box(0.26, 0.035, 0.2, mCream, tx - 0.36, 0.785, tz + 0.08, 0.14);
    box(0.24, 0.04, 0.18, mBadgerRed, tx + 0.38, 0.79, tz - 0.08, -0.16);
    buildModernChair(tx, tz - 0.78, 180); // Seat 0
    buildModernChair(tx, tz + 0.78, 0);   // Seat 1
  }

  for (const [bx, bz, faceYaw] of [[5.2, 16.4, 90], [-1.8, 11.2, 180]]) {
    stage.circle(bx, bz, 0.22);
    if (faceYaw === 90) {
      box(0.52, 0.36, 1.66, mWalnut, bx, 0.18, bz);
      box(0.56, 0.09, 1.7, mCushionRed, bx, 0.405, bz);
      registerSeat(bx, bz - 0.46, faceYaw, 0.46, 0.46, 0.24);
      registerSeat(bx, bz + 0.46, faceYaw, 0.46, 0.46, 0.24);
    } else {
      box(1.66, 0.36, 0.52, mWalnut, bx, 0.18, bz);
      box(1.7, 0.09, 0.56, mCushionRed, bx, 0.405, bz);
      registerSeat(bx - 0.46, bz, faceYaw, 0.46, 0.46, 0.24);
      registerSeat(bx + 0.46, bz, faceYaw, 0.46, 0.46, 0.24);
    }
  }

  return {
    group,
    stage,
    seats,
    animated,
    dispose() {
      for (const cache of geometries.values()) for (const g of cache.values()) g.dispose();
      for (const m of materials) m.dispose();
      geometries.clear();
      materials.length = 0;
    }
  };
}
