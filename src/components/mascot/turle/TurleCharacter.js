import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { gsap } from 'gsap';
import { TurleMaterials } from './TurleMaterials.js';
import { TurleRig, DIMS } from './TurleRig.js';
import { Accessories } from './Accessories.js';
import { MoodController } from './MoodController.js';
import { ListeningLayer, LocomotionLayer } from './ListeningLayer.js';
import { MOOD_DESCRIPTIONS, MOODS, resolveMoodName } from './TurleExpressions.js';
import { PALETTE } from './palette.js';

/** True when a WebGL 2 context can be created in this browser. */
export function isWebGL2Available() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    const ok = !!gl;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return ok;
  } catch {
    return false;
  }
}

// Region the camera always keeps in view (model units), incl. accessories.
const SAFE = { cx: 0.24, cy: 1.27, hw: 1.36, hh: 1.32, margin: 1.03 };

/**
 * One persistent, interactive Turle.
 *
 *   const turle = new TurleCharacter(container);
 *   turle.setMood('sad');        // or 'lonely'
 *   turle.setListening(true);
 *
 * The canvas, scene and rig are created once; moods only retarget springs.
 */
export class TurleCharacter {
  constructor(container, opts = {}) {
    this.container = container;
    this.opts = {
      mood: 'happy',
      seed: 7,
      pixelRatioCap: 2,
      autoStart: true,
      intro: true,
      manualClock: false,
      preserveDrawingBuffer: false,
      labelElement: null,
      ...opts,
    };
    this.labelElement = this.opts.labelElement || container;

    // ---- renderer (WebGL 2, transparent, sRGB, no tone mapping) ----------
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      premultipliedAlpha: true,
      preserveDrawingBuffer: this.opts.preserveDrawingBuffer,
      powerPreference: 'high-performance',
    });
    const r = this.renderer;
    r.setClearColor(0x000000, 0);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NoToneMapping;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.opts.pixelRatioCap));
    this.canvas = r.domElement;
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.className = 'turle-canvas';
    container.appendChild(this.canvas);
    this.labelElement.setAttribute('role', 'img');

    // ---- scene, camera, light -------------------------------------------
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 40);
    this.camera.position.set(SAFE.cx, SAFE.cy, 12);
    this.camera.lookAt(SAFE.cx, SAFE.cy, 0);

    const pmrem = new THREE.PMREMGenerator(r);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.scene.environment = this.envTexture;

    this.hemi = new THREE.HemisphereLight(0xffffff, 0xcfeedd, 0.9);
    this.scene.add(this.hemi);
    this.key = new THREE.DirectionalLight(0xffffff, 1.6);
    this.key.position.set(-1.1, 4.1, 3.8);
    this.key.target.position.set(0.15, 1.1, 0);
    this.scene.add(this.key, this.key.target);

    // ---- character --------------------------------------------------------
    this.materials = new TurleMaterials(PALETTE);
    this.rig = new TurleRig(this.materials);
    this.scene.add(this.rig.root);
    this.accessories = new Accessories(this.materials, this.rig);
    this.controller = new MoodController(this.rig, { seed: this.opts.seed, mood: this.opts.mood });
    this.listening = new ListeningLayer(this.scene, PALETTE);
    this.controller.addLayer(this.listening);
    this.locomotion = new LocomotionLayer();
    this.controller.addLayer(this.locomotion);
    this.controller.onChange((m) => this._announce(m));
    this._announce(this.controller.getMood());

    this._idleTarget = 1;
    this.reducedMotion = false;
    this.frame = 0;
    this._running = false;
    this._last = 0;
    this._keyDir = new THREE.Vector3();

    // first pose
    this.controller.setMood(this.opts.mood, { immediate: true });
    this.step(0);

    // ---- sizing / lifecycle ----------------------------------------------
    this._onResize = () => this.resize();
    this._ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(this._onResize) : null;
    this._ro?.observe(container);
    window.addEventListener('resize', this._onResize);
    this._onVisibility = () => {
      if (document.hidden) this._pauseLoop();
      else if (this._wantRunning) this._resumeLoop();
    };
    document.addEventListener('visibilitychange', this._onVisibility);
    this.resize();

    if (this.opts.intro && !this.opts.manualClock) {
      this.camera.zoom = 0.94;
      this.camera.updateProjectionMatrix();
      this._introTween = gsap.to(this.camera, {
        zoom: 1,
        duration: 0.9,
        ease: 'power2.out',
        onUpdate: () => this.camera.updateProjectionMatrix(),
      });
    }
    if (this.opts.autoStart && !this.opts.manualClock) this.start();
    else this.render();
  }

  // ---------------------------------------------------------------- public API
  /** Change mood (any mood → any mood, interruptible). "lonely" = "sad". */
  setMood(name, opts) {
    return this.controller.setMood(name, opts);
  }

  getMood() {
    return this.controller.getMood();
  }

  onMoodChange(fn) {
    return this.controller.onChange(fn);
  }

  /** Independent listening layer (does not change the mood). */
  setListening(on) {
    this.listening.setActive(!!on);
  }

  /** Optional microphone intensity 0..1 while listening. */
  setListeningLevel(v) {
    this.listening.setLevel(v);
  }

  /** Pause / resume continuous idle motion (moods still transition). */
  setIdlePaused(paused) {
    this._idleTarget = paused ? 0 : 1;
    this.controller.idle.paused = !!paused;
  }

  /**
   * Reduced motion: idle motion off and transitions quickened. (The demo
   * page additionally swaps to a static PNG per mood.)
   */
  setReducedMotion(on) {
    this.reducedMotion = !!on;
    this.controller.timeScale = on ? 3 : 1;
    this._idleTarget = on || this.controller.idle.paused ? 0 : 1;
  }

  /** Reserved for a future four-limb running/loading animation layer. */
  setActivity(mode) {
    this.locomotion.setMode(mode);
  }

  start() {
    this._wantRunning = true;
    this._resumeLoop();
  }

  stop() {
    this._wantRunning = false;
    this._pauseLoop();
  }

  get running() {
    return this._running;
  }

  _resumeLoop() {
    if (this._running || this.opts.manualClock) return;
    this._running = true;
    this._last = performance.now();
    const tick = (now) => {
      if (!this._running) return;
      this._raf = requestAnimationFrame(tick);
      const dt = Math.min(Math.max((now - this._last) / 1000, 0), 1 / 15);
      this._last = now;
      this.step(dt);
      this.render();
    };
    this._raf = requestAnimationFrame(tick);
  }

  _pauseLoop() {
    this._running = false;
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = 0;
  }

  /** Advance the simulation by dt seconds (no rendering). */
  step(dt) {
    const idle = this.controller.idle;
    idle.amount += (this._idleTarget - idle.amount) * (1 - Math.exp(-dt * 4));
    const pose = this.controller.update(dt);
    this.rig.apply(pose);
    this.accessories.update(dt, this.controller.time, pose.accessories);
    this.frame++;
    return pose;
  }

  render() {
    // key-light direction in view space drives the two-tone shading
    this.camera.updateMatrixWorld();
    this._keyDir
      .copy(this.key.position)
      .sub(this.key.target.position)
      .normalize()
      .transformDirection(this.camera.matrixWorldInverse);
    this.materials.shared.uToonKeyDir.value.copy(this._keyDir);
    const target = this.renderer.getRenderTarget();
    const hPx = target ? target.height : this.renderer.domElement.height;
    this.materials.shared.uRimMaxPx.value = Math.max(2.5, hPx * 0.011);
    this.materials.shared.uPxPerUnit.value = (hPx / (this.camera.top - this.camera.bottom)) * this.camera.zoom;
    this.renderer.render(this.scene, this.camera);
  }

  /** Deterministic stepping for tests / frame capture. */
  advance(seconds, fps = 60) {
    const steps = Math.max(1, Math.round(seconds * fps));
    for (let i = 0; i < steps; i++) this.step(seconds / steps);
    this.render();
  }

  resize() {
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this._frameCamera(w / h);
    if (!this._running) this.render();
  }

  _frameCamera(aspect) {
    const c = this.camera;
    let hh = SAFE.hh * SAFE.margin;
    let hw = hh * aspect;
    if (hw < SAFE.hw * SAFE.margin) {
      hw = SAFE.hw * SAFE.margin;
      hh = hw / aspect;
    }
    c.left = -hw;
    c.right = hw;
    c.top = hh;
    c.bottom = -hh;
    c.updateProjectionMatrix();
  }

  _announce(mood) {
    this.labelElement.setAttribute('aria-label', MOOD_DESCRIPTIONS[mood]);
    this.labelElement.dataset.mood = mood;
  }

  // ---------------------------------------------------------------- testing
  /** Snapshot of rig numbers (all must be finite). */
  getState() {
    const snap = this.controller.snapshot();
    const vals = Object.values(snap.springs);
    const p = this.controller.pose;
    return {
      mood: snap.mood,
      settled: snap.settled,
      finite: vals.every(Number.isFinite),
      frame: this.frame,
      time: snap.time,
      head: [p.headTiltX, p.headTiltY, p.headTiltZ],
      hop: p.hop,
      face: { ...p.face },
      hands: {
        right: p.accessories.rightHand.toArray(),
        left: p.accessories.leftHand.toArray(),
      },
      reveal: { ...p.accessories.reveal },
      armPushes: { right: p.arms.right.pushes || 0, left: p.arms.left.pushes || 0 },
      visibleAccessories: Object.entries(this.accessories.items)
        .filter(([, o]) => o.visible)
        .map(([k]) => k),
      listening: this.listening.weight.value,
    };
  }

  /**
   * Render into a small offscreen target and read back alpha: coverage,
   * bounding box, centroid and corner transparency. Used by the
   * no-flash / no-disappear / transparency tests.
   */
  measure(size = 160) {
    const aspect = this.camera.right / this.camera.top;
    const w = size;
    const h = Math.max(1, Math.round(size / aspect));
    if (!this._mrt || this._mrt.width !== w || this._mrt.height !== h) {
      this._mrt?.dispose();
      this._mrt = new THREE.WebGLRenderTarget(w, h, { samples: 0 });
    }
    const r = this.renderer;
    const prev = r.getRenderTarget();
    r.setRenderTarget(this._mrt);
    r.setClearColor(0x000000, 0);
    r.clear();
    this.render();
    const buf = new Uint8Array(w * h * 4);
    r.readRenderTargetPixels(this._mrt, 0, 0, w, h, buf);
    r.setRenderTarget(prev);
    let n = 0;
    let sx = 0;
    let sy = 0;
    let x0 = w;
    let y0 = h;
    let x1 = -1;
    let y1 = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (buf[(y * w + x) * 4 + 3] > 127) {
          n++;
          sx += x;
          sy += y;
          if (x < x0) x0 = x;
          if (y < y0) y0 = y;
          if (x > x1) x1 = x;
          if (y > y1) y1 = y;
        }
      }
    }
    const corner = (x, y) => buf[(y * w + x) * 4 + 3];
    return {
      width: w,
      height: h,
      coverage: n / (w * h),
      centroid: n ? [sx / n / w, sy / n / h] : null,
      bbox: n ? [x0 / w, y0 / h, (x1 + 1) / w, (y1 + 1) / h] : null,
      cornersTransparent: [corner(0, 0), corner(w - 1, 0), corner(0, h - 1), corner(w - 1, h - 1)].every((a) => a === 0),
    };
  }

  /** Distances that tell whether accessories are attached to their sockets. */
  attachmentReport() {
    const a = this.accessories.items;
    const acc = this.controller.pose.accessories;
    const d = (obj, v) => (obj.visible ? obj.position.distanceTo(v) : null);
    return {
      notebookToLeftHand: d(a.notebook, acc.leftHand),
      penToRightHand: d(a.pen, acc.rightHand),
      heartToHands: a.heart.visible ? a.heart.position.distanceTo(acc.rightHand.clone().lerp(acc.leftHand, 0.5)) : null,
    };
  }

  /** How deep each hand bulb sits inside head/belly (negative = outside). */
  penetrationReport() {
    const p = this.controller.pose;
    const out = {};
    const head = p.accessories.headCenter;
    const H = DIMS.head.radii;
    for (const side of ['right', 'left']) {
      const h = p.accessories[`${side}Hand`];
      const qh = Math.hypot((h.x - head.x) / H[0], (h.y - head.y) / H[1], (h.z - head.z) / H[2]);
      // hand-bulb centre against the one-piece shell (key kept as "belly")
      const qb = this.rig.shellQ(h.x, h.y, h.z);
      out[side] = { head: qh, belly: qb };
    }
    return out;
  }

  static get moods() {
    return [...MOODS];
  }

  static resolveMood(name) {
    return resolveMoodName(name);
  }

  // ---------------------------------------------------------------- cleanup
  dispose() {
    this.stop();
    this._introTween?.kill();
    this._ro?.disconnect();
    window.removeEventListener('resize', this._onResize);
    document.removeEventListener('visibilitychange', this._onVisibility);
    this.listening.dispose();
    this.accessories.dispose();
    this.rig.dispose();
    this.materials.dispose();
    this.envTexture.dispose();
    this._mrt?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss?.();
    this.canvas.remove();
  }
}
