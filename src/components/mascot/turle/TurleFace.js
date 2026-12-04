import * as THREE from 'three';
import { StripDecal, StrokeDecal, FanDecal } from './DecalGeometry.js';
import { clamp, lerp, smoothstep } from './SpringAnimation.js';

/**
 * Turle's facial rig: parameterised eyes, eyelids, gaze, highlights,
 * eyebrows, mouth and blush, drawn as decals projected onto the head.
 *
 * Nothing here swaps whole faces: every expression is the same set of curves
 * whose shape parameters are driven by springs, so a smile literally closes,
 * a brow literally bends and an eye literally opens.
 *
 * Face space = head-local x (Turle's left is +x, i.e. screen right) and y.
 */

export const FACE_LAYOUT = {
  eye: { x: 0.37, y: 0.075, a: 0.162, b: 0.172 },
  brow: { x: 0.265, y: 0.33, halfLength: 0.085, width: 0.03 },
  mouth: { x: 0.0, y: -0.13, halfWidth: 0.14, openHeight: 0.34, roundHalfWidth: 0.105, roundHeight: 0.38 },
  blush: { x: 0.47, y: -0.135, rx: 0.11, ry: 0.062 },
  line: 0.024, // ink line width on the face
  dots: [
    [-0.15, 0.468, 0.026],
    [-0.065, 0.486, 0.03],
    [0.025, 0.492, 0.027],
  ],
};

const EYE_COLS = 30;
const MOUTH_COLS = 26;

export const DEFAULT_FACE = Object.freeze({
  eyeOpenness: 1,
  eyeScale: 1,
  lidSlant: 0,
  lidCurve: 0,
  lidLine: 0,
  lashFlick: 0,
  gazeX: 0,
  gazeY: 0,
  highlightSize: 1,
  highlightX: 0,
  highlightY: 0,
  sparkle: 0,
  sparkleTwinkle: 0,
  eyebrowAngle: 0,
  browArch: 0.35,
  browY: 0,
  browHook: 0,
  browLength: 1,
  mouthOpen: 0.85,
  mouthSmile: 0.7,
  mouthWidth: 1,
  mouthRound: 0,
  mouthPout: 0,
  mouthTick: 0,
  mouthTilt: -0.12,
  mouthSkew: 0,
  mouthX: 0,
  mouthY: 0,
  mouthScale: 1,
  blush: 1,
});

