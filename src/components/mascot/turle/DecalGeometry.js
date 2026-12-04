import * as THREE from 'three';

/**
 * Decal meshes that live on Turle's curved surfaces.
 *
 * Expressive details (eyes, lids, brows, mouth, blush, belly seams, shell
 * panels) are authored as 2D shapes in a "face plane" and projected onto the
 * underlying ellipsoid. Every decal has a FIXED vertex count; animation only
 * rewrites the position buffer in place, so no geometry is ever recreated
 * while Turle animates.
 */

const _p = new THREE.Vector3();
const _n = new THREE.Vector3();

/**
 * Projects 2D decal coordinates onto an ellipsoid surface.
 * A decal point (u, v) is placed at origin + u*U + v*V and shot along -D onto
 * the ellipsoid (center c, radii r). The hit is lifted along the surface normal.
 */
export class SurfaceProjector {
  constructor({
    center = new THREE.Vector3(),
    radii = new THREE.Vector3(1, 1, 1),
    origin = new THREE.Vector3(),
    U = new THREE.Vector3(1, 0, 0),
    V = new THREE.Vector3(0, 1, 0),
    D = new THREE.Vector3(0, 0, 1),
    egg = 0,
  } = {}) {
    // egg > 0: the surface is narrower at the top and wider at the bottom
    // (x and z scaled by 1 - egg * y/ry), exactly like TurleRig's egg meshes
    this.egg = egg;
    this.center = center.clone();
    this.radii = radii.clone();
    this.origin = origin.clone();
    this.U = U.clone().normalize();
    this.V = V.clone().normalize();
    this.D = D.clone().normalize();
  }

  /** Writes xyz of projected point into arr at index i*3. */
  project(u, v, lift, arr, i) {
    const { center: c, radii: r, origin: o, U, V, D } = this;
    // ray origin far along +D, direction -D
    const px = o.x + u * U.x + v * V.x + D.x * 10 - c.x;
    const py = o.y + u * U.y + v * V.y + D.y * 10 - c.y;
    const pz = o.z + u * U.z + v * V.z + D.z * 10 - c.z;
    // unit-sphere space
    const ox = px / r.x;
    const oy = py / r.y;
    const oz = pz / r.z;
    const dx = -D.x / r.x;
    const dy = -D.y / r.y;
    const dz = -D.z / r.z;
    const a = dx * dx + dy * dy + dz * dz;
    const b = 2 * (ox * dx + oy * dy + oz * dz);
    const cc = ox * ox + oy * oy + oz * oz - 1;
    const disc = b * b - 4 * a * cc;
    let sx;
    let sy;
    let sz;
    if (disc >= 0) {
      const t = (-b - Math.sqrt(disc)) / (2 * a);
      sx = ox + dx * t;
      sy = oy + dy * t;
      sz = oz + dz * t;
    } else {
      // outside the silhouette: clamp to the closest rim point
      const t = -b / (2 * a);
      sx = ox + dx * t;
      sy = oy + dy * t;
      sz = oz + dz * t;
      const len = Math.hypot(sx, sy, sz) || 1;
      sx /= len;
      sy /= len;
      sz /= len;
    }
    // back to ellipsoid space
    const f = 1 - this.egg * sy;
    _p.set(sx * f * r.x + c.x, sy * r.y + c.y, sz * f * r.z + c.z);
    _n.set(sx / f / r.x, (sy + (this.egg * (sx * sx + sz * sz)) / f) / r.y, sz / f / r.z).normalize();
    arr[i * 3] = _p.x + _n.x * lift;
    arr[i * 3 + 1] = _p.y + _n.y * lift;
    arr[i * 3 + 2] = _p.z + _n.z * lift;
  }
}

/** Flat projector: (u, v) -> (u, v, lift). Used for 2D-style accessories. */
export class PlaneProjector {
  project(u, v, lift, arr, i) {
    arr[i * 3] = u;
    arr[i * 3 + 1] = v;
    arr[i * 3 + 2] = lift;
  }
}

class DecalBase {
  constructor(vertexCount, indices, material, projector, lift) {
    this.vertexCount = vertexCount;
    this.positions = new Float32Array(vertexCount * 3);
    this.geometry = new THREE.BufferGeometry();
    this.attr = new THREE.BufferAttribute(this.positions, 3);
    this.attr.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', this.attr);
    this.geometry.setIndex(indices);
    // generous fixed bounds; decals never leave their parent's neighbourhood
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4);
    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.userData.lift = lift; // stacking order when drawn as a layer
    this.projector = projector;
    this.lift = lift;
  }

  commit() {
    this.attr.needsUpdate = true;
  }

  set visible(v) {
    this.mesh.visible = v;
  }

  get visible() {
    return this.mesh.visible;
  }

  dispose() {
    this.geometry.dispose();
  }
}

