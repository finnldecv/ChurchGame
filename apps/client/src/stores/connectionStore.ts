import { create } from "zustand";

export type ConnectionStatus = "idle" | "connecting" | "connected" | "reconnecting" | "error";

interface ConnectionState {
  status: ConnectionStatus;
  roomId?: string;
  sessionId?: string;
  /** The hall number the server gave this room (1, 2, ...). Undefined until known. */
  hall?: number;
  errorMessage?: string;
  /** True when a joined connection was lost for good (as opposed to a failed first join). */
  connectionLost: boolean;
  setConnecting: () => void;
  setConnected: (roomId: string, sessionId: string, hall?: number) => void;
  /** A brief drop: the avatar keeps its place while the client retries. */
  setReconnecting: () => void;
  setError: (errorMessage: string) => void;
  /** The joined connection ended and could not be restored. Shows "Rejoin". */
  setConnectionLost: (errorMessage: string) => void;
  setIdle: () => void;
}

export const useConnectionStore = create<ConnectionState>((set) => ({
  status: "idle",
  connectionLost: false,
  setConnecting: () =>
    set({
      status: "connecting",
      roomId: undefined,
      sessionId: undefined,
      hall: undefined,
      errorMessage: undefined,
      connectionLost: false,
    }),
  setConnected: (roomId, sessionId, hall) =>
    set({
      status: "connected",
      roomId,
      sessionId,
      hall,
      errorMessage: undefined,
      connectionLost: false,
    }),
  setReconnecting: () => set({ status: "reconnecting", errorMessage: undefined }),
  setError: (errorMessage) =>
    set({
      status: "error",
      roomId: undefined,
      sessionId: undefined,
      hall: undefined,
      errorMessage,
      connectionLost: false,
    }),
  setConnectionLost: (errorMessage) =>
    set({
      status: "error",
      roomId: undefined,
      sessionId: undefined,
      hall: undefined,
      errorMessage,
      connectionLost: true,
    }),
  setIdle: () =>
    set({
      status: "idle",
      roomId: undefined,
      sessionId: undefined,
      hall: undefined,
      errorMessage: undefined,
      connectionLost: false,
    }),
}));
