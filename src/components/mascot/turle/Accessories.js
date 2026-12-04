import * as THREE from 'three';
import { PlaneProjector, StrokeDecal, StripDecal } from './DecalGeometry.js';
import { clamp, smoothstep } from './SpringAnimation.js';

/**
 * Accessories attached to Turle's rig.
 *
 * Every accessory is created once and lives under the rig's AccessoryGroup
 * (body space). Each frame it is positioned from rig sockets (hand bulbs,
 * chest, head) and revealed by a spring-driven amount, so the notebook is
 * brought up by the hand, the heart is gathered by both hands, and symbols
 * pop out of the head instead of materialising.
 */

const plane = new PlaneProjector();

function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function heartShape(size) {
  // classic two-lobe heart, centred, point down
  const s = new THREE.Shape();
  const k = size;
  s.moveTo(0, -0.52 * k);
  s.bezierCurveTo(-0.18 * k, -0.34 * k, -0.56 * k, -0.12 * k, -0.53 * k, 0.16 * k);
  s.bezierCurveTo(-0.5 * k, 0.42 * k, -0.18 * k, 0.5 * k, 0, 0.27 * k);
  s.bezierCurveTo(0.18 * k, 0.5 * k, 0.5 * k, 0.42 * k, 0.53 * k, 0.16 * k);
  s.bezierCurveTo(0.56 * k, -0.12 * k, 0.18 * k, -0.34 * k, 0, -0.52 * k);
  return s;
}

/** Outline helper for flat strokes: dark wide stroke behind a coloured one. */
function inkedStroke(group, pts, n, width, fillMat, darkMat, outline = 0.022, z = 0) {
  const back = new StrokeDecal(n, darkMat, plane, z, 10);
  back.set(pts, n, width + outline * 2);
  const front = new StrokeDecal(n, fillMat, plane, z + 0.004, 10);
  front.set(pts, n, width);
  group.add(back.mesh, front.mesh);
  return { back, front };
}

export class Accessories {
  /**
   * @param {import('./TurleMaterials.js').TurleMaterials} materials
   * @param {import('./TurleRig.js').TurleRig} rig
   */
  constructor(materials, rig) {
    this.materials = materials;
    this.rig = rig;
    this.group = rig.accessoryGroup;
    this.disposables = [];
    this.flat = (k, side = THREE.DoubleSide) => materials.flat(k, { side });
    this.items = {};
    this._buildNotebook();
    this._buildPen();
    this._buildHeart();
    this._buildThought();
    this._buildAccents();
    this._buildHuff();
    this._buildZzz();
    this._buildYawnPuff();
    for (const it of Object.values(this.items)) it.visible = false;
    // props are drawn after the head layer (see TurleRig._applyLayers)
    this.group.traverse((o) => {
      if (o.isMesh) o.renderOrder = 7;
    });
    for (const [mesh, order] of this.heartLayers) mesh.renderOrder = order;
    this._v = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
  }

  _geo(g) {
    this.disposables.push(g);
    return g;
  }

  _mesh(geo, mat, name) {
    const m = new THREE.Mesh(this._geo(geo), mat);
    if (name) m.name = name;
    return m;
  }

