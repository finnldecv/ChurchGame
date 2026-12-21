import { ChatPanel } from "../chat/ChatPanel";

/**
 * The bottom-left HUD corner. The container ignores pointer events so the world behind it stays
 * clickable; the panel and button inside turn them back on. Full width on a phone, so the
 * panel opens as a bottom sheet.
 */
export function BottomLeft() {
  return (
    <div className="pointer-events-none absolute bottom-3 left-3 z-(--z-hud) flex max-sm:right-3">
      <ChatPanel />
    </div>
  );
}