export class TurleFace {
  /**
   * @param {import('./DecalGeometry.js').SurfaceProjector} projector head projector
   * @param {import('./TurleMaterials.js').TurleMaterials} materials
   */
  constructor(projector, materials) {
    this.group = new THREE.Group();
    this.group.name = 'Face';
    this.projector = projector;
    const M = (key) => materials.flat(key, { side: THREE.DoubleSide });
    const dark = M('eye');
    const white = M('highlight');

    // --- eyes -----------------------------------------------------------
    this.eyesGroup = new THREE.Group();
    this.eyesGroup.name = 'Eyes';
    this.eyes = [-1, 1].map((side) => {
      const g = new THREE.Group();
      g.name = side < 0 ? 'RightEye' : 'LeftEye'; // Turle's right eye is on screen-left
      const eye = {
        side,
        group: g,
        fill: new StripDecal(EYE_COLS, dark, projector, 0.003),
        lid: new StrokeDecal(EYE_COLS + 4, dark, projector, 0.0075, 8),
        highlights: [
          new StripDecal(16, white, projector, 0.006),
          new StripDecal(10, white, projector, 0.0062),
          new StripDecal(10, white, projector, 0.0064),
          new StripDecal(10, white, projector, 0.0066),
        ],
        sparkle: new FanDecal(48, M('sparkle'), projector, 0.007),
      };
      eye.fill.mesh.name = 'Iris';
      eye.lid.mesh.name = 'Eyelid';
      eye.sparkle.mesh.name = 'Sparkle';
      g.add(eye.fill.mesh, eye.lid.mesh, eye.sparkle.mesh);
      const hl = new THREE.Group();
      hl.name = 'Highlights';
      for (const h of eye.highlights) hl.add(h.mesh);
      g.add(hl);
      this.eyesGroup.add(g);
      return eye;
    });

    // --- brows ----------------------------------------------------------
    this.browGroup = new THREE.Group();
    this.browGroup.name = 'Eyebrows';
    this.brows = [-1, 1].map((side) => {
      const s = new StrokeDecal(18, dark, projector, 0.0035, 8);
      s.mesh.name = side < 0 ? 'RightBrow' : 'LeftBrow';
      this.browGroup.add(s.mesh);
      return { side, stroke: s };
    });

    // --- mouth ----------------------------------------------------------
    this.mouthGroup = new THREE.Group();
    this.mouthGroup.name = 'Mouth';
    this.mouth = {
      interior: new StripDecal(MOUTH_COLS, M('mouth'), projector, 0.003),
      tongue: new StripDecal(MOUTH_COLS, M('tongue'), projector, 0.0045),
      outline: new StrokeDecal(MOUTH_COLS * 2 + 1, dark, projector, 0.006, 8),
      ticks: [new StrokeDecal(6, dark, projector, 0.0062, 8), new StrokeDecal(6, dark, projector, 0.0062, 8)],
      brackets: [new StrokeDecal(9, dark, projector, 0.0062, 8), new StrokeDecal(9, dark, projector, 0.0062, 8)],
      hook: new StrokeDecal(6, dark, projector, 0.0062, 8),
    };
    const m = this.mouth;
    this.mouthGroup.add(
      m.interior.mesh,
      m.tongue.mesh,
      m.outline.mesh,
      m.ticks[0].mesh,
      m.ticks[1].mesh,
      m.brackets[0].mesh,
      m.brackets[1].mesh,
      m.hook.mesh,
    );

    // --- cheeks -----------------------------------------------------------
    this.cheekGroup = new THREE.Group();
    this.cheekGroup.name = 'Cheeks';
    this.cheeks = [-1, 1].map(() => {
      const d = new StripDecal(18, M('blush'), projector, 0.002);
      this.cheekGroup.add(d.mesh);
      return d;
    });

    // --- static head gloss dots -----------------------------------------
    this.dotsGroup = new THREE.Group();
    this.dotsGroup.name = 'HeadGloss';
    for (const [x, y, r] of FACE_LAYOUT.dots) {
      const d = new StripDecal(10, white, projector, 0.003);
      d.setEllipse(x, y, r, r * 0.92);
      this.dotsGroup.add(d.mesh);
    }

    this.group.add(this.eyesGroup, this.browGroup, this.mouthGroup, this.cheekGroup, this.dotsGroup);

    this._pts = new Float32Array(256);
    this._pts2 = new Float32Array(256);
    this._widths = new Float32Array(128);
    this.update(DEFAULT_FACE);
  }

  // ------------------------------------------------------------------------
  update(f) {
    this._updateEyes(f);
    this._updateBrows(f);
    this._updateMouth(f);
    this._updateCheeks(f);
  }