  _buildNotebook() {
    const g = new THREE.Group();
    g.name = 'Notebook';
    const inner = new THREE.Group();
    g.add(inner);
    const W = 0.42;
    const H = 0.5;
    const cover = this._mesh(
      new THREE.ExtrudeGeometry(roundedRect(W, H, 0.05), {
        depth: 0.035,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        bevelSegments: 2,
        curveSegments: 6,
      }),
      [this.flat('notebookCover', THREE.FrontSide), this.flat('notebookCoverShade', THREE.FrontSide)],
      'NotebookCover',
    );
    cover.position.set(0.012, -0.012, -0.035);
    const backing = this._mesh(
      new THREE.ShapeGeometry(roundedRect(W + 0.06, H + 0.06, 0.07), 6),
      this.flat('outline'),
      'NotebookOutline',
    );
    backing.position.set(0.012, -0.012, -0.05);
    const page = this._mesh(new THREE.ShapeGeometry(roundedRect(W - 0.075, H - 0.1, 0.03), 6), this.flat('notebookPage'), 'Page');
    page.position.set(-0.005, -0.02, 0.012);
    const pageOutline = this._mesh(
      new THREE.ShapeGeometry(roundedRect(W - 0.035, H - 0.06, 0.045), 6),
      this.flat('outline'),
      'PageOutline',
    );
    pageOutline.position.set(-0.005, -0.02, 0.008);
    inner.add(backing, cover, pageOutline, page);
    // ruled lines
    const lines = new THREE.Group();
    lines.position.z = 0.016;
    for (let i = 0; i < 3; i++) {
      const y = 0.05 - i * 0.085;
      const pts = new Float32Array([-0.11, y + 0.004, 0.0, y + 0.002, 0.11, y - 0.004]);
      const s = new StrokeDecal(3, this.flat('outline'), plane, 0, 8);
      s.set(pts, 3, 0.016);
      this.disposables.push(s.geometry);
      lines.add(s.mesh);
    }
    inner.add(lines);
    // spiral rings
    const ringGeo = new THREE.TorusGeometry(0.03, 0.011, 8, 18, Math.PI * 1.25);
    const ringOutlineGeo = new THREE.TorusGeometry(0.03, 0.021, 8, 18, Math.PI * 1.25);
    for (let i = 0; i < 3; i++) {
      const x = -0.1 + i * 0.1;
      const ring = new THREE.Mesh(this._geo(ringGeo.clone()), this.flat('notebookRing'));
      ring.position.set(x, H / 2 - 0.012, 0.01);
      ring.rotation.set(0, Math.PI / 2, -Math.PI * 0.12);
      const ro = new THREE.Mesh(this._geo(ringOutlineGeo.clone()), this.flat('outline'));
      ro.position.copy(ring.position);
      ro.position.z -= 0.012;
      ro.rotation.copy(ring.rotation);
      inner.add(ro, ring);
    }
    ringGeo.dispose();
    ringOutlineGeo.dispose();
    this.group.add(g);
    this.items.notebook = g;
    this.notebookInner = inner;
  }

  _buildPen() {
    const g = new THREE.Group();
    g.name = 'Pen';
    const body = new THREE.Group();
    g.add(body);
    // pen axis is +Y (top = eraser end), tip at -Y
    const len = 0.5;
    const r = 0.048;
    const bodyGeo = new THREE.CapsuleGeometry(r, len, 6, 18);
    const shaft = this._mesh(bodyGeo, this.materials.toon({ base: 'pen', shade: 'notebookCoverShade', threshold: -0.1, rim: [0.25, 0.45] }), 'PenBody');
    bodyGeo.computeBoundingSphere();
    const so = new THREE.Mesh(bodyGeo, this.materials.outline(0.02, bodyGeo.boundingSphere.center, 'outline', true));
    shaft.add(so);
    const band = this._mesh(new THREE.CylinderGeometry(r * 1.06, r * 1.06, 0.05, 18), this.flat('notebookPage', THREE.FrontSide), 'PenBand');
    band.position.y = len / 2 - 0.03;
    const bandLine1 = this._mesh(new THREE.TorusGeometry(r * 1.06, 0.006, 6, 20), this.flat('outline'));
    bandLine1.rotation.x = Math.PI / 2;
    bandLine1.position.y = band.position.y + 0.025;
    const bandLine2 = bandLine1.clone();
    bandLine2.position.y = band.position.y - 0.025;
    const tip = this._mesh(new THREE.ConeGeometry(r * 0.95, 0.1, 18), this.flat('notebookPage', THREE.FrontSide), 'PenTip');
    tip.rotation.x = Math.PI;
    tip.position.y = -len / 2 - 0.05;
    const tipOutline = this._mesh(new THREE.ConeGeometry(r * 0.95 + 0.016, 0.13, 18), this.flat('outline', THREE.BackSide));
    tipOutline.rotation.x = Math.PI;
    tipOutline.position.y = -len / 2 - 0.058;
    const point = this._mesh(new THREE.SphereGeometry(0.014, 10, 8), this.flat('outline'), 'PenPoint');
    point.position.y = -len / 2 - 0.1;
    body.add(shaft, band, bandLine1, bandLine2, tipOutline, tip, point);
    this.group.add(g);
    this.items.pen = g;
    this.penLength = len;
  }

