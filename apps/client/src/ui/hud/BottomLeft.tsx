import { ChatPanel } from "../chat/ChatPanel";

/**
 * The bottom-left HUD corner. The container ignores pointer events so the world behind it stays
 * clickable; the panel and button inside turn them back on. Full width on a phone, so the
 * panel opens as a bottom sheet.
 */
export function BottomLeft() {
  return (
    <div className="pointer-events-none absolute bottom-[calc(0.75rem+var(--safe-bottom)+var(--keyboard-inset))] left-[calc(0.75rem+var(--safe-left))] z-(--z-hud) flex max-sm:right-[calc(0.75rem+var(--safe-right))]">
      <ChatPanel />
    </div>
  );
}
