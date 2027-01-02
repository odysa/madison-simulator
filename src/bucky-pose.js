import * as T from 'three';
import {PI, TAU, clamp, mix, wrap} from './geo.js';
import {BUCKY_JOINTS, BUCKY_JOINT_COUNT, BUCKY_RIG, BUCKY_INV_BIND, JOINT_INDEX} from './bucky-model.js';

export function createPose() {
  const joints = {};
  for (const name of BUCKY_JOINTS) joints[name] = [0, 0, 0];
  return {
    rootPos: [0, 0, 0], // additive offset on root [x, y, z]
    yawSpin: 0,         // additive local spin around Y (for twirls & high-five spins)
    groundAlign: 0,     // 0 = vertical standing, 1 = aligned to terrain slope (push-ups)
    pawCurl: 0,         // 0..1 curl fingers into fist (flex)
    pawSpread: 0,       // 0..1 fan fingers wide (W pose, high-five, wave)
    handW: 0,
    wiscSign: 0,        // 0..1 pop-in scale for 3D Motion "W" stadium sign during wiscPose
    happy: 0.4,
    joints
  };
}

function zeroPose(p) {
  p.rootPos[0] = 0; p.rootPos[1] = 0; p.rootPos[2] = 0;
  p.yawSpin = 0;
  p.groundAlign = 0;
  p.pawCurl = 0;
  p.pawSpread = 0;
  p.handW = 0;
  p.wiscSign = 0;
  p.happy = 0.4;
  for (const name of BUCKY_JOINTS) {
    const j = p.joints[name];
    j[0] = 0; j[1] = 0; j[2] = 0;
  }
}

function setJ(pose, name, x, y = 0, z = 0) {
  const j = pose.joints[name];
  j[0] = x; j[1] = y; j[2] = z;
}

// Smoothstep helper
function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/**
 * Evaluate target mascot pose for any behavior state.
 * @param {object} out - reusable pose struct from createPose()
 * @param {string} state - 'chill'|'strut'|'sprint'|'pushups'|'jumpAround'|'wiscPose'|'flex'|'silly'|'greet'|'highFive'
 * @param {number} phase - seconds elapsed in current state
 * @param {object} opts - {duration, variant, lookYaw, lookPitch, speed}
 */
