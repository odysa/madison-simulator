import * as T from 'three';
import {PI, TAU, clamp, dist, mix, random, wrap} from './geo.js';
import {
  BUCKY_JOINT_COUNT,
  JOINT_INDEX,
  loadBuckyAssets,
  createBuckyMaterials,
  createBuckyShadow,
  createWiscSign
} from './bucky-model.js';
import {createPose, evaluatePose, applyRig, blendPose} from './bucky-pose.js';

// The two active areas are disjoint, so a single rig can serve both.
export const BASCOM_HOME = {x: -260, z: 192};
export const BUCKY_SLEEP_RADIUS = 180;
// West side of the level landing below the lake-facing Union doors.
export const UNION_HOME = {x: 39.05, z: 25.4, faceYaw: 0.38};
const UNION_RADIUS = 86;
export const BUCKY_NOTICE_RADIUS = 9.0;
export const BUCKY_LEAVE_RADIUS = 10.6;
export const BUCKY_INTERACT_RADIUS = 4.5;
export const BUCKY_GESTURE_RADIUS = 11.5;

// Verified obstacle-free Bascom Hill waypoints spanning the lower lawn (immediately visible
// from the Bascom Hill arrival viewpoint at -226, 198), mid lawn, upper lawn, and Abe Lincoln's plaza.
export const BASCOM_WAYPOINTS = [
  {id: 'lower-center', x: -236.5, z: 196.0, spot: 'lawn', faceYaw: 1.72},
  {id: 'lower-east', x: -224.0, z: 192.0, spot: 'lawn', faceYaw: -1.35},
  {id: 'mid-south', x: -248.0, z: 203.0, spot: 'lawn', faceYaw: 1.35},
  {id: 'mid-north', x: -244.0, z: 186.5, spot: 'lawn', faceYaw: 1.80},
  {id: 'crosswalk', x: -256.5, z: 192.0, spot: 'path', faceYaw: 1.55},
  {id: 'upper-south', x: -270.0, z: 197.0, spot: 'lawn', faceYaw: 1.48},
  {id: 'upper-center', x: -273.0, z: 190.5, spot: 'lawn', faceYaw: 1.58},
  {id: 'upper-north', x: -268.0, z: 182.0, spot: 'lawn', faceYaw: 1.66},
  {id: 'summit-lawn', x: -285.0, z: 189.0, spot: 'lawn', faceYaw: 1.57},
  {id: 'abe-plaza', x: -295.0, z: 188.0, spot: 'plaza', faceYaw: 1.57},
  {id: 'abe-south', x: -294.0, z: 195.0, spot: 'plaza', faceYaw: 1.40},
  {id: 'abe-north', x: -294.0, z: 180.0, spot: 'plaza', faceYaw: 1.78}
];

export const BUCKY_STATES = [
  'chill', 'strut', 'sprint', 'pushups', 'jumpAround',
  'wiscPose', 'flex', 'silly', 'greet', 'highFive'
];

export const BUCKY_QUIPS = [
  'On, Wisconsin!',
  'Jump Around! 🐾',
  'Throw up the W! 👐',
  'Push-up challenge?',
  'Race you up Bascom!',
  '*proud badger flex*',
  'Hey Badger! High five?',
  'Don’t rub Abe’s foot without me!'
];

export const BUCKY_REACTIONS = [
  {state: 'wiscPose', duration: 4.8, quip: 'Throw up the W! On, Wisconsin! 👐'},
  {state: 'highFive', duration: 3.4, quip: 'Up top, Badger! 🐾'},
  {state: 'pushups', duration: 6.4, quip: '1… 2… 3… Jump Around! 💪'},
  {state: 'jumpAround', duration: 4.8, quip: 'PACK IT UP, PACK IT IN! 🐾'},
  {state: 'flex', duration: 4.6, quip: 'Bascom Hill leg day pays off! 💪'}
];

const ANTIC_POOL = ['wiscPose', 'pushups', 'jumpAround', 'flex', 'silly', 'chill'];

// Sample terrain height & slope safely (works both with full Campus world and lightweight test stubs).
function groundHeight(world, x, z) {
  return world?.floor ? world.floor(x, z) : 0;
}

