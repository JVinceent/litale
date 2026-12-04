import * as THREE from 'three';
import { SpringSet, clamp } from './SpringAnimation.js';
import { IdleAnimator } from './IdleAnimator.js';
import { BASE_POSE, MOOD_DEFS, MOODS, ACCESSORY_KEYS, resolveMoodName, targetPose } from './TurleExpressions.js';
import { DIMS } from './TurleRig.js';

/**
 * Continuous animation controller for the single Turle rig.
 *
 * Every pose parameter is a damped spring. setMood() only retargets springs
 * (and queues a few velocity "reactions"), so any mood can follow any other
 * mood at any moment: values and velocities carry over, nothing snaps.
 *
 * Per frame:  reactions → accessory gates → springs → idle layer →
 *             behaviour layers (listening, future locomotion) → arm keep-out
 *             → resolved pose for TurleRig.apply().
 */

/** Timing families (tuning targets from the brief). */
export const SPRING_GROUPS = {
  face: { frequency: 1.9, damping: 0.82 }, //   ~0.3–0.5 s
  head: { frequency: 1.25, damping: 0.74 }, //  ~0.5–0.8 s
  posture: { frequency: 1.1, damping: 0.8 }, // ~0.5–0.8 s
  arms: { frequency: 1.0, damping: 0.78 }, //   ~0.6–0.9 s
  hands: { frequency: 1.5, damping: 0.85 },
  accent: { frequency: 2.6, damping: 0.6 }, //  ~0.15–0.4 s small pop
  reveal: { frequency: 2.1, damping: 0.66 },
  hop: { frequency: 2.2, damping: 0.5 },
  idle: { frequency: 0.55, damping: 1.0 },
  weights: { frequency: 0.75, damping: 1.0 },
};

const POSTURE = ['bodyHeight', 'bodyLean', 'bodyRoll', 'bodyTwist', 'bodySquash'];
const HEAD = ['headTiltX', 'headTiltY', 'headTiltZ', 'headLift', 'headForward'];
const ARM_SCALARS = ['rightTwist', 'leftTwist', 'rightShrug', 'leftShrug'];
const HAND_SCALARS = ['rightThumb', 'rightFinger', 'thumbAngle', 'fist'];
const BULB = DIMS.arm.length - DIMS.arm.r1;

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _sh = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _hc = new THREE.Vector3();

export class MoodController {
  /**
   * @param {import('./TurleRig.js').TurleRig} rig
   * @param {{seed?: number, mood?: string}} [opts]
   */
  constructor(rig, { seed = 7, mood = 'happy' } = {}) {
    this.rig = rig;
    this.springs = new SpringSet(SPRING_GROUPS);
    this.idle = new IdleAnimator({ seed });
    this.layers = [];
    this.queue = [];
    this.time = 0;
    this.mood = resolveMoodName(mood);
    this.listeners = new Set();
    this.timeScale = 1;

    const s = this.springs;
    const init = targetPose(this.mood);
    s.add('hop', 0, 'hop');
    for (const k of POSTURE) s.add(k, init[k], 'posture');
    for (const k of HEAD) s.add(k, init[k], 'head');
    for (const side of ['right', 'left']) {
      const v = init[`${side}Hand`];
      s.add(`${side}HandX`, v[0], 'arms');
      s.add(`${side}HandY`, v[1], 'arms');
      s.add(`${side}HandZ`, v[2], 'arms');
    }
    for (const k of ARM_SCALARS) s.add(k, init[k], 'arms');
    for (const k of HAND_SCALARS) s.add(k, init[k], 'hands');
    for (const [k, v] of Object.entries(init.face)) s.add(`face.${k}`, v, 'face');
    for (const k of ACCESSORY_KEYS) s.add(`acc.${k}`, 0, 'reveal');
    for (const [k, v] of Object.entries(init.idle)) s.add(`idle.${k}`, v, 'idle');
    for (const m of MOODS) s.add(`w.${m}`, m === this.mood ? 1 : 0, 'weights');
    this._target = init;
    this.idle.onMoodChange(this.mood);

    // reusable resolved pose
    this.pose = {
      hop: 0,
      breath: 0,
      face: { ...init.face },
      arms: {
        right: { target: new THREE.Vector3(), twist: 0, shrug: 0, thumb: 0, finger: 0, fist: 0, thumbAngle: 0.3 },
        left: { target: new THREE.Vector3(), twist: 0, shrug: 0, thumb: 0, finger: 0, fist: 0, thumbAngle: 0.3 },
      },
      accessories: {
        reveal: Object.fromEntries(ACCESSORY_KEYS.map((k) => [k, 0])),
        rightHand: new THREE.Vector3(),
        leftHand: new THREE.Vector3(),
        headCenter: new THREE.Vector3(),
      },
    };
    for (const k of [...POSTURE, ...HEAD]) this.pose[k] = init[k];
    this._weights = {};
    this._idleVals = {};
  }

