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

const PEOPLE = 'kita|ka|kayo|sila|siya|si|sina';

// "Papatayin kita", "papatayin ko si Pepito", "I'm going to kill you". Never "papatayin ko ang ilaw".
const THREATS = [
  word(`papatayin\\s+(?:ko\\s+)?(?:${PEOPLE})`),
  word(`sasaksakin\\s+(?:ko\\s+)?(?:${PEOPLE})`),
  word(`(?:i\\s+will|i'?ll|i\\s+am\\s+going\\s+to|i'?m\\s+going\\s+to|gonna)\\s+(?:kill|stab|murder)\\s+(?:you|him|her|them|us)`),
];

// A kill or stab word, a weapon and a person in the same sentence.
const KILL = word('papatayin|patayin|pinatay|saksakin|sasaksakin|sinaksak|kill|stab|stabbed|murder');
const WEAPON = word('kutsilyo|itak|baril|knife|gun|machete|sword|espada');
const PERSON = word(`${PEOPLE}|him|her|you|them|i\\s+will|i'?ll|going\\s+to|gonna`);

const SEXUAL = word(
  'tite|titi|burat|puke|pekpek|iyot|hindot|jakol|penis|vagina|sex|rape|raped|raping|porn\\p{L}*|\\p{L}*kant[ou]t\\p{L}*',
);

const HATE = word('nigger|nigga|chink|spic|wetback|kike|faggot|tranny');

function isViolent(sentence) {
  if (THREATS.some((re) => re.test(sentence))) return true;
  return KILL.test(sentence) && WEAPON.test(sentence) && PERSON.test(sentence);
}

export function findSevereContent(text) {
  const clean = normalize(text);
  if (!clean.trim()) return null;
  if (clean.split(/[.!?\n]+/).some(isViolent)) return { category: SEVERE_CATEGORIES.VIOLENCE };
  if (SEXUAL.test(clean)) return { category: SEVERE_CATEGORIES.SEXUAL };
  if (HATE.test(clean)) return { category: SEVERE_CATEGORIES.HATE };
  return null;
}