export function evaluatePose(out, state, phase, opts = {}) {
  zeroPose(out);
  const {duration = 5, variant = 0, lookYaw = 0, lookPitch = 0} = opts;
  const ly = clamp(lookYaw, -0.75, 0.75);
  const lp = clamp(lookPitch, -0.35, 0.35);

  if (state === 'chill') {
    const breath = Math.sin(phase * 2.1);
    const sway = Math.sin(phase * 1.15);
    out.rootPos[1] = 0.012 * breath;
    setJ(out, 'root', 0, 0.06 * sway, 0.025 * sway);
    setJ(out, 'torso', 0.03 + 0.02 * breath, -0.05 * sway, -0.02 * sway);
    setJ(out, 'head', -0.04 + lp + 0.04 * Math.sin(phase * 1.7), ly + 0.22 * Math.sin(phase * 0.72), 0.06 * Math.sin(phase * 1.15));
    setJ(out, 'tail', 0.08 * Math.sin(phase * 3.8), 0.28 * Math.sin(phase * 4.4), 0);
    // Casual hands on hips / relaxed sway with periodic friendly wave
    const waveCycle = phase % 5.5;
    const waving = smooth(2.6, 3.0, waveCycle) * (1 - smooth(4.5, 4.9, waveCycle));
    setJ(out, 'lUpperArm', -0.10 + 0.06 * sway, 0, 0.20 + 0.05 * breath);
    setJ(out, 'lForearm', -0.38, 0, -0.12);
    setJ(out, 'lPaw', 0, 0, 0);
    // Right arm relaxes, then raises for a friendly casual wave!
    setJ(out, 'rUpperArm', mix(-0.10 - 0.06 * sway, -2.25, waving), 0, mix(-0.20 - 0.05 * breath, -0.58 - 0.22 * Math.sin(phase * 9.5), waving));
    setJ(out, 'rForearm', mix(-0.38, -0.52 - 0.18 * Math.sin(phase * 9.5), waving), 0, mix(0.12, -0.25 * Math.sin(phase * 9.5), waving));
    setJ(out, 'rPaw', 0, 0, -0.32 * waving * Math.sin(phase * 9.5));
    out.pawSpread = waving * 0.75;
    setJ(out, 'lThigh', -0.03, 0.08, 0.06);
    setJ(out, 'lShin', 0.05, 0, 0);
    setJ(out, 'lFoot', -0.02, 0, -0.04);
    setJ(out, 'rThigh', -0.03, -0.08, -0.06);
    setJ(out, 'rShin', 0.05, 0, 0);
    setJ(out, 'rFoot', -0.02, 0, 0.04);
    return out;
  }

  if (state === 'strut') {
    // Classic proud Bucky Badger walk matched to stride length (w=5.6 -> 1.78 steps/s, ~1.12 m/s).
    const w = phase * 5.6;
    const s = Math.sin(w), c = Math.cos(w);
    const stancePeak = Math.abs(c);
    // Natural compass-gait bounce: peaks at mid-stance (y=0), gentle dip at double support.
    out.rootPos[1] = -0.034 + 0.034 * stancePeak;
    setJ(out, 'root', 0.03, 0.08 * s, -0.035 * s);
    setJ(out, 'torso', -0.05 + 0.02 * stancePeak, -0.12 * s, 0.04 * s);
    setJ(out, 'head', -0.04 + lp - 0.03 * stancePeak, ly + 0.06 * s, 0.04 * c);
    setJ(out, 'tail', 0.10 + 0.08 * stancePeak, 0.36 * s, 0);
    // Cheerful arm swing in opposition to legs (left arm forward when right leg swings forward).
    setJ(out, 'lUpperArm', 0.52 * s - 0.08, 0, 0.22 + 0.06 * Math.max(0, -s));
    setJ(out, 'lForearm', -0.48 - 0.28 * Math.max(0, -s), 0, -0.06);
    setJ(out, 'lPaw', -0.08, 0, 0);
    setJ(out, 'rUpperArm', -0.52 * s - 0.08, 0, -0.22 - 0.06 * Math.max(0, s));
    setJ(out, 'rForearm', -0.48 - 0.28 * Math.max(0, s), 0, 0.06);
    setJ(out, 'rPaw', -0.08, 0, 0);
    // Natural knee flexion during forward swing (c>0 for left, c<0 for right); straight in stance!
    const lKnee = 0.09 + 0.64 * Math.pow(Math.max(0, c), 1.2);
    const rKnee = 0.09 + 0.64 * Math.pow(Math.max(0, -c), 1.2);
    setJ(out, 'lThigh', -0.44 * s - 0.04, 0.04, 0.04);
    setJ(out, 'lShin', lKnee, 0, 0);
    setJ(out, 'lFoot', 0.10 * Math.max(0, -s) - 0.18 * Math.max(0, c) + 0.08 * Math.max(0, s), 0, 0);
    setJ(out, 'rThigh', 0.44 * s - 0.04, -0.04, -0.04);
    setJ(out, 'rShin', rKnee, 0, 0);
    setJ(out, 'rFoot', 0.10 * Math.max(0, s) - 0.18 * Math.max(0, -c) + 0.08 * Math.max(0, -s), 0, 0);
    return out;
  }

  if (state === 'sprint') {
    // Energetic mascot jog/sprint across Bascom lawn (w=8.8 -> 2.8 steps/s, ~2.50 m/s).
    const w = phase * 8.8;
    const s = Math.sin(w), c = Math.cos(w);
    const flight = Math.abs(s);
    out.rootPos[1] = -0.012 + 0.105 * flight;
    setJ(out, 'root', 0.18, 0.11 * s, -0.035 * s);
    setJ(out, 'torso', 0.12, -0.18 * s, 0.04 * s);
    setJ(out, 'head', -0.22 + lp, ly + 0.05 * s, 0.03 * c);
    setJ(out, 'tail', 0.22, 0.48 * s, 0);
    // Pumping athletic arms in opposition to legs
    setJ(out, 'lUpperArm', 0.86 * s - 0.12, 0, 0.20);
    setJ(out, 'lForearm', -1.08 - 0.24 * Math.max(0, -s), 0, -0.10);
    setJ(out, 'rUpperArm', -0.86 * s - 0.12, 0, -0.20);
    setJ(out, 'rForearm', -1.08 - 0.24 * Math.max(0, s), 0, 0.10);
    out.pawCurl = 0.65;
    // High-knee sprint stride: bend knee during forward swing (c>0 left, c<0 right)
    const lKnee = 0.16 + 0.92 * Math.pow(Math.max(0, c), 1.15);
    const rKnee = 0.16 + 0.92 * Math.pow(Math.max(0, -c), 1.15);
    setJ(out, 'lThigh', -0.72 * s - 0.12, 0, 0.03);
    setJ(out, 'lShin', lKnee, 0, 0);
    setJ(out, 'lFoot', -0.22 * Math.max(0, c) + 0.14 * Math.max(0, -s), 0, 0);
    setJ(out, 'rThigh', 0.72 * s - 0.12, 0, -0.03);
    setJ(out, 'rShin', rKnee, 0, 0);
    setJ(out, 'rFoot', -0.22 * Math.max(0, -c) + 0.14 * Math.max(0, s), 0, 0);
    return out;
  }

  if (state === 'pushups') {
    // Iconic Bucky Badger Touchdown Push-Ups! Ground-aligned on Bascom lawn!
    // Timeline: 0..0.72s drop down -> 0.72..(dur-0.72)s rhythmic reps -> last 0.72s hop back up
    const downEnd = 0.72;
    const upStart = Math.max(downEnd + 1.8, duration - 0.72);
    const inDown = smooth(0, downEnd, phase);
    const outUp = 1 - smooth(upStart, duration, phase);
    const plank = inDown * outUp;
    out.groundAlign = plank;

    // 6 crisp reps during plank window
    const repTime = Math.max(0, phase - downEnd);
    const repWave = plank > 0.85 ? 0.5 - 0.5 * Math.cos(repTime * 5.6) : 0; // 0 = arms straight (top), 1 = chest down (bottom)
    // Root drops down onto hands & toes!
    const rootPitch = mix(0, 1.24 + 0.16 * repWave, plank);
    const rootY = mix(0, -0.36 - 0.045 * repWave, plank);
    out.rootPos[1] = rootY;
    out.rootPos[2] = mix(0, -0.12, plank);

    setJ(out, 'root', rootPitch, 0, 0);
    setJ(out, 'torso', mix(0, -0.04 - 0.02 * repWave, plank), 0, 0);
    // Head looks proudly forward toward the crowd during every rep!
    setJ(out, 'head', mix(-0.04, -1.04 + 0.08 * repWave, plank), ly * 0.45, 0);
    setJ(out, 'tail', mix(0.1, 0.32 + 0.12 * repWave, plank), 0.35 * Math.sin(phase * 7.5), 0);

    // Clean, natural push-up sleeve bending with gentle elbow roll so stripes stay smooth
    const armPitch = mix(-0.10, mix(-1.32, -0.96, repWave), plank);
    const armFlare = mix(0.22, mix(0.24, 0.56, repWave), plank);
    const forePitch = mix(-0.20, mix(-0.14, -0.84, repWave), plank);
    const foreRoll = mix(0, mix(-0.06, -0.22, repWave), plank);
    const pawX = mix(0, mix(-0.78, -0.62, repWave), plank);
    setJ(out, 'lUpperArm', armPitch, 0, armFlare);
    setJ(out, 'lForearm', forePitch, 0, foreRoll);
    setJ(out, 'lPaw', pawX, 0, 0);
    setJ(out, 'rUpperArm', armPitch, 0, -armFlare);
    setJ(out, 'rForearm', forePitch, 0, -foreRoll);
    setJ(out, 'rPaw', pawX, 0, 0);
    out.pawSpread = 0.65 * plank;

    // Legs straight back in athletic plank, toes tucked cleanly onto the grass!
    setJ(out, 'lThigh', mix(-0.04, -0.04 - 0.04 * repWave, plank), 0, 0.08 * plank);
    setJ(out, 'lShin', mix(0.05, 0.10 + 0.04 * repWave, plank), 0, 0);
    setJ(out, 'lFoot', mix(0, -1.15, plank), 0, 0);
    setJ(out, 'rThigh', mix(-0.04, -0.04 - 0.04 * repWave, plank), 0, -0.08 * plank);
    setJ(out, 'rShin', mix(0.05, 0.10 + 0.04 * repWave, plank), 0, 0);
    setJ(out, 'rFoot', mix(0, -1.15, plank), 0, 0);
    out.happy = 0.85;
    return out;
  }

  if (state === 'jumpAround') {
    // Classic Camp Randall 4th-quarter "Jump Around" hops!
    const beat = (phase * 2.35) % 1; // ~141 BPM energetic hops!
    // 0..0.22 crouch load, 0.22..0.78 parabolic hop in air, 0.78..1.0 landing cushion
    let air = 0, crouch = 0;
    if (beat < 0.22) {
      crouch = Math.sin((beat / 0.22) * PI);
    } else if (beat < 0.78) {
      const t = (beat - 0.22) / 0.56;
      air = 4 * t * (1 - t); // 0 -> 1 -> 0 smooth parabola
    } else {
      crouch = Math.sin(((beat - 0.78) / 0.22) * PI) * 0.85;
    }
    const sway = Math.sin(phase * 4.7);
    out.rootPos[1] = 0.38 * air - 0.13 * crouch;
    setJ(out, 'root', 0.10 * crouch - 0.05 * air, 0.12 * sway, 0.05 * sway);
    setJ(out, 'torso', 0.10 * crouch - 0.08 * air, -0.10 * sway, -0.06 * sway);
    setJ(out, 'head', -0.10 * air + 0.08 * crouch + lp, ly + 0.14 * sway, 0.08 * sway);
    setJ(out, 'tail', 0.35 * air, 0.55 * Math.sin(phase * 14), 0);

    // Both arms pumping high overhead in Camp Randall celebration!
    const pump = Math.sin(phase * 2.35 * TAU);
    setJ(out, 'lUpperArm', -2.65 + 0.32 * pump, 0, 0.42 + 0.20 * air);
    setJ(out, 'lForearm', -0.35 - 0.30 * crouch, 0, -0.14);
    setJ(out, 'lPaw', 0, 0, 0.12 * sway);
    setJ(out, 'rUpperArm', -2.65 - 0.32 * pump, 0, -0.42 - 0.20 * air);
    setJ(out, 'rForearm', -0.35 - 0.30 * crouch, 0, 0.14);
    setJ(out, 'rPaw', 0, 0, 0.12 * sway);
    out.pawSpread = 0.8;

    // Legs bend on crouch, tuck joyfully in mid-air!
    const knee = 0.65 * crouch + 0.58 * air;
    const hip = -0.42 * crouch - 0.36 * air;
    setJ(out, 'lThigh', hip, 0.08, 0.10 + 0.06 * air);
    setJ(out, 'lShin', knee, 0, 0);
    setJ(out, 'lFoot', -0.22 * crouch + 0.28 * air, 0, 0);
    setJ(out, 'rThigh', hip, -0.08, -0.10 - 0.06 * air);
    setJ(out, 'rShin', knee, 0, 0);
    setJ(out, 'rFoot', -0.22 * crouch + 0.28 * air, 0, 0);
    out.happy = 1.0;
    return out;
  }

  if (state === 'wiscPose') {
    // Hold a hand W for photos, then lift the stadium sign for the cheer.
    const cheer = smooth(duration*.65, duration*.78, phase);
    const groove = Math.sin(phase * 2.6);
    const bounce = Math.sin(phase * 5.2) * 0.5 + 0.5;
    const popOut = Math.max(0.5, duration - 0.25);
    out.handW = smooth(.22, .50, phase) * (1 - smooth(duration*.59, duration*.65, phase));
    out.wiscSign = smooth(duration*.78, duration*.85, phase) * (1 - smooth(popOut, duration, phase));
    out.rootPos[1] = -0.005 + 0.020 * bounce;
    setJ(out, 'root', 0.02, 0.08 * groove, 0.025 * groove);
    setJ(out, 'torso', -0.10, 0.06 * groove, -0.02 * groove);
    setJ(out, 'head', 0.05 + lp + 0.02 * bounce, ly - 0.04 * groove, 0.05 * groove);
    setJ(out, 'tail', 0.18, 0.48 * Math.sin(phase * 6.5), 0);

    // Wide confident Badger power stance
    setJ(out, 'lThigh', -0.14, 0.18, 0.18);
    setJ(out, 'lShin', 0.24, 0, 0);
    setJ(out, 'lFoot', -0.10, 0.08, -0.16);
    setJ(out, 'rThigh', -0.14, -0.18, -0.18);
    setJ(out, 'rShin', 0.24, 0, 0);
    setJ(out, 'rFoot', -0.10, -0.08, 0.16);

    const lift = mix(-1.21, -2.42 - 0.04 * bounce, cheer);
    const flare = mix(-.12, .18, cheer);
    const elbow = mix(-.55, -.08, cheer);
    const fold = mix(-.95, -.20, cheer);
    const wrist = mix(-1, .05, cheer);
    const roll = mix(.95, -.15, cheer);
    setJ(out, 'lUpperArm', lift, 0, flare);
    setJ(out, 'lForearm', elbow, 0, fold);
    setJ(out, 'lPaw', wrist, 0, roll);
    setJ(out, 'rUpperArm', lift, 0, -flare);
    setJ(out, 'rForearm', elbow, 0, -fold);
    setJ(out, 'rPaw', wrist, 0, -roll);
    out.pawSpread = 0.95;
    out.happy = 1.0;
    return out;
  }

  if (state === 'flex') {
    // Proud Double-Biceps Mascot Flex + Slow Show-Off Torso Swivel!
    const swivel = Math.sin(phase * 1.9);
    const pulse = Math.sin(phase * 7.2) * 0.5 + 0.5;
    out.rootPos[1] = -0.04 + 0.015 * pulse;
    setJ(out, 'root', 0.02, 0.10 * swivel, 0);
    setJ(out, 'torso', -0.12, 0.36 * swivel, -0.06 * swivel);
    setJ(out, 'head', -0.04 + lp, ly - 0.16 * swivel, 0.07 * swivel);
    setJ(out, 'tail', 0.15, 0.4 * Math.sin(phase * 5.2), 0);

    // Huge double biceps! Elbows slightly forward & proud, fists curled up toward ears!
    setJ(out, 'lUpperArm', -0.15, -0.22, 1.48 + 0.06 * pulse);
    setJ(out, 'lForearm', -0.25, 0.0, 1.72 + 0.10 * pulse);
    setJ(out, 'lPaw', 0.0, 0.0, 0.22);
    setJ(out, 'rUpperArm', -0.15, 0.22, -1.48 - 0.06 * pulse);
    setJ(out, 'rForearm', -0.25, 0.0, -1.72 - 0.10 * pulse);
    setJ(out, 'rPaw', 0.0, 0.0, -0.22);
    out.pawCurl = 1.0;

    // Wide sturdy power stance
    setJ(out, 'lThigh', -0.16, 0.18, 0.20);
    setJ(out, 'lShin', 0.28, 0, 0);
    setJ(out, 'lFoot', -0.12, 0.08, -0.18);
    setJ(out, 'rThigh', -0.16, -0.18, -0.20);
    setJ(out, 'rShin', 0.28, 0, 0);
    setJ(out, 'rFoot', -0.12, -0.08, 0.18);
    out.happy = 0.9;
    return out;
  }

  if (state === 'silly') {
    const mode = Math.abs(Math.floor(variant)) % 3;
    if (mode === 0) {
      // Mischievous cartoon tiptoe sneak + peeking left & right!
      const w = phase * 3.8;
      const s = Math.sin(w), c = Math.cos(w);
      out.rootPos[1] = -0.14 + 0.05 * Math.abs(s);
      setJ(out, 'root', 0.30, 0.14 * s, -0.06 * s);
      setJ(out, 'torso', 0.18, -0.16 * s, 0.06 * s);
      setJ(out, 'head', -0.32 + lp, 0.58 * Math.sin(phase * 1.9), 0.14 * Math.sin(phase * 1.9));
      setJ(out, 'tail', 0.42, 0.55 * s, 0);
      // Cartoon sneaky elbows up, paws dangling mischievously
      setJ(out, 'lUpperArm', -0.65 + 0.3 * s, 0, 0.72);
      setJ(out, 'lForearm', -1.25, 0, -0.35);
      setJ(out, 'lPaw', 0.75, 0, 0);
      setJ(out, 'rUpperArm', -0.65 - 0.3 * s, 0, -0.72);
      setJ(out, 'rForearm', -1.25, 0, 0.35);
      setJ(out, 'rPaw', 0.75, 0, 0);
      out.pawSpread = 0.5;
      // Exaggerated cartoon high-step tiptoe
      setJ(out, 'lThigh', -0.55 - 0.45 * Math.max(0, s), 0, 0.08);
      setJ(out, 'lShin', 0.72 + 0.58 * Math.max(0, s), 0, 0);
      setJ(out, 'lFoot', 0.32 * Math.max(0, s) - 0.18, 0, 0);
      setJ(out, 'rThigh', -0.55 - 0.45 * Math.max(0, -s), 0, -0.08);
      setJ(out, 'rShin', 0.72 + 0.58 * Math.max(0, -s), 0, 0);
      setJ(out, 'rFoot', 0.32 * Math.max(0, -s) - 0.18, 0, 0);
      return out;
    }
    if (mode === 1) {
      // Joyful 720-degree airplane spin-twirl with goofy dizzy wobble at the end!
      const spinEnd = Math.max(1.8, duration - 1.1);
      const tSpin = smooth(0.2, spinEnd, phase);
      const spinning = smooth(0.15, 0.45, phase) * (1 - smooth(spinEnd - 0.3, spinEnd + 0.15, phase));
      const dizzy = smooth(spinEnd - 0.1, spinEnd + 0.2, phase);
      out.yawSpin = tSpin * TAU * 2;
      out.rootPos[1] = 0.06 * spinning + 0.02 * Math.sin(phase * 9);
      setJ(out, 'root', 0, 0, 0.16 * dizzy * Math.sin(phase * 7.5));
      setJ(out, 'torso', -0.06 * spinning, 0, 0.12 * dizzy * Math.cos(phase * 6.5));
      setJ(out, 'head', -0.08 * spinning, 0.25 * dizzy * Math.sin(phase * 8), 0.18 * dizzy * Math.sin(phase * 7.5));
      setJ(out, 'tail', 0.25, 0.65 * Math.sin(phase * 12), 0);
      // Airplane arms out wide!
      setJ(out, 'lUpperArm', -0.15, 0, mix(0.32, 1.48, spinning) + 0.14 * dizzy * Math.sin(phase * 8));
      setJ(out, 'lForearm', -0.22, 0, 0);
      setJ(out, 'rUpperArm', -0.15, 0, mix(-0.32, -1.48, spinning) + 0.14 * dizzy * Math.sin(phase * 8));
      setJ(out, 'rForearm', -0.22, 0, 0);
      out.pawSpread = 0.9 * spinning;
      setJ(out, 'lThigh', -0.15 * spinning, 0, 0.10);
      setJ(out, 'lShin', 0.28 * spinning, 0, 0);
      setJ(out, 'rThigh', -0.10, 0, -0.10);
      setJ(out, 'rShin', 0.16, 0, 0);
      out.happy = 1.0;
      return out;
    }
    // Mode 2: Rockstar Bascom Hill Air-Guitar Jam!
    const strum = Math.sin(phase * 14.5);
    const groove = Math.sin(phase * 3.6);
    out.rootPos[1] = -0.07 + 0.035 * Math.abs(Math.sin(phase * 7.2));
    setJ(out, 'root', 0.08, -0.26 + 0.12 * groove, 0.06 * groove);
    setJ(out, 'torso', -0.08, 0.18 * groove, -0.08 * groove);
    setJ(out, 'head', 0.12 * Math.sin(phase * 7.2), ly + 0.22 * groove, 0.14 * groove);
    setJ(out, 'tail', 0.2, 0.5 * groove, 0);
    // Left hand holds invisible guitar neck out to the left; right hand strums wildly across belly!
    setJ(out, 'lUpperArm', -0.82, 0.35, 0.72);
    setJ(out, 'lForearm', -0.95, 0, -0.18);
    setJ(out, 'lPaw', 0.2, 0.4, 0.2);
    setJ(out, 'rUpperArm', -0.68 + 0.18 * strum, -0.32, -0.38);
    setJ(out, 'rForearm', -1.18 + 0.48 * strum, 0, 0.45);
    setJ(out, 'rPaw', 0.25 * strum, 0, -0.2);
    out.pawCurl = 0.5;
    setJ(out, 'lThigh', -0.26, 0.22, 0.24);
    setJ(out, 'lShin', 0.42, 0, 0);
    setJ(out, 'lFoot', -0.16, 0.1, -0.20);
    setJ(out, 'rThigh', -0.26, -0.22, -0.24);
    setJ(out, 'rShin', 0.42, 0, 0);
    setJ(out, 'rFoot', -0.16, -0.1, 0.20);
    out.happy = 1.0;
    return out;
  }

  if (state === 'greet') {
    // Enthusiastic mascot greeting wave & cheerful bounce toward nearby player!
    const bounce = Math.abs(Math.sin(phase * 6.2));
    const wave = Math.sin(phase * 11.0);
    out.rootPos[1] = 0.045 * bounce;
    setJ(out, 'root', 0, 0.05 * wave, 0.03 * wave);
    setJ(out, 'torso', -0.05, -0.06 * wave, -0.04 * wave);
    setJ(out, 'head', -0.06 + lp, ly, 0.08 * wave);
    setJ(out, 'tail', 0.20, 0.55 * Math.sin(phase * 10), 0);
    // Big overhead right-paw wave!
    setJ(out, 'rUpperArm', -2.55, 0, -0.52 - 0.24 * wave);
    setJ(out, 'rForearm', -0.45 - 0.22 * wave, 0, -0.18 * wave);
    setJ(out, 'rPaw', 0, 0, -0.30 * wave);
    // Left paw rests proudly on hip
    setJ(out, 'lUpperArm', -0.15, 0, 0.56);
    setJ(out, 'lForearm', -0.55, 0, -0.78);
    setJ(out, 'lPaw', 0, 0, 0.2);
    out.pawSpread = 0.9;
    setJ(out, 'lThigh', -0.08, 0.10, 0.10);
    setJ(out, 'lShin', 0.14, 0, 0);
    setJ(out, 'lFoot', -0.06, 0, -0.08);
    setJ(out, 'rThigh', -0.08, -0.10, -0.10);
    setJ(out, 'rShin', 0.14, 0, 0);
    setJ(out, 'rFoot', -0.06, 0, 0.08);
    out.happy = 1.0;
    return out;
  }

  if (state === 'highFive') {
    // Big enthusiastic high-five leap + celebratory 360-degree spin!
    const slapPeak = smooth(0.0, 0.35, phase) * (1 - smooth(0.65, 1.05, phase));
    const spinT = smooth(0.85, 1.95, phase);
    const cheer = smooth(1.85, 2.2, phase);
    out.yawSpin = spinT * TAU;
    const hop = Math.sin(clamp(phase / 0.75) * PI) * 0.28 + Math.abs(Math.sin(phase * 6.5)) * 0.08 * cheer;
    out.rootPos[1] = hop;
    setJ(out, 'root', -0.06 * slapPeak, -0.22 * slapPeak, 0);
    setJ(out, 'torso', -0.08 * slapPeak, 0.25 * slapPeak, -0.06 * slapPeak);
    setJ(out, 'head', -0.12 * slapPeak + lp, ly, 0.08 * Math.sin(phase * 6));
    setJ(out, 'tail', 0.28, 0.65 * Math.sin(phase * 14), 0);
    // Right paw slaps way up-and-forward, then both arms celebrate overhead!
    setJ(out, 'rUpperArm', mix(-2.45, -2.65, cheer), 0, mix(-0.35, -0.52, cheer));
    setJ(out, 'rForearm', mix(-0.18, -0.35, cheer), 0, 0);
    setJ(out, 'rPaw', mix(0.28, 0, cheer), 0, 0);
    setJ(out, 'lUpperArm', mix(-0.35, -2.65, cheer), 0, mix(0.45, 0.52, cheer));
    setJ(out, 'lForearm', mix(-0.65, -0.35, cheer), 0, 0);
    out.pawSpread = 1.0;
    const tuck = 0.35 * clamp(hop / 0.28);
    setJ(out, 'lThigh', -0.28 * tuck, 0.08, 0.10);
    setJ(out, 'lShin', 0.52 * tuck, 0, 0);
    setJ(out, 'rThigh', -0.28 * tuck, -0.08, -0.10);
    setJ(out, 'rShin', 0.52 * tuck, 0, 0);
    out.happy = 1.0;
    return out;
  }

  return out;
}

