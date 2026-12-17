import { connectToChurch } from "../net/connection";
import { useConnectionStore } from "../stores/connectionStore";

export function ConnectionStatus() {
  const status = useConnectionStore((state) => state.status);
  const roomId = useConnectionStore((state) => state.roomId);

  return (
    <div className="bg-bg-hud flex items-center gap-3 rounded-full px-4 py-2 text-sm">
      {status === "connected" ? (
        <span className="text-state-success">Connected · room {roomId}</span>
      ) : status === "error" ? (
        <>
          <span className="text-state-error">Could not connect to server</span>
          <button
            type="button"
            onClick={() => void connectToChurch()}
            className="bg-accent-primary hover:bg-accent-primary-hover text-text-primary min-h-11 min-w-11 cursor-pointer rounded-full px-4 font-semibold transition-colors duration-200 ease-out"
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
  );
}
