import { connectToChurch } from "../net/connection";
import { useConnectionStore } from "../stores/connectionStore";

export function ConnectionStatus() {
  const status = useConnectionStore((state) => state.status);
  const roomId = useConnectionStore((state) => state.roomId);

  return (
    <div className="pointer-events-none absolute top-3 left-3 z-10">
      <div className="bg-bg-hud text-text-inverse flex items-center gap-3 rounded-full px-4 py-2 text-sm">
        {status === "connected" ? (
          <span>Connected · room {roomId}</span>
        ) : status === "error" ? (
          <>
            <span className="text-state-error">Could not connect to server</span>
            <button
              type="button"
              onClick={() => void connectToChurch()}
              className="bg-accent-primary hover:bg-accent-primary-hover text-text-primary pointer-events-auto min-h-11 min-w-11 cursor-pointer rounded-full px-4 font-semibold transition-colors duration-200 ease-out"
            >
              Retry
            </button>
          </>
        ) : (
          <span className="text-text-muted">
            {status === "connecting" ? "Connecting…" : "Not connected"}
          </span>
        )}
      </div>
    </div>
  );
}
