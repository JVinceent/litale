/**
 * Which family profile to open after the session is known.
 *
 *   chooseProfile({ members, savedProfileId, remembered }) -> { profile, needsPick }
 *
 * The app decides this before it shows any page, so the landing page never flashes
 * ahead of "Select your profile".
 */
export function chooseProfile({ members = [], savedProfileId = null, remembered = false } = {}) {
  const saved = savedProfileId ? members.find((m) => m.id === savedProfileId) : null;
  if (saved) return { profile: saved, needsPick: false };
  if (!members.length) return { profile: null, needsPick: false };
  // A remembered parent sign-in on a fresh visit: ask who is here.
  if (remembered) return { profile: null, needsPick: true };
  return { profile: members[0], needsPick: false };
}