  _updateEyes(f) {
    const L = FACE_LAYOUT.eye;
    const open = clamp(f.eyeOpenness, 0, 1.15);
    const scale = f.eyeScale;
    const a = L.a * scale;
    const b = L.b * scale;
    const gx = clamp(f.gazeX, -1.2, 1.2);
    const gy = clamp(f.gazeY, -1.2, 1.2);
    const lidW = FACE_LAYOUT.line * 1.05 * clamp(Math.max(f.lidLine, smoothstep(0.62, 0.12, open)), 0, 1);

    for (const eye of this.eyes) {
      const outer = eye.side; // outer direction in face x
      const cx = eye.side * L.x + gx * 0.034;
      const cy = L.y + gy * 0.03 + (scale - 1) * 0.02;
      const lidBase = lerp(-0.36, 1.34, open);
      const slant = f.lidSlant * open;
      const curve = f.lidCurve * open;
      const lowerBase = lerp(-0.361, -1.34, smoothstep(0, 0.5, open));

      // analytic lid/eye boundaries (shared by the highlights)
      const upper = (x) => {
        const s = clamp((x - cx) / a, -1, 1);
        return cy + b * (lidBase - slant * s * outer + curve * (1 - s * s));
      };
      const lower = () => cy + b * lowerBase;
      const eTop = (x) => {
        const s = (x - cx) / a;
        return cy + b * Math.sqrt(Math.max(0, 1 - s * s));
      };
      const eBot = (x) => {
        const s = (x - cx) / a;
        return cy - b * Math.sqrt(Math.max(0, 1 - s * s));
      };

      // fill
      const fill = eye.fill;
      let lidCount = 0;
      const lp = this._pts;
      for (let i = 0; i < EYE_COLS; i++) {
        const s = -Math.cos((i / (EYE_COLS - 1)) * Math.PI);
        const x = cx + s * a;
        const u = upper(x);
        const top = Math.min(eTop(x), u);
        const bot = Math.max(eBot(x), lower());
        fill.xs[i] = x;
        fill.tops[i] = top;
        fill.bottoms[i] = bot;
        if (u <= eTop(x) + 1e-4 && u >= eBot(x) - 1e-4) {
          lp[lidCount * 2] = x;
          lp[lidCount * 2 + 1] = u;
          lidCount++;
        }
      }
      fill.update();

      // lid line (+ outer lash flick), drawn in order outer -> inner
      if (lidCount >= 2 && lidW > 1e-4) {
        // order so that index 0 is the outer corner
        const ordered = this._pts2;
        for (let i = 0; i < lidCount; i++) {
          const j = outer > 0 ? lidCount - 1 - i : i;
          ordered[(i + 2) * 2] = lp[j * 2];
          ordered[(i + 2) * 2 + 1] = lp[j * 2 + 1];
        }
        // flick: extend beyond the outer corner
        const fx = ordered[4];
        const fy = ordered[5];
        const flick = f.lashFlick;
        ordered[0] = fx + outer * a * 0.3 * flick;
        ordered[1] = fy + b * 0.12 * flick;
        ordered[2] = fx + outer * a * 0.15 * flick;
        ordered[3] = fy + b * 0.02 * flick;
        eye.lid.set(ordered, lidCount + 2, lidW);
        eye.lid.visible = true;
      } else {
        eye.lid.visible = false;
      }

      // highlights (clipped to the visible part of the eye)
      const hs = f.highlightSize;
      const hx = f.highlightX;
      const hy = f.highlightY;
      const spots = [
        [0.16 + hx, 0.3 + hy, 0.37 * hs],
        [-0.36 + hx * 0.6, -0.34 + hy * 0.6, 0.125 * hs],
        [-0.1 + hx * 0.6, -0.42 + hy * 0.6, 0.105 * hs],
        [0.44 + hx * 0.4, -0.2 + hy * 0.4, 0.085 * hs * smoothstep(0.05, 0.4, f.sparkle)],
      ];
      spots.forEach(([ox, oy, rr], k) => {
        const strip = eye.highlights[k];
        const r = rr * a;
        // mirror small-dot layout? (reference keeps the same layout on both eyes)
        const hcx = cx + ox * a;
        const hcy = cy + oy * b;
        const n = strip.columns;
        for (let i = 0; i < n; i++) {
          const s = -Math.cos((i / (n - 1)) * Math.PI);
          const x = hcx + s * r;
          const h = r * Math.sqrt(Math.max(0, 1 - s * s));
          strip.xs[i] = x;
          strip.tops[i] = Math.min(hcy + h, Math.min(eTop(x), upper(x)) - 0.006);
          strip.bottoms[i] = Math.max(hcy - h, Math.max(eBot(x), lower()) + 0.006);
        }
        strip.update();
        strip.visible = r > 1e-4;
      });

      // sparkle star (amazed)
      const sp = f.sparkle;
      if (sp > 0.01) {
        const scx = cx + (-0.1 + hx * 0.5) * a;
        const scy = cy + (-0.12 + hy * 0.5) * b;
        let size = 0.5 * a * sp * (1 + 0.08 * f.sparkleTwinkle);
        const room = upper(scx) - scy;
        size *= smoothstep(0, size * 1.2 + 1e-6, room);
        eye.sparkle.setSparkle(scx, scy, size, 0.06 * f.sparkleTwinkle);
        eye.sparkle.visible = size > 0.002;
      } else {
        eye.sparkle.visible = false;
      }
    }
  }

