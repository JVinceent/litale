import * as THREE from 'three';
import { PALETTE } from './palette.js';

/**
 * Materials for Turle.
 *
 *  - Toon skin/shell/belly: MeshPhysicalMaterial (restrained clearcoat) whose
 *    final colour is reshaped in onBeforeCompile into the illustration's flat
 *    two-tone look: the sampled base colour where the key light hits, the
 *    sampled shade colour (teal on skin, tan on belly, deep coral on shell) on
 *    the lower edges, a thin white rim line on the lit side, plus a small,
 *    restrained amount of the physical clearcoat/specular highlight.
 *  - Outlines: MeshBasicMaterial (exact sampled brown) rendered back-face and
 *    extruded in view space, so the thick rounded outline has a constant
 *    on-screen width regardless of each part's non-uniform scale.
 *  - Flat decals (eyes, mouth, blush, lines): MeshBasicMaterial with the exact
 *    sampled colours.
 *
 * With NoToneMapping + sRGB output, MeshBasicMaterial colours and the toon
 * base/shade colours reproduce the sampled hex values exactly.
 */

const TOON_CACHE_KEY = 'turle-toon-v4';
const OUTLINE_CACHE_KEY = 'turle-outline-v3';

export class TurleMaterials {
  constructor(palette = PALETTE) {
    this.palette = palette;
    this.color = (name) => new THREE.Color(this.palette[name]);
    /** Shared uniforms (updated once per frame by the character). */
    this.shared = {
      uToonKeyDir: { value: new THREE.Vector3(-0.5, 0.62, 0.6).normalize() },
      // rim line width limit in device pixels (set per frame from canvas size)
      uRimMaxPx: { value: 6 },
      // device pixels per world unit (set per frame) for constant-width seams
      uPxPerUnit: { value: 160 },
    };
    this._all = new Set();
    this._flat = new Map();
  }

  track(m) {
    this._all.add(m);
    return m;
  }