const _slope = {gx: 0, gz: 0};
function groundSlope(world, x, z) {
  if (!world?.floor) { _slope.gx = 0; _slope.gz = 0; return _slope; }
  const eps = 0.45;
  _slope.gx = (world.floor(x + eps, z) - world.floor(x - eps, z)) / (2 * eps);
  _slope.gz = (world.floor(x, z + eps) - world.floor(x, z - eps)) / (2 * eps);
  return _slope;
}

/**
 * Pure autonomous mascot brain & state machine (no WebGL required; directly unit-testable).
 */
export class BuckyBrain {
  constructor(world, seed = 18480726, post = null) {
    this.world = world;
    this.rand = random(seed);
    this.post = post;
    const start = post ?? BASCOM_WAYPOINTS[0];
    this.x = start.x;
    this.z = start.z;
    this.y = groundHeight(world, this.x, this.z);
    // Heading in radians: 0 faces +Z (south), +PI/2 faces +X (east, downhill toward spawn!)
    this.yaw = start.faceYaw;
    this.targetYaw = this.yaw;

    this.state = 'chill';
    this.phase = 0;
    this.duration = 4.2;
    this.variant = 0;
    this.waypointIndex = 0;
    this.targetWaypoint = null;
    this.anticCursor = 0;
    this.quipCursor = 0;
    this.reactionCursor = 0;
    this.wasMoving = false;

    // Proximity & social state
    this.noticed = false;
    this.nearInteract = false;
    this.playerDist = Infinity;
    this.speech = '';
    this.speechTimer = 0;
    this.greetCooldown = 0;
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.lastGestureKey = null;

    // Blinking
    this.blinkTimer = 2.6;
    this.blink = 0;

    // Smooth blended pose buffers
    this.pose = createPose();
    this.targetPose = createPose();
    evaluatePose(this.pose, this.state, 0, {duration: this.duration});
  }

  setState(name, {duration, variant, speech, speechDuration = 4.2, targetWaypoint} = {}) {
    if (!BUCKY_STATES.includes(name)) return;
    this.state = name;
    this.phase = 0;
    this.duration = duration ?? (
      name === 'pushups' ? 6.4 :
      name === 'jumpAround' ? 4.8 :
      name === 'wiscPose' ? 4.8 :
      name === 'flex' ? 4.5 :
      name === 'silly' ? 4.6 :
      name === 'highFive' ? 3.4 :
      name === 'greet' ? 3.6 :
      name === 'strut' ? 20.0 :
      name === 'sprint' ? 13.0 : 4.5
    );
    if (variant !== undefined) this.variant = variant;
    if (targetWaypoint !== undefined) this.targetWaypoint = targetWaypoint;
    if (speech) {
      this.speech = speech;
      this.speechTimer = speechDuration;
    }
  }

  say(text, duration = 4.2) {
    this.speech = text;
    this.speechTimer = duration;
  }

  nextQuip() {
    const q = BUCKY_QUIPS[this.quipCursor % BUCKY_QUIPS.length];
    this.quipCursor++;
    return q;
  }

  facePoint(px, pz) {
    const dx = px - this.x;
    const dz = pz - this.z;
    if (dx * dx + dz * dz > 1e-4) {
      this.targetYaw = Math.atan2(dx, dz);
    }
  }

  pickNextWaypoint() {
    // Choose a distinct clear waypoint on Bascom Hill, preferring interesting distance (8..48m).
    const candidates = [];
    for (let i = 0; i < BASCOM_WAYPOINTS.length; i++) {
      if (i === this.waypointIndex) continue;
      const wp = BASCOM_WAYPOINTS[i];
      const d = dist(this.x, this.z, wp.x, wp.z);
      if (d >= 7 && d <= 52) candidates.push(i);
    }
    const pool = candidates.length ? candidates : BASCOM_WAYPOINTS.map((_, i) => i).filter(i => i !== this.waypointIndex);
    const chosen = pool[Math.floor(this.rand() * pool.length)];
    this.waypointIndex = chosen;
    return BASCOM_WAYPOINTS[chosen];
  }

  pickNextActivity() {
    // Alternate between strolling/sprinting to a new spot on Bascom Hill and doing an antic!
    if (!this.post && !this.wasMoving) {
      const wp = this.pickNextWaypoint();
      this.wasMoving = true;
      const doSprint = this.rand() < 0.32;
      this.setState(doSprint ? 'sprint' : 'strut', {targetWaypoint: wp});
      return;
    }
    this.wasMoving = false;
    const wp = this.post ?? BASCOM_WAYPOINTS[this.waypointIndex];
    if (wp?.faceYaw !== undefined) this.targetYaw = wp.faceYaw;
    const antic = ANTIC_POOL[this.anticCursor % ANTIC_POOL.length];
    this.anticCursor++;
    // On steeper lawn slopes, prefer flat spots for pushups or still align cleanly to the hill!
    const nextVariant = Math.floor(this.rand() * 3);
    this.setState(antic, {variant: nextVariant});
  }