export function blendPose(current, target, alpha) {
  const t = clamp(alpha);
  for (let k = 0; k < 3; k++) {
    current.rootPos[k] = mix(current.rootPos[k], target.rootPos[k], t);
  }
  current.yawSpin = current.yawSpin + wrap(target.yawSpin - current.yawSpin) * t;
  current.groundAlign = mix(current.groundAlign, target.groundAlign, t);
  current.pawCurl = mix(current.pawCurl, target.pawCurl, t);
  current.pawSpread = mix(current.pawSpread, target.pawSpread, t);
  current.handW = mix(current.handW, target.handW, t);
  current.wiscSign = mix(current.wiscSign, target.wiscSign, Math.min(1, t * 1.4));
  current.happy = mix(current.happy, target.happy, t);
  for (const name of BUCKY_JOINTS) {
    const a = current.joints[name], b = target.joints[name];
    a[0] += wrap(b[0] - a[0]) * t;
    a[1] += wrap(b[1] - a[1]) * t;
    a[2] += wrap(b[2] - a[2]) * t;
  }
}

const _euler = new T.Euler(0, 0, 0, 'YXZ');
const _mat = new T.Matrix4();
const _quat = new T.Quaternion();
const _pos = new T.Vector3();
const _scale = new T.Vector3(1, 1, 1);

