import { useConnectionStore } from "../stores/connectionStore";

export function ConnectionStatus() {
  const status = useConnectionStore((state) => state.status);
  const hall = useConnectionStore((state) => state.hall);
  const connectionLost = useConnectionStore((state) => state.connectionLost);

  return (
    <div className="pointer-events-none absolute top-3 left-3 z-10">
      {/* A live region, so the change is announced and does not rely on color alone. */}
      <div
        role="status"
        aria-live="polite"
        className="bg-bg-hud text-text-inverse flex items-center gap-3 rounded-full px-4 py-2 text-sm"
      >
        {status === "connected" ? (
          <span>{hall === undefined ? "Connected" : `Connected · Hall ${hall}`}</span>
        ) : status === "reconnecting" ? (
          <span className="text-text-muted">Reconnecting…</span>
        ) : status === "error" ? (
          <span className="text-state-error">
            {connectionLost ? "Connection lost" : "Could not connect to server"}
          </span>
        ) : (
          <span className="text-text-muted">
            {status === "connecting" ? "Connecting…" : "Not connected"}
          </span>
        )}
      </div>
    </div>
  );
}