  interact(playerPos = null) {
    if (playerPos) this.facePoint(playerPos.x, playerPos.z);
    const pick = BUCKY_REACTIONS[this.reactionCursor % BUCKY_REACTIONS.length];
    this.reactionCursor++;
    this.wasMoving = false;
    this.greetCooldown = 5.5;
    this.setState(pick.state, {
      duration: pick.duration,
      speech: pick.quip,
      speechDuration: Math.max(4.0, pick.duration)
    });
    return pick;
  }

  reactToGesture(kind, playerPos = null) {
    if (playerPos) this.facePoint(playerPos.x, playerPos.z);
    this.wasMoving = false;
    this.greetCooldown = 4.5;
    if (kind === 'wave') {
      const showW = (this.reactionCursor++ % 2) === 0;
      const state = showW ? 'wiscPose' : 'greet';
      const quip = showW ? 'Right back at ya — throw up the W! 👐' : 'Hey there, Badger! 🐾';
      this.setState(state, {duration: 4.2, speech: quip, speechDuration: 4.2});
      return {state, quip};
    }
    const quip = 'Now THAT’S Jump Around energy! 🐾';
    this.setState('jumpAround', {duration: 4.8, speech: quip, speechDuration: 4.6});
    return {state: 'jumpAround', quip};
  }