/**
 * Filled region between a top and a bottom curve sampled at the same x
 * positions: x[i], top[i], bottom[i]. Columns where top < bottom collapse.
 * Each column is subdivided into `rows` so the projected surface stays
 * curved (a single tall triangle would cut a chord under the surface).
 */
export class StripDecal extends DecalBase {
  constructor(columns, material, projector, lift = 0.004, rows = 6) {
    const per = rows + 1;
    const idx = [];
    for (let i = 0; i < columns - 1; i++) {
      for (let r = 0; r < rows; r++) {
        const a = i * per + r; // bottom-ish of this band in column i
        const b = a + 1; // above it
        const c = a + per; // same row in column i+1
        const d = c + 1;
        idx.push(b, a, d, a, c, d);
      }
    }
    super(columns * per, idx, material, projector, lift);
    this.columns = columns;
    this.rows = rows;
    this.xs = new Float32Array(columns);
    this.tops = new Float32Array(columns);
    this.bottoms = new Float32Array(columns);
  }

  /** Call after filling xs/tops/bottoms. */
  update() {
    const { columns, rows, xs, tops, bottoms, projector, lift, positions } = this;
    const per = rows + 1;
    for (let i = 0; i < columns; i++) {
      let t = tops[i];
      let b = bottoms[i];
      if (t < b) {
        const m = (t + b) * 0.5;
        t = m;
        b = m;
      }
      for (let r = 0; r <= rows; r++) {
        projector.project(xs[i], b + ((t - b) * r) / rows, lift, positions, i * per + r);
      }
    }
    this.commit();
  }

  /**
   * Generic column writer for shapes that are not axis aligned: give the
   * top and bottom points (already transformed) of column i.
   */
  setColumn(i, tx, ty, bx, by) {
    const { rows, projector, lift, positions } = this;
    const per = rows + 1;
    for (let r = 0; r <= rows; r++) {
      const k = r / rows;
      projector.project(bx + (tx - bx) * k, by + (ty - by) * k, lift, positions, i * per + r);
    }
  }

  /** Convenience: an axis-aligned ellipse (optionally rotated) as a strip. */
  setEllipse(cx, cy, rx, ry, rotation = 0, clipTop = Infinity, clipBottom = -Infinity) {
    const n = this.columns;
    if (rotation === 0) {
      for (let i = 0; i < n; i++) {
        const s = -Math.cos((i / (n - 1)) * Math.PI); // cosine spacing -> round ends
        const x = cx + s * rx;
        const h = ry * Math.sqrt(Math.max(0, 1 - s * s));
        this.xs[i] = x;
        this.tops[i] = Math.min(cy + h, clipTop);
        this.bottoms[i] = Math.max(cy - h, clipBottom);
      }
      this.update();
      return;
    }
    const c = Math.cos(rotation);
    const sn = Math.sin(rotation);
    for (let i = 0; i < n; i++) {
      const s = -Math.cos((i / (n - 1)) * Math.PI);
      const lx = s * rx;
      const h = ry * Math.sqrt(Math.max(0, 1 - s * s));
      this.setColumn(i, cx + lx * c - h * sn, cy + lx * sn + h * c, cx + lx * c + h * sn, cy + lx * sn - h * c);
    }
    this.commit();
  }
}

/**
 * A round-capped, round-joined stroke (a chain of capsules), like an ink line.
 * set(points, count, width) where points is a flat [x0,y0,x1,y1,...] array.
 */
export class StrokeDecal extends DecalBase {
  constructor(maxPoints, material, projector, lift = 0.006, capSegments = 10) {
    const discVerts = 1 + capSegments;
    const idx = [];
    for (let i = 0; i < maxPoints; i++) {
      const base = i * discVerts;
      for (let k = 0; k < capSegments; k++) {
        idx.push(base, base + 1 + k, base + 1 + ((k + 1) % capSegments));
      }
    }
    const quadBase = maxPoints * discVerts;
    for (let i = 0; i < maxPoints - 1; i++) {
      const q = quadBase + i * 4;
      idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
    }
    super(maxPoints * discVerts + (maxPoints - 1) * 4, idx, material, projector, lift);
    this.maxPoints = maxPoints;
    this.capSegments = capSegments;
    this.discVerts = discVerts;
    this.cos = new Float32Array(capSegments);
    this.sin = new Float32Array(capSegments);
    for (let k = 0; k < capSegments; k++) {
      this.cos[k] = Math.cos((k / capSegments) * Math.PI * 2);
      this.sin[k] = Math.sin((k / capSegments) * Math.PI * 2);
    }
    this.points = new Float32Array(maxPoints * 2);
  }

