// Story languages. Each scene keeps its English sentence in `text` and its
// Tagalog sentence in `textTl`. Stories divided by the backend have one version only: the
// storyteller's own words in `text`.
export const LANGUAGES = {
  en: { id: 'en', label: 'English', htmlLang: 'en', field: 'text' },
  tl: { id: 'tl', label: 'Tagalog', htmlLang: 'fil', field: 'textTl' },
};

export const DEFAULT_LANGUAGE = 'en';

export const getLanguage = (id) => LANGUAGES[id] ?? LANGUAGES[DEFAULT_LANGUAGE];

/** The scene's sentence in `lang`, falling back to English if no translation exists yet. */
export const sceneText = (scene, lang) => (lang === 'tl' && scene.textTl?.trim() ? scene.textTl : scene.text);

/** true when every scene also has Tagalog words, so a language switch makes sense. */
export const hasTagalog = (scenes) => Boolean(scenes?.length) && scenes.every((scene) => scene.textTl?.trim());

/** true when the story only has English — the reader then says so instead of silently switching. */
export const hasTranslation = (scenes, lang) => lang !== 'tl' || scenes.every((scene) => scene.textTl?.trim());