  update(dt, playerInfo = null) {
    const step = clamp(dt, 0, 0.12);
    this.phase += step;
    if (this.greetCooldown > 0) this.greetCooldown = Math.max(0, this.greetCooldown - step);
    if (this.speechTimer > 0) {
      this.speechTimer = Math.max(0, this.speechTimer - step);
      if (this.speechTimer === 0) this.speech = '';
    }

    // Natural blinking
    this.blinkTimer -= step;
    if (this.blinkTimer <= 0) {
      this.blinkTimer = 3.1 + this.rand() * 2.8;
    }
    this.blink = this.blinkTimer < 0.14 ? Math.sin((this.blinkTimer / 0.14) * PI) : 0;

    // Proximity & gesture awareness
    const eligible = !!(playerInfo && playerInfo.eligible);
    const d = eligible ? dist(this.x, this.z, playerInfo.x, playerInfo.z) : Infinity;
    this.playerDist = d;
    this.nearInteract = eligible && d <= BUCKY_INTERACT_RADIUS;

    if (!eligible) {
      this.noticed = false;
      this.speech = '';
      this.speechTimer = 0;
      this.lastGestureKey = null;
    } else {
      // React if the player performs a wave or dance nearby!
      const gesture = playerInfo.gesture;
      const gKey = gesture ? `${gesture.kind}:${gesture.started}` : null;
      if (gKey && gKey !== this.lastGestureKey && d <= BUCKY_GESTURE_RADIUS) {
        this.lastGestureKey = gKey;
        this.reactToGesture(gesture.kind, playerInfo);
      } else if (!gKey) {
        this.lastGestureKey = null;
      }

      if (!this.noticed && d <= BUCKY_NOTICE_RADIUS) {
        this.noticed = true;
        const busyReacting = this.state === 'highFive' || this.state === 'pushups' || this.state === 'wiscPose';
        if (this.greetCooldown <= 0 && !busyReacting) {
          this.facePoint(playerInfo.x, playerInfo.z);
          this.wasMoving = false;
          this.greetCooldown = 8.5;
          this.setState('greet', {duration: 3.4, speech: this.nextQuip(), speechDuration: 4.4});
        } else if (!this.speech) {
          this.say(this.nextQuip(), 3.8);
        }
      } else if (this.noticed && d > BUCKY_LEAVE_RADIUS) {
        this.noticed = false;
      }
    }

    // Track player with eyes/head when nearby
    let desiredLookYaw = 0;
    let desiredLookPitch = 0;
    if (eligible && d <= BUCKY_NOTICE_RADIUS + 2.0) {
      const toPlayer = Math.atan2(playerInfo.x - this.x, playerInfo.z - this.z);
      desiredLookYaw = clamp(wrap(toPlayer - this.yaw), -0.75, 0.75);
      const dy = (playerInfo.y ?? (this.y + 1.6)) - (this.y + 1.68);
      desiredLookPitch = clamp(-Math.atan2(dy, Math.max(1.2, d)), -0.32, 0.28);
      // When stationary and chatting with player, gently turn body to face them
      if (this.state === 'greet' || this.state === 'highFive' || this.state === 'wiscPose' || this.state === 'chill') {
        this.targetYaw = toPlayer;
      }
    }
    const lookBlend = 1 - Math.exp(-step * 6.5);
    this.lookYaw = mix(this.lookYaw, desiredLookYaw, lookBlend);
    this.lookPitch = mix(this.lookPitch, desiredLookPitch, lookBlend);

    // Locomotion for strut / sprint (and slow tiptoe creep for silly sneak!)
    const isMoving = this.state === 'strut' || this.state === 'sprint' || (this.state === 'silly' && (this.variant % 3) === 0);
    if (!this.post && isMoving) {
      if (this.state === 'strut' || this.state === 'sprint') {
        const wp = this.targetWaypoint || this.pickNextWaypoint();
        const dx = wp.x - this.x;
        const dz = wp.z - this.z;
        const remain = Math.hypot(dx, dz);
        // Pause politely if player steps right in front of Bucky!
        if (eligible && d < 2.2) {
          this.facePoint(playerInfo.x, playerInfo.z);
          this.wasMoving = false;
          this.setState('greet', {duration: 3.0, speech: this.speech || this.nextQuip(), speechDuration: 3.8});
        } else if (remain < 0.85 || this.phase >= this.duration) {
          this.pickNextActivity();
        } else {
          this.targetYaw = Math.atan2(dx, dz);
          const speed = this.state === 'sprint' ? 2.50 : 1.12;
          const move = Math.min(remain, speed * step);
          const nx = this.x + Math.sin(this.yaw) * move;
          const nz = this.z + Math.cos(this.yaw) * move;
          if (!this.world?.collide?.(nx, nz, 0.62)) {
            this.x = nx;
            this.z = nz;
          } else {
            // Try gentle side-step left or right around obstacle, otherwise pick fresh clear waypoint
            let stepped = false;
            for (const offset of [0.65, -0.65, 1.2, -1.2]) {
              const alt = this.yaw + offset;
              const ax = this.x + Math.sin(alt) * move;
              const az = this.z + Math.cos(alt) * move;
              if (!this.world.collide(ax, az, 0.62)) {
                this.x = ax; this.z = az; this.targetYaw = alt; stepped = true;
                break;
              }
            }
            if (!stepped) {
              this.targetWaypoint = this.pickNextWaypoint();
              this.phase = 0;
            }
          }
        }
      } else {
        // Silly tiptoe sneak moves slowly forward if clear!
        const nx = this.x + Math.sin(this.yaw) * 0.62 * step;
        const nz = this.z + Math.cos(this.yaw) * 0.62 * step;
        if (dist(nx, nz, BASCOM_HOME.x, BASCOM_HOME.z) < 42 && !this.world?.collide?.(nx, nz, 0.72)) {
          this.x = nx;
          this.z = nz;
        }
        if (this.phase >= this.duration) this.pickNextActivity();
      }
    } else if (this.phase >= this.duration) {
      this.pickNextActivity();
    }

    // Smooth yaw turn & terrain floor tracking
    const turnRate = this.state === 'sprint' ? 7.5 : 5.2;
    this.yaw = wrap(this.yaw + wrap(this.targetYaw - this.yaw) * (1 - Math.exp(-step * turnRate)));
    const floorY = groundHeight(this.world, this.x, this.z);
    this.y = mix(this.y, floorY, 1 - Math.exp(-step * 18));

    // Evaluate & smoothly cross-blend mascot skeleton pose
    evaluatePose(this.targetPose, this.state, this.phase, {
      duration: this.duration,
      variant: this.variant,
      lookYaw: this.lookYaw,
      lookPitch: this.lookPitch
    });
    const blend = step <= 0 ? 1 : 1 - Math.exp(-step * 11.5);
    blendPose(this.pose, this.targetPose, blend);
  }
}