/**
 * Compute all 16 bone world matrices (and optional GPU skinning matrices = world * invBind)
 * in Bucky's local space from a blended pose.
 * @param {object} pose - blended pose struct
 * @param {T.Matrix4[]} matrices - array of 16 Matrix4s (pose world transforms)
 * @param {T.Matrix4[]|null} skinMatrices - optional array of 16 Matrix4s bound to uniform pose[16]
 */
export function applyRig(pose, matrices, skinMatrices = null) {
  for (let i = 0; i < BUCKY_JOINT_COUNT; i++) {
    const {name, parent, pos} = BUCKY_RIG[i];
    const rot = pose.joints[name];
    _euler.set(rot[0], rot[1] + (i === 0 ? pose.yawSpin : 0), rot[2], 'YXZ');
    _quat.setFromEuler(_euler);
    if (i === 0) {
      _pos.set(pos[0] + pose.rootPos[0], pos[1] + pose.rootPos[1], pos[2] + pose.rootPos[2]);
    } else {
      _pos.set(pos[0], pos[1], pos[2]);
    }
    _mat.compose(_pos, _quat, _scale);
    if (parent >= 0) {
      matrices[i].multiplyMatrices(matrices[parent], _mat);
    } else {
      matrices[i].copy(_mat);
    }
    if (skinMatrices) {
      skinMatrices[i].multiplyMatrices(matrices[i], BUCKY_INV_BIND[i]);
    }
  }
}
