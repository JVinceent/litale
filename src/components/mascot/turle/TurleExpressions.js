import { DEFAULT_FACE } from './TurleFace.js';

/**
 * The eight emotional states, expressed purely as TARGET PARAMETERS for the
 * one shared rig. Nothing in here creates geometry; a mood is just a set of
 * numbers the springs move toward, plus a few enter "reactions" (velocity
 * kicks) that give each mood its own way of arriving.
 *
 * Coordinates: hand targets are hand-bulb centres in Turle's body space
 * (units ≈ 500 px of the reference art; x right on screen, y up, z toward the
 * viewer). Right/left are Turle's own sides (right hand = screen-left).
 */

export const MOODS = ['happy', 'curious', 'amazed', 'sad', 'confident', 'thinking', 'frustrated', 'tired'];
export const MOOD_ALIASES = { lonely: 'sad', comforting: 'sad', thinking_hard: 'thinking', 'thinking-hard': 'thinking', default: 'happy' };

export const MOOD_LABELS = {
  happy: 'Happy',
  curious: 'Curious',
  amazed: 'Amazed',
  sad: 'Lonely',
  confident: 'Confident',
  thinking: 'Thinking Hard',
  frustrated: 'Frustrated',
  tired: 'Tired',
};

/** Mood-specific accessible descriptions (used for role="img" aria-label). */
export const MOOD_DESCRIPTIONS = {
  happy: 'Turle the turtle is happy, smiling brightly and breathing gently.',
  curious: 'Turle the turtle is curious, listening closely and writing in a little notebook.',
  amazed: 'Turle the turtle is amazed, with wide sparkling eyes, an open mouth and hands on its cheeks.',
  sad: 'Turle the turtle looks gently concerned and comforting, holding a pink heart.',
  confident: 'Turle the turtle is confident, smiling and giving an encouraging thumbs-up.',
  thinking: 'Turle the turtle is thinking hard, with a hand on its chin and a little thought swirl.',
  frustrated: 'Turle the turtle is a little frustrated, pouting with small clenched hands.',
  tired: 'Turle the turtle is tired, with sleepy half-closed eyes, a yawn and a few floating Zzz.',
};

export const ACCESSORY_KEYS = ['notebook', 'pen', 'heart', 'thought', 'accents', 'huff', 'zzz', 'yawnPuff'];

/**
 * Neutral starting point that every mood overrides.
 *
 * Hands: x and y are where the hand bulb appears on screen; the arm solver
 * (MoodController._reach) computes z so the fixed-length arm lands exactly
 * there, so the authored z is ignored. Every target is within reach
 * (≤ 0.42 from its shoulder: right (-0.36, 0.90), left (0.50, 0.92)).
 * Symmetric poses mirror the two hands about Turle's centre line
 * (x ≈ 0.05–0.09: mouth at 0.02, plastron centre at 0.09).
 */
export const BASE_POSE = Object.freeze({
  hop: 0,
  bodyHeight: 0,
  bodyLean: 0,
  bodyRoll: 0,
  bodyTwist: 0,
  bodySquash: 0,
  headTiltX: 0, // pitch (+ = nod down)
  headTiltY: 0, // yaw   (+ = turn toward screen-right)
  headTiltZ: 0, // roll  (+ = counter-clockwise on screen)
  headLift: 0,
  headForward: 0,
  rightHand: [-0.55, 0.7, 0.5],
  leftHand: [0.7, 0.7, 0.5],
  rightTwist: 0,
  leftTwist: 0,
  rightShrug: 0,
  leftShrug: 0,
  rightThumb: 0,
  rightFinger: 0,
  thumbAngle: 0.3,
  fist: 0,
  face: { ...DEFAULT_FACE },
  accessories: { notebook: 0, pen: 0, heart: 0, thought: 0, accents: 0, huff: 0, zzz: 0, yawnPuff: 0 },
  idle: {
    breathingIntensity: 1,
    breathingRate: 0.27,
    swayIntensity: 1,
    headMotion: 1,
    bounceIntensity: 0,
    blinkRate: 1,
  },
});

/**
 * Mood definitions. `enter` reactions are velocity impulses (units/s or
 * rad/s) applied to springs, optionally delayed (seconds). They make each
 * arrival feel like a reaction rather than a cross-fade, and are cancelled if
 * another mood is picked before they fire.
 */