/**
 * Bucky Badger on Bascom Hill and at Memorial Union Terrace.
 * Renders in 2 draw calls when idle/walking (1 GPU-skinned mascot mesh + 1 silky 60-FPS
 * sun-projected articulated shadow; +1 temporary draw call for the 3D Motion "W" sign in wiscPose)
 * and skips animation and shadow updates outside both areas.
 */
const DEFAULT_SUN = new T.Vector3(0.654, 0.602, 0.458).normalize();
const _vA = new T.Vector3();
const _vB = new T.Vector3();
const _vLPaw = new T.Vector3();
const _vRPaw = new T.Vector3();
// Reusable scratch bounds & projected XZ pair for zero-allocation per-frame shadow updates.
const _sb = {minX: 0, maxX: 0, minZ: 0, maxZ: 0, ax: 0, az: 0, bx: 0, bz: 0};

function projectShadowPt(world, pt, baseGroundY, ux, uz, isB) {
  const h0 = Math.max(0, pt.y - baseGroundY);
  const x0 = pt.x + h0 * ux;
  const z0 = pt.z + h0 * uz;
  const gAt = groundHeight(world, x0, z0);
  const h = clamp(pt.y - gAt, 0, Math.max(0.12, h0 * 1.45));
  const sx = pt.x + h * ux;
  const sz = pt.z + h * uz;
  if (sx < _sb.minX) _sb.minX = sx;
  if (sx > _sb.maxX) _sb.maxX = sx;
  if (sz < _sb.minZ) _sb.minZ = sz;
  if (sz > _sb.maxZ) _sb.maxZ = sz;
  if (isB) { _sb.bx = sx; _sb.bz = sz; }
  else { _sb.ax = sx; _sb.az = sz; }
}

function writeShadowSeg(world, pm, worldMat, segOut, baseGroundY, ux, uz, jA, ax, ay, az, jB, bx, by, bz) {
  _vA.set(ax, ay, az).applyMatrix4(pm[jA]).applyMatrix4(worldMat);
  _vB.set(bx, by, bz).applyMatrix4(pm[jB]).applyMatrix4(worldMat);
  projectShadowPt(world, _vA, baseGroundY, ux, uz, false);
  projectShadowPt(world, _vB, baseGroundY, ux, uz, true);
  segOut.set(_sb.ax, _sb.az, _sb.bx, _sb.bz);
}

function writeShadowContact(world, pm, worldMat, contactOut, jIdx, lx, ly, lz, radius) {
  _vA.set(lx, ly, lz).applyMatrix4(pm[jIdx]).applyMatrix4(worldMat);
  const gY = groundHeight(world, _vA.x, _vA.z);
  const lift = Math.max(0, _vA.y - gY);
  const alpha = clamp(1 - lift / 0.14);
  contactOut.set(_vA.x, _vA.z, radius, alpha);
  if (alpha > 0.02) {
    if (_vA.x < _sb.minX) _sb.minX = _vA.x;
    if (_vA.x > _sb.maxX) _sb.maxX = _vA.x;
    if (_vA.z < _sb.minZ) _sb.minZ = _vA.z;
    if (_vA.z > _sb.maxZ) _sb.maxZ = _vA.z;
  }
}

export class Bucky {
  constructor(scene, world, light) {
    this.scene = scene;
    this.world = world;
    this.light = light;
    this.bascom = new BuckyBrain(world);
    this.union = new BuckyBrain(world, 1928, UNION_HOME);
    this.brain = this.bascom;

    this.geometry = new T.BufferGeometry();
    const {surface, pose, emote, placeholderMap} = createBuckyMaterials(light);
    this.surface = surface;
    this.poseMatrices = Array.from({length: BUCKY_JOINT_COUNT}, () => new T.Matrix4());
    this.skinMatrices = pose;
    this.emote = emote;
    this._placeholderMap = placeholderMap;
    this._sharedAssets = false;
    this._disposed = false;
    this.ready = false;

    this.mesh = new T.Mesh(this.geometry, surface);
    this.mesh.name = 'Bucky Badger';
    this.mesh.frustumCulled = true;
    this.mesh.visible = false;

    this.wiscSign = createWiscSign(light);
    this.mesh.add(this.wiscSign.mesh, this.wiscSign.hands);

    this.shadow = createBuckyShadow(light);
    this.shadow.mesh.visible = false;
    this.group = new T.Group();
    this.group.name = 'Bucky Badger';
    this.group.add(this.mesh, this.shadow.mesh);
    scene.add(this.group);

    this._proj = new T.Vector3();
    this.sleeping = false;
    this.syncVisuals(true);

    if (typeof fetch === 'function') {
      loadBuckyAssets().then(({geometry, map}) => {
        if (this._disposed) return;
        this.geometry.dispose();
        this.geometry = geometry;
        this.mesh.geometry = geometry;
        this.surface.uniforms.buckyMap.value = map;
        this._sharedAssets = true;
        this.ready = true;
        this.mesh.visible = !this.sleeping;
        this.shadow.mesh.visible = !this.sleeping;
        this.syncVisuals(true);
      }).catch(() => {});
    }
  }

