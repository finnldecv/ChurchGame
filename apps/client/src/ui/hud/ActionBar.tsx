import { EmoteWheel } from "./EmoteWheel";

/**
 * The bottom-center action bar. The container ignores pointer events so the world behind it
 * stays clickable; the buttons inside turn them back on. Only Emote for now: Sit/Stand and
 * Interact join it in Phase 4. Beside the chat panel (640 to 1023 px) it steps right of the
 * panel instead of sitting on it; on a phone the chat is a 44 px button at the left edge.
 */
export function ActionBar() {
  return (
    <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 gap-2 sm:max-lg:left-[352px] sm:max-lg:translate-x-0">
      <EmoteWheel />
    </div>
  );
}
