/**
 * Damped-spring animation primitives.
 *
 * Every animated parameter of Turle is a `Spring`: it always has a current
 * value and velocity, and a target it is pulled towards. Changing the target
 * never resets value or velocity, so motion is continuous and interruptible
 * by construction (click Happy -> Frustrated -> Curious mid-flight and the
 * springs simply re-aim from wherever they are).
 *
 * Integration uses the exact closed-form solution of the damped harmonic
 * oscillator, x'' + 2ζω x' + ω² x = 0, so it is frame-rate independent and
 * unconditionally stable for any dt (no explosions on slow frames).
 */

const TAU = Math.PI * 2;

export class Spring {
  /**
   * @param {number} value initial value (also initial target)
   * @param {{frequency?: number, damping?: number, precision?: number}} [opts]
   *   frequency: undamped natural frequency in Hz (higher = snappier)
   *   damping: damping ratio ζ (1 = critical, <1 = slight overshoot)
   */
  constructor(value = 0, { frequency = 2, damping = 0.9, precision = 1e-4 } = {}) {
    this.value = value;
    this.target = value;
    this.velocity = 0;
    this.frequency = frequency;
    this.damping = damping;
    this.precision = precision;
  }

  /** Retarget without touching value/velocity. */
  setTarget(target) {
    this.target = target;
    return this;
  }

  /** Jump instantly (used only for initial placement and tests). */
  snap(value = this.target) {
    this.value = value;
    this.target = value;
    this.velocity = 0;
    return this;
  }

  /** Add velocity (units / second). Used for reaction accents. */
  impulse(dv) {
    this.velocity += dv;
    return this;
  }

  get settled() {
    return Math.abs(this.value - this.target) < this.precision && Math.abs(this.velocity) < this.precision * 10;
  }

  update(dt) {
    if (dt <= 0) return this.value;
    const x0 = this.value - this.target;
    const v0 = this.velocity;
    if (x0 === 0 && v0 === 0) return this.value;
    const w = TAU * this.frequency;
    const z = this.damping;
    let x;
    let v;
    if (Math.abs(z - 1) < 1e-4) {
      // critically damped
      const e = Math.exp(-w * dt);
      const b = v0 + w * x0;
      x = e * (x0 + b * dt);
      v = e * (v0 - w * b * dt);
    } else if (z < 1) {
      // under-damped
      const wd = w * Math.sqrt(1 - z * z);
      const e = Math.exp(-z * w * dt);
      const c = Math.cos(wd * dt);
      const s = Math.sin(wd * dt);
      x = e * (x0 * c + ((v0 + z * w * x0) / wd) * s);
      v = e * (v0 * c - ((z * w * v0 + w * w * x0) / wd) * s);
    } else {
      // over-damped
      const r = Math.sqrt(z * z - 1);
      const r1 = -w * (z - r);
      const r2 = -w * (z + r);
      const c2 = (v0 - r1 * x0) / (r2 - r1);
      const c1 = x0 - c2;
      const e1 = Math.exp(r1 * dt);
      const e2 = Math.exp(r2 * dt);
      x = c1 * e1 + c2 * e2;
      v = c1 * r1 * e1 + c2 * r2 * e2;
    }
    if (Math.abs(x) < this.precision * 0.1 && Math.abs(v) < this.precision) {
      x = 0;
      v = 0;
    }
    this.value = this.target + x;
    this.velocity = v;
    return this.value;
  }
}

/**
 * A named collection of springs, grouped by timing family.
 *
 *   const set = new SpringSet({ face: {frequency: 1.9, damping: 0.82} });
 *   set.add('mouthOpen', 0, 'face');
 *   set.setTargets({ mouthOpen: 1 });
 *   set.update(dt);
 *   set.get('mouthOpen');
 */
export class SpringSet {
  constructor(groups) {
    this.groups = groups;
    this.springs = new Map();
    this.groupOf = new Map();
  }

  add(name, value, group) {
    const cfg = this.groups[group];
    if (!cfg) throw new Error(`Unknown spring group "${group}" for "${name}"`);
    const spring = new Spring(value, cfg);
    this.springs.set(name, spring);
    this.groupOf.set(name, group);
    return spring;
  }

  has(name) {
    return this.springs.has(name);
  }

  spring(name) {
    const s = this.springs.get(name);
    if (!s) throw new Error(`Unknown spring "${name}"`);
    return s;
  }

  get(name) {
    return this.spring(name).value;
  }

  setTargets(targets) {
    for (const [name, value] of Object.entries(targets)) {
      const s = this.springs.get(name);
      if (s) s.setTarget(value);
    }
  }

  snapAll() {
    for (const s of this.springs.values()) s.snap(s.target);
  }

  impulse(name, dv) {
    const s = this.springs.get(name);
    if (s) s.impulse(dv);
  }

  update(dt) {
    for (const s of this.springs.values()) s.update(dt);
  }

  get settled() {
    for (const s of this.springs.values()) if (!s.settled) return false;
    return true;
  }

  /** Plain object snapshot of current values (cheap, for debugging/tests). */
  snapshot() {
    const out = {};
    for (const [k, s] of this.springs) out[k] = s.value;
    return out;
  }
}

/** Deterministic PRNG (mulberry32) so blinks/idles are reproducible in tests. */
export function createRng(seed = 1) {
  let a = seed >>> 0 || 1;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
