import * as THREE from 'three';
import { Spring, clamp } from './SpringAnimation.js';

/**
 * Listening: an independent, additive behaviour layer.
 *
 * It never changes the selected mood. While active it nudges the gaze toward
 * the speaker, opens the eyes a touch, adds small attentive head motions
 * (scaled by an optional microphone level) and fades in a soft halo behind
 * Turle. All of it is spring-weighted, so switching it on/off is smooth and
 * it can run on top of any of the eight moods.
 *
 *   turle.setMood('curious');
 *   turle.setListening(true);
 *   turle.setListeningLevel(micRms); // 0..1, optional
 */
export class ListeningLayer {
  constructor(scene, palette) {
    this.name = 'listening';
    this.weight = new Spring(0, { frequency: 0.9, damping: 1 });
    this.level = new Spring(0, { frequency: 3.5, damping: 1 });
    this.time = 0;

    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const g = canvas.getContext('2d');
    const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.55)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.material = new THREE.MeshBasicMaterial({
      map: this.texture,
      color: new THREE.Color(palette.skin),
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.geometry = new THREE.PlaneGeometry(1, 1);
    this.glow = new THREE.Mesh(this.geometry, this.material);
    this.glow.name = 'ListeningGlow';
    this.glow.position.set(0.18, 1.32, -3);
    this.glow.scale.setScalar(3.1);
    this.glow.renderOrder = -10;
    this.glow.visible = false;
    scene.add(this.glow);
  }

  setActive(on) {
    this.weight.setTarget(on ? 1 : 0);
  }

  get active() {
    return this.weight.target > 0;
  }

  setLevel(v) {
    this.level.setTarget(clamp(Number(v) || 0, 0, 1));
  }

  /** Additive pose modification (called by MoodController each frame). */
  update(dt, pose, ctx) {
    this.time += dt;
    const w = this.weight.update(dt);
    const lv = this.level.update(dt);
    if (w < 1e-3) {
      this.glow.visible = false;
      return;
    }
    const t = this.time;
    const f = pose.face;
    // gently focus on the speaker (centre), keeping a little of the mood's gaze
    f.gazeX += (0.05 - f.gazeX) * 0.55 * w;
    f.gazeY += (0.08 - f.gazeY) * 0.55 * w;
    f.eyeOpenness += 0.05 * w * (f.eyeOpenness > 0.3 ? 1 : 0);
    // attentive micro-nods, livelier with microphone level
    pose.headTiltX += (0.012 * Math.sin(t * 2.4) + 0.025 * lv * Math.sin(t * 7.0)) * w;
    pose.headTiltZ += 0.035 * w;
    pose.headTiltY += 0.03 * w;
    // halo
    this.glow.visible = true;
    this.material.opacity = w * (0.22 + 0.28 * lv + 0.05 * Math.sin(t * 2.2));
    const s = 3.1 * (1 + 0.025 * Math.sin(t * 2.2) + 0.07 * lv);
    this.glow.scale.set(s, s, 1);
    this.glow.position.y = 1.32 + Math.max(0, pose.hop);
    void ctx;
  }

  dispose() {
    this.glow.removeFromParent();
    this.texture.dispose();
    this.material.dispose();
    this.geometry.dispose();
  }
}

/**
 * Reserved slot for a future four-limb running / loading animation.
 * It shows how a locomotion layer plugs in without touching the mood system:
 * MoodController calls update() after idle motion each frame. Inactive by
 * default and intentionally a no-op until a real gait is authored.
 */
export class LocomotionLayer {
  constructor() {
    this.name = 'locomotion';
    this.weight = new Spring(0, { frequency: 1, damping: 1 });
    this.mode = 'idle';
  }

  setMode(mode) {
    this.mode = mode;
    this.weight.setTarget(mode === 'idle' ? 0 : 1);
  }

  update(dt) {
    this.weight.update(dt);
    // A running/loading gait would read rig.legs / pose.arms here and add
    // phase-driven offsets scaled by this.weight.value.
  }
}