  // ------------------------------------------------------------------ API
  getMood() {
    return this.mood;
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /**
   * Retarget every spring toward `name`. Safe to call at any time, any rate.
   * @param {string} name mood or alias ("lonely")
   * @param {{immediate?: boolean, react?: boolean}} [opts]
   */
  setMood(name, { immediate = false, react = true } = {}) {
    const mood = resolveMoodName(name);
    const changed = mood !== this.mood;
    this.mood = mood;
    const target = targetPose(mood);
    this._target = target;
    const t = {};
    for (const k of [...POSTURE, ...HEAD, ...ARM_SCALARS, ...HAND_SCALARS]) t[k] = target[k];
    for (const side of ['right', 'left']) {
      const v = target[`${side}Hand`];
      t[`${side}HandX`] = v[0];
      t[`${side}HandY`] = v[1];
      t[`${side}HandZ`] = v[2];
    }
    for (const [k, v] of Object.entries(target.face)) t[`face.${k}`] = v;
    for (const [k, v] of Object.entries(target.idle)) t[`idle.${k}`] = v;
    for (const m of MOODS) t[`w.${m}`] = m === mood ? 1 : 0;
    this.springs.setTargets(t);

    // cancel pending reactions of the previous mood
    this.queue.length = 0;
    if (immediate) {
      this.springs.snapAll();
      for (const k of ACCESSORY_KEYS) this.springs.spring(`acc.${k}`).snap(target.accessories[k] ? 1 : 0);
    } else if (react && changed) {
      for (const r of MOOD_DEFS[mood].enter || []) {
        if (r.delay) this.queue.push({ at: this.time + r.delay, spring: r.spring, dv: r.dv });
        else this.springs.impulse(r.spring, r.dv);
      }
      // emotion accent: pop for moods that show it, brief flash for others
      this.springs.impulse('acc.accents', target.accessories.accents ? 4.5 : 7.5);
    }
    if (changed || immediate) {
      this.idle.onMoodChange(mood);
      for (const fn of this.listeners) fn(mood);
    }
    return mood;
  }

  /** Register an additive behaviour layer: { name, update(dt, pose, ctx) }. */
  addLayer(layer) {
    this.layers.push(layer);
    return () => {
      const i = this.layers.indexOf(layer);
      if (i >= 0) this.layers.splice(i, 1);
    };
  }

  get settled() {
    return this.queue.length === 0 && this.springs.settled;
  }

  // ------------------------------------------------------------------ frame
  update(dt) {
    dt *= this.timeScale;
    this.time += dt;
    const s = this.springs;

    // delayed reactions
    if (this.queue.length) {
      for (let i = this.queue.length - 1; i >= 0; i--) {
        const r = this.queue[i];
        if (this.time >= r.at) {
          s.impulse(r.spring, r.dv);
          this.queue.splice(i, 1);
        }
      }
    }

    this._updateGates();
    s.update(dt);

    // base pose from springs
    const p = this.pose;
    p.hop = s.get('hop');
    for (const k of POSTURE) p[k] = s.get(k);
    for (const k of HEAD) p[k] = s.get(k);
    const f = p.face;
    for (const k of Object.keys(f)) f[k] = s.get(`face.${k}`);
    const arms = p.arms;
    for (const side of ['right', 'left']) {
      const a = arms[side];
      a.target.set(s.get(`${side}HandX`), s.get(`${side}HandY`), s.get(`${side}HandZ`));
      a.twist = s.get(`${side}Twist`);
      a.shrug = s.get(`${side}Shrug`);
      a.fist = s.get('fist');
      a.thumbAngle = s.get('thumbAngle');
    }
    arms.right.thumb = s.get('rightThumb');
    arms.right.finger = s.get('rightFinger');
    arms.left.thumb = 0;
    arms.left.finger = 0;

    // idle layer (additive, weighted by spring-smoothed mood weights)
    const w = this._weights;
    for (const m of MOODS) w[m] = clamp(s.get(`w.${m}`), 0, 1);
    const iv = this._idleVals;
    for (const k of Object.keys(BASE_POSE.idle)) iv[k] = s.get(`idle.${k}`);
    const base = { face: f, rightHand: [arms.right.target.x, arms.right.target.y, arms.right.target.z] };
    const o = this.idle.update(dt, base, w, iv);
    p.hop += o.hop;
    p.bodyHeight += o.bodyHeight;
    p.bodyLean += o.bodyLean;
    p.bodyRoll += o.bodyRoll;
    p.bodyTwist += o.bodyTwist;
    p.bodySquash += o.bodySquash;
    p.breath = o.breath;
    p.headTiltX += o.headTiltX;
    p.headTiltY += o.headTiltY;
    p.headTiltZ += o.headTiltZ;
    p.headLift += o.headLift;
    arms.right.target.x += o.rightHand[0];
    arms.right.target.y += o.rightHand[1];
    arms.right.target.z += o.rightHand[2];
    arms.left.target.x += o.leftHand[0];
    arms.left.target.y += o.leftHand[1];
    arms.left.target.z += o.leftHand[2];
    arms.right.shrug += o.rightShrug;
    arms.left.shrug += o.leftShrug;
    f.eyeOpenness *= o.face.eyeOpenMul;
    f.gazeX += o.face.gazeX;
    f.gazeY += o.face.gazeY;
    f.mouthOpen += o.face.mouthOpen;
    f.mouthWidth += o.face.mouthWidth;
    f.mouthScale += o.face.mouthScale;
    f.mouthTilt += o.face.mouthTilt;
    f.mouthSkew += o.face.mouthSkew;
    f.blush += o.face.blush;
    f.sparkleTwinkle = o.face.sparkleTwinkle;

    // accessory signals
    const acc = p.accessories;
    for (const k of ACCESSORY_KEYS) acc.reveal[k] = s.get(`acc.${k}`);
    Object.assign(acc, o.acc);
    s.spring('acc.yawnPuff').setTarget(o.acc.yawnPuff);

    // behaviour layers (listening, future locomotion …) — additive, never retarget the mood
    const ctx = { time: this.time, mood: this.mood, weights: w, rig: this.rig };
    for (const layer of this.layers) layer.update(dt, p, ctx);

    // place each hand where the pose puts it on screen, then keep it out
    // of the shell, then publish sockets
    this._reach('right');
    this._reach('left');
    this._keepOut('right');
    this._keepOut('left');
    this.rig.headCenterFor(p, acc.headCenter);
    for (const side of ['right', 'left']) {
      this.rig.shoulderFor(side, p, _sh);
      _dir.copy(arms[side].target).sub(_sh).normalize();
      acc[`${side}Hand`].copy(_sh).addScaledVector(_dir, BULB);
    }
    return p;
  }

  /** Accessory reveal targets: they appear only once the hands are in place. */
  _updateGates() {
    const s = this.springs;
    const want = this._target.accessories;
    const near = (side, thresh) => {
      const v = this._target[`${side}Hand`];
      const dx = s.get(`${side}HandX`) - v[0];
      const dy = s.get(`${side}HandY`) - v[1];
      const dz = s.get(`${side}HandZ`) - v[2];
      return Math.hypot(dx, dy, dz) < thresh;
    };
    s.spring('acc.notebook').setTarget(want.notebook && near('left', 0.14) ? 1 : 0);
    s.spring('acc.pen').setTarget(want.pen && near('right', 0.14) ? 1 : 0);
    s.spring('acc.heart').setTarget(want.heart && near('right', 0.16) && near('left', 0.16) ? 1 : 0);
    s.spring('acc.thought').setTarget(want.thought && s.get('face.browHook') > 0.45 ? 1 : 0);
    s.spring('acc.accents').setTarget(want.accents ? 1 : 0);
    s.spring('acc.huff').setTarget(want.huff && s.get('fist') > 0.5 ? 1 : 0);
    s.spring('acc.zzz').setTarget(want.zzz && s.get('face.eyeOpenness') < 0.72 ? 1 : 0);
  }

  /**
   * Swing an arm forward until its distal half is clear of the head and the
   * belly (ellipsoids with a small allowance so hands can rest on cheeks,
   * chin or tummy). Prevents limbs passing through the body mid-transition.
   */
  /**
   * The pose authors each hand's on-screen position (x, y). The arm has a
   * fixed length, so solve the hand's depth z that lets the arm end exactly
   * there. Without this, a shoulder set deep at the body's edge foreshortens
   * its arm and the two hands of a symmetric pose land at different heights.
   * Out-of-reach targets keep their screen direction at full reach.
   */
  _reach(side) {
    const arm = this.pose.arms[side];
    this.rig.shoulderFor(side, this.pose, _sh);
    const t = arm.target;
    let dx = t.x - _sh.x;
    let dy = t.y - _sh.y;
    const r2 = dx * dx + dy * dy;
    const max = BULB * 0.97;
    if (r2 > max * max) {
      const k = max / Math.sqrt(r2);
      dx *= k;
      dy *= k;
    }
    const dz = Math.sqrt(Math.max(0, BULB * BULB - dx * dx - dy * dy));
    t.set(_sh.x + dx, _sh.y + dy, _sh.z + dz);
  }

  _keepOut(side) {
    const p = this.pose;
    const arm = p.arms[side];
    this.rig.shoulderFor(side, p, _sh);
    _dir.copy(arm.target).sub(_sh);
    if (_dir.lengthSq() < 1e-8) _dir.set(0, -1, 0.2);
    _dir.normalize();
    const shellM = [0.0, 0.03, 0.09];
    const samples = [0.55, 0.78, 1.0];
    let pushes = 0;
    for (let iter = 0; iter < 12; iter++) {
      let hit = false;
      for (let si = 0; si < samples.length && !hit; si++) {
        _b.copy(_sh).addScaledVector(_dir, BULB * samples[si]);
        // Only the shell matters. The head is painted as a layer under the
        // arms, so a hand on a cheek or chin is drawn on top of it like in
        // the art and can never appear to pass through it. Arms grow out of
        // the shell opening, so only the hand itself must stay outside.
        if (si === samples.length - 1 && this.rig.shellQ(_b.x, _b.y, _b.z, shellM[si]) < 1) hit = true;
      }
      if (!hit) break;
      _dir.z += 0.12;
      _dir.normalize();
      pushes++;
    }
    if (pushes) arm.target.copy(_sh).addScaledVector(_dir, BULB);
    arm.pushes = pushes;
  }

  /** Numbers for tests/debugging. */
  snapshot() {
    return { mood: this.mood, time: this.time, settled: this.settled, springs: this.springs.snapshot() };
  }
}