  _updateBrows(f) {
    const B = FACE_LAYOUT.brow;
    const pts = this._pts;
    const n = 16;
    const l = B.halfLength * f.browLength;
    const arch = f.browArch;
    const hook = clamp(f.browHook, 0, 1);
    const ang = f.eyebrowAngle;
    for (const brow of this.brows) {
      const side = brow.side;
      const bx = side * B.x;
      const by = B.y + f.browY;
      for (let i = 0; i < n; i++) {
        const t = -1 + (2 * i) / (n - 1); // -1 outer .. +1 inner
        let lx = t * l;
        let ly = arch * l * (1 - t * t);
        if (hook > 0 && t > 0.45) {
          const k = (t - 0.45) / 0.55;
          ly += hook * l * 0.55 * k * k;
          lx -= hook * l * 0.18 * k * k * k;
        }
        // rotate: positive angle raises the inner end
        const c = Math.cos(ang);
        const s = Math.sin(ang);
        const rx = lx * c - ly * s;
        const ry = lx * s + ly * c;
        // inner end points towards the face centre (-side direction)
        pts[i * 2] = bx - side * rx;
        pts[i * 2 + 1] = by + ry;
      }
      brow.stroke.set(pts, n, B.width);
    }
  }

  _updateMouth(f) {
    const ML = FACE_LAYOUT.mouth;
    const m = this.mouth;
    const sc = f.mouthScale;
    const round = clamp(f.mouthRound, 0, 1);
    const open = clamp(f.mouthOpen, 0, 1.2);
    const pout = clamp(f.mouthPout, 0, 1);
    const W = lerp(ML.halfWidth * f.mouthWidth, ML.roundHalfWidth * f.mouthWidth, round) * sc * lerp(1, 0.45, pout);
    const H = lerp(ML.openHeight, ML.roundHeight, round) * sc;
    const smile = f.mouthSmile;
    const cx = ML.x + f.mouthX;
    const cy = ML.y + f.mouthY;
    const tilt = f.mouthTilt;
    const ct = Math.cos(tilt);
    const st = Math.sin(tilt);
    const skew = f.mouthSkew;
    const line = FACE_LAYOUT.line;

    const upperAt = (s) => {
      const se = clamp(s - skew * (1 - s * s) * 0.6, -1, 1);
      const curve = smile * W * 0.62 * (se * se - 1 / 3) * (1 - 0.65 * clamp(open, 0, 1) * (1 - round));
      const wave = W * 0.075 * Math.cos(2.35 * Math.PI * s) * (1 - s * s) * clamp(open, 0, 1) * (1 - round);
      const roundTop = open * H * 0.5 * Math.sqrt(Math.max(0, 1 - s * s));
      return lerp(curve + wave, roundTop, round);
    };
    const lowerAt = (s, u) => {
      const d = open * H * Math.pow(Math.max(0, 1 - s * s), 0.62);
      const roundBot = -open * H * 0.5 * Math.pow(Math.max(0, 1 - s * s), 0.55);
      return lerp(u - d, roundBot, round);
    };

    const xform = (lx, ly, arr, i) => {
      arr[i * 2] = cx + lx * ct - ly * st;
      arr[i * 2 + 1] = cy + lx * st + ly * ct;
    };

    // interior + tongue strips (in rotated space we project per vertex, so
    // write rotated coordinates column by column)
    const N = MOUTH_COLS;
    const upPts = this._pts;
    const loPts = this._pts2;
    const tmp = [0, 0];
    const interior = m.interior;
    const tongue = m.tongue;
    for (let i = 0; i < N; i++) {
      const s = -Math.cos((i / (N - 1)) * Math.PI);
      const lx = s * W;
      const u = upperAt(s);
      let lo = lowerAt(s, u);
      if (lo > u) lo = u;
      xform(lx, u, upPts, i);
      xform(lx, lo, loPts, i);
      interior.setColumn(i, upPts[i * 2], upPts[i * 2 + 1], loPts[i * 2], loPts[i * 2 + 1]);
      // tongue occupies the lower ~56% with a domed top
      const frac = 0.56 * (1 - 0.3 * s * s);
      const tTop = lo + (u - lo) * frac;
      xform(lx, tTop, tmp, 0);
      tongue.setColumn(i, tmp[0], tmp[1], loPts[i * 2], loPts[i * 2 + 1]);
    }
    interior.commit();
    tongue.commit();
    const hasOpening = open > 0.02;
    interior.visible = hasOpening;
    tongue.visible = hasOpening && f.mouthOpen > 0.08;

    // outline loop: upper L->R, lower R->L, close
    const loop = this._loop || (this._loop = new Float32Array((N * 2 + 1) * 2));
    for (let i = 0; i < N; i++) {
      loop[i * 2] = upPts[i * 2];
      loop[i * 2 + 1] = upPts[i * 2 + 1];
    }
    for (let i = 0; i < N; i++) {
      const j = N - 1 - i;
      loop[(N + i) * 2] = loPts[j * 2];
      loop[(N + i) * 2 + 1] = loPts[j * 2 + 1];
    }
    loop[N * 4] = upPts[0];
    loop[N * 4 + 1] = upPts[1];
    m.outline.set(loop, hasOpening ? N * 2 + 1 : N, line * sc * lerp(1, 0.95, round));

    // cat-mouth corner curls on an open smile
    const tickAmt = clamp(open, 0, 1) * (1 - round) * clamp(smile, 0, 1) * (1 - pout);
    m.ticks.forEach((tick, k) => {
      const side = k === 0 ? -1 : 1;
      if (tickAmt < 0.03) {
        tick.visible = false;
        return;
      }
      tick.visible = true;
      const s0 = side;
      const u0 = upperAt(s0);
      const p = this._tick || (this._tick = new Float32Array(12));
      const len = W * 0.32 * tickAmt;
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        const lx = s0 * W + side * len * 0.18 * t;
        const ly = u0 + len * (0.25 * t + 0.95 * t * t) * 0.9;
        xform(lx - side * len * 0.35 * t * t, ly, p, i);
      }
      tick.set(p, 6, line * sc * 0.95);
    });

