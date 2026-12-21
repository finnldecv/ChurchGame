import { useToastStore } from "../../stores/toastStore";

/**
 * Short messages at the top-center of the screen. The live region is always mounted, so a
 * screen reader announces each toast as it appears. Toasts never take pointer events.
 */
export function Toast() {
  const toasts = useToastStore((state) => state.toasts);
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed top-[calc(0.75rem+var(--safe-top))] left-1/2 z-(--z-toast) flex w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 flex-col items-center gap-2"
    >
      {toasts.map((toast) => (
        <p
          key={toast.id}
          className="toast-in bg-bg-hud text-text-inverse max-w-full rounded-full px-4 py-2 text-center text-sm font-semibold shadow-lg backdrop-blur-sm"
        >
          {toast.text}
        </p>
      ))}
    </div>
  );
}