  get state() { return this.brain.state; }
  get speech() { return this.brain.speech; }
  get nearInteract() { return this.brain.nearInteract; }
  get noticed() { return this.brain.noticed; }
  get x() { return this.brain.x; }
  get y() { return this.brain.y; }
  get z() { return this.brain.z; }

  setState(name, opts) {
    this.brain.setState(name, opts);
    evaluatePose(this.brain.pose, this.brain.state, this.brain.phase, {
      duration: this.brain.duration,
      variant: this.brain.variant,
      lookYaw: this.brain.lookYaw,
      lookPitch: this.brain.lookPitch
    });
    this.syncVisuals(true);
  }

  interact(playerPos) {
    const res = this.brain.interact(playerPos);
    this.syncVisuals(false);
    return res;
  }

  headPosition(out = new T.Vector3()) {
    const b = this.brain;
    const signLift = 0.36 * (b.pose.wiscSign || 0);
    const h = mix(2.12 + Math.max(0, b.pose.rootPos[1]) + signLift, 1.12, b.pose.groundAlign);
    return out.set(b.x, b.y + h, b.z);
  }

  // Click/tap directly on Bucky in the 3D scene to interact or walk over to him!
  tap(camera, screenX, screenY, playerState, player) {
    if (this.sleeping || !this.mesh.visible) return false;
    const b = this.brain;
    const d = dist(playerState.x, playerState.z, b.x, b.z);
    if (d > 14) return false;
    const midY = mix(1.05, 0.45, b.pose.groundAlign);
    const p = this._proj.set(b.x, b.y + midY, b.z).project(camera);
    if (p.z < -1 || p.z > 1) return false;
    const u = (p.x + 1) * innerWidth * 0.5;
    const v = (1 - p.y) * innerHeight * 0.5;
    const radius = Math.max(36, 0.62 * innerHeight / Math.max(d, 1.2));
    if (Math.hypot(u - screenX, v - screenY) > radius) return false;
    if (d <= BUCKY_INTERACT_RADIUS) {
      this.interact(playerState);
    } else if (player) {
      const t = 2.6 / d;
      player.goal = [b.x + (playerState.x - b.x) * t, b.z + (playerState.z - b.z) * t];
    }
    return true;
  }