  _buildHeart() {
    // A flat, layered cut-out like the reference art (outline → shade →
    // pink → gloss), painted between the head and the arms: it may overlap
    // the chin, and both hands always sit on top of it.
    const g = new THREE.Group();
    g.name = 'Heart';
    const size = 0.51; // ≈ 0.41 of the head width, as in 04-sad.png
    const layer = (key) => this.materials.flatUnique(key, { side: THREE.DoubleSide, depthTest: false, depthWrite: false });
    // outline: a round-joined stroke along the contour, under the fill
    const contour = heartShape(size).getSpacedPoints(96);
    const pts = new Float32Array(contour.length * 2);
    contour.forEach((p, i) => {
      pts[i * 2] = p.x;
      pts[i * 2 + 1] = p.y;
    });
    const outline = new StrokeDecal(contour.length, layer('outline'), plane, 0, 8);
    outline.set(pts, contour.length, 0.05);
    outline.mesh.name = 'HeartOutline';
    this.disposables.push(outline.geometry);
    const shade = this._mesh(new THREE.ShapeGeometry(heartShape(size), 24), layer('mouth'), 'HeartShade');
    const fill = this._mesh(new THREE.ShapeGeometry(heartShape(size * 0.9), 24), layer('heart'), 'HeartFill');
    fill.position.set(-0.014, 0.026, 0); // leaves a shade crescent at the lower right
    const white = layer('highlight');
    const d1 = this._mesh(new THREE.CircleGeometry(0.034, 16), white, 'HeartGloss');
    d1.position.set(-0.155, 0.12, 0);
    const d2 = this._mesh(new THREE.CircleGeometry(0.021, 12), white, 'HeartGloss2');
    d2.position.set(-0.09, 0.165, 0);
    g.add(outline.mesh, shade, fill, d1, d2);
    this.heartLayers = [
      [outline.mesh, 6.9],
      [shade, 6.91],
      [fill, 6.92],
      [d1, 6.93],
      [d2, 6.93],
    ];
    this.group.add(g);
    this.items.heart = g;
  }

