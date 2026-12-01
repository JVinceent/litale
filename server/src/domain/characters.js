import { CHARACTER_VIEWS, LIFE_STAGES } from './entities.js';

export const CHARACTER_DESIGNS = Object.freeze(['female', 'male']);

export const CHARACTER_EXPRESSIONS = Object.freeze([
  'happy',
  'sad',
  'surprised',
  'calm',
  'excited',
  'angry',
]);

export const MAX_REFERENCE_DIMENSION = 512; // FLUX.2 requires strictly < 512x512

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const badRequest = (message) => Object.assign(new Error(message), { statusCode: 400 });

export const CUSTOMIZATION_OPTIONS = Object.freeze({
  designs: CHARACTER_DESIGNS,
  lifeStages: LIFE_STAGES,
  views: CHARACTER_VIEWS,
  expressions: CHARACTER_EXPRESSIONS,
  maxReferenceDimension: MAX_REFERENCE_DIMENSION - 1,
  skinColors: ['f8d9c4', 'e5b899', 'd08b5b', 'ae5d29', '614335'],
  hairColors: ['1c1917', '3b2417', '6b4423', '9ca3af', 'e5e7eb'],
  hairStyles: {
    female: ['babyCurl', 'bob', 'ponytail', 'longWavy', 'bun', 'hijab'],
    male: ['babyTuft', 'shortNeat', 'tousled', 'curly', 'sidePart', 'baldingSides'],
  },
  accessories: ['none', 'roundGlasses', 'prescriptionGlasses', 'sunglasses', 'earrings'],
  facialHair: ['none', 'stubble', 'moustache', 'beardLight'],
  clothing: ['onesie', 'tShirt', 'schoolUniform', 'houseDress', 'buttonShirt', 'cardigan'],
  clothingColors: ['2b6e38', '3b82f6', 'eab308', 'ef4444', 'a855f7', 'f97316', '64748b'],
});

const DEFAULT_STAGE_TRAITS = Object.freeze({
  female: {
    infant: {
      expression: 'happy',
      skinColor: 'd08b5b',
      hairStyle: 'babyCurl',
      hairColor: '1c1917',
      accessories: 'none',
      facialHair: 'none',
      clothing: 'onesie',
      clothingColor: 'eab308',
      notes: '',
    },
    child: {
      expression: 'happy',
      skinColor: 'd08b5b',
      hairStyle: 'ponytail',
      hairColor: '1c1917',
      accessories: 'none',
      facialHair: 'none',
      clothing: 'tShirt',
      clothingColor: '2b6e38',
      notes: '',
    },
    teen: {
      expression: 'happy',
      skinColor: 'd08b5b',
      hairStyle: 'longWavy',
      hairColor: '1c1917',
      accessories: 'none',
      facialHair: 'none',
      clothing: 'tShirt',
      clothingColor: '3b82f6',
      notes: '',
    },
    adult: {
      expression: 'happy',
      skinColor: 'd08b5b',
      hairStyle: 'longWavy',
      hairColor: '1c1917',
      accessories: 'earrings',
      facialHair: 'none',
      clothing: 'houseDress',
      clothingColor: '2b6e38',
      notes: '',
    },
    middle_aged: {
      expression: 'calm',
      skinColor: 'd08b5b',
      hairStyle: 'bob',
      hairColor: '3b2417',
      accessories: 'earrings',
      facialHair: 'none',
      clothing: 'houseDress',
      clothingColor: 'a855f7',
      notes: '',
    },
    elderly: {
      expression: 'happy',
      skinColor: 'd08b5b',
      hairStyle: 'bun',
      hairColor: '9ca3af',
      accessories: 'roundGlasses',
      facialHair: 'none',
      clothing: 'houseDress',
      clothingColor: '2b6e38',
      notes: '',
    },
  },
  male: {
    infant: {
      expression: 'happy',
      skinColor: 'd08b5b',
      hairStyle: 'babyTuft',
      hairColor: '1c1917',
      accessories: 'none',
      facialHair: 'none',
      clothing: 'onesie',
      clothingColor: '3b82f6',
      notes: '',
    },
    child: {
      expression: 'happy',
      skinColor: 'd08b5b',
      hairStyle: 'shortNeat',
      hairColor: '1c1917',
      accessories: 'none',
      facialHair: 'none',
      clothing: 'tShirt',
      clothingColor: '2b6e38',
      notes: '',
    },
    teen: {
      expression: 'happy',
      skinColor: 'd08b5b',
      hairStyle: 'tousled',
      hairColor: '1c1917',
      accessories: 'none',
      facialHair: 'none',
      clothing: 'tShirt',
      clothingColor: 'f97316',
      notes: '',
    },
    adult: {
      expression: 'happy',
      skinColor: 'd08b5b',
      hairStyle: 'tousled',
      hairColor: '1c1917',
      accessories: 'none',
      facialHair: 'none',
      clothing: 'buttonShirt',
      clothingColor: '3b82f6',
      notes: '',
    },
    middle_aged: {
      expression: 'calm',
      skinColor: 'd08b5b',
      hairStyle: 'sidePart',
      hairColor: '3b2417',
      accessories: 'none',
      facialHair: 'moustache',
      clothing: 'buttonShirt',
      clothingColor: '64748b',
      notes: '',
    },
    elderly: {
      expression: 'happy',
      skinColor: 'd08b5b',
      hairStyle: 'baldingSides',
      hairColor: '9ca3af',
      accessories: 'none',
      facialHair: 'none',
      clothing: 'buttonShirt',
      clothingColor: '2b6e38',
      notes: '',
    },
  },
});