  /**
   * Two-tone physical material.
   * @param {object} o
   * @param {string} o.base palette key for lit colour
   * @param {string} o.shade palette key for shaded colour
   * @param {number} [o.threshold] N·L value where lit turns to shade
   * @param {number} [o.softness] half-width of the lit/shade transition
   * @param {[number, number]} [o.rim] N·V band for the white rim line (0 disables)
   * @param {number} [o.rimStrength]
   * @param {number} [o.gloss] how much physical specular/clearcoat is kept
   */
  toon({
    base,
    shade,
    threshold = -0.12,
    softness = 0.02,
    rim = [0.14, 0.26],
    rimStrength = 1,
    rimColor = 'highlight',
    gloss = 0.22,
    clearcoat = 0.35,
    roughness = 0.55,
  }) {
    const m = new THREE.MeshPhysicalMaterial({
      color: this.color(base),
      roughness,
      metalness: 0,
      clearcoat,
      clearcoatRoughness: 0.32,
      envMapIntensity: 0.35,
      specularIntensity: 0.4,
    });
    const uniforms = {
      uShadeColor: { value: this.color(shade) },
      uToonThreshold: { value: threshold },
      uToonSoftness: { value: softness },
      uRimBand: { value: new THREE.Vector2(rim[0], rim[1]) },
      uRimStrength: { value: rim[1] > rim[0] ? rimStrength : 0 },
      uRimColor: { value: this.color(rimColor) },
      uGlossMix: { value: gloss },
    };
    m.userData.toonUniforms = uniforms;
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms, this.shared);
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          /* glsl */ `#include <common>
uniform vec3 uShadeColor;
uniform float uToonThreshold;
uniform float uToonSoftness;
uniform vec2 uRimBand;
uniform float uRimStrength;
uniform vec3 uRimColor;
uniform float uGlossMix;
uniform vec3 uToonKeyDir;
uniform float uRimMaxPx;`,
        )
        .replace(
          '#include <opaque_fragment>',
          /* glsl */ `{
  vec3 tN = normalize( normal );
  float tNdl = dot( tN, uToonKeyDir );
  float tLit = smoothstep( uToonThreshold - uToonSoftness, uToonThreshold + uToonSoftness, tNdl );
  vec3 tToon = mix( uShadeColor, diffuseColor.rgb, tLit );
  vec3 tGloss = totalSpecular;
  #ifdef USE_CLEARCOAT
    tGloss += ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
  #endif
  vec3 tColor = tToon + tGloss * uGlossMix * tLit;
  // thin white rim line just inside the outline, on the key-light side
  float tFacing = saturate( dot( tN, geometryViewDir ) );
  float tSideLen = length( tN.xy );
  vec2 tSide = tSideLen > 1e-4 ? tN.xy / tSideLen : vec2( 0.0 );
  float tKeySide = smoothstep( 0.05, 0.55, dot( tSide, normalize( uToonKeyDir.xy ) ) );
  float tBand = smoothstep( uRimBand.x - 0.015, uRimBand.x + 0.015, tFacing )
              * ( 1.0 - smoothstep( uRimBand.y - 0.015, uRimBand.y + 0.015, tFacing ) );
  // keep it a thin line at the silhouette: a limb seen end-on has a large
  // area of low N·V that must not turn white
  float tPx = tFacing / max( fwidth( tFacing ), 1e-5 );
  tBand *= 1.0 - smoothstep( uRimMaxPx * 0.6, uRimMaxPx, tPx );
  tColor = mix( tColor, uRimColor, saturate( tBand * tKeySide * uRimStrength ) );
  outgoingLight = tColor;
}
#include <opaque_fragment>`,
        );
    };
    m.customProgramCacheKey = () => TOON_CACHE_KEY;
    return this.track(m);
  }

  /**
   * One shell body: carapace + bridge + plastron on a SINGLE surface, the way
   * a turtle shell is built (one fused shell; the plastron is the front face
   * of the same object, joined to the carapace by the bridge). Regions come
   * from the unit-sphere direction `aDir` of each vertex:
   *   e = (d.x / a)^2 + ((d.y - y0) / b)^2 on the front (d.z > 0)
   *   e < 1          plastron  (belly cream / tan shade)
   *   1 <= e < eRim  bridge    (light seam band)
   *   otherwise      carapace  (coral / deep coral shade)
   * Dark seam lines are drawn at e = 1 and e = eRim with a constant on-screen
   * width (fwidth), so the plastron reads as set into the shell, not stuck on.
   */
  shellBody({ a, b, y0, eRim, seamWorld, thresholds = [0.36, -0.15, 0.0] }) {
    const m = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.55,
      metalness: 0,
      clearcoat: 0.35,
      clearcoatRoughness: 0.32,
      envMapIntensity: 0.35,
      specularIntensity: 0.4,
    });
    const c = (k) => this.color(k);
    const uniforms = {
      uPlastron: { value: new THREE.Vector4(a[1], b, y0, eRim[0]) },
      uPlastronARight: { value: a[0] },
      uRimLeft: { value: eRim[1] },
      uColPlastron: { value: c('belly') },
      uShadePlastron: { value: c('bellyShade') },
      uColBridge: { value: c('belly') },
      uShadeBridge: { value: c('bellyShade') },
      uColCarapace: { value: c('shell') },
      uShadeCarapace: { value: c('shellShade') },
      uSeamColor: { value: c('outline') },
      uThresholds: { value: new THREE.Vector3(...thresholds) },
      uSeamWorld: { value: seamWorld },
      uRimColor: { value: c('highlight') },
    };
    m.userData.shellUniforms = uniforms;
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms, this.shared);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 aDir;\nvarying vec3 vDir;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDir = aDir;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          /* glsl */ `#include <common>
varying vec3 vDir;
uniform vec4 uPlastron;
uniform float uRimLeft;
uniform float uPlastronARight;
uniform vec3 uColPlastron, uShadePlastron, uColBridge, uShadeBridge, uColCarapace, uShadeCarapace, uSeamColor, uRimColor;
uniform vec3 uThresholds;
uniform float uSeamWorld;
uniform vec3 uToonKeyDir;
uniform float uRimMaxPx;
uniform float uPxPerUnit;`,
        )
        .replace(
          '#include <opaque_fragment>',
          /* glsl */ `{
  vec3 d = normalize( vDir );
  float pa = mix( uPlastronARight, uPlastron.x, smoothstep( -0.1, 0.1, d.x ) );
  float e = pow( d.x / pa, 2.0 ) + pow( ( d.y - uPlastron.z ) / uPlastron.y, 2.0 );
  // the plastron only exists on the front; behind, it is all carapace
  float front = smoothstep( -0.05, 0.08, d.z );
  e = mix( 9.0, e, front );
  float fe = max( fwidth( e ), 1e-5 );
  // bridge width per side: +x local is Turle's left (narrow), -x its right
  float eRim = mix( uPlastron.w, uRimLeft, smoothstep( -0.1, 0.1, d.x ) );
  float inPl = 1.0 - smoothstep( 1.0 - fe, 1.0 + fe, e );
  float inBr = ( 1.0 - smoothstep( eRim - fe, eRim + fe, e ) ) * ( 1.0 - inPl );
  float inCa = 1.0 - inPl - inBr;
  vec3 base = uColPlastron * inPl + uColBridge * inBr + uColCarapace * inCa;
  vec3 shade = uShadePlastron * inPl + uShadeBridge * inBr + uShadeCarapace * inCa;
  float thr = uThresholds.x * inPl + uThresholds.y * inBr + uThresholds.z * inCa;
  vec3 tN = normalize( normal );
  float tLit = smoothstep( thr - 0.02, thr + 0.02, dot( tN, uToonKeyDir ) );
  vec3 tGloss = totalSpecular;
  #ifdef USE_CLEARCOAT
    tGloss += ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
  #endif
  vec3 col = mix( shade, base, tLit ) + tGloss * 0.2 * tLit;
  // seams at the plastron edge and the bridge/carapace edge
  float halfPx = 0.5 * uSeamWorld * uPxPerUnit;
  float l1 = 1.0 - smoothstep( halfPx - 0.75, halfPx + 0.75, abs( e - 1.0 ) / fe );
  float l2 = 1.0 - smoothstep( halfPx - 0.75, halfPx + 0.75, abs( e - eRim ) / fe );
  // at grazing angles the outline already draws the edge; a seam there
  // would smear into a thick dark band
  float seamFacing = smoothstep( 0.03, 0.1, saturate( dot( tN, geometryViewDir ) ) );
  col = mix( col, uSeamColor, max( l1, l2 ) * front * seamFacing );
  // thin white rim line on the key-light side of the silhouette
  float tFacing = saturate( dot( tN, geometryViewDir ) );
  float tSideLen = length( tN.xy );
  vec2 tSide = tSideLen > 1e-4 ? tN.xy / tSideLen : vec2( 0.0 );
  float tKeySide = smoothstep( 0.05, 0.55, dot( tSide, normalize( uToonKeyDir.xy ) ) );
  float tBand = smoothstep( 0.105, 0.135, tFacing ) * ( 1.0 - smoothstep( 0.225, 0.255, tFacing ) );
  float tPx = tFacing / max( fwidth( tFacing ), 1e-5 );
  tBand *= 1.0 - smoothstep( uRimMaxPx * 0.6, uRimMaxPx, tPx );
  col = mix( col, uRimColor, saturate( tBand * tKeySide * 0.85 ) );
  outgoingLight = col;
}
#include <opaque_fragment>`,
        );
    };
    m.customProgramCacheKey = () => 'turle-shellbody-v9';
    return this.track(m);
  }

  /**
   * Inverted-hull outline. Shares the geometry of the mesh it outlines.
   * The hull is pushed out along the view-space normal (constant screen width
   * with the orthographic camera) and flattened to the part's centre depth so
   * it reliably draws over parts behind it and never over the part itself.
   */
  outline(width = 0.024, center = new THREE.Vector3(), colorKey = 'outline', axisY = false) {
    const m = new THREE.MeshBasicMaterial({ color: this.color(colorKey), side: THREE.BackSide });
    const uniforms = {
      uOutlineWidth: { value: width },
      uOutlineCenter: { value: center.clone() },
      uOutlineDepthBias: { value: 0.004 },
      // elongated parts (arms, thumb, pen) flatten to their local Y axis, not
      // one centre point, so a limb pointing at the camera keeps its own root
      // in front of its outline
      uOutlineAxisY: { value: axisY ? 1 : 0 },
    };
    m.userData.outlineUniforms = uniforms;
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          /* glsl */ `#include <common>
uniform float uOutlineWidth;
uniform vec3 uOutlineCenter;
uniform float uOutlineDepthBias;
uniform float uOutlineAxisY;`,
        )
        .replace(
          '#include <project_vertex>',
          /* glsl */ `vec4 mvPosition = modelViewMatrix * vec4( transformed, 1.0 );
vec3 oN = normalize( normalMatrix * normal );
float oLen = length( oN.xy );
vec2 oDir = oLen > 1e-4 ? oN.xy / oLen : vec2( 0.0 );
mvPosition.xy += oDir * uOutlineWidth;
vec3 oC = mix( uOutlineCenter, vec3( uOutlineCenter.x, transformed.y, uOutlineCenter.z ), uOutlineAxisY );
vec4 oCenter = modelViewMatrix * vec4( oC, 1.0 );
mvPosition.z = max( mvPosition.z, oCenter.z - uOutlineDepthBias );
gl_Position = projectionMatrix * mvPosition;`,
        );
    };
    m.customProgramCacheKey = () => OUTLINE_CACHE_KEY;
    return this.track(m);
  }

  /** Exact-colour unlit material (shared per colour). */
  flat(colorKey, { side = THREE.FrontSide } = {}) {
    const key = `${colorKey}|${side}`;
    if (!this._flat.has(key)) {
      const m = new THREE.MeshBasicMaterial({ color: this.color(colorKey), side });
      this._flat.set(key, this.track(m));
    }
    return this._flat.get(key);
  }

  /** Separate (non-shared) flat material, e.g. when opacity is animated. */
  flatUnique(colorKey, params = {}) {
    return this.track(new THREE.MeshBasicMaterial({ color: this.color(colorKey), ...params }));
  }

  dispose() {
    for (const m of this._all) m.dispose();
    this._all.clear();
    this._flat.clear();
  }
}
