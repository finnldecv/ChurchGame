import { useConnectionStore } from "../stores/connectionStore";

export function ConnectionStatus() {
  const status = useConnectionStore((state) => state.status);
  const hall = useConnectionStore((state) => state.hall);
  const connectionLost = useConnectionStore((state) => state.connectionLost);

  return (
    <div className="pointer-events-none absolute top-[calc(0.75rem+var(--safe-top))] left-[calc(0.75rem+var(--safe-left))] z-(--z-hud) max-sm:max-w-[calc(100%-13.5rem-var(--safe-left)-var(--safe-right))]">
      {/* A live region, so the change is announced and does not rely on color alone. */}
      <div
        role="status"
        aria-live="polite"
        className="bg-bg-hud text-text-inverse flex items-center gap-3 rounded-2xl px-4 py-2 text-sm"
      >
        {status === "connected" ? (
          <span>{hall === undefined ? "Connected" : `Connected · Hall ${hall}`}</span>
        ) : status === "reconnecting" ? (
          <span>Reconnecting…</span>
        ) : status === "error" ? (
          <span className="font-semibold">
            {connectionLost ? "Connection lost" : "Could not connect to server"}
          </span>
        ) : (
          <span>{status === "connecting" ? "Connecting…" : "Not connected"}</span>
        )}
      </div>
    </div>
  );
}