export const DEFAULT_CHARACTER_TEMPLATES = Object.freeze({
  default_female: {
    templateKey: 'default_female',
    name: 'Lola',
    design: 'female',
    defaultExpression: 'happy',
  },
  default_male: {
    templateKey: 'default_male',
    name: 'Lolo',
    design: 'male',
    defaultExpression: 'happy',
  },
});

export function validateDesign(design = 'female') {
  if (!CHARACTER_DESIGNS.includes(design)) {
    throw badRequest(`Invalid design "${design}". Expected one of: ${CHARACTER_DESIGNS.join(', ')}.`);
  }
  return design;
}

export function validateExpression(expression = 'happy') {
  if (!CHARACTER_EXPRESSIONS.includes(expression)) {
    throw badRequest(`Invalid expression "${expression}". Expected one of: ${CHARACTER_EXPRESSIONS.join(', ')}.`);
  }
  return expression;
}

export function validateLifeStage(lifeStage) {
  if (!LIFE_STAGES.includes(lifeStage)) {
    throw badRequest(`Invalid lifeStage "${lifeStage}". Expected one of: ${LIFE_STAGES.join(', ')}.`);
  }
  return lifeStage;
}

export function validateView(view = 'face') {
  if (!CHARACTER_VIEWS.includes(view)) {
    throw badRequest(`Invalid view "${view}". Expected one of: ${CHARACTER_VIEWS.join(', ')}.`);
  }
  return view;
}

export function buildDefaultStages(design = 'female') {
  const validDesign = validateDesign(design);
  return structuredClone(DEFAULT_STAGE_TRAITS[validDesign]);
}

export function normalizeStageTraits(stage, incoming = {}, fallback = {}) {
  validateLifeStage(stage);
  const merged = {
    ...fallback,
    ...incoming,
  };
  if (merged.expression != null) {
    merged.expression = validateExpression(merged.expression);
  }
  if (merged.notes != null) {
    merged.notes = String(merged.notes).trim();
  }
  return merged;
}

/**
 * Ensures all 6 life stages (`infant` -> `elderly`) always exist on a character,
 * merging any partial edits on top of existing or design-default traits.
 */
export function normalizeAllStages(incomingStages = {}, design = 'female', existingStages = null) {
  const base = existingStages ? structuredClone(existingStages) : buildDefaultStages(design);
  const defaults = buildDefaultStages(design);

  if (incomingStages && typeof incomingStages === 'object') {
    for (const key of Object.keys(incomingStages)) {
      validateLifeStage(key);
    }
  }

  const result = {};
  for (const stage of LIFE_STAGES) {
    result[stage] = normalizeStageTraits(stage, incomingStages?.[stage] ?? {}, base[stage] ?? defaults[stage]);
  }
  return result;
}

/**
 * Validates PNG signature and enforces FLUX.2 reference dimension limit (< 512x512).
 */
export function validatePngReference(bytes) {
  if (!bytes || bytes.byteLength < 24) {
    throw badRequest('Reference image must be a valid PNG file.');
  }
  const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (!PNG_MAGIC.every((b, i) => buf[i] === b)) {
    throw badRequest('Reference image must be a PNG file.');
  }
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  if (width <= 0 || height <= 0 || width >= MAX_REFERENCE_DIMENSION || height >= MAX_REFERENCE_DIMENSION) {
    throw badRequest(
      `Reference PNG must be smaller than ${MAX_REFERENCE_DIMENSION}x${MAX_REFERENCE_DIMENSION}, got ${width}x${height}.`,
    );
  }
  return { width, height, contentType: 'image/png' };
}
