// Detailed 3D interior of Fugu Asian Fusion (411 W. Gilman St., Madison).
// Local room coordinates: x in [-3.65, +3.65] (SW -> NE), z in [0.0, 21.0] (front -> rear),
// y = 0 at finished floor (world y = 5.48m), ceiling at y = 3.55m.
import * as T from 'three';
import {angle, floor, origin, pose, Walkable} from './fugu-plan.js';

const fuguVertex = `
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

// Mirrors native-surface.js fuguLit() + native-sky.js develop() verbatim so
// WebGL 2 and WebGPU match across Fugu's offscreen roomFinish pass.
const fuguFragment = `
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

vec3 fuguLit(vec3 point, vec3 n, vec3 view, vec3 albedo, float rough, float metal) {
  const float c = ${Math.cos(angle).toFixed(8)};
  const float s = ${Math.sin(angle).toFixed(8)};
  vec3 d = point - vec3(${origin.x.toFixed(4)}, ${floor.toFixed(4)}, ${origin.z.toFixed(4)});
  vec3 p = vec3(d.x * c + d.z * s, d.y, d.z * c - d.x * s);
  vec3 ln = vec3(n.x * c + n.z * s, n.y, n.z * c - n.x * s);
  vec3 lv = vec3(view.x * c + view.z * s, view.y, view.z * c - view.x * s);
  vec3 diff = albedo * (1.0 - metal);
  vec3 amb = vec3(0.72, 0.536, 0.397);
  vec3 hemi = mix(vec3(0.025, 0.012, 0.007), vec3(0.58, 0.374, 0.215), 0.5 * ln.y + 0.5);
  vec3 lit = diff * (amb + hemi) * 0.31831;
  float r = max(0.08, rough);
  float a2 = r * r * r * r;
  float nv = max(0.001, clamp(dot(ln, lv), 0.0, 1.0));
  vec3 f0 = mix(vec3(0.04), albedo, metal);
  vec4 pos[6];
  pos[0] = vec4(0.1, 2.5, 3.2, 11.0);
  pos[1] = vec4(-1.4, 2.35, 7.2, 11.0);
  pos[2] = vec4(1.8, 2.45, 7.6, 9.0);
  pos[3] = vec4(-1.0, 2.35, 12.6, 11.0);
  pos[4] = vec4(0.0, 2.25, 18.6, 10.0);
  pos[5] = vec4(0.0, 1.55, 19.6, 6.5);
  vec3 col[6];
  col[0] = vec3(4.5, 1.76, 0.48);
  col[1] = vec3(5.2, 1.36, 0.28);
  col[2] = vec3(4.2, 2.71, 1.28);
  col[3] = vec3(5.2, 1.28, 0.24);
  col[4] = vec3(4.4, 3.28, 1.96);
  col[5] = vec3(0.19, 1.52, 2.16);
  for (int idx = 0; idx < 6; idx++) {
    vec3 toL = pos[idx].xyz - p;
    float dist = length(toL);
    float range = pos[idx].w;
    if (dist >= range) continue;
    vec3 l = toL / max(0.001, dist);
    float nl = clamp(dot(ln, l), 0.0, 1.0);
    if (nl <= 0.0) continue;
    float ratio = dist / range;
    float fade = clamp(1.0 - ratio * ratio * ratio * ratio, 0.0, 1.0);
    float atten = fade * fade / pow(max(dist, 0.25), 1.5);
    vec3 irr = col[idx] * atten * nl;
    vec3 h = normalize(lv + l);
    float nh = clamp(dot(ln, h), 0.0, 1.0);
    float denom = nh * nh * (a2 - 1.0) + 1.0;
    float spec = a2 / (3.14159 * denom * denom);
    vec3 fres = f0 + (1.0 - f0) * pow(1.0 - clamp(dot(h, lv), 0.0, 1.0), 5.0);
    lit += diff * irr * 0.31831 + min(vec3(3.0), spec * fres * irr / (0.26 + 3.5 * max(nl, nv)));
  }
  vec3 refl = reflect(-lv, ln);
  vec3 env = mix(vec3(0.07, 0.04, 0.025), vec3(0.34, 0.21, 0.12), smoothstep(-0.3, 0.8, refl.y));
  vec3 fresEnv = f0 + (1.0 - f0) * pow(1.0 - nv, 4.0) * (1.0 - 0.65 * r);
  lit += env * fresEnv * (metal * 0.75 + (1.0 - r) * 0.28);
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
  vec3 color = max(fuguLit(vWorld, n, view, albedo, roughMetal.x, roughMetal.y) + em, vec3(0.0));
  float y = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color *= mix(vec3(0.951, 0.99, 1.057), vec3(1.015, 1.0, 0.987), smoothstep(0.08, 0.54, y));
  vec3 s = linearToSrgb(shoulder(color));
  s += 0.16 * s * (vec3(1.0) - s) * (s * 2.0 - vec3(0.867));
  gl_FragColor = vec4(s, opacity);
}`;

function createFuguMaterial({
  color = 0xffffff,
  map = null,
  roughness = 0.5,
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
    vertexShader: fuguVertex,
    fragmentShader: fuguFragment,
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
  m.userData = { fugu: true };
  return m;
}

export function buildFuguRoom(textures, compact = false) {
  const group = new T.Group();
  group.name = 'Fugu Interior';

  const stage = new Walkable();
  // Walkable floor envelope (inset from perimeter walls)
  stage.area(-3.55, 0.4, 3.55, 20.55);

  const seats = [];
  const animated = { lanterns: [], fish: [], steam: [], neon: [] };
  const geometries = [];
  const materials = [];

  const geo = g => { geometries.push(g); return g; };
  const mat = m => { materials.push(m); return m; };

  // Shared materials
  const std = opts => mat(createFuguMaterial(opts));
  const mFloor = std({ map: textures.floorTile, roughness: 0.52, metalness: 0.08 });
  const mWalnut = std({ map: textures.walnut, roughness: 0.42, metalness: 0.05 });
  const mDarkWood = std({ color: 0x261710, roughness: 0.48, metalness: 0.05 });
  const mBrick = std({ map: textures.brick, roughness: 0.86, metalness: 0.02 });
  const mPlaster = std({ color: 0x4b1d1b, roughness: 0.82 });
  const mCreamWall = std({ color: 0x3b2c26, roughness: 0.85 });
  const mCeiling = std({ color: 0x1a1716, roughness: 0.92 });
  const mLeather = std({ map: textures.leather, roughness: 0.46, metalness: 0.04 });
  const mCrimson = std({ color: 0x8e1920, roughness: 0.38, metalness: 0.08 });
  const mGold = std({ color: 0xd9ad52, roughness: 0.3, metalness: 0.72 });
  const mIron = std({ color: 0x232427, roughness: 0.45, metalness: 0.65 });
  const mSteel = std({ color: 0xbac0c4, roughness: 0.28, metalness: 0.82 });
  const mGranite = std({ color: 0x252427, roughness: 0.25, metalness: 0.14 });
  const mCeramic = std({ color: 0xf2ece0, roughness: 0.22, metalness: 0.04 });
  const mRedCeramic = std({ color: 0xa8201a, roughness: 0.26, metalness: 0.06 });
  const mChiliOil = std({ color: 0xb81c0c, roughness: 0.18, metalness: 0.05, emissive: 0x2b0502, emissiveIntensity: 0.35 });
  const mRicePaper = std({ color: 0xf7e7c8, roughness: 0.7, emissive: 0x6b4520, emissiveIntensity: 0.22 });
  const mGlass = std({ color: 0xc8dce3, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.24 });
  const mWindowGlass = std({ color: 0x8ca2ae, roughness: 0.14, metalness: 0.15, transparent: true, opacity: 0.32 });
  const mLantern = std({
    map: textures.lantern, color: 0xffd2b0, emissive: 0xff5e22, emissiveMap: textures.lantern,
    emissiveIntensity: 1.35, roughness: 0.55
  });
  const mWarmGlow = std({ color: 0xfff0d0, emissive: 0xffb85c, emissiveIntensity: 1.8, roughness: 0.3 });
  const mNeonRed = std({ color: 0xff5a4a, emissive: 0xff2c1f, emissiveIntensity: 2.2, roughness: 0.2 });
  const mMenuBoard = std({ map: textures.menuBoard, emissive: 0xffe4be, emissiveMap: textures.menuBoard, emissiveIntensity: 0.55, roughness: 0.4 });
  const mPlaque = std({ map: textures.plaque, emissive: 0xffd088, emissiveMap: textures.plaque, emissiveIntensity: 0.25, roughness: 0.35 });
  const mInkArt = std({ map: textures.inkArt, roughness: 0.75 });
  const mAquariumBg = std({ map: textures.aquarium, emissive: 0x249ec4, emissiveMap: textures.aquarium, emissiveIntensity: 0.85, roughness: 0.3 });
  const mGreenPlant = std({ color: 0x2b6e3c, roughness: 0.75 });
  const mBambooPot = std({ color: 0x7c2d23, roughness: 0.45 });

  const add = (g, m, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const mesh = new T.Mesh(g, m);
    mesh.position.set(x, y, z);
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
    group.add(mesh);
    return mesh;
  };
  const box = (w, h, d, m, x, y, z, ry = 0) => add(geo(new T.BoxGeometry(w, h, d)), m, x, y, z, 0, ry, 0);
  const cyl = (rt, rb, h, seg, m, x, y, z, rx = 0, rz = 0) =>
    add(geo(new T.CylinderGeometry(rt, rb, h, seg)), m, x, y, z, rx, 0, rz);

  const registerSeat = (u, v, localYaw, tableH = 0.76, seatH = 0.46, radius = 0.22) => {
    stage.circle(u, v, radius);
    const idx = seats.length;
    seats.push({ ...pose(u, v, localYaw), y: floor + seatH, tableY: floor + tableH });
    return idx;
  };

  // =========================================================================
  // 1. ARCHITECTURAL SHELL (Floor, Walls, Wainscoting, Ceiling, Beams, Duct)
  // =========================================================================
  const W = 7.3, D = 21.0, H = 3.55;
  // Floor & ceiling
  add(geo(new T.PlaneGeometry(W, D)), mFloor, 0, 0, D / 2, -Math.PI / 2, 0, 0);
  add(geo(new T.PlaneGeometry(W, D)), mCeiling, 0, H, D / 2, Math.PI / 2, 0, 0);

  // West wall (x = -W/2): dark walnut wainscoting below, exposed warm brick above
  box(0.16, 1.05, D, mWalnut, -W / 2 - 0.08, 0.525, D / 2);
  box(0.06, 0.08, D, mDarkWood, -W / 2 + 0.02, 1.06, D / 2);
  add(geo(new T.PlaneGeometry(D, H - 1.05)), mBrick, -W / 2, 1.05 + (H - 1.05) / 2, D / 2, 0, Math.PI / 2, 0);

  // East wall (x = +W/2): wainscoting + warm crimson plaster in front, dark wood at bar, brick in rear
  box(0.16, 1.05, D, mWalnut, W / 2 + 0.08, 0.525, D / 2);
  box(0.06, 0.08, D, mDarkWood, W / 2 - 0.02, 1.06, D / 2);
  add(geo(new T.PlaneGeometry(11.6, H - 1.05)), mPlaster, W / 2, 1.05 + (H - 1.05) / 2, 5.8, 0, -Math.PI / 2, 0);
  add(geo(new T.PlaneGeometry(D - 11.6, H - 1.05)), mBrick, W / 2, 1.05 + (H - 1.05) / 2, 11.6 + (D - 11.6) / 2, 0, -Math.PI / 2, 0);

  // Rear wall (z = D): deep crimson accent wall
  add(geo(new T.PlaneGeometry(W, H)), mPlaster, 0, H / 2, D, 0, Math.PI, 0);
  box(W, 1.05, 0.14, mWalnut, 0, 0.525, D - 0.07);

  // Front storefront wall (z = 0): glass window on left, recessed entry door at x = +0.95
  box(W, 0.56, 0.16, mDarkWood, 0, 0.28, 0.08); // low sill under window
  box(W, 0.85, 0.16, mDarkWood, 0, H - 0.425, 0.08); // upper transom header
  // Glass panes (left display window + door + right sidelight)
  add(geo(new T.PlaneGeometry(W - 0.2, 2.15)), mWindowGlass, 0, 1.63, 0.04, 0, 0, 0);
  // Dark bronze mullions & door frame
  for (const mx of [-3.55, -2.05, -0.55, 0.35, 1.55, 3.55]) {
    box(0.09, 2.75, 0.14, mIron, mx, 1.375, 0.08);
  }
  box(1.22, 0.08, 0.14, mIron, 0.95, 2.38, 0.08);
  // Brass push-bar on inside of front door
  box(0.84, 0.04, 0.06, mGold, 0.95, 1.05, 0.18);
  // Glowing red OPEN neon sign mounted inside the left front window
  box(0.72, 0.32, 0.04, mIron, -2.55, 1.95, 0.14);
  box(0.62, 0.22, 0.02, mNeonRed, -2.55, 1.95, 0.165);
  animated.neon.push(group.children[group.children.length - 1]);

  // Ceiling cross-beams & exposed matte-black HVAC duct down the center
  for (let bz = 1.6; bz <= 19.6; bz += 2.6) {
    box(W, 0.22, 0.18, mDarkWood, 0, H - 0.11, bz);
  }
  cyl(0.2, 0.2, D - 1.2, 12, mIron, 0, H - 0.36, D / 2, Math.PI / 2, 0);

  // =========================================================================
  // 2. ENTRY VESTIBULE: Host Podium, Potted Bamboo & Window 2-Top Table
  // =========================================================================
  // Host podium / takeout pickup shelf (east side near entrance)
  stage.obstacle(2.55, 2.35, 1.35, 0.82);
  box(1.26, 1.04, 0.68, mWalnut, 2.55, 0.52, 2.35);
  box(1.34, 0.06, 0.76, mGranite, 2.55, 1.06, 2.35);
  // Stacked brown paper takeout bags & laminated menus on host podium
  const mKraft = std({ color: 0xb88b58, roughness: 0.85 });
  box(0.24, 0.28, 0.18, mKraft, 2.25, 1.23, 2.32, 0.12);
  box(0.22, 0.24, 0.16, mKraft, 2.52, 1.21, 2.42, -0.18);
  box(0.24, 0.04, 0.32, mCrimson, 2.86, 1.11, 2.26, 0.08);
  // Warm brass desk lamp on host podium
  cyl(0.07, 0.09, 0.03, 10, mGold, 2.95, 1.1, 2.52);
  cyl(0.015, 0.015, 0.32, 8, mGold, 2.95, 1.26, 2.52);
  cyl(0.08, 0.14, 0.14, 12, mWarmGlow, 2.95, 1.44, 2.52);

  // Potted lucky bamboo flanking the front entry
  for (const [px, pz] of [[-0.25, 0.78], [2.95, 0.85]]) {
    stage.circle(px, pz, 0.28);
    cyl(0.18, 0.14, 0.44, 10, mBambooPot, px, 0.22, pz);
    for (let k = 0; k < 5; k++) {
      const a = k * 1.25, r = 0.06;
      const bh = 0.85 + (k % 3) * 0.22;
      cyl(0.018, 0.022, bh, 6, mGreenPlant, px + Math.cos(a) * r, 0.44 + bh / 2, pz + Math.sin(a) * r);
      add(geo(new T.SphereGeometry(0.14, 8, 6)), mGreenPlant, px + Math.cos(a) * r * 1.4, 0.42 + bh, pz + Math.sin(a) * r * 1.4);
    }
  }

  // Helper: place settings (teacups, chopsticks, red chili oil jar, soy sauce, menu)
  const placeSetting = (tx, tz, y, hasDishes = false) => {
    // Soy sauce bottle + iconic Sichuan red chili oil jar + napkin holder
    cyl(0.024, 0.032, 0.13, 8, mIron, tx - 0.14, y + 0.065, tz - 0.06);
    cyl(0.036, 0.036, 0.085, 10, mChiliOil, tx - 0.04, y + 0.045, tz - 0.08);
    cyl(0.038, 0.038, 0.016, 10, mSteel, tx - 0.04, y + 0.095, tz - 0.08);
    box(0.11, 0.12, 0.06, mSteel, tx + 0.09, y + 0.06, tz - 0.06);
    // Two ceramic tea cups + chopstick pairs
    for (const sz of [-0.26, 0.26]) {
      cyl(0.032, 0.026, 0.07, 10, mCeramic, tx + 0.22, y + 0.035, tz + sz);
      box(0.22, 0.01, 0.01, mDarkWood, tx - 0.02, y + 0.008, tz + sz + 0.03, 0.04);
      box(0.22, 0.01, 0.01, mDarkWood, tx - 0.02, y + 0.008, tz + sz - 0.01, -0.02);
    }
    if (hasDishes) {
      // Steaming Sichuan Dry Hot Pot (干锅) in a dark cast-iron/red wok bowl
      cyl(0.18, 0.12, 0.075, 14, mIron, tx + 0.02, y + 0.04, tz + 0.06);
      cyl(0.155, 0.155, 0.018, 14, mChiliOil, tx + 0.02, y + 0.078, tz + 0.06);
      // Dried red chilies & scallions garnish
      for (let c = 0; c < 6; c++) {
        const a = c * 1.05;
        box(0.055, 0.014, 0.016, c % 2 ? mRedCeramic : mGreenPlant,
          tx + 0.02 + Math.cos(a) * 0.07, y + 0.092, tz + 0.06 + Math.sin(a) * 0.07, a);
      }
      // White ceramic rice bowls
      cyl(0.07, 0.045, 0.055, 12, mCeramic, tx - 0.28, y + 0.028, tz + 0.22);
      cyl(0.07, 0.045, 0.055, 12, mCeramic, tx - 0.28, y + 0.028, tz - 0.22);
    }
  };

  // Helper: dark wood dining chair
  const buildChair = (cx, cz, localYaw, tableY = 0.76) => {
    const a = localYaw * Math.PI / 180;
    const gChair = new T.Group();
    gChair.position.set(cx, 0, cz);
    // Three.js local +z is south; localYaw=0 looks -z, localYaw=180 looks +z
    gChair.rotation.y = Math.PI - a;
    const mk = (w, h, d, m, x, y, z) => {
      const mesh = new T.Mesh(geo(new T.BoxGeometry(w, h, d)), m);
      mesh.position.set(x, y, z);
      gChair.add(mesh);
    };
    mk(0.42, 0.05, 0.42, mLeather, 0, 0.45, 0);
    for (const lx of [-0.18, 0.18]) {
      for (const lz of [-0.18, 0.18]) {
        mk(0.04, 0.44, 0.04, mDarkWood, lx, 0.22, lz);
      }
    }
    // Backrest at -z in chair local space (behind seated person)
    mk(0.04, 0.46, 0.04, mDarkWood, -0.18, 0.68, -0.18);
    mk(0.04, 0.46, 0.04, mDarkWood, 0.18, 0.68, -0.18);
    mk(0.4, 0.14, 0.035, mWalnut, 0, 0.84, -0.18);
    mk(0.36, 0.06, 0.03, mWalnut, 0, 0.65, -0.18);
    group.add(gChair);
    return registerSeat(cx, cz, localYaw, tableY, 0.46, 0.22);
  };

  // Window 2-top table (west side near front window, z = 2.35)
  stage.obstacle(-2.35, 2.35, 0.92, 0.82);
  box(0.88, 0.05, 0.78, mWalnut, -2.35, 0.74, 2.35);
  cyl(0.05, 0.05, 0.72, 8, mIron, -2.35, 0.36, 2.35);
  box(0.48, 0.03, 0.48, mIron, -2.35, 0.015, 2.35);
  placeSetting(-2.35, 2.35, 0.765, false);
  buildChair(-2.35, 1.62, 180); // Seat 0 (facing south across window table)
  buildChair(-2.35, 3.08, 0);   // Seat 1 (facing north across window table)

  // =========================================================================
  // 3. WEST WALL BUILT-IN BOOTHS (4 Cozy Tufted Burgundy Booths)
  // =========================================================================
  const boothZs = [5.4, 8.2, 11.0, 13.8];
  const boothSeatPairs = [];
  boothZs.forEach((bz, bi) => {
    // High wooden divider walls between booths with frosted rice-paper lattice top
    for (const side of [-1, 1]) {
      const dz = bz + side * 1.18;
      box(1.95, 1.08, 0.12, mWalnut, -2.6, 0.54, dz);
      box(1.98, 0.05, 0.16, mDarkWood, -2.6, 1.1, dz);
      // Translucent rice-paper privacy panel with walnut lattice bars
      box(1.72, 0.42, 0.03, mRicePaper, -2.62, 1.33, dz);
      box(1.8, 0.04, 0.06, mDarkWood, -2.62, 1.56, dz);
      for (let lx = -3.4; lx <= -1.8; lx += 0.4) {
        box(0.035, 0.44, 0.05, mDarkWood, lx, 1.33, dz);
      }
      stage.obstacle(-2.6, dz, 1.95, 0.18);
    }

    // Two opposing tufted burgundy leather benches inside each booth
    for (const side of [-1, 1]) {
      const seatZ = bz + side * 0.76;
      const backZ = bz + side * 1.04;
      // Bench base & cushion
      box(1.82, 0.38, 0.48, mDarkWood, -2.62, 0.19, seatZ);
      box(1.84, 0.12, 0.52, mLeather, -2.62, 0.42, seatZ);
      // High tufted backrest
      box(1.84, 0.62, 0.14, mLeather, -2.62, 0.76, backZ);
      // Register wall-side half of bench as obstacle; aisle-side half is the sittable seat!
      stage.obstacle(-2.95, seatZ, 1.1, 0.56);
    }

    // Booth dining table
    stage.obstacle(-2.6, bz, 1.66, 0.78);
    box(1.68, 0.055, 0.78, mWalnut, -2.6, 0.74, bz);
    cyl(0.055, 0.055, 0.72, 8, mIron, -2.25, 0.36, bz);
    cyl(0.055, 0.055, 0.72, 8, mIron, -3.05, 0.36, bz);
    placeSetting(-2.55, bz, 0.77, bi === 1 || bi === 2);

    // Register 2 opposing seats per booth (on aisle half so player can easily sit from aisle!)
    // Local u = -2.02 is cleanly inside the booth bench, with aisle clear at u = -1.05
    const sNorth = registerSeat(-2.02, bz - 0.74, 180, 0.77, 0.47, 0.22);
    const sSouth = registerSeat(-2.02, bz + 0.74, 0, 0.77, 0.47, 0.22);
    boothSeatPairs.push([sNorth, sSouth]);

    // Framed Chinese ink-wash artwork on the brick wall above each booth
    box(0.05, 0.96, 0.68, mDarkWood, -W / 2 + 0.025, 2.05, bz);
    add(geo(new T.PlaneGeometry(0.6, 0.88)), mInkArt, -W / 2 + 0.055, 2.05, bz, 0, Math.PI / 2, 0);

    // Hanging glowing red silk lantern pendant centered over each booth table
    const lg = new T.Group();
    lg.position.set(-2.45, H, bz);
    const cord = new T.Mesh(geo(new T.CylinderGeometry(0.008, 0.008, 1.05, 6)), mIron);
    cord.position.y = -0.525;
    lg.add(cord);
    const capT = new T.Mesh(geo(new T.CylinderGeometry(0.11, 0.11, 0.04, 12)), mGold);
    capT.position.y = -1.06;
    lg.add(capT);
    const body = new T.Mesh(geo(new T.SphereGeometry(0.22, 14, 10)), mLantern);
    body.scale.set(1, 0.84, 1);
    body.position.y = -1.24;
    lg.add(body);
    const capB = new T.Mesh(geo(new T.CylinderGeometry(0.1, 0.1, 0.04, 12)), mGold);
    capB.position.y = -1.42;
    lg.add(capB);
    const tassel = new T.Mesh(geo(new T.CylinderGeometry(0.015, 0.032, 0.18, 8)), mCrimson);
    tassel.position.y = -1.53;
    lg.add(tassel);
    group.add(lg);
    animated.lanterns.push({ group: lg, phase: bi * 1.4 });
  });

  // =========================================================================
  // 4. EAST WALL ORDERING COUNTER, SUSHI/BAR CASE & BACKLIT MENU WALL
  // =========================================================================
  // Counter runs z = 4.55 .. 10.65, front edge at x = +1.72, depth to x = +3.65
  stage.obstacle(2.68, 7.6, 1.94, 6.2);
  // Front vertical walnut slat apron
  box(0.92, 1.02, 6.1, mWalnut, 2.18, 0.51, 7.6);
  for (let sz = 4.68; sz <= 10.52; sz += 0.18) {
    box(0.04, 0.94, 0.06, mDarkWood, 1.71, 0.51, sz);
  }
  // Dark granite counter top + warm under-counter LED strip
  box(1.06, 0.07, 6.22, mGranite, 2.16, 1.055, 7.6);
  box(0.03, 0.035, 6.0, mWarmGlow, 1.66, 0.99, 7.6);

  // Glass sushi & dim sum display case on front-half of counter (z = 5.1 .. 6.7)
  box(0.56, 0.34, 1.56, mGlass, 1.98, 1.26, 5.9);
  box(0.58, 0.04, 1.6, mIron, 1.98, 1.44, 5.9);
  // Sushi/dumpling trays inside glass case
  for (let i = 0; i < 4; i++) {
    const tz = 5.32 + i * 0.38;
    box(0.32, 0.02, 0.24, mDarkWood, 1.98, 1.11, tz);
    for (let r = 0; r < 3; r++) {
      cyl(0.032, 0.032, 0.032, 8, r === 1 ? mRedCeramic : mCeramic, 1.94 + r * 0.05, 1.135, tz - 0.04 + r * 0.04);
    }
  }

  // POS Register terminal at z = 7.6 (where player interacts with counter!)
  box(0.34, 0.1, 0.42, mIron, 2.02, 1.14, 7.6);
  box(0.04, 0.24, 0.32, mIron, 2.02, 1.32, 7.6, 0);
  const mScreen = std({ color: 0x9fd8ff, emissive: 0x3b86c4, emissiveIntensity: 0.9 });
  box(0.02, 0.18, 0.26, mScreen, 2.05, 1.33, 7.6);

  // Tea / Boba & Drink Station on south end of counter (z = 8.9 .. 10.2)
  cyl(0.14, 0.14, 0.38, 12, mSteel, 2.08, 1.28, 9.25);
  cyl(0.14, 0.14, 0.38, 12, mSteel, 2.08, 1.28, 9.75);
  box(0.36, 0.28, 0.36, mIron, 2.1, 1.23, 10.25);

  // Back bar wall: 3-tier backlit bottle/tea shelves + huge illuminated Fugu Menu Board
  box(0.45, 0.96, 5.8, mDarkWood, 3.42, 0.48, 7.6);
  for (const sy of [1.35, 1.72, 2.08]) {
    box(0.28, 0.04, 5.4, mWalnut, 3.5, sy, 7.6);
    box(0.04, 0.03, 5.3, mWarmGlow, 3.6, sy - 0.035, 7.6);
  }
  // Tsingtao (green), sake (white/blue), and amber spirit bottles lined on back bar shelves
  const mGreenBottle = std({ color: 0x1e6b35, roughness: 0.18, metalness: 0.1 });
  const mAmberBottle = std({ color: 0x8f4518, roughness: 0.2, metalness: 0.1 });
  for (let i = 0; i < 18; i++) {
    const bz = 5.15 + i * 0.28;
    const bm = i % 3 === 0 ? mGreenBottle : i % 3 === 1 ? mCeramic : mAmberBottle;
    cyl(0.028, 0.032, 0.22, 8, bm, 3.48, 1.48, bz);
    cyl(0.012, 0.024, 0.08, 8, bm, 3.48, 1.62, bz);
    if (i % 2 === 0) cyl(0.048, 0.048, 0.18, 10, mRedCeramic, 3.48, 1.83, bz);
  }
  // Large illuminated Fugu Menu Board above the back bar (facing west into dining room)
  box(0.08, 1.28, 2.68, mGold, 3.6, 2.74, 7.6);
  add(geo(new T.PlaneGeometry(2.58, 1.18)), mMenuBoard, 3.55, 2.74, 7.6, 0, -Math.PI / 2, 0);

  // =========================================================================
  // 5. ICONIC ROUND LAZY-SUSAN GROUP TABLE (East side, z = 13.5)
  // =========================================================================
  const rtX = 1.68, rtZ = 13.55;
  stage.circle(rtX, rtZ, 0.86);
  // Table pedestal & dark walnut round top
  cyl(0.12, 0.22, 0.72, 12, mDarkWood, rtX, 0.36, rtZ);
  cyl(0.84, 0.84, 0.055, 24, mWalnut, rtX, 0.74, rtZ);
  // Rotating glass/walnut Lazy Susan in center
  cyl(0.46, 0.46, 0.03, 20, mGranite, rtX, 0.785, rtZ);
  cyl(0.47, 0.47, 0.014, 20, mGold, rtX, 0.785, rtZ);
  // Plated Sichuan feast on Lazy Susan: teapot, grilled fish platter, chili bowl
  cyl(0.09, 0.1, 0.13, 12, mRedCeramic, rtX - 0.18, 0.86, rtZ - 0.12);
  box(0.42, 0.04, 0.22, mSteel, rtX + 0.12, 0.82, rtZ + 0.08, 0.3);
  box(0.36, 0.02, 0.16, mChiliOil, rtX + 0.12, 0.845, rtZ + 0.08, 0.3);
  cyl(0.11, 0.08, 0.06, 12, mCeramic, rtX - 0.12, 0.83, rtZ + 0.2);

  // 4 chairs spaced around the round group table (leaving aisle side cleanly approachable)
  const roundAngles = [35, 135, 225, 315];
  roundAngles.forEach(deg => {
    const rad = deg * Math.PI / 180;
    const cx = rtX + Math.sin(rad) * 1.14;
    const cz = rtZ - Math.cos(rad) * 1.14;
    buildChair(cx, cz, (deg + 180) % 360);
  });

  // =========================================================================
  // 6. DECORATIVE WOODEN MOON-GATE ARCHWAY (z = 16.0) & BACK ALCOVE
  // =========================================================================
  // Two dark walnut lattice side walls flanking a 2.5m wide central archway
  for (const side of [-1, 1]) {
    const px = side * 2.45;
    stage.obstacle(px, 16.0, 2.4, 0.26);
    box(2.4, H, 0.22, mWalnut, px, H / 2, 16.0);
    // Decorative gold-trimmed lattice cutouts
    box(1.6, 1.5, 0.25, mRicePaper, px, 2.05, 16.0);
    for (let u = -0.6; u <= 0.61; u += 0.4) box(0.04, 1.5, 0.28, mDarkWood, px + u, 2.05, 16.0);
    for (let y = 1.5; y <= 2.6; y += 0.36) box(1.64, 0.04, 0.28, mDarkWood, px, y, 16.0);
  }
  // Overhead archway header beam
  box(2.6, 0.72, 0.24, mWalnut, 0, H - 0.36, 16.0);
  box(2.54, 0.05, 0.28, mGold, 0, H - 0.72, 16.0);

  // Glowing Built-in Fugu Aquarium on the rear feature wall (z = 20.45, centered at x = 0!)
  stage.obstacle(0, 20.35, 2.9, 0.85);
  // Cabinet stand
  box(2.76, 0.96, 0.68, mDarkWood, 0, 0.48, 20.45);
  box(2.84, 0.06, 0.74, mGranite, 0, 0.98, 20.45);
  // Aquarium glass tank + backlit reef plane
  box(2.64, 1.04, 0.56, mGlass, 0, 1.53, 20.45);
  add(geo(new T.PlaneGeometry(2.58, 0.98)), mAquariumBg, 0, 1.53, 20.71, 0, Math.PI, 0);
  box(2.74, 0.14, 0.64, mDarkWood, 0, 2.1, 20.45);
  // Animated swimming pufferfish & golden koi inside the Fugu aquarium!
  const fishColors = [0xffc44d, 0xff7b3b, 0xffe48f, 0x6ce5ff, 0xff9b5e];
  fishColors.forEach((fc, fi) => {
    const fg = new T.Group();
    const fMat = std({ color: fc, emissive: fc, emissiveIntensity: 0.35, roughness: 0.3 });
    const body = new T.Mesh(geo(new T.SphereGeometry(fi === 0 ? 0.095 : 0.065, 10, 8)), fMat);
    body.scale.set(1.35, 0.95, 0.85);
    fg.add(body);
    const tail = new T.Mesh(geo(new T.ConeGeometry(0.05, 0.1, 6)), fMat);
    tail.rotation.z = Math.PI / 2;
    tail.position.x = -0.11;
    fg.add(tail);
    fg.position.set(-0.8 + fi * 0.4, 1.32 + (fi % 3) * 0.22, 20.42 + (fi % 2) * 0.1);
    group.add(fg);
    animated.fish.push({ group: fg, baseX: fg.position.x, baseY: fg.position.y, speed: 0.45 + fi * 0.11, phase: fi * 1.7 });
  });

  // Crimson & Gold Calligraphy Plaque ("河豚 · FUGU MADISON") centered above the aquarium
  box(1.96, 0.92, 0.08, mGold, 0, 2.86, 20.92);
  add(geo(new T.PlaneGeometry(1.86, 0.84)), mPlaque, 0, 2.86, 20.87, 0, Math.PI, 0);

  // Back-west cozy 2-top table (x = -2.25, z = 18.25)
  stage.obstacle(-2.25, 18.25, 0.92, 0.82);
  box(0.88, 0.05, 0.78, mWalnut, -2.25, 0.74, 18.25);
  cyl(0.05, 0.05, 0.72, 8, mIron, -2.25, 0.36, 18.25);
  placeSetting(-2.25, 18.25, 0.765, true);
  buildChair(-2.25, 17.52, 180);
  buildChair(-2.25, 18.98, 0);

  // Back-east Open Kitchen Pass-Through Window (z = 17.0 .. 19.8)
  stage.obstacle(3.05, 18.4, 1.25, 2.8);
  box(0.7, 1.02, 2.65, mWalnut, 3.25, 0.51, 18.4);
  box(0.84, 0.06, 2.75, mSteel, 3.2, 1.04, 18.4);
  // Stainless pass-through frame & warm kitchen backdrop
  const mKitchenGlow = std({ color: 0xffd7a0, emissive: 0xffa64d, emissiveIntensity: 0.75, roughness: 0.5 });
  add(geo(new T.PlaneGeometry(2.4, 1.15)), mKitchenGlow, 3.62, 1.66, 18.4, 0, -Math.PI / 2, 0);
  // Hanging heat lamps above kitchen pass
  for (const hz of [17.75, 18.4, 19.05]) {
    cyl(0.01, 0.01, 0.42, 6, mIron, 3.22, 2.38, hz);
    cyl(0.06, 0.13, 0.14, 10, mSteel, 3.22, 2.14, hz);
    cyl(0.11, 0.11, 0.02, 10, mWarmGlow, 3.22, 2.06, hz);
  }
  // Steaming dishes ready on the kitchen pass
  const mSteam = mat(new T.MeshBasicMaterial({ color: 0xfff5e6, transparent: true, opacity: 0.24, depthWrite: false }));
  for (let i = 0; i < 3; i++) {
    const sz = 17.85 + i * 0.55;
    cyl(0.14, 0.1, 0.06, 10, mCeramic, 3.16, 1.1, sz);
    const wisp = new T.Mesh(geo(new T.SphereGeometry(0.09, 8, 6)), mSteam);
    wisp.position.set(3.16, 1.22, sz);
    group.add(wisp);
    animated.steam.push({ mesh: wisp, baseY: 1.22, phase: i * 2.1 });
  }

  // Center aisle hanging silk lanterns (guiding eye from entrance to Moon-Gate & Aquarium)
  for (let i = 0; i < 4; i++) {
    const lz = 3.2 + i * 4.5;
    const lg = new T.Group();
    lg.position.set(0.05, H, lz);
    const cord = new T.Mesh(geo(new T.CylinderGeometry(0.008, 0.008, 0.72, 6)), mIron);
    cord.position.y = -0.36;
    lg.add(cord);
    const body = new T.Mesh(geo(new T.SphereGeometry(0.24, 14, 10)), mLantern);
    body.scale.set(1, 0.82, 1);
    body.position.y = -0.92;
    lg.add(body);
    const capT = new T.Mesh(geo(new T.CylinderGeometry(0.11, 0.11, 0.04, 12)), mGold);
    capT.position.y = -0.72;
    lg.add(capT);
    const capB = new T.Mesh(geo(new T.CylinderGeometry(0.1, 0.1, 0.04, 12)), mGold);
    capB.position.y = -1.12;
    lg.add(capB);
    group.add(lg);
    animated.lanterns.push({ group: lg, phase: i * 1.9 + 0.7 });
  }

  // =========================================================================
  // 7. WARM COZY RESTAURANT LIGHTING (Dimly-lit campus Sichuan ambiance)
  // =========================================================================
  // Soft warm ambient + hemisphere fill so details are always readable
  group.add(new T.AmbientLight(0xffe0c4, 0.72));
  group.add(new T.HemisphereLight(0xffd2a4, 0x3b261d, 0.58));

  // Point lights along the dining room, bar, round table, and aquarium
  const lights = [
    [0.1, 2.5, 3.2, 0xffa85c, 4.5, 11],   // Front entrance & window
    [-1.4, 2.35, 7.2, 0xff8c42, 5.2, 11], // Front booths + bar counter
    [1.8, 2.45, 7.6, 0xffd296, 4.2, 9],   // Ordering counter & menu board
    [-1.0, 2.35, 12.6, 0xff883d, 5.2, 11],// Rear booths + round Lazy-Susan table
    [0.0, 2.25, 18.6, 0xffe0b2, 4.4, 10], // Back alcove & kitchen pass
    [0.0, 1.55, 19.6, 0x4cc9eb, 2.6, 6.5] // Glowing cyan-teal aquarium accent
  ];
  const maxLights = compact ? 4 : lights.length;
  for (let i = 0; i < maxLights; i++) {
    const [x, y, z, col, intensity, dist] = lights[i];
    const pl = new T.PointLight(col, intensity, dist, 1.5);
    pl.position.set(x, y, z);
    group.add(pl);
  }

  return {
    group,
    stage,
    seats,
    boothSeatPairs,
    animated,
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      geometries.length = 0;
      materials.length = 0;
    }
  };
}
