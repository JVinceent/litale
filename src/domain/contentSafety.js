/**
 * Content safety in the app: the server refuses severe words with a 422 `CONTENT_FLAGGED`
 * ({ details: { category, where } }), and the app shows one kind popup.
 *
 * `where` says which part: `scene:<n>`, `title`, `transcript`, `request` (to Toto) or
 * `caption:<sceneId>` (words a kid typed).
 */

const CODE = 'CONTENT_FLAGGED';

/** { category, where } when the error is a safety refusal, otherwise null. */
export function flaggedFrom(err) {
  if (!err) return null;
  const fromServer = err.body?.code === CODE ? err.body.details : null;
  const plain = err.code === CODE ? err.details : null;
  const details = fromServer ?? plain;
  if (!details) return null;
  const flag = { category: details.category ?? null, where: details.where ?? null };
  // A refused caption comes with the story as saved (the rest of the coloring).
  return details.story ? { ...flag, story: details.story } : flag;
}

/** The scene id of a kid's flagged caption (`caption:<sceneId>`), or null for any other flag. */
export function captionSceneId(flag) {
  const where = flag?.where ?? '';
  return where.startsWith('caption:') ? where.slice('caption:'.length) : null;
}

const NOT_OKAY = "has words that aren't okay for young readers.";

function partName(where = '') {
  const scene = /^scene:(\d+)$/.exec(where);
  if (scene) return `Scene ${scene[1]}`;
  if (where === 'title') return 'The title';
  return 'The story';
}

/** The popup's words. Kids get short, gentle ones; parents are told what to change. */
export function unsafeCopy({ where = '', audience = 'parent' } = {}) {
  if (audience === 'kid' || where.startsWith('caption:')) {
    return { title: "Let's use kind words", message: 'Try different words for your story.', confirmLabel: 'Okay' };
  }
  if (where === 'transcript') {
    return {
      title: "Let's keep it kind",
      message: "Some words in the recording aren't okay for young readers. They won't be in the pictures.",
      confirmLabel: 'Okay',
    };
  }
  if (where === 'request') {
    return {
      title: "Let's keep it kind",
      message: `Your request to Toto ${NOT_OKAY} Please ask in a different way.`,
      confirmLabel: 'Okay',
    };
  }
  return {
    title: "Let's keep it kind",
    message: `${partName(where)} ${NOT_OKAY} Please change that part so we can make the pictures.`,
    confirmLabel: 'Edit the story',
  };
}

/** The id of the scene a safety flag points at (`scene:<n>`), or null. */
export function flaggedSceneId({ safety, scenes = [] } = {}) {
  const match = safety?.flagged ? /^scene:(\d+)$/.exec(safety.where ?? '') : null;
  if (!match) return null;
  const n = Number(match[1]);
  const scene = scenes.find((s) => s.position === n) ?? (scenes[n - 1]?.position == null ? scenes[n - 1] : null);
  return scene?.id ?? null;
}

/**
 * True when an opened draft should remind the parent: a scene or the title still needs a change.
 * Words only in the recording never reach the pictures, so they are told once, not on every open.
 */
export function remindOnOpen(safety) {
  return Boolean(safety?.flagged) && safety.where !== 'transcript';
}

/** True the first time a scene's caption text is flagged; records it so autosave asks once. */
export function shouldWarnCaption(warned, sceneId, caption) {
  const key = `${sceneId}\u0000${String(caption ?? '').trim()}`;
  if (warned.has(key)) return false;
  warned.add(key);
  return true;
}
