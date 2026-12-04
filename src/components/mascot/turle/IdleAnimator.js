import { clamp, smoothstep, createRng } from './SpringAnimation.js';

/**
 * Procedural secondary motion that keeps Turle alive between transitions.
 *
 * Everything here is continuous math of time (sines, smooth pulses, phase
 * accumulators) blended by spring-smoothed mood weights, so behaviours fade
 * in and out as the mood changes instead of switching. Nothing is a
 * keyframe sequence.
 *
 * Loop mode (used to render the 2 s animated-WebP fallbacks) quantises every
 * frequency to a multiple of 1/period and replaces one-off events (blinks,
 * yawns) with periodic or held versions, so frame 48 flows into frame 0.
 */

const TAU = Math.PI * 2;

/** Smooth rise / hold / fall bump starting at local time 0. */
function pulse(local, rise, hold, fall) {
  if (local <= 0) return 0;
  if (local < rise) return smoothstep(0, rise, local);
  if (local < rise + hold) return 1;
  return 1 - smoothstep(rise + hold, rise + hold + fall, local);
}

export function createIdleOffsets() {
  return {
    hop: 0,
    bodyHeight: 0,
    bodyLean: 0,
    bodyRoll: 0,
    bodyTwist: 0,
    bodySquash: 0,
    breath: 0,
    headTiltX: 0,
    headTiltY: 0,
    headTiltZ: 0,
    headLift: 0,
    rightHand: [0, 0, 0],
    leftHand: [0, 0, 0],
    rightShrug: 0,
    leftShrug: 0,
    face: {
      eyeOpenMul: 1,
      gazeX: 0,
      gazeY: 0,
      mouthOpen: 0,
      mouthWidth: 0,
      mouthScale: 0,
      mouthTilt: 0,
      mouthSkew: 0,
      blush: 0,
      sparkleTwinkle: 0,
    },
    acc: {
      yawnPuff: 0,
      huffPulse: 0,
      heartBeat: 0,
      zzzPhase: 0,
      accentPulse: 0,
      thoughtBob: 0,
      writing: 0,
      penPhase: 0,
    },
  };
}

function resetOffsets(o) {
  o.hop = o.bodyHeight = o.bodyLean = o.bodyRoll = o.bodyTwist = o.bodySquash = o.breath = 0;
  o.headTiltX = o.headTiltY = o.headTiltZ = o.headLift = 0;
  o.rightHand[0] = o.rightHand[1] = o.rightHand[2] = 0;
  o.leftHand[0] = o.leftHand[1] = o.leftHand[2] = 0;
  o.rightShrug = o.leftShrug = 0;
  const f = o.face;
  f.eyeOpenMul = 1;
  f.gazeX = f.gazeY = f.mouthOpen = f.mouthWidth = f.mouthScale = f.mouthTilt = f.mouthSkew = f.blush = f.sparkleTwinkle = 0;
  const a = o.acc;
  a.yawnPuff = a.huffPulse = a.heartBeat = a.accentPulse = a.thoughtBob = a.writing = 0;
}

export class IdleAnimator {
  constructor({ seed = 7 } = {}) {
    this.rng = createRng(seed);
    this.time = 0;
    this.moodTime = 0;
    this.mood = 'happy';
    this.moodStart = {};
    this.paused = false;
    this.loopPeriod = 0; // 0 = off
    this.breathPhase = 0;
    this.penPhase = 0;
    this.zzzPhase = 0;
    this.blink = { next: 2.2, start: -10, duration: 0.16, double: false };
    this.amount = 1; // global idle scale (pause / reduced motion fade)
    this.offsets = createIdleOffsets();
  }

  setLoopMode(period) {
    this.loopPeriod = period || 0;
    this.time = 0;
    this.moodTime = 0;
    this.breathPhase = 0;
    this.penPhase = 0;
    this.zzzPhase = 0;
    this.moodStart = { [this.mood]: 0 };
  }

  onMoodChange(mood) {
    this.mood = mood;
    this.moodTime = 0;
    this.moodStart[mood] = this.time;
    // a fresh blink shortly after the reaction settles feels natural
    this.blink.next = this.time + 1.2 + this.rng() * 1.5;
  }

  /** Quantise a frequency so it loops exactly in loop mode. */
  f(hz) {
    if (!this.loopPeriod) return hz;
    const T = this.loopPeriod;
    return Math.max(1, Math.round(hz * T)) / T;
  }

