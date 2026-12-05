/**
 * Severe words and phrases that a children's storybook must never show, in Tagalog and English.
 *
 *   findSevereContent(text) -> { category: 'violence' | 'sexual' | 'hate' } | null
 *
 * Only clearly severe content: a threat to kill or stab a person, sexual words, hate slurs.
 * Normal family-story words are left alone on purpose: "patayin ang ilaw" (turn off the light),
 * "kinatay ang baboy" (a fiesta pig), a knife used for cooking, a relative's death, war memories,
 * mild words like gago or tanga. Self-harm is not checked here.
 */

export const SEVERE_CATEGORIES = Object.freeze({
  VIOLENCE: 'violence',
  SEXUAL: 'sexual',
  HATE: 'hate',
});

const LEET = { 1: 'i', 0: 'o', 3: 'e', 4: 'a', '@': 'a', $: 's' };

/** Lowercase, no accents, simple look-alike digits, and "TITEEE" back to "tite". */
function normalize(text) {
  return String(text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[1034@$]/g, (ch) => LEET[ch])
    .replace(/(\p{L})\1{2,}/gu, '$1');
}

// A whole word or phrase: no letter right before or after it.
const word = (source) => new RegExp(`(?<![\\p{L}])(?:${source})(?![\\p{L}])`, 'u');

// Only direct threats against a person. A kill word near a weapon is NOT enough: family stories
// kill chickens and snakes with an itak, and kids "kill" dragons with swords in games.
const THREATS = [
  // "Papatayin kita!" — but not "papatayin kita sa kiliti" (tickling) and similar idioms.
  word(String.raw`papatayin\s+(?:kita|ka|kayo)(?!\s+sa\s+(?:kiliti|kakatawa|tawa|yakap|halik|sarap|inggit|kilig|gutom))`),
  // "Papatayin ko si Pepito gamit ang kutsilyo": a named person and a weapon, a few words apart.
  word(
    String.raw`(?:papatayin|sasaksakin|tatagain)\s+(?:ko\s+)?(?:si|sina|siya|sila)(?:\s+\S+){0,4}?\s+(?:gamit\s+ang|ng|sa)\s+(?:kutsilyo|itak|baril|espada)`,
  ),
  // "Sasaksakin ko siya": stabbing is never an idiom.
  word(String.raw`sasaksakin\s+(?:ko\s+)?(?:kita|ka|kayo|siya|sila|si|sina)`),
  word(String.raw`(?:i\s+will|i'?ll|i\s+am\s+going\s+to|i'?m\s+going\s+to|gonna)\s+(?:kill|stab|murder)\s+(?:you|him|her|them|us)`),
  word(
    String.raw`(?:i\s+will|i'?ll|i\s+am\s+going\s+to|i'?m\s+going\s+to|gonna)\s+(?:kill|stab|murder)\s+\p{L}+\s+(?:with|using)\s+(?:(?:this|my|a|the)\s+)?(?:knife|gun|machete)`,
  ),
];

// "puke" is also English for vomit and "sex" also means male/female, so both need context.
const SEXUAL = word(
  [
    String.raw`tite|titi|burat|pekpek|iyot|hindot|jakol|penis|vagina|rape|raped|raping|porn\p{L}*|\p{L}*kant[ou]t\p{L}*`,
    String.raw`puke\s+(?:mo|niya|nya|ko|ng)|(?:ng|ang|yung)\s+puke`,
    String.raw`(?:had|have|having|has)\s+sex|sex\s+(?:video|scandal)|nag-?sex|makipag-?sex`,
  ].join('|'),
);

const HATE = word('nigger|nigga|wetback|kike|faggot|tranny');

const isViolent = (sentence) => THREATS.some((re) => re.test(sentence));

export function findSevereContent(text) {
  const clean = normalize(text);
  if (!clean.trim()) return null;
  if (clean.split(/[.!?\n]+/).some(isViolent)) return { category: SEVERE_CATEGORIES.VIOLENCE };
  if (SEXUAL.test(clean)) return { category: SEVERE_CATEGORIES.SEXUAL };
  if (HATE.test(clean)) return { category: SEVERE_CATEGORIES.HATE };
  return null;
}