  syncVisuals(conformShadow = true) {
    const b = this.brain;
    applyRig(b.pose, this.poseMatrices, this.skinMatrices);
    this.emote.set(b.blink, b.pose.happy, b.pose.pawCurl, b.pose.pawSpread);

    this.mesh.position.set(b.x, b.y, b.z);
    // Align body pitch & roll to Bascom Hill slope cleanly when doing push-ups!
    if (b.pose.groundAlign > 0.005) {
      const {gx, gz} = groundSlope(this.world, b.x, b.z);
      const fwd = gx * Math.sin(b.yaw) + gz * Math.cos(b.yaw);
      const right = gx * Math.cos(b.yaw) - gz * Math.sin(b.yaw);
      const slopePitch = -Math.atan(fwd) * b.pose.groundAlign;
      const slopeRoll = Math.atan(right) * b.pose.groundAlign;
      this.mesh.rotation.set(slopePitch, b.yaw, slopeRoll, 'YXZ');
    } else {
      this.mesh.rotation.set(0, b.yaw, 0, 'YXZ');
    }

    // Position & smoothly pop-in/out the 3D crimson-and-white Motion "W" sign during wiscPose
    const signScale = b.pose.wiscSign || 0;
    const signMesh = this.wiscSign.mesh;
    const showSign = !this.sleeping && this.ready && signScale > 0.01;
    signMesh.visible = showSign;
    if (signScale > 0.01) {
      _vLPaw.set(0, -0.06, 0).applyMatrix4(this.poseMatrices[JOINT_INDEX.lPaw]);
      _vRPaw.set(0, -0.06, 0).applyMatrix4(this.poseMatrices[JOINT_INDEX.rPaw]);
      const midX = (_vLPaw.x + _vRPaw.x) * 0.5;
      const midY = (_vLPaw.y + _vRPaw.y) * 0.5;
      const midZ = (_vLPaw.z + _vRPaw.z) * 0.5;
      const tilt = Math.atan2(_vLPaw.y - _vRPaw.y, Math.max(0.15, _vLPaw.x - _vRPaw.x));
      signMesh.position.set(midX, midY + 0.33, midZ + 0.02);
      signMesh.rotation.set(-0.04, 0, tilt);
      signMesh.scale.setScalar(signScale);
    }

    const hands = this.wiscSign.hands;
    hands.visible = !this.sleeping && this.ready && b.pose.handW > .02 && !showSign;
    if (hands.visible) {
      const torso = this.poseMatrices[JOINT_INDEX.torso];
      hands.position.set(0, .414, .31).applyMatrix4(torso);
      hands.quaternion.setFromRotationMatrix(torso);
      hands.scale.setScalar(b.pose.handW);
    }
    this.mesh.updateMatrix();

    if (conformShadow) {
      const {mesh, uniforms, segs} = this.shadow;
      const sun = this.light?.sun || DEFAULT_SUN;
      const sunY = Math.max(0.18, sun.y);
      const ux = -sun.x / sunY;
      const uz = -sun.z / sunY;
      const worldMat = this.mesh.matrix;
      const pm = this.poseMatrices;
      const baseGroundY = b.y;
      const segVals = uniforms.buckySegs.value;
      const contactVals = uniforms.buckyContacts.value;

      _sb.minX = b.x - 0.35; _sb.maxX = b.x + 0.35;
      _sb.minZ = b.z - 0.35; _sb.maxZ = b.z + 0.35;

      const J = JOINT_INDEX;
      writeShadowSeg(this.world, pm, worldMat, segVals[0], baseGroundY, ux, uz, J.torso, 0, 0.0, 0, J.torso, 0, 0.46, 0);
      writeShadowSeg(this.world, pm, worldMat, segVals[1], baseGroundY, ux, uz, J.head, 0, 0.18, 0.03, J.head, 0, 0.38, 0.02);
      writeShadowSeg(this.world, pm, worldMat, segVals[2], baseGroundY, ux, uz, J.lUpperArm, 0, -0.02, 0, J.lForearm, 0, 0, 0);
      writeShadowSeg(this.world, pm, worldMat, segVals[3], baseGroundY, ux, uz, J.lForearm, 0, 0, 0, J.lPaw, 0, -0.08, 0);
      writeShadowSeg(this.world, pm, worldMat, segVals[4], baseGroundY, ux, uz, J.rUpperArm, 0, -0.02, 0, J.rForearm, 0, 0, 0);
      writeShadowSeg(this.world, pm, worldMat, segVals[5], baseGroundY, ux, uz, J.rForearm, 0, 0, 0, J.rPaw, 0, -0.08, 0);
      writeShadowSeg(this.world, pm, worldMat, segVals[6], baseGroundY, ux, uz, J.lThigh, 0, -0.02, 0, J.lShin, 0, 0, 0);
      writeShadowSeg(this.world, pm, worldMat, segVals[7], baseGroundY, ux, uz, J.lShin, 0, 0, 0, J.lFoot, 0, -0.08, 0.02);
      writeShadowSeg(this.world, pm, worldMat, segVals[8], baseGroundY, ux, uz, J.rThigh, 0, -0.02, 0, J.rShin, 0, 0, 0);
      writeShadowSeg(this.world, pm, worldMat, segVals[9], baseGroundY, ux, uz, J.rShin, 0, 0, 0, J.rFoot, 0, -0.08, 0.02);

      // Project the 3D Motion "W" sign into the ground shadow while active
      uniforms.buckySignAlpha.value = showSign ? signScale : 0.0;
      if (showSign) {
        const sp = signMesh.position;
        _vA.set(sp.x - 0.24 * signScale, sp.y, sp.z).applyMatrix4(worldMat);
        _vB.set(sp.x + 0.24 * signScale, sp.y, sp.z).applyMatrix4(worldMat);
        projectShadowPt(this.world, _vA, baseGroundY, ux, uz, false);
        projectShadowPt(this.world, _vB, baseGroundY, ux, uz, true);
        uniforms.buckySignSeg.value.set(_sb.ax, _sb.az, _sb.bx, _sb.bz);
      }

      // Per-foot and per-paw ground contact AO (raised foot cleanly loses its contact AO)
      writeShadowContact(this.world, pm, worldMat, contactVals[0], J.lFoot, 0, -0.115, 0.035, 0.16);
      writeShadowContact(this.world, pm, worldMat, contactVals[1], J.rFoot, 0, -0.115, 0.035, 0.16);
      writeShadowContact(this.world, pm, worldMat, contactVals[2], J.lPaw, 0, -0.07, 0, 0.11);
      writeShadowContact(this.world, pm, worldMat, contactVals[3], J.rPaw, 0, -0.07, 0, 0.11);

      const margin = 0.70;
      const x0 = _sb.minX - margin, x1 = _sb.maxX + margin;
      const z0 = _sb.minZ - margin, z1 = _sb.maxZ + margin;
      const posAttr = mesh.geometry.attributes.position;
      let idx = 0;
      for (let r = 0; r <= segs; r++) {
        const wz = z0 + (r / segs) * (z1 - z0);
        for (let c = 0; c <= segs; c++) {
          const wx = x0 + (c / segs) * (x1 - x0);
          const wy = groundHeight(this.world, wx, wz) + 0.019;
          posAttr.setXYZ(idx++, wx, wy, wz);
        }
      }
      posAttr.needsUpdate = true;
      mesh.geometry.boundingSphere.center.set((x0 + x1) * 0.5, b.y, (z0 + z1) * 0.5);
      mesh.geometry.boundingSphere.radius = Math.max(2.2, Math.hypot(x1 - x0, z1 - z0) * 0.55 + 1.0);
    }
  }