  /** Periodic event envelope (first occurrence at `first`, then every `period`). */
  event(mood, first, period, rise, hold, fall) {
    if (this.loopPeriod) {
      const T = this.loopPeriod;
      const local = this.time % T;
      const span = rise + hold + fall;
      const k = Math.min(1, (T * 0.9) / span);
      return pulse(local - T * 0.05, rise * k, hold * k, fall * k);
    }
    // each mood keeps its own clock, so a yawn/huff in progress fades out with
    // the mood weight instead of being cut off when another mood is picked
    const start = this.moodStart[mood] ?? 0;
    const tm = this.time - start - first;
    if (tm < 0) return 0;
    return pulse(tm % period, rise, hold, fall);
  }

  /**
   * @param {number} dt seconds
   * @param {object} base resolved spring pose (read only)
   * @param {Record<string, number>} w mood weights (spring smoothed, ~one-hot)
   * @param {object} idle spring-smoothed idle intensities
   */
  update(dt, base, w, idle) {
    const o = this.offsets;
    resetOffsets(o);
    if (!this.paused) {
      this.time += dt;
      this.moodTime += dt;
    }
    const t = this.time;
    const A = this.amount;
    const sin = Math.sin;

    // --- breathing (phase accumulator so rate changes never jump) ---------
    const rate = this.loopPeriod ? this.f(idle.breathingRate) : idle.breathingRate;
    if (!this.paused) this.breathPhase += TAU * rate * dt;
    const breath = sin(this.breathPhase) * idle.breathingIntensity * A;
    o.breath = breath;
    o.headLift += 0.0045 * breath;
    o.rightShrug += 0.004 * breath;
    o.leftShrug += 0.004 * breath;

    // --- sway, weight shift and head micro-motion -------------------------
    const sway = idle.swayIntensity * A;
    o.bodyRoll += 0.011 * sin(TAU * this.f(0.21) * t) * sway;
    o.bodyTwist += 0.012 * sin(TAU * this.f(0.13) * t + 1) * sway;
    o.bodyHeight += 0.002 * sin(TAU * this.f(0.09) * t + 0.4) * sway;
    const hm = idle.headMotion * A;
    o.headTiltZ += 0.017 * sin(TAU * this.f(0.17) * t + 0.5) * hm;
    o.headTiltY += 0.024 * sin(TAU * this.f(0.11) * t + 2.0) * hm;
    o.headTiltX += 0.011 * sin(TAU * this.f(0.23) * t + 1.3) * hm;

    // --- joyful bounce ------------------------------------------------------
    const bounce = this.loopPeriod
      ? this.event('happy', 0, 0, 0.2, 0.0, 0.3)
      : pulse((this.time % 2.3) - 0.2, 0.2, 0.0, 0.3);
    o.hop += 0.017 * bounce * idle.bounceIntensity * A;

    // --- mood specific -------------------------------------------------------
    const wh = (w.happy || 0) * A;
    const wc = (w.curious || 0) * A;
    const wa = (w.amazed || 0) * A;
    const ws = (w.sad || 0) * A;
    const wf = (w.confident || 0) * A;
    const wt = (w.thinking || 0) * A;
    const wr = (w.frustrated || 0) * A;
    const wi = (w.tired || 0) * A;

    // happy: cheerful little head bob
    o.headTiltZ += 0.02 * sin(TAU * this.f(0.35) * t) * wh;

    // curious: write in bursts, look between storyteller and notebook, nod
    if (!this.paused) this.penPhase += TAU * this.f(2.5) * dt;
    const writing = this.loopPeriod ? 1 : this.event('curious', 0.9, 3.2, 0.25, 1.55, 0.3);
    o.acc.writing = writing * wc;
    o.acc.penPhase = this.penPhase;
    o.rightHand[0] += 0.014 * Math.cos(this.penPhase) * writing * wc;
    o.rightHand[1] += 0.009 * sin(2 * this.penPhase) * writing * wc;
    o.face.gazeX += -0.62 * writing * wc;
    o.face.gazeY += -0.95 * writing * wc;
    o.headTiltX += 0.06 * writing * wc;
    const nod = this.event('curious', 2.55, 3.2, 0.16, 0.05, 0.3);
    o.headTiltX += 0.055 * nod * wc;

    // amazed: twinkling sparkles
    o.face.sparkleTwinkle += sin(TAU * this.f(2.5) * t) * wa;
    o.acc.accentPulse += sin(TAU * this.f(2.0) * t) * (wa + wc * 0.5 + wf * 0.5 + ws * 0.3 + wt * 0.4 + wr * 0.5);

    // sad/comforting: slow pendulum + gentle heartbeat
    o.bodyRoll += 0.012 * sin(TAU * this.f(0.16) * t) * ws;
    o.headTiltZ += 0.02 * sin(TAU * this.f(0.16) * t + 0.6) * ws;
    {
      const T = this.loopPeriod ? this.loopPeriod / 2 : 1.1;
      const local = t % T;
      const beat = pulse(local, 0.08, 0, 0.18) + 0.6 * pulse(local - 0.26, 0.08, 0, 0.2);
      o.acc.heartBeat = beat * ws;
    }

    // confident: encouraging nod + thumb pump
    const pump = this.event('confident', 0.95, 2.8, 0.18, 0.08, 0.35);
    o.headTiltX += 0.07 * pump * wf;
    o.rightHand[1] += 0.035 * pump * wf;
    o.hop += 0.008 * pump * wf;

    // thinking: considering tilt, wandering gaze, chin tap, bobbing thought
    o.headTiltZ += 0.035 * sin(TAU * this.f(0.2) * t) * wt;
    o.face.gazeX += 0.16 * sin(TAU * this.f(0.13) * t) * wt;
    o.face.gazeY += 0.08 * sin(TAU * this.f(0.21) * t + 1) * wt;
    const tap = this.event('thinking', 1.25, 2.6, 0.12, 0.05, 0.2);
    o.rightHand[1] += 0.012 * tap * wt;
    o.face.mouthSkew += 0.08 * sin(TAU * this.f(0.3) * t) * wt;
    o.acc.thoughtBob = sin(TAU * this.f(0.5) * t) * wt;

    // frustrated: one brief huff on arrival, then rare restrained huffs
    const huff = this.event('frustrated', 0.32, 6.5, 0.12, 0.08, 0.6);
    o.bodySquash += -0.022 * huff * wr;
    o.headLift += -0.01 * huff * wr;
    o.face.blush += 0.12 * huff * wr;
    o.acc.huffPulse = huff * wr;

    // tired: yawns, nodding off, Zzz
    let yawn;
    if (this.loopPeriod) yawn = 0.92 + 0.05 * sin((TAU * t) / this.loopPeriod);
    else yawn = this.event('tired', 0.55, 9.5, 0.7, 1.5, 1.0);
    const yw = yawn * wi;
    o.face.mouthOpen += yw * (1 - base.face.mouthOpen);
    o.face.mouthScale += 0.16 * yw;
    o.face.mouthWidth += 0.9 * yw;
    o.face.mouthTilt += 0.25 * yw;
    o.face.eyeOpenMul *= 1 - 0.12 * yw;
    o.headTiltX += -0.11 * yw;
    o.bodyLean += -0.02 * yw;
    const handBlend = smoothstep(0.0, 0.55, yawn) * wi;
    const cover = [-0.12, 1.34, 0.6]; // within reach of the shrugged right shoulder
    o.rightHand[0] += (cover[0] - base.rightHand[0]) * handBlend;
    o.rightHand[1] += (cover[1] - base.rightHand[1]) * handBlend;
    o.rightHand[2] += (cover[2] - base.rightHand[2]) * handBlend;
    o.rightShrug += 0.12 * handBlend;
    o.acc.yawnPuff = smoothstep(0.5, 0.9, yawn) * wi;
    const droop = this.loopPeriod ? 0 : 0.5 - 0.5 * Math.cos((TAU * t) / 6.5);
    o.headTiltX += 0.05 * droop * wi * (1 - yawn);
    o.face.eyeOpenMul *= 1 - 0.14 * droop * wi * (1 - yawn);
    if (!this.paused) this.zzzPhase = (this.zzzPhase + dt * (this.loopPeriod ? 1 / this.loopPeriod : 0.33)) % 1;
    o.acc.zzzPhase = this.zzzPhase;

    // --- blinking ------------------------------------------------------------
    o.face.eyeOpenMul *= 1 - this._blink(idle, w);

    return o;
  }

  _blink(idle, w) {
    if (this.paused || this.loopPeriod || idle.blinkRate < 0.05) return 0;
    const b = this.blink;
    const t = this.time;
    if (t >= b.next) {
      b.start = t;
      const slow = (w.tired || 0) * 0.26 + (w.sad || 0) * 0.12;
      b.duration = 0.16 + slow;
      if (b.secondPending) {
        b.secondPending = false;
        b.next = t + b.savedGap;
      } else {
        const rate = clamp(idle.blinkRate, 0.05, 3);
        const gap = (2.6 + this.rng() * 3.2) / rate;
        if ((w.frustrated || 0) > 0.5 && this.rng() < 0.4) {
          b.secondPending = true;
          b.savedGap = gap;
          b.next = t + b.duration + 0.1;
        } else {
          b.next = t + gap;
        }
      }
    }
    const local = t - b.start;
    if (local < 0 || local > b.duration) return 0;
    const close = b.duration * 0.38;
    return local < close ? smoothstep(0, close, local) : 1 - smoothstep(close, b.duration, local);
  }
}
