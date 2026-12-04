import * as THREE from 'three';
import { SurfaceProjector, StripDecal, StrokeDecal } from './DecalGeometry.js';
import { TurleFace } from './TurleFace.js';

/**
 * Turle's procedural model and shared hierarchical rig.
 *
 *  TurleRoot                       (whole-character hop)
 *  ├── BodyGroup                   (lean / roll / twist / height, pivot at hips)
 *  │   ├── Torso                   (breathing + squash; belly/shell keep their pattern)
 *  │   │   ├── Belly  (+ seams)
 *  │   │   ├── BellyRim            (shell edge peeking around the belly)
 *  │   │   ├── BackShell (+ panels)
 *  │   │   └── Tail
 *  │   ├── HeadPivot → HeadGroup   (pitch / yaw / roll, pivot where head meets shell)
 *  │   │   ├── Head
 *  │   │   └── Face  (Eyes, Eyelids, Highlights, Eyebrows, Mouth, Cheeks)
 *  │   ├── RightArmGroup / LeftArmGroup (shoulder pivots; Turle's own right/left)
 *  │   └── AccessoryGroup          (Notebook, Pen, Heart, ThoughtSymbol, EmotionAccents …)
 *  ├── RightLegGroup / LeftLegGroup (planted)
 *
 * Units: 1 unit ≈ 500 px of the 1254 px reference art. Ground is y = 0,
 * x = 0 is the belly centre line, the camera looks down -Z.
 * "Right"/"Left" always mean Turle's own sides (Turle faces the viewer), so
 * the right arm is on screen-left.
 */

export const DIMS = Object.freeze({
  hips: [0.05, 0.3, 0.0],
  head: { center: [0.13, 1.705, 0.05], radii: [0.7, 0.58, 0.6], baseYaw: -0.16, baseRoll: -0.055 },
  neckPivot: [0.07, 1.13, 0.0],
  // One fused shell (carapace + bridge + plastron), turned 3/4 so the
  // plastron faces the viewer and the carapace shows on the right.
  shellBody: {
    center: [0.3, 0.72, -0.05],
    radii: [0.82, 0.64, 0.55],
    yaw: -0.6,
    egg: 0.0,
    // plastron region on the unit sphere: (x/a)^2 + ((y-y0)/b)^2 < 1.
    // The bridge runs to eRim: wide on Turle's right (seen edge-on, so it
    // reaches the silhouette like the art) and narrow on the left (seen
    // face-on, a thin light band before the coral carapace).
    plastron: { a: 0.74, aRight: 0.6, b: 0.78, y0: -0.19, eRimRight: 1.75, eRimLeft: 1.26 },
  },
  // collision / occlusion proxy for the plastron front (keep-out, gloss)
  belly: { center: [0.0, 0.6, 0.08], radii: [0.445, 0.51, 0.3], egg: 0.17 },
  tail: { center: [0.98, 0.2, -0.16], radii: [0.17, 0.08, 0.075], roll: -0.42 },
  feet: {
    // z puts each foot fully in front of the shell (the shell's right side
    // bulges forward to z ≈ 0.52), so the foot keeps its whole outline
    // sized from tools/measure_limbs.py: foot ≈ 0.32 × 0.35 of the head width
    right: { center: [-0.41, 0.262, 0.55], radii: [0.243, 0.27, 0.23], roll: -0.3, egg: 0.14 },
    left: { center: [0.57, 0.258, 0.68], radii: [0.233, 0.262, 0.225], roll: 0.26, egg: 0.14 },
  },
  // mirrored about the plastron: each shoulder sits just under the shell
  // surface at the plastron's outer edge (plastron spans x -0.22..0.40 here)
  shoulders: { right: [-0.36, 0.9, -0.04], left: [0.5, 0.92, 0.46] },
  arm: { length: 0.6, r0: 0.128, r1: 0.168 },
  outline: 0.024,
  seam: 0.017,
});

const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const _z0 = new THREE.Vector3();
const _cp = new THREE.Vector3();
const _cross = new THREE.Vector3();
const _e = new THREE.Euler();
const _tmpDir = new THREE.Vector3();