  /**
   * Advance Bucky's AI, animation, and 60-FPS articulated shadow.
   * Always returns false (never triggers expensive static world shadow-map rebuilds).
   */
  update(dt, viewerPos, playerInfo = null) {
    const {x,z} = viewerPos;
    const next = dist(x, z, UNION_HOME.x, UNION_HOME.z) <= UNION_RADIUS ? this.union :
      dist(x, z, BASCOM_HOME.x, BASCOM_HOME.z) <= BUCKY_SLEEP_RADIUS ? this.bascom : null;
    if (this.sleeping && !next) return false;
    if (next !== this.brain || this.sleeping) {
      // Map travel can switch areas without ever crossing the sleep boundary.
      const previous = this.brain;
      previous.nearInteract = previous.noticed = false;
      previous.speech = '';
      previous.speechTimer = previous.greetCooldown = 0;
      previous.lastGestureKey = null;
      this.sleeping = !next;
      this.group.visible = !this.sleeping;
      this.mesh.visible = this.shadow.mesh.visible = this.ready && !this.sleeping;
      if (!next) return false;
      this.brain = next;
    }
    this.brain.update(dt, playerInfo);
    this.syncVisuals(true);
    return false;
  }

  stats() {
    const buckyTris = this.geometry.index ? this.geometry.index.count / 3 : (this.geometry.attributes.position?.count ?? 0) / 3;
    const shadowTris = this.shadow.mesh.geometry.index.count / 3;
    const prop = this.wiscSign.hands.visible ? this.wiscSign.hands : this.wiscSign.mesh;
    const signTris = prop.visible ? prop.geometry.attributes.position.count / 3 : 0;
    return {
      triangles: Math.round(buckyTris),
      shadowTriangles: Math.round(shadowTris),
      signTriangles: Math.round(signTris),
      totalTriangles: Math.round(buckyTris + shadowTris + signTris),
      drawCalls: 2 + (prop.visible ? 1 : 0)
    };
  }

  dispose() {
    this._disposed = true;
    this.group.removeFromParent();
    if (!this._sharedAssets) this.geometry.dispose();
    this._placeholderMap.dispose();
    this.surface.dispose();
    this.wiscSign.hands.geometry.dispose();
    this.wiscSign.mesh.geometry.dispose();
    this.wiscSign.mesh.material.dispose();
    this.shadow.mesh.geometry.dispose();
    this.shadow.mesh.material.dispose();
  }
}
