import { create } from "zustand";

export type ConnectionStatus = "idle" | "connecting" | "connected" | "error";

interface ConnectionState {
  status: ConnectionStatus;
  roomId?: string;
  sessionId?: string;
  errorMessage?: string;
  setConnecting: () => void;
  setConnected: (roomId: string, sessionId: string) => void;
  setError: (errorMessage: string) => void;
  setIdle: () => void;
}

export const useConnectionStore = create<ConnectionState>((set) => ({
  status: "idle",
  setConnecting: () =>
    set({ status: "connecting", roomId: undefined, sessionId: undefined, errorMessage: undefined }),
  setConnected: (roomId, sessionId) =>
    set({ status: "connected", roomId, sessionId, errorMessage: undefined }),
  setError: (errorMessage) =>
    set({ status: "error", roomId: undefined, sessionId: undefined, errorMessage }),
  setIdle: () =>
    set({ status: "idle", roomId: undefined, sessionId: undefined, errorMessage: undefined }),
}));