/** Tapered capsule profile (two circles joined by tangents) for LatheGeometry. */
function taperedCapsule(r0, r1, length, segs = 14) {
  // top circle centre at y = -r0, bottom at y = -(length - r1); axis along -Y
  const c0 = -r0;
  const c1 = -(length - r1);
  const d = c0 - c1;
  const alpha = Math.asin(Math.max(-1, Math.min(1, (r1 - r0) / d)));
  const pts = [];
  // top cap: from pole (angle 90°) down to tangent angle (alpha)
  for (let i = 0; i <= segs; i++) {
    const a = Math.PI / 2 - (i / segs) * (Math.PI / 2 + alpha);
    pts.push(new THREE.Vector2(Math.max(1e-4, r0 * Math.cos(a)), c0 + r0 * Math.sin(a)));
  }
  // bottom cap: from tangent angle down to the bottom pole (-90°)
  for (let i = 0; i <= segs * 1.5; i++) {
    const a = -alpha - (i / (segs * 1.5)) * (Math.PI / 2 - alpha);
    pts.push(new THREE.Vector2(Math.max(1e-4, r1 * Math.cos(a)), c1 + r1 * Math.sin(a)));
  }
  pts[0].x = 1e-4;
  pts[pts.length - 1].x = 1e-4;
  // LatheGeometry expects the profile bottom -> top for outward-facing normals
  return pts.reverse();
}

export class TurleRig {
  /** @param {import('./TurleMaterials.js').TurleMaterials} materials */
  constructor(materials) {
    this.materials = materials;
    this.mat = {
      skinHead: materials.toon({ base: 'skin', shade: 'skinShade', threshold: 0.12, rim: [0.1, 0.2] }),
      skinLimb: materials.toon({ base: 'skin', shade: 'skinShade', threshold: 0.3, rim: [0.2, 0.4] }),
    };
    this.disposables = [];

    this.root = new THREE.Group();
    this.root.name = 'TurleRoot';

    this.bodyGroup = new THREE.Group();
    this.bodyGroup.name = 'BodyGroup';
    this.bodyGroup.position.fromArray(DIMS.hips);
    this.root.add(this.bodyGroup);

    // everything inside the body is authored in model space; offset by -hips
    this.bodySpace = new THREE.Group();
    this.bodySpace.name = 'BodySpace';
    this.bodySpace.position.set(-DIMS.hips[0], -DIMS.hips[1], -DIMS.hips[2]);
    this.bodyGroup.add(this.bodySpace);

    this.torso = new THREE.Group();
    this.torso.name = 'Torso';
    // torso scales around the hips so breathing keeps the belly on the ground
    this.torsoPivot = new THREE.Group();
    this.torsoPivot.position.fromArray(DIMS.hips);
    this.torsoPivot.add(this.torso);
    this.torso.position.set(-DIMS.hips[0], -DIMS.hips[1], -DIMS.hips[2]);
    this.bodySpace.add(this.torsoPivot);

    this._buildTorso();
    this._buildHead();
    this._buildArms();
    this._buildLegs();

    this.accessoryGroup = new THREE.Group();
    this.accessoryGroup.name = 'AccessoryGroup';
    this.bodySpace.add(this.accessoryGroup);

    this._applyLayers();

    // scratch
    this._q = new THREE.Quaternion();
    this._q2 = new THREE.Quaternion();
    this._v = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._down = new THREE.Vector3(0, -1, 0);
  }