    // pout brackets ")⌒("
    m.brackets.forEach((br, k) => {
      const side = k === 0 ? -1 : 1;
      if (pout < 0.03) {
        br.visible = false;
        return;
      }
      br.visible = true;
      const p = this._br || (this._br = new Float32Array(18));
      // quadratic through top -> bulge (arch end) -> bottom, sampled in t
      const bx = side * W;
      const by = upperAt(side);
      const topX = bx + side * 0.03 * sc * pout;
      const topY = by + 0.043 * sc * pout;
      const botX = bx + side * 0.05 * sc * pout;
      const botY = by - 0.077 * sc * pout;
      // control point so the curve passes through the bulge at t = 0.5
      const ctrlX = 2 * bx - 0.5 * (topX + botX);
      const ctrlY = 2 * by - 0.5 * (topY + botY);
      for (let i = 0; i < 9; i++) {
        const t = i / 8;
        const it = 1 - t;
        const lx = it * it * topX + 2 * it * t * ctrlX + t * t * botX;
        const ly = it * it * topY + 2 * it * t * ctrlY + t * t * botY;
        xform(lx, ly, p, i);
      }
      br.set(p, 9, line * sc * 0.95);
    });

    // thinking hook at the right end of a closed frown
    const hookAmt = clamp(f.mouthTick, 0, 1);
    if (hookAmt > 0.03) {
      m.hook.visible = true;
      const p = this._hk || (this._hk = new Float32Array(12));
      const end = upperAt(1);
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        const lx = W * (1.0 + 0.32 * t * hookAmt);
        const ly = end + (-0.006 + 0.02 * t * t) * hookAmt - 0.012 * t * hookAmt;
        xform(lx, ly, p, i);
      }
      m.hook.set(p, 6, line * sc * 0.9);
    } else {
      m.hook.visible = false;
    }
  }

  _updateCheeks(f) {
    const C = FACE_LAYOUT.blush;
    const s = f.blush;
    this.cheeks.forEach((d, k) => {
      const side = k === 0 ? -1 : 1;
      d.setEllipse(side * C.x, C.y, C.rx * s, C.ry * s);
      d.visible = s > 0.05;
    });
  }

  dispose() {
    this.group.traverse((o) => {
      if (o.isMesh) o.geometry.dispose();
    });
  }
}