  /**
   * @param {ArrayLike<number>} pts flat xy pairs
   * @param {number} count number of points used (<= maxPoints)
   * @param {number|ArrayLike<number>} width stroke width (scalar or per point)
   */
  set(pts, count, width) {
    const { maxPoints, capSegments, discVerts, positions, projector, lift } = this;
    count = Math.max(1, Math.min(count, maxPoints));
    const wAt = typeof width === 'number' ? () => width : (i) => width[Math.min(i, count - 1)];
    for (let i = 0; i < maxPoints; i++) {
      const j = Math.min(i, count - 1);
      const x = pts[j * 2];
      const y = pts[j * 2 + 1];
      const r = i < count ? wAt(j) * 0.5 : 0;
      const base = i * discVerts;
      projector.project(x, y, lift, positions, base);
      for (let k = 0; k < capSegments; k++) {
        projector.project(x + this.cos[k] * r, y + this.sin[k] * r, lift, positions, base + 1 + k);
      }
    }
    const quadBase = maxPoints * discVerts;
    for (let i = 0; i < maxPoints - 1; i++) {
      const q = quadBase + i * 4;
      const j0 = Math.min(i, count - 1);
      const j1 = Math.min(i + 1, count - 1);
      const x0 = pts[j0 * 2];
      const y0 = pts[j0 * 2 + 1];
      const x1 = pts[j1 * 2];
      const y1 = pts[j1 * 2 + 1];
      let dx = x1 - x0;
      let dy = y1 - y0;
      const len = Math.hypot(dx, dy);
      let r0 = 0;
      let r1 = 0;
      if (len > 1e-7 && i + 1 < count) {
        dx /= len;
        dy /= len;
        r0 = wAt(j0) * 0.5;
        r1 = wAt(j1) * 0.5;
      } else {
        dx = 1;
        dy = 0;
      }
      const nx = -dy;
      const ny = dx;
      projector.project(x0 + nx * r0, y0 + ny * r0, lift, positions, q);
      projector.project(x0 - nx * r0, y0 - ny * r0, lift, positions, q + 1);
      projector.project(x1 + nx * r1, y1 + ny * r1, lift, positions, q + 2);
      projector.project(x1 - nx * r1, y1 - ny * r1, lift, positions, q + 3);
    }
    this.commit();
  }
}

/** Star-shaped polygon filled as a fan from its first point (the centre). */
export class FanDecal extends DecalBase {
  constructor(rimPoints, material, projector, lift = 0.008) {
    const idx = [];
    for (let k = 0; k < rimPoints; k++) idx.push(0, 1 + k, 1 + ((k + 1) % rimPoints));
    super(rimPoints + 1, idx, material, projector, lift);
    this.rimPoints = rimPoints;
  }

  /** pts: flat xy of rim points (rimPoints of them), centre cx, cy. */
  set(cx, cy, pts) {
    const { positions, projector, lift } = this;
    projector.project(cx, cy, lift, positions, 0);
    for (let k = 0; k < this.rimPoints; k++) projector.project(pts[k * 2], pts[k * 2 + 1], lift, positions, 1 + k);
    this.commit();
  }

  /** Four-point sparkle star. */
  setSparkle(cx, cy, size, rotation = 0) {
    const n = this.rimPoints;
    const pts = this._tmp || (this._tmp = new Float32Array(n * 2));
    for (let k = 0; k < n; k++) {
      const a = rotation + (k / n) * Math.PI * 2;
      // 4 sharp points with concave sides: superellipse |x|^p + |y|^p = 1, p < 1
      const ca = Math.cos(a - rotation);
      const sa = Math.sin(a - rotation);
      const p = 0.55;
      const m = Math.pow(Math.abs(ca), p) + Math.pow(Math.abs(sa), p);
      const r = size / Math.pow(m, 1 / p);
      pts[k * 2] = cx + Math.cos(a) * r;
      pts[k * 2 + 1] = cy + Math.sin(a) * r;
    }
    this.set(cx, cy, pts);
  }
}
