const WARM_ENGLISH_VOICES = /(samantha|karen|moira|tessa|serena|aria|jenny|libby|sonia|zira|female)/i;

/**
 * Picks the best speechSynthesis voice for a story language.
 * Tagalog prefers a Filipino voice (`fil`, `tl`, `fil-PH`, `tl-PH`, `fil_PH`), else falls back to warm English.
 */
export function pickWarmVoice(language = 'en', availableVoices = []) {
  const all = Array.isArray(availableVoices) ? availableVoices : [];
  if (language === 'tl') {
    const filipino = all.find((v) => /^(fil|tl)([-_]|$)/i.test(v.lang ?? ''));
    if (filipino) return filipino;
  }
  const voices = all.filter((v) => v.lang?.toLowerCase().startsWith('en'));
  return voices.find((v) => WARM_ENGLISH_VOICES.test(v.name)) ?? voices.find((v) => v.default) ?? voices[0] ?? null;
}
