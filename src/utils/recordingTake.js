/**
 * The audio to send when the parent presses save.
 * The first time, the recorder is stopped and its audio taken. After a failed save the recorder
 * is already stopped, so stopping it again would give no audio: the kept take is sent instead.
 */
export async function takeToSave({ unsaved, finish }) {
  if (unsaved) return unsaved;
  return finish();
}