export const MOOD_DEFS = {
  happy: {
    pose: {
      headTiltZ: 0.03,
      rightHand: [-0.55, 0.7, 0.5],
      leftHand: [0.7, 0.7, 0.5],
      face: { mouthOpen: 0.85, mouthSmile: 0.75, mouthTilt: -0.1, browArch: 0.42, browY: 0.012, eyebrowAngle: 0.06 },
      idle: { bounceIntensity: 1, swayIntensity: 1.1 },
    },
    enter: [
      { spring: 'hop', dv: 0.32 },
      { spring: 'headTiltZ', dv: 0.35 },
    ],
  },

  curious: {
    pose: {
      headTiltZ: 0.1,
      headTiltX: 0.02,
      headTiltY: -0.04,
      rightHand: [-0.42, 1.02, 0.5],
      leftHand: [0.3, 0.76, 0.5],
      leftTwist: 0.2,
      face: {
        mouthOpen: 0.78,
        mouthSmile: 0.7,
        mouthTilt: -0.2,
        browArch: 0.48,
        browY: 0.022,
        eyebrowAngle: 0.14,
        gazeX: 0.12,
        gazeY: 0.15,
      },
      accessories: { notebook: 1, pen: 1, accents: 1 },
      idle: { headMotion: 0.7 },
    },
    enter: [
      { spring: 'headTiltZ', dv: -0.5 },
      { spring: 'headTiltX', dv: 0.35, delay: 0.15 },
    ],
  },

  amazed: {
    pose: {
      headTiltX: -0.1,
      headLift: 0.025,
      bodyLean: -0.05,
      rightHand: [-0.34, 1.3, 0.5],
      leftHand: [0.44, 1.3, 0.5],
      rightShrug: 0.03,
      leftShrug: 0.03,
      face: {
        eyeOpenness: 1.06,
        eyeScale: 1.03,
        sparkle: 1,
        highlightSize: 0.92,
        browY: 0.055,
        browArch: 0.5,
        eyebrowAngle: 0.18,
        mouthOpen: 1,
        mouthRound: 1,
        mouthSmile: 0,
        mouthTilt: 0,
        mouthWidth: 1,
        blush: 1.08,
      },
      accessories: { accents: 1 },
      idle: { bounceIntensity: 0.8, headMotion: 0.6, blinkRate: 0.35 },
    },
    enter: [
      { spring: 'bodyLean', dv: -0.9 },
      { spring: 'headTiltX', dv: -1.3 },
      { spring: 'hop', dv: 0.55, delay: 0.24 },
    ],
  },

  sad: {
    pose: {
      headTiltX: 0.26,
      headTiltZ: 0.06,
      headForward: -0.12,
      bodyLean: 0.04,
      bodyHeight: -0.01,
      rightHand: [-0.18, 0.86, 0.5],
      leftHand: [0.32, 0.86, 0.5],
      face: {
        eyeOpenness: 0.97,
        lidSlant: 0.9,
        highlightSize: 1.2,
        highlightY: -0.18,
        eyebrowAngle: 0.45,
        browArch: 0.22,
        browY: -0.005,
        mouthOpen: 0,
        mouthSmile: 0.75,
        mouthWidth: 0.74,
        mouthTilt: 0,
        mouthY: 0.01,
      },
      accessories: { heart: 1, accents: 1 },
      idle: { breathingRate: 0.22, swayIntensity: 1.2, headMotion: 0.6, blinkRate: 0.7 },
    },
    enter: [
      { spring: 'bodyHeight', dv: -0.12 },
      { spring: 'headTiltX', dv: 0.25 },
    ],
  },

  confident: {
    pose: {
      headTiltZ: -0.06,
      headTiltX: -0.03,
      bodyLean: -0.035,
      bodySquash: 0.015,
      rightHand: [-0.66, 1.2, 0.5],
      rightShrug: 0.04,
      rightThumb: 1,
      thumbAngle: 0.45,
      leftHand: [0.72, 0.76, 0.5],
      face: {
        mouthOpen: 0.88,
        mouthSmile: 0.82,
        mouthTilt: -0.06,
        eyebrowAngle: -0.36,
        browArch: 0.04,
        browY: 0.0,
      },
      accessories: { accents: 1 },
      idle: { headMotion: 0.8 },
    },
    enter: [
      { spring: 'hop', dv: 0.38 },
      { spring: 'headTiltX', dv: 0.9, delay: 0.28 },
    ],
  },

  thinking: {
    pose: {
      headTiltZ: 0.11,
      headTiltY: 0.05,
      headTiltX: 0.02,
      rightHand: [-0.2, 1.2, 0.52],
      rightFinger: 0.9,
      leftHand: [0.32, 0.8, 0.48],
      face: {
        eyebrowAngle: -0.42,
        browArch: -0.04,
        browHook: 0.9,
        browY: -0.008,
        mouthOpen: 0,
        mouthSmile: -1.5,
        mouthWidth: 0.6,
        mouthTick: 1,
        mouthSkew: -0.35,
        mouthX: -0.025,
        mouthY: 0.015,
        mouthTilt: -0.22,
        gazeX: 0.38,
        gazeY: 0.42,
      },
      accessories: { thought: 1, accents: 1 },
      idle: { headMotion: 0.7, swayIntensity: 0.7 },
    },
    enter: [
      { spring: 'headTiltZ', dv: 0.4 },
      { spring: 'headTiltY', dv: 0.25 },
    ],
  },

  frustrated: {
    pose: {
      bodySquash: -0.035,
      bodyHeight: -0.01,
      headLift: -0.03,
      headTiltX: 0.03,
      rightHand: [-0.5, 1.08, 0.5],
      leftHand: [0.64, 1.08, 0.5],
      fist: 1,
      face: {
        eyebrowAngle: -0.5,
        browArch: 0.0,
        browHook: 0.85,
        browY: -0.012,
        mouthOpen: 0,
        mouthSmile: -0.45,
        mouthPout: 1,
        mouthTilt: 0,
        mouthY: -0.005,
        blush: 1.12,
      },
      accessories: { huff: 1, accents: 1 },
      idle: { swayIntensity: 0.35, headMotion: 0.35, bounceIntensity: 0, blinkRate: 1.3 },
    },
    enter: [
      { spring: 'bodySquash', dv: -0.45 },
      { spring: 'headTiltZ', dv: 0.3, delay: 0.1 },
    ],
  },

  tired: {
    pose: {
      headTiltX: 0.13,
      headTiltZ: -0.08,
      headLift: -0.015,
      bodySquash: -0.02,
      bodyHeight: -0.012,
      bodyRoll: 0.03,
      rightHand: [-0.3, 0.86, 0.5],
      leftHand: [0.6, 0.64, 0.74],
      face: {
        eyeOpenness: 0.46,
        lidCurve: 0.16,
        lidSlant: 0.18,
        lidLine: 1,
        lashFlick: 0.65,
        highlightY: -0.38,
        highlightSize: 0.92,
        eyebrowAngle: 0.32,
        browArch: 0.18,
        browY: -0.02,
        mouthOpen: 0.16,
        mouthRound: 1,
        mouthWidth: 0.7,
        mouthSmile: 0,
        mouthTilt: 0.12,
        mouthScale: 0.9,
        blush: 0.95,
      },
      accessories: { zzz: 1 },
      idle: {
        breathingIntensity: 1.7,
        breathingRate: 0.17,
        swayIntensity: 0.8,
        headMotion: 0.5,
        blinkRate: 0.8,
      },
    },
    enter: [
      { spring: 'bodyHeight', dv: -0.15 },
      { spring: 'headTiltX', dv: 0.35 },
    ],
  },
};

export function resolveMoodName(name) {
  const key = String(name || '')
    .trim()
    .toLowerCase();
  const resolved = MOOD_ALIASES[key] || key;
  if (!MOOD_DEFS[resolved]) throw new Error(`Unknown mood "${name}". Use one of: ${MOODS.join(', ')} (or "lonely").`);
  return resolved;
}

/** Full target pose for a mood (base merged with the mood's overrides). */
export function targetPose(mood) {
  const def = MOOD_DEFS[mood].pose;
  return {
    ...BASE_POSE,
    ...def,
    face: { ...BASE_POSE.face, ...(def.face || {}) },
    accessories: { ...BASE_POSE.accessories, ...(def.accessories || {}) },
    idle: { ...BASE_POSE.idle, ...(def.idle || {}) },
  };
}
