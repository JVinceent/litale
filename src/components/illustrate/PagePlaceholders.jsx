import { ImageOff, LoaderCircle } from 'lucide-react';

/** Fills a picture's box while its coloring page is on the way. */
export function PageLoading() {
  return (
    <div role="status" className="flex h-full w-full items-center justify-center bg-white">
      <span className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-base font-semibold text-[#2B6E38]">
        <LoaderCircle aria-hidden="true" className="h-5 w-5 animate-spin" strokeWidth={2.25} />
        <span>Getting the page ready…</span>
      </span>
    </div>
  );
}

/** A scene whose picture was never made. `compact` is the icon alone, for small book covers. */
export function NoPicture({ compact = false }) {
  return (
    <div
      role="img"
      aria-label="No picture yet"
      className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#F4F9F0] text-[#2B6E38]"
    >
      <ImageOff aria-hidden="true" className={compact ? 'h-7 w-7' : 'h-10 w-10'} strokeWidth={2} />
      {!compact && <span className="text-base font-semibold">No picture yet</span>}
    </div>
  );
}
