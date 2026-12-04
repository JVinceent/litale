/**
 * Scene prompt builder: structured scene data + chosen character designs + the approved page
 * style -> one image prompt, plus which reference images to send, in order.
 *
 *   buildScenePrompt(scene, characters, cast) -> {
 *     prompt,
 *     references: [{ characterId, design, lifeStage, view: 'face' }],  // image 0, image 1, ...
 *     characters: [{ characterId, design, lifeStage }],                 // everyone in the scene
 *     notes: [string],                                                  // for the reviewer
 *   }
 *
 * - scene: one scene from the SceneDivider (characters, setting, time, objects).
 * - characters: the SceneDivider's story-level list ({ id, role, name, clothing }).
 * - cast: { [characterId]: { design: 'female' | 'male', lifeStage, reference? } }, chosen by a
 *   person. `reference: false` means no face image is sent, so words alone describe them.
 *   Ages always come from the cast, never from the model, because the model's ages are often
 *   wrong. Pass a different cast for a scene where someone is a different age.
 *
 * Pure function: no API calls, files or storage. The caller turns each reference into a
 * stored image (for example characterRefPath({ familyId, characterId, lifeStage, view })).
 * The two designs below are temporary until saved family characters exist.
 */

const MAX_REFERENCES = 4;
const GROWN = ['adult', 'middle_aged', 'elderly'];

export const LIFE_STAGES = ['infant', 'child', 'teen', 'adult', 'middle_aged', 'elderly'];
const UNKNOWN_STAGE = 'unknown';

// The approved designs. "looks" lists only what is visible in each face reference image.
export const DESIGNS = {
  female: {
    nouns: { infant: 'baby girl', child: 'girl', teen: 'teenage girl', adult: 'young woman', middle_aged: 'middle-aged woman', elderly: 'elderly woman' },
    clothing: 'a simple house dress with short sleeves, a plain round neckline, and sandals',
    looks: { adult: 'long wavy side-parted hair and teardrop earrings', elderly: 'hair in a bun, round glasses, round earrings and gentle wrinkles' },
  },
  male: {
    nouns: { infant: 'baby boy', child: 'boy', teen: 'teenage boy', adult: 'young man', middle_aged: 'middle-aged man', elderly: 'elderly man' },
    clothing: 'a short-sleeved button shirt, trousers and sandals',
    looks: { adult: 'short tousled side-swept hair', elderly: 'a bald top with short hair at the sides, thick eyebrows, gentle wrinkles and no glasses' },
  },
};

// The approved page style.
export const PAGE_STYLE = 'Simple kawaii children\'s coloring book page, landscape, black line art on pure white. Thick, smooth, rounded black outlines, almost the same thickness everywhere. Chubby characters with big round heads, short bodies, tiny solid dot eyes, a small simple mouth and two short cheek marks. Few objects and lots of empty white space. Every shape is large, closed and easy to color. Simple background only: puffy clouds, soft round hills, round bushes and small tufts of grass. No gray, no shading, no color, no texture, no tiny details.';

// Trims a phrase and drops words that invite the model to color the page.
const clean = (text) => String(text).trim().replace(/\b(colorful|colourful|vibrant|bright)\s+/gi, '').replace(/[.\s]+$/, '');

/** ScenePromptBuilder port adapter. */
export function createScenePromptBuilder() {
  return { build: buildScenePrompt };
}

export function buildScenePrompt(scene, characters, cast) {
  const where = `Scene ${scene.position}`;
  const people = new Map(characters.map((p) => [p.id, p]));
  // Never drop or merge a character silently: surface the scene for review instead.
  if (scene.characters.length > MAX_REFERENCES) {
    throw new Error(`${where} has ${scene.characters.length} people; at most ${MAX_REFERENCES} references are supported.`);
  }

  const notes = [];
  const chosen = scene.characters.map((c) => {
    const pick = cast[c.character_id];
    const design = DESIGNS[pick?.design];
    if (!design || !LIFE_STAGES.includes(pick.lifeStage)) {
      throw new Error(`${where}: choose a design (female or male) and life stage for ${c.character_id}.`);
    }
    if (c.life_stage !== UNKNOWN_STAGE && c.life_stage !== pick.lifeStage) {
      notes.push(`${where}: ${c.character_id} uses ${pick.lifeStage}; the model suggested ${c.life_stage}.`);
    }
    return { ...c, ...pick, look: design, noun: design.nouns[pick.lifeStage], person: people.get(c.character_id) ?? {} };
  });
  const keys = chosen.map((c) => `${c.design}/${c.lifeStage}`);
  if (new Set(keys).size !== keys.length) {
    throw new Error(`${where}: two people use the same design and age, so they would look identical.`);
  }

  const nouns = new Map(chosen.map((c) => [c.character_id, c.noun]));
  const sentences = chosen.flatMap((c) => {
    const look = c.look.looks[c.lifeStage];
    const clothing = c.person.clothing ?? (GROWN.includes(c.lifeStage) ? c.look.clothing : null);
    return [
      look && `The ${c.noun} has ${look}.`,
      clothing && `The ${c.noun} wears ${clean(clothing)}.`,
      `The ${c.noun} ${clean(c.action).replace(/char_\d+/g, (id) => `the ${nouns.get(id)}`)}.`,
    ].filter(Boolean);
  });
  const count = ['No people.', 'Exactly one person.'][chosen.length] ?? `Exactly ${chosen.length} people.`;
  const pictured = chosen.filter((c) => c.reference !== false);
  const images = pictured.map((c, i) => `image ${i} is the ${c.noun}'s face`).join(' and ');

  const prompt = [
    PAGE_STYLE,
    count,
    ...sentences,
    `Setting: ${clean(scene.setting)}.`,
    scene.time && `Time: ${clean(scene.time)}.`,
    scene.objects?.length && `Include: ${scene.objects.map(clean).join('; ')}.`,
    'No text, numbers or watermarks.',
    pictured.length && `In the reference images, ${images}; copy only faces and hairstyles, drawn in the same black-and-white line art.`,
  ].filter(Boolean).join(' ');

  return {
    prompt,
    references: pictured.map((c) => ({ characterId: c.character_id, design: c.design, lifeStage: c.lifeStage, view: 'face' })),
    characters: chosen.map((c) => ({ characterId: c.character_id, design: c.design, lifeStage: c.lifeStage })),
    notes,
  };
}