  // ---------------------------------------------------------------- helpers
  _ellipsoidMesh(name, material, radii, segW = 48, segH = 32, egg = 0) {
    const geo = new THREE.SphereGeometry(1, segW, segH);
    if (egg) {
      // narrower top, wider bottom; normals from the implicit surface so the
      // sphere seam never shows in the two-tone shading
      const pos = geo.attributes.position;
      const nor = geo.attributes.normal;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const f = 1 - egg * y;
        pos.setXYZ(i, x * f, y, z * f);
        const nx = x / f;
        const ny = y + (egg * (x * x + z * z)) / f;
        const nz = z / f;
        const l = Math.hypot(nx, ny, nz) || 1;
        nor.setXYZ(i, nx / l, ny / l, nz / l);
      }
    }
    this.disposables.push(geo);
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = name;
    mesh.scale.set(radii[0], radii[1], radii[2]);
    this._addOutline(mesh, geo);
    return mesh;
  }

  _addOutline(mesh, geo, width = DIMS.outline) {
    geo.computeBoundingSphere();
    const axisY = geo.type === 'LatheGeometry' || geo.type === 'CapsuleGeometry';
    const om = this.materials.outline(width, geo.boundingSphere.center, 'outline', axisY);
    const o = new THREE.Mesh(geo, om);
    o.name = `${mesh.name}Outline`;
    o.renderOrder = -1;
    mesh.add(o);
    mesh.userData.outline = o;
    return o;
  }

  // ---------------------------------------------------------------- torso
  _buildTorso() {
    const M = (k) => this.materials.flat(k, { side: THREE.DoubleSide });
    const SB = DIMS.shellBody;

    // ONE shell: carapace, bridge and plastron are regions of one surface,
    // so there is a single outline around the whole torso and the belly
    // reads as the front of the shell, not a separate ball.
    const geo = new THREE.SphereGeometry(1, 72, 54);
    const pos = geo.attributes.position;
    const nor = geo.attributes.normal;
    const dir = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      dir[i * 3] = x;
      dir[i * 3 + 1] = y;
      dir[i * 3 + 2] = z;
      const f = 1 - SB.egg * y;
      pos.setXYZ(i, x * f, y, z * f);
      const nx = x / f;
      const ny = y + (SB.egg * (x * x + z * z)) / f;
      const nz = z / f;
      const l = Math.hypot(nx, ny, nz) || 1;
      nor.setXYZ(i, nx / l, ny / l, nz / l);
    }
    geo.setAttribute('aDir', new THREE.BufferAttribute(dir, 3));
    this.disposables.push(geo);
    const P = SB.plastron;
    this.mat.shellBody = this.materials.shellBody({ a: [P.aRight, P.a], b: P.b, y0: P.y0, eRim: [P.eRimRight, P.eRimLeft], seamWorld: DIMS.outline * 0.85 });
    this.shellBody = new THREE.Mesh(geo, this.mat.shellBody);
    this.shellBody.name = 'Shell';
    this.shellBody.scale.fromArray(SB.radii);
    this._addOutline(this.shellBody, geo);
    // frame shared by the mesh and its decals (position + 3/4 yaw)
    this.shellFrame = new THREE.Group();
    this.shellFrame.name = 'ShellFrame';
    this.shellFrame.position.fromArray(SB.center);
    this.shellFrame.rotation.y = SB.yaw;
    this.shellFrame.add(this.shellBody);
    this.torso.add(this.shellFrame);

    const proj = new SurfaceProjector({ radii: new THREE.Vector3(...SB.radii), egg: SB.egg });
    this._buildPlastronSeams(proj, M('outline'));
    this._buildCarapacePanels(M);

    // tail
    const T = DIMS.tail;
    this.tail = this._ellipsoidMesh('Tail', this.mat.skinLimb, T.radii, 28, 18);
    this.tail.position.fromArray(T.center);
    this.tail.rotation.z = T.roll;
    this.torso.add(this.tail);
  }

  /** Unit-sphere coords of a shell-local surface point (undoing the egg). */
  _shellUnit(p) {
    const SB = DIMS.shellBody;
    const sy = p.y / SB.radii[1];
    const f = 1 - SB.egg * sy;
    return [p.x / (SB.radii[0] * f), sy, p.z / (SB.radii[2] * f)];
  }

  /** Plastron region measure (see TurleMaterials.shellBody). */
  _plastronE(d) {
    const P = DIMS.shellBody.plastron;
    if (d[2] <= 0) return 9;
    const t = Math.min(1, Math.max(0, (d[0] + 0.1) / 0.2));
    const a = P.aRight + (P.a - P.aRight) * t * t * (3 - 2 * t); // narrower on Turle's right (seen edge-on)
    return (d[0] / a) ** 2 + ((d[1] - P.y0) / P.b) ** 2;
  }

  /** Bridge outer limit at this point (side dependent). */
  _bridgeLimit(d) {
    const P = DIMS.shellBody.plastron;
    const t = Math.min(1, Math.max(0, (d[0] + 0.1) / 0.2)); // 0 = right side (-x), 1 = left
    return P.eRimRight + (P.eRimLeft - P.eRimRight) * t * t * (3 - 2 * t);
  }

  _buildPlastronSeams(proj, seamMat) {
    const SB = DIMS.shellBody;
    const P = SB.plastron;
    const group = new THREE.Group();
    group.name = 'PlastronSeams';
    // authored in plastron units: u, v in [-1, 1] across the plastron
    const toLocal = (u, v) => [u * (u < 0 ? P.aRight : P.a) * SB.radii[0] * 0.98, (P.y0 + v * P.b) * SB.radii[1]];
    const add = (uv) => {
      const n = uv.length;
      const stroke = new StrokeDecal(n, seamMat, proj, 0.005, 8);
      const flat = new Float32Array(n * 2);
      uv.forEach(([u, v], i) => {
        const [x, y] = toLocal(u, v);
        flat[i * 2] = x;
        flat[i * 2 + 1] = y;
      });
      stroke.set(flat, n, DIMS.seam);
      group.add(stroke.mesh);
      this.disposables.push(stroke.geometry);
    };
    const line = (u0, v0, u1, v1, sag = 0, n = 16) =>
      Array.from({ length: n }, (_, i) => {
        const t = i / (n - 1);
        return [u0 + (u1 - u0) * t, v0 + (v1 - v0) * t - sag * 4 * t * (1 - t)];
      });
    // reference layout: short top seam, long middle seam, lower seam, centre line
    add(line(-0.28, 0.74, 0.42, 0.74, -0.03));
    add(line(-0.8, 0.12, 0.8, 0.14, -0.04, 20));
    add(line(-0.6, -0.42, 0.66, -0.4, -0.04, 18));
    add(
      Array.from({ length: 18 }, (_, i) => {
        const t = i / 17;
        return [-0.06 - 0.13 * Math.sin(t * Math.PI * 0.85) + 0.12 * t * t, 0.74 - t * 1.72];
      }),
    );
    this.shellFrame.add(group);
    this.plastronSeams = group;
  }

  _buildCarapacePanels(M) {
    const SB = DIMS.shellBody;
    const P = SB.plastron;
    // project a hex grid onto the carapace from its visible side (+x local)
    const D = new THREE.Vector3(0.82, 0.14, 0.55).normalize();
    const up = new THREE.Vector3(0, 1, 0);
    const U = new THREE.Vector3().crossVectors(up, D).normalize();
    const V = new THREE.Vector3().crossVectors(D, U).normalize();
    const proj = new SurfaceProjector({ radii: new THREE.Vector3(...SB.radii), egg: SB.egg, U, V, D });
    const group = new THREE.Group();
    group.name = 'CarapacePanels';

    const R = 0.2;
    const w = Math.sqrt(3) * R;
    const cells = [];
    for (let row = -4; row <= 4; row++) {
      for (let col = -4; col <= 4; col++) {
        const cx = col * w + (row & 1 ? w / 2 : 0) + 0.05;
        const cy = row * 1.5 * R + 0.02;
        if (Math.hypot(cx, cy) < 1.1) cells.push([cx, cy]);
      }
    }
    const corner = (cx, cy, k, r = R) => {
      const ang = Math.PI / 2 + (k * Math.PI) / 3;
      return [cx + r * Math.cos(ang), cy + r * Math.sin(ang)];
    };
    // keep only pieces of each edge that lie on the carapace (clear of the
    // bridge band), so panel lines never run over the plastron
    const tmp = new Float32Array(3);
    const onCarapace = (u, v) => {
      proj.project(u, v, 0, tmp, 0);
      const d = this._shellUnit({ x: tmp[0], y: tmp[1], z: tmp[2] });
      return this._plastronE(d) > this._bridgeLimit(d) * 1.12;
    };
    const strokes = (p0, p1, mat, width, lift, inset = 0) => {
      const n = 9;
      let run = [];
      const flush = () => {
        if (run.length >= 2) {
          const flat = new Float32Array(run.flat());
          const st = new StrokeDecal(run.length, mat, proj, lift, 6);
          st.set(flat, run.length, width);
          group.add(st.mesh);
          this.disposables.push(st.geometry);
        }
        run = [];
      };
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const u = p0[0] + (p1[0] - p0[0]) * t;
        const v = p0[1] + (p1[1] - p0[1]) * t;
        if (onCarapace(u, v)) run.push([u, v]);
        else flush();
      }
      flush();
      void inset;
    };
    const seen = new Set();
    const dark = M('outline');
    const light = M('shellSeam');
    for (const [cx, cy] of cells) {
      for (const k of [0, 1, 2]) strokes(corner(cx, cy, k, R - 0.035), corner(cx, cy, k + 1, R - 0.035), light, 0.018, 0.006);
    }
    for (const [cx, cy] of cells) {
      for (let k = 0; k < 6; k++) {
        const p0 = corner(cx, cy, k);
        const p1 = corner(cx, cy, (k + 1) % 6);
        const key = [p0, p1]
          .map((p) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`)
          .sort()
          .join('|');
        if (seen.has(key)) continue;
        seen.add(key);
        strokes(p0, p1, dark, DIMS.seam * 1.05, 0.009);
      }
    }
    const white = M('highlight');
    for (const [u, v, r] of [
      [0.12, 0.48, 0.03],
      [-0.06, 0.42, 0.023],
      [0.22, 0.26, 0.019],
    ]) {
      if (!onCarapace(u, v)) continue;
      const dd = new StripDecal(10, white, proj, 0.011);
      dd.setEllipse(u, v, r, r);
      group.add(dd.mesh);
      this.disposables.push(dd.geometry);
    }
    this.shellFrame.add(group);
    this.carapacePanels = group;
  }

  // ---------------------------------------------------------------- head
  _buildHead() {
    const H = DIMS.head;
    this.headPivot = new THREE.Group();
    this.headPivot.name = 'HeadPivot';
    this.headPivot.position.fromArray(DIMS.neckPivot);
    this.bodySpace.add(this.headPivot);

    this.headGroup = new THREE.Group();
    this.headGroup.name = 'HeadGroup';
    this.headPivot.add(this.headGroup);

    // head centre relative to the neck pivot
    const off = v3(H.center).sub(v3(DIMS.neckPivot));
    this.headCenterOffset = off;
    this.headBase = new THREE.Group();
    this.headBase.name = 'HeadBase';
    this.headBase.position.copy(off);
    this.headBase.rotation.set(0, H.baseYaw, H.baseRoll, 'YXZ');
    this.headGroup.add(this.headBase);

    this.head = this._ellipsoidMesh('Head', this.mat.skinHead, H.radii, 64, 48);
    this.headBase.add(this.head);

    const proj = new SurfaceProjector({ radii: new THREE.Vector3(...H.radii) });
    this.face = new TurleFace(proj, this.materials);
    this.headBase.add(this.face.group);
  }

  // ---------------------------------------------------------------- arms
  _buildArms() {
    const A = DIMS.arm;
    const geo = new THREE.LatheGeometry(taperedCapsule(A.r0, A.r1, A.length, 14), 36);
    this.disposables.push(geo);
    const thumbGeo = new THREE.LatheGeometry(taperedCapsule(0.074, 0.064, 0.21, 8), 24);
    this.disposables.push(thumbGeo);
    const M = (k) => this.materials.flat(k, { side: THREE.DoubleSide });

    this.arms = {};
    for (const side of ['right', 'left']) {
      const pivot = new THREE.Group();
      pivot.name = side === 'right' ? 'RightArmGroup' : 'LeftArmGroup';
      pivot.position.fromArray(DIMS.shoulders[side]);
      this.bodySpace.add(pivot);
      const mesh = new THREE.Mesh(geo, this.mat.skinLimb);
      mesh.name = side === 'right' ? 'RightArm' : 'LeftArm';
      this._addOutline(mesh, geo);
      pivot.add(mesh);

      // hand bulb centre (local)
      const hand = new THREE.Group();
      hand.name = side === 'right' ? 'RightHandSocket' : 'LeftHandSocket';
      hand.position.set(0, -(A.length - A.r1), 0);
      pivot.add(hand);

      // digit (thumb for thumbs-up / pointing finger for thinking)
      const digit = new THREE.Group();
      digit.name = 'Digit';
      this.bodySpace.add(digit); // oriented in body space each frame
      const thumb = new THREE.Mesh(thumbGeo, this.mat.skinLimb);
      thumb.name = side === 'right' ? 'RightThumb' : 'LeftThumb';
      this._addOutline(thumb, thumbGeo);
      // thumb grows out of the bulb: base inside the bulb, extending along -Y
      thumb.position.set(0, 0.0, 0);
      digit.add(thumb);
      digit.visible = false;

      // rounded fist: a slightly larger ball over the mitten end, grown in
      // for thumbs-up and clenched hands so the fist reads as a fist
      const fistBall = this._ellipsoidMesh(side === 'right' ? 'RightFist' : 'LeftFist', this.mat.skinLimb, [A.r1 * 1.12, A.r1 * 1.05, A.r1 * 1.05], 28, 20);
      fistBall.visible = false;
      hand.add(fistBall);

      // fist detail lines on the bulb (curled fingers / thumbs-up knuckles)
      // lines sit on the fist ball (shown whenever these lines are)
      const bulbProj = new SurfaceProjector({ radii: new THREE.Vector3(A.r1 * 1.12, A.r1 * 1.05, A.r1 * 1.05) });
      const lines = new THREE.Group();
      lines.name = 'FingerLines';
      const knuckles = [];
      for (let i = 0; i < 3; i++) {
        const s = new StrokeDecal(6, M('outline'), bulbProj, 0.003, 6);
        knuckles.push(s);
        lines.add(s.mesh);
        this.disposables.push(s.geometry);
      }
      const curl = new StrokeDecal(10, M('outline'), bulbProj, 0.003, 6);
      lines.add(curl.mesh);
      this.disposables.push(curl.geometry);
      // camera-facing: positioned on the fist each frame (see _applyArm)
      this.bodySpace.add(lines);

      // camera-facing gloss dots on the hand
      const gloss = this._glossDots([0.024, 0.014]);
      this.bodySpace.add(gloss);

      this.arms[side] = {
        side,
        pivot,
        mesh,
        hand,
        digit,
        thumb,
        fistBall,
        lines,
        knuckles,
        curl,
        gloss,
        shoulder: v3(DIMS.shoulders[side]),
        sign: side === 'right' ? -1 : 1, // screen direction of this side
        _lastKnuckle: -1,
        _lastCurl: -1,
      };
    }
  }

  /** Small white discs that always sit on the lit (upper-left) side. */
  _glossDots(radii) {
    const g = new THREE.Group();
    g.name = 'Gloss';
    const white = this.materials.flat('highlight');
    for (const r of radii) {
      const geo = new THREE.CircleGeometry(r, 16);
      this.disposables.push(geo);
      const m = new THREE.Mesh(geo, white);
      g.add(m);
    }
    return g;
  }

  // ---------------------------------------------------------------- legs
  _buildLegs() {
    this.legs = {};
    for (const side of ['right', 'left']) {
      const F = DIMS.feet[side];
      const group = new THREE.Group();
      group.name = side === 'right' ? 'RightLegGroup' : 'LeftLegGroup';
      group.position.fromArray(F.center);
      group.rotation.z = F.roll;
      this.root.add(group);
      const foot = this._ellipsoidMesh(side === 'right' ? 'RightFoot' : 'LeftFoot', this.mat.skinLimb, F.radii, 40, 28, F.egg);
      group.add(foot);
      // fixed gloss dots on the upper-left of each foot
      const proj = new SurfaceProjector({ radii: new THREE.Vector3(...F.radii), egg: F.egg });
      const white = this.materials.flat('highlight', { side: THREE.DoubleSide });
      for (const [u, v, r] of [
        [-0.085, 0.13, 0.03],
        [-0.025, 0.165, 0.019],
        [-0.15, 0.04, 0.014],
      ]) {
        const d = new StripDecal(10, white, proj, 0.004);
        d.setEllipse(u, v, r, r * 0.9);
        group.add(d.mesh);
        this.disposables.push(d.geometry);
      }
      this.legs[side] = { group, foot };
    }
  }

  // ---------------------------------------------------------------- pose
  /**
   * Apply a fully resolved pose (see MoodController.resolvePose).
   * @param {object} p
   */
  apply(p) {
    // whole character hop
    this.root.position.y = Math.max(0, p.hop);

    // body
    const bg = this.bodyGroup;
    bg.position.set(DIMS.hips[0], DIMS.hips[1] + p.bodyHeight, DIMS.hips[2]);
    bg.rotation.set(p.bodyLean, p.bodyTwist, p.bodyRoll, 'YXZ');

    // torso breathing / squash (volume-ish preserving)
    const sy = 1 + p.bodySquash + p.breath * 0.012;
    const sxz = 1 - p.bodySquash * 0.45 + p.breath * 0.018;
    this.torsoPivot.scale.set(sxz, sy, sxz);
    this._torsoScaleY = sy;

    // head rides on top of the torso
    const np = DIMS.neckPivot;
    const hy = DIMS.hips[1] + (np[1] - DIMS.hips[1]) * sy;
    this.headPivot.position.set(np[0], hy + p.headLift, np[2] + p.headForward);
    this.headPivot.rotation.set(p.headTiltX, p.headTiltY, p.headTiltZ, 'YXZ');

    // face
    this.face.update(p.face);

    // arms
    for (const side of ['right', 'left']) this._applyArm(this.arms[side], p.arms[side], sy);
  }

  _applyArm(arm, a, torsoSY) {
    const base = arm.shoulder;
    // shoulders follow the torso squash
    const sh = this._v.set(base.x, DIMS.hips[1] + (base.y - DIMS.hips[1]) * torsoSY + a.shrug, base.z);
    arm.pivot.position.copy(sh);
    // direction towards (collision-corrected) hand target
    const dir = this._v2.copy(a.target).sub(sh);
    if (dir.lengthSq() < 1e-8) dir.set(0, -1, 0);
    dir.normalize();
    const q = this._q.setFromUnitVectors(this._down, dir);
    // auto-twist so the arm's local +Z (fist details) faces the camera
    const z0 = _z0.set(0, 0, 1).applyQuaternion(q);
    const cp = _cp.set(0, 0, 1).addScaledVector(dir, -dir.z);
    let twist = 0;
    if (cp.lengthSq() > 1e-6) {
      cp.normalize();
      _cross.crossVectors(z0, cp);
      twist = Math.atan2(_cross.dot(dir), z0.dot(cp));
    }
    this._q2.setFromAxisAngle(dir, twist + a.twist);
    arm.pivot.quaternion.copy(this._q2.multiply(q));

    // hand bulb centre in body space (analytic, no matrix update needed)
    arm.bulb = arm.bulb || new THREE.Vector3();
    arm.bulb.copy(sh).addScaledVector(dir, DIMS.arm.length - DIMS.arm.r1);
    arm.dir = arm.dir || new THREE.Vector3();
    arm.dir.copy(dir);

    // digit: thumbs-up / pointing finger
    const ext = Math.max(0, a.thumb, a.finger);
    const ball = Math.max(0, Math.min(1, Math.max(a.thumb, a.fist)));
    arm.fistBall.visible = ball > 0.02;
    if (arm.fistBall.visible) arm.fistBall.scale.set(DIMS.arm.r1 * 1.12 * ball, DIMS.arm.r1 * 1.05 * ball, DIMS.arm.r1 * 1.05 * ball);
    arm.digit.visible = ext > 0.02;
    if (arm.digit.visible) {
      // thumb: straight up out of the top of the fist, leaning a little
      // toward the face (thumbAngle); finger: from the fist toward the chin
      const thumbish = a.thumb >= a.finger;
      const s = -arm.sign; // +1 = toward the face for this hand
      const want = thumbish ? _tmpDir.set(s * a.thumbAngle * 0.35, 1, 0.12) : _tmpDir.set(s * 0.95, 0.55, 0.35);
      want.normalize();
      arm.digit.quaternion.setFromUnitVectors(this._down, want);
      arm.digit.position.copy(arm.bulb).addScaledVector(want, DIMS.arm.r1 * (thumbish ? 0.45 : 0.55));
      const len = thumbish ? 1.05 : 0.55;
      arm.digit.scale.set(Math.min(1, ext * 1.4), Math.max(0.001, ext * len), Math.min(1, ext * 1.4));
    }

    // finger detail lines
    arm.lines.position.copy(arm.bulb);
    this._updateHandLines(arm, a);

    // gloss dots: upper-left of the hand bulb, facing the camera
    const r1 = DIMS.arm.r1;
    const [d0, d1] = arm.gloss.children;
    const b = arm.bulb;
    d0.position.set(b.x - r1 * 0.42, b.y + r1 * 0.5, b.z + r1 * 0.8);
    d1.position.set(b.x - r1 * 0.12, b.y + r1 * 0.66, b.z + r1 * 0.78);
    // these dots are camera-facing discs, so hide them when the hand is
    // tucked behind the torso (the egg-shaped shell rim)
    arm.gloss.visible = b.z + r1 * 0.8 > this._torsoFrontZ(b.x - r1 * 0.3, b.y + r1 * 0.55) + 0.02;
  }

  _updateHandLines(arm, a) {
    const r1 = DIMS.arm.r1;
    const knuck = Math.max(0, Math.min(1, a.thumb));
    const curl = Math.max(0, Math.min(1, a.fist));
    const qk = Math.round(knuck * 40) / 40;
    const qc = Math.round(curl * 40) / 40;
    if (qk !== arm._lastKnuckle) {
      arm._lastKnuckle = qk;
      const s = arm.sign;
      arm.knuckles.forEach((stroke, i) => {
        const y = r1 * (0.2 - i * 0.28);
        const len = r1 * 0.55 * qk;
        const pts = new Float32Array(12);
        for (let k = 0; k < 6; k++) {
          const t = k / 5;
          pts[k * 2] = -s * (r1 * 0.15 + len * t);
          pts[k * 2 + 1] = y - 0.012 * Math.sin(t * Math.PI) + 0.01 * t;
        }
        stroke.set(pts, 6, 0.016 * Math.min(1, qk * 2));
        stroke.visible = qk > 0.05;
      });
    }
    if (qc !== arm._lastCurl) {
      arm._lastCurl = qc;
      const s = arm.sign;
      const pts = new Float32Array(20);
      for (let k = 0; k < 10; k++) {
        const t = k / 9;
        const ang = Math.PI * (0.15 + 1.25 * t);
        const rr = r1 * 0.42 * qc;
        pts[k * 2] = -s * (r1 * 0.12 + rr * Math.cos(ang));
        pts[k * 2 + 1] = r1 * 0.22 + rr * Math.sin(ang) * 0.9;
      }
      arm.curl.set(pts, 10, 0.022 * Math.min(1, qc * 2));
      arm.curl.visible = qc > 0.05;
    }
  }

  /**
   * Normalised radius of a body-space point w.r.t. the shell (q < 1 inside),
   * with the shell grown by `margin` units. Used for arm keep-out and tests.
   */
  shellQ(x, y, z, margin = 0) {
    const SB = DIMS.shellBody;
    const c = Math.cos(-SB.yaw);
    const sn = Math.sin(-SB.yaw);
    const px = x - SB.center[0];
    const pz = z - SB.center[2];
    const lx = px * c + pz * sn;
    const lz = -px * sn + pz * c;
    const ly = y - SB.center[1];
    const sy = ly / (SB.radii[1] + margin);
    const f = 1 - SB.egg * Math.max(-1, Math.min(1, sy));
    return Math.hypot(lx / ((SB.radii[0] + margin) * f), sy, lz / ((SB.radii[2] + margin) * f));
  }

  /** Front z of the shell at body-space (x, y); -Infinity if the ray misses. */
  _torsoFrontZ(x, y) {
    const SB = DIMS.shellBody;
    const c = Math.cos(-SB.yaw);
    const sn = Math.sin(-SB.yaw);
    for (let z = 1.2; z > -0.8; z -= 0.02) {
      const px = x - SB.center[0];
      const pz = z - SB.center[2];
      const lx = px * c + pz * sn;
      const lz = -px * sn + pz * c;
      const d = this._shellUnit({ x: lx, y: y - SB.center[1], z: lz });
      if (d[0] * d[0] + d[1] * d[1] + d[2] * d[2] < 1) return z;
    }
    return -Infinity;
  }

  /**
   * Illustration layering. The art stacks parts like paper cut-outs:
   * shell (+ feet, tail) → head → arms/hands/props. Depth alone cannot
   * express that here: the 3/4-turned shell's top bulges in front of the
   * head's centre, which hid the head's bottom outline. So the head is drawn
   * as a layer (no depth test) on top of the shell, and arms, hands and
   * accessories are drawn after them with normal depth testing, so a hand
   * can still go behind or in front of the head.
   */
  _applyLayers() {
    // Paper cut-out order: shell → head → arms/props. There is no neck: the
    // head sits directly on the shell. It is painted as a layer: no depth
    // test AND no depth write,
    // so they never disturb the shell's depth. Arms then still depth-test
    // against the shell (their roots stay hidden inside it) and are drawn
    // over the head, which is how the art draws hands on cheeks/chin/mouth.
    const layerMats = new Map();
    const setLayer = (root, order, { layer = false } = {}) => {
      root.traverse((o) => {
        if (!o.isMesh) return;
        o.renderOrder = order;
        if (layer) {
          // never touch a shared material: layered parts get their own copy
          const one = (m) => {
            if (!layerMats.has(m)) {
              const c = this.materials.track(m.clone());
              c.onBeforeCompile = m.onBeforeCompile;
              c.customProgramCacheKey = m.customProgramCacheKey;
              c.userData = m.userData;
              c.depthTest = false;
              c.depthWrite = false;
              layerMats.set(m, c);
            }
            return layerMats.get(m);
          };
          o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
        }
      });
    };
    setLayer(this.head, 6, { layer: true });
    this.head.userData.outline.renderOrder = 5;
    setLayer(this.face.group, 6.5, { layer: true });
    // face decals were designed to stack by lift (fills < tongue < ink
    // lines < highlights < lids); keep that order now that depth is off
    this.face.group.traverse((o) => {
      if (o.isMesh) o.renderOrder = 6.5 + (o.userData.lift || 0) * 10;
    });
    for (const arm of Object.values(this.arms)) {
      for (const node of [arm.pivot, arm.digit, arm.lines, arm.gloss]) setLayer(node, 7);
    }
    setLayer(this.accessoryGroup, 7);
  }

  /** Hand bulb centre in body space (valid after apply()). */
  handPosition(side, out = new THREE.Vector3()) {
    const arm = this.arms[side];
    return out.copy(arm.bulb || arm.shoulder);
  }

  /** Head ellipsoid centre in body space for a given pose (pre-apply). */
  headCenterFor(p, out = new THREE.Vector3()) {
    const np = DIMS.neckPivot;
    const sy = 1 + p.bodySquash + p.breath * 0.012;
    _e.set(p.headTiltX, p.headTiltY, p.headTiltZ, 'YXZ');
    out.copy(this.headCenterOffset).applyEuler(_e);
    out.x += np[0];
    out.y += DIMS.hips[1] + (np[1] - DIMS.hips[1]) * sy + p.headLift;
    out.z += np[2] + p.headForward;
    return out;
  }

  /** Shoulder position in body space for a given pose (pre-apply). */
  shoulderFor(side, p, out = new THREE.Vector3()) {
    const base = this.arms[side].shoulder;
    const sy = 1 + p.bodySquash + p.breath * 0.012;
    return out.set(base.x, DIMS.hips[1] + (base.y - DIMS.hips[1]) * sy + p.arms[side].shrug, base.z);
  }

  dispose() {
    for (const g of this.disposables) g.dispose();
    this.face.dispose();
  }
}