  _buildThought() {
    const g = new THREE.Group();
    g.name = 'ThoughtSymbol';
    const swirl = new THREE.Group();
    // spiral, ending in a little "?"-like tail
    const n = 34;
    const pts = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const a = 0.4 + t * Math.PI * 3.1;
      const r = 0.03 + t * 0.11;
      pts[i * 2] = Math.cos(a) * r * 1.15;
      pts[i * 2 + 1] = Math.sin(a) * r * 0.9;
    }
    inkedStroke(swirl, pts, n, 0.032, this.flat('thought'), this.flat('outline'), 0.016);
    g.add(swirl);
    const dots = [];
    for (const [x, y, r] of [
      [-0.14, -0.2, 0.028],
      [-0.2, -0.27, 0.02],
    ]) {
      const dot = new THREE.Group();
      const back = this._mesh(new THREE.CircleGeometry(r + 0.016, 18), this.flat('outline'));
      const front = this._mesh(new THREE.CircleGeometry(r, 18), this.flat('thought'));
      front.position.z = 0.004;
      dot.add(back, front);
      dot.position.set(x, y, 0);
      g.add(dot);
      dots.push(dot);
    }
    this.group.add(g);
    this.items.thought = g;
    this.thoughtSwirl = swirl;
    this.thoughtDots = dots;
  }

  _buildAccents() {
    // Three separate short rays fanning out beside the head, as in the
    // references. Each starts at R0 from the fan centre, so neighbouring
    // rays (35° apart) never touch: gap R0 × 0.62 > ray width + outline.
    const g = new THREE.Group();
    g.name = 'EmotionAccents';
    this.accentRays = [];
    const R0 = 0.22;
    for (const [ang, len] of [
      [1.63, 0.12],
      [2.25, 0.15],
      [2.87, 0.12],
    ]) {
      const ray = new THREE.Group();
      const pts = new Float32Array([R0, 0, R0 + len, 0]);
      inkedStroke(ray, pts, 2, 0.07, this.flat('accent'), this.flat('outline'), 0.018);
      ray.rotation.z = ang;
      ray.userData.baseAngle = ang;
      g.add(ray);
      this.accentRays.push(ray);
    }
    this.group.add(g);
    this.items.accents = g;
  }

  _cloud(circles, cream = 'cloud') {
    const g = new THREE.Group();
    for (const [x, y, r] of circles) {
      const back = this._mesh(new THREE.CircleGeometry(r + 0.02, 22), this.flat('outline'));
      back.position.set(x, y, 0);
      g.add(back);
    }
    for (const [x, y, r] of circles) {
      const front = this._mesh(new THREE.CircleGeometry(r, 22), this.flat(cream));
      front.position.set(x, y, 0.006);
      g.add(front);
    }
    return g;
  }

  _buildHuff() {
    const g = new THREE.Group();
    g.name = 'HuffCloud';
    const cloud = this._cloud([
      [0.0, 0.0, 0.07],
      [0.07, 0.05, 0.065],
      [0.11, -0.025, 0.06],
      [0.035, -0.06, 0.055],
      [-0.05, -0.04, 0.05],
    ]);
    cloud.position.set(0.08, 0.04, 0);
    g.add(cloud);
    // motion lines pointing back at the head
    for (const [x0, y0, x1, y1] of [
      [-0.03, -0.06, -0.13, -0.12],
      [-0.01, -0.11, -0.09, -0.16],
    ]) {
      const s = new StrokeDecal(2, this.flat('outline'), plane, 0.01, 8);
      s.set(new Float32Array([x0, y0, x1, y1]), 2, 0.02);
      this.disposables.push(s.geometry);
      g.add(s.mesh);
    }
    this.group.add(g);
    this.items.huff = g;
    this.huffCloud = cloud;
  }

  _buildZzz() {
    const g = new THREE.Group();
    g.name = 'SleepyZzz';
    this.zs = [];
    const zPts = (s) =>
      new Float32Array([-0.5 * s, 0.5 * s, 0.5 * s, 0.5 * s, -0.5 * s, -0.5 * s, 0.5 * s, -0.5 * s]);
    for (const [x, y, size] of [
      [0.0, 0.0, 0.09],
      [0.14, 0.14, 0.12],
      [0.31, 0.31, 0.155],
    ]) {
      const z = new THREE.Group();
      const s = new StrokeDecal(4, this.flat('outline'), plane, 0, 8);
      s.set(zPts(size), 4, 0.03 + size * 0.12);
      this.disposables.push(s.geometry);
      z.add(s.mesh);
      z.position.set(x, y, 0);
      z.userData.base = [x, y];
      g.add(z);
      this.zs.push(z);
    }
    this.group.add(g);
    this.items.zzz = g;
  }

  _buildYawnPuff() {
    const g = new THREE.Group();
    g.name = 'YawnPuff';
    const cloud = this._cloud([
      [0.0, 0.0, 0.055],
      [-0.06, 0.035, 0.05],
      [-0.075, -0.035, 0.045],
      [-0.02, -0.05, 0.045],
    ]);
    g.add(cloud);
    for (const [x0, y0, x1, y1] of [
      [0.06, 0.03, 0.15, 0.04],
      [0.06, -0.02, 0.16, -0.02],
    ]) {
      const s = new StrokeDecal(2, this.flat('outline'), plane, 0.01, 8);
      s.set(new Float32Array([x0, y0, x1, y1]), 2, 0.018);
      this.disposables.push(s.geometry);
      g.add(s.mesh);
    }
    this.group.add(g);
    this.items.yawnPuff = g;
  }

  /**
   * @param {number} dt
   * @param {number} t
   * @param {object} s resolved accessory state:
   *   reveal: {notebook, pen, heart, thought, accents, huff, zzz, yawnPuff}
   *   rightHand, leftHand: Vector3 (body space), headCenter: Vector3,
   *   headRoll, writing (0..1), penPhase, heartBeat, huffPulse, zzzPhase,
   *   accentPulse, thoughtBob
   */
  update(dt, t, s) {
    const R = s.reveal;
    const it = this.items;
    const pop = (r) => {
      const c = clamp(r, 0, 1.25);
      return c < 0.001 ? 0 : c;
    };

    // ---- notebook: held by the left hand, rises into place as it appears
    {
      const r = pop(R.notebook);
      it.notebook.visible = r > 0.01;
      if (it.notebook.visible) {
        const e = smoothstep(0, 1, Math.min(r, 1));
        const h = s.leftHand;
        it.notebook.position.set(h.x - 0.36 + (1 - e) * 0.14, h.y - 0.01 - (1 - e) * 0.16, Math.max(h.z - 0.05, this.rig._torsoFrontZ(h.x - 0.36, h.y) + 0.07));
        it.notebook.rotation.set(-0.1 - (1 - e) * 0.6, -0.1, 0.07 + (1 - e) * 0.35);
        const sc = (0.35 + 0.65 * r) * 1.25; // 0.39 of the head width, as in 02-curious.png
        it.notebook.scale.setScalar(sc);
      }
    }

    // ---- pen: in the right hand, tip towards the notebook
    {
      const r = pop(R.pen);
      it.pen.visible = r > 0.01;
      if (it.pen.visible) {
        const e = smoothstep(0, 1, Math.min(r, 1));
        const h = s.rightHand;
        it.pen.position.set(h.x - 0.015, h.y + 0.07, h.z + 0.09);
        const tilt = 0.5 + s.writing * 0.05 * Math.sin(s.penPhase) + (1 - e) * 0.7;
        it.pen.rotation.set(0.12, 0.1, tilt);
        it.pen.scale.setScalar(0.3 + 0.7 * r);
      }
    }

    // ---- heart: gathered between both hands at the chest
    {
      const r = pop(R.heart);
      it.heart.visible = r > 0.01;
      if (it.heart.visible) {
        const e = smoothstep(0, 1, Math.min(r, 1));
        const mx = (s.rightHand.x + s.leftHand.x) / 2;
        const my = (s.rightHand.y + s.leftHand.y) / 2;
        const mz = (s.rightHand.z + s.leftHand.z) / 2; // a layer: depth only matters for the attachment check
        it.heart.position.set(mx, my + 0.04 - (1 - e) * 0.05, mz);
        it.heart.rotation.set(0, (1 - e) * 1.2, (1 - e) * 0.4);
        const beat = 1 + 0.035 * s.heartBeat;
        it.heart.scale.setScalar((0.25 + 0.75 * r) * beat);
      }
    }

    const hc = s.headCenter;
    // ---- thought symbol: floats up and right of the head
    {
      const r = pop(R.thought);
      it.thought.visible = r > 0.01;
      if (it.thought.visible) {
        const e = Math.min(r, 1);
        it.thought.position.set(hc.x + 1.06 - (1 - e) * 0.3, hc.y + 0.52 + 0.02 * s.thoughtBob - (1 - e) * 0.25, 0.9);
        it.thought.scale.setScalar((0.2 + 0.8 * r) * 1.4);
        this.thoughtSwirl.rotation.z = 0.12 * Math.sin(t * 0.9) - (1 - e) * 1.5;
        this.thoughtDots.forEach((d, i) => d.scale.setScalar(smoothstep(0.2 + i * 0.25, 0.7 + i * 0.25, e) || 0.001));
      }
    }

    // ---- emotion accents: burst at the upper-left of the head
    {
      const r = pop(R.accents);
      it.accents.visible = r > 0.01;
      if (it.accents.visible) {
        it.accents.position.set(hc.x - 0.55, hc.y + 0.28, 0.92);
        const p = 1 + 0.05 * s.accentPulse;
        this.accentRays.forEach((ray, i) => {
          const rr = clamp(r * 1.15 - i * 0.08, 0, 1.3);
          ray.scale.set(rr * p, rr, 1);
          ray.position.set(0, 0, 0);
        });
      }
    }

    // ---- huff cloud (frustrated): puffs out from the right side of the head
    {
      const r = pop(R.huff);
      it.huff.visible = r > 0.01;
      if (it.huff.visible) {
        const push = s.huffPulse;
        it.huff.position.set(hc.x + 0.92 + push * 0.05, hc.y + 0.46 + push * 0.02, 0.9);
        it.huff.scale.setScalar((0.3 + 0.7 * r) * (1 + 0.12 * push) * 1.4);
      }
    }

    // ---- Zzz (tired): drift upward in a loop
    {
      const r = pop(R.zzz);
      it.zzz.visible = r > 0.01;
      if (it.zzz.visible) {
        it.zzz.position.set(hc.x + 0.78, hc.y + 0.36, 0.9);
        it.zzz.scale.setScalar(0.3 + 0.7 * r);
        this.zs.forEach((z, i) => {
          const ph = (s.zzzPhase + i / 3) % 1;
          const [bx, by] = z.userData.base;
          z.position.set(bx + 0.03 * Math.sin(ph * Math.PI * 2), by + 0.05 * ph, 0);
          const fade = smoothstep(0, 0.15, ph) * (1 - smoothstep(0.85, 1, ph));
          z.scale.setScalar(Math.max(0.001, 0.75 + 0.25 * fade) * (0.7 + 0.3 * fade));
        });
      }
    }

    // ---- yawn puff: next to the mouth while yawning
    {
      const r = pop(R.yawnPuff);
      it.yawnPuff.visible = r > 0.01;
      if (it.yawnPuff.visible) {
        it.yawnPuff.position.set(hc.x - 0.98 - (1 - Math.min(r, 1)) * -0.15, hc.y - 0.2, 0.92);
        it.yawnPuff.scale.setScalar((0.25 + 0.75 * r) * 1.4);
      }
    }
  }

  dispose() {
    for (const g of this.disposables) g.dispose();
  }
}
