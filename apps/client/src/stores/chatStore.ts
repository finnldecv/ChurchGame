import { create } from "zustand";
import type { ChatMessage, ChatRejectionReason } from "@church/shared";
import { CHAT_LOG_MAX_MESSAGES, CHAT_PANEL_OPEN_MIN_WIDTH } from "../settings/chatSettings";

/** A rejection line shown in the log. Text is chosen by the UI from the reason (never the server). */
export interface ChatNotice {
  /** Rises with each notice, so an identical repeat still replaces the old one. */
  id: number;
  reason: ChatRejectionReason;
  retryAfterMs?: number;
}

/** The latest message of one sender, for the speech bubble. */
export interface LastMessage {
  id: string;
  text: string;
  /** Server time of the message. */
  at: number;
  /** Client clock (ms) when it arrived. The bubble times itself from this, not from `at`. */
  shownAt: number;
}

interface ChatState {
  /** Newest last, capped at `CHAT_LOG_MAX_MESSAGES`. */
  messages: ChatMessage[];
  /** At most one: the newest rejection replaces the older one. */
  notices: ChatNotice[];
  panelOpen: boolean;
  unread: number;
  /** Latest message per sender id. Changes only when a message arrives or a player leaves. */
  lastBySender: Record<string, LastMessage>;
  /** `own` messages never count as unread. */
  addMessage: (message: ChatMessage, own?: boolean) => void;
  addNotice: (reason: ChatRejectionReason, retryAfterMs?: number) => void;
  clearNotice: (id: number) => void;
  setPanelOpen: (open: boolean) => void;
  /** The sender left: their bubble goes with them. */
  removeSender: (senderId: string) => void;
  clear: () => void;
}

/** Open on a roomy screen, collapsed on a phone. Safe without a browser (tests). */
export function defaultPanelOpen(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia(`(min-width: ${CHAT_PANEL_OPEN_MIN_WIDTH}px)`).matches;
}

let noticeCounter = 0;

export const useChatStore = create<ChatState>((set) => ({
  messages: [],
  notices: [],
  panelOpen: defaultPanelOpen(),
  unread: 0,
  lastBySender: {},
  addMessage: (message, own = false) =>
    set((state) => ({
      messages: [...state.messages, message].slice(-CHAT_LOG_MAX_MESSAGES),
      unread: state.panelOpen || own ? state.unread : state.unread + 1,
      lastBySender: {
        ...state.lastBySender,
        [message.senderId]: {
          id: message.id,
          text: message.text,
          at: message.at,
          shownAt: Date.now(),
        },
      },
      // The message the sender was waiting for has arrived, so an old rejection is stale.
      notices: own ? [] : state.notices,
    })),
  addNotice: (reason, retryAfterMs) => {
    // `empty` is not worth a line: nothing was typed.
    if (reason === "empty") return;
    noticeCounter += 1;
    set({ notices: [{ id: noticeCounter, reason, retryAfterMs }] });
  },
  clearNotice: (id) =>
    set((state) =>
      state.notices.some((notice) => notice.id === id)
        ? { notices: state.notices.filter((notice) => notice.id !== id) }
        : state,
    ),
  setPanelOpen: (open) => set((state) => ({ panelOpen: open, unread: open ? 0 : state.unread })),
  removeSender: (senderId) =>
    set((state) => {
      if (!(senderId in state.lastBySender)) return state;
      const rest = { ...state.lastBySender };
      delete rest[senderId];
      return { lastBySender: rest };
    }),
  clear: () => set({ messages: [], notices: [], unread: 0, lastBySender: {} }),
}));
