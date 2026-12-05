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
  return details ? { category: details.category ?? null, where: details.where ?? null } : null;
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

/** True the first time a scene's caption text is flagged; records it so autosave asks once. */
export function shouldWarnCaption(warned, sceneId, caption) {
  const key = `${sceneId}\u0000${String(caption ?? '').trim()}`;
  if (warned.has(key)) return false;
  warned.add(key);
  return true;
}
