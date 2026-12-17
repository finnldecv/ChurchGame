import { beforeEach, describe, expect, it } from "vitest";
import type { ChatMessage } from "@church/shared";
import { CHAT_LOG_MAX_MESSAGES } from "../settings/chatSettings";
import { useChatStore } from "./chatStore";

const message = (n: number, senderId = "a"): ChatMessage => ({
  id: String(n),
  senderId,
  name: "Ann",
  text: `m${n}`,
  at: n,
});

const store = () => useChatStore.getState();

describe("chatStore", () => {
  beforeEach(() => {
    store().clear();
    store().setPanelOpen(false);
  });

  it("keeps messages newest last and caps them", () => {
    for (let i = 1; i <= CHAT_LOG_MAX_MESSAGES + 5; i += 1) store().addMessage(message(i));
    const { messages } = store();
    expect(messages).toHaveLength(CHAT_LOG_MAX_MESSAGES);
    expect(messages[0]!.id).toBe("6");
    expect(messages.at(-1)!.id).toBe(String(CHAT_LOG_MAX_MESSAGES + 5));
  });

  it("replaces a notice with the next one, and ignores `empty`", () => {
    store().addNotice("rate_limited");
    const first = store().notices[0]!;
    store().addNotice("slow_mode", 2000);
    expect(store().notices).toHaveLength(1);
    expect(store().notices[0]).toMatchObject({ reason: "slow_mode", retryAfterMs: 2000 });
    expect(store().notices[0]!.id).toBeGreaterThan(first.id);
    store().addNotice("empty");
    expect(store().notices[0]!.reason).toBe("slow_mode");
  });

  it("clears a notice by id and leaves a newer one alone", () => {
    store().addNotice("duplicate");
    const old = store().notices[0]!.id;
    store().addNotice("duplicate");
    store().clearNotice(old);
    expect(store().notices).toHaveLength(1);
    store().clearNotice(store().notices[0]!.id);
    expect(store().notices).toEqual([]);
  });

  it("counts unread only while the panel is closed, never for own messages, and resets on open", () => {
    store().addMessage(message(1));
    store().addMessage(message(2), true);
    store().addMessage(message(3));
    expect(store().unread).toBe(2);
    store().setPanelOpen(true);
    expect(store().unread).toBe(0);
    store().addMessage(message(4));
    expect(store().unread).toBe(0);
    store().setPanelOpen(false);
    expect(store().unread).toBe(0);
  });

  it("remembers the last message per sender and forgets a sender who left", () => {
    store().addMessage(message(1, "a"));
    store().addMessage(message(2, "b"));
    store().addMessage(message(3, "a"));
    expect(store().lastBySender["a"]).toMatchObject({ id: "3", text: "m3", at: 3 });
    expect(store().lastBySender["a"]!.shownAt).toBeGreaterThan(0);
    expect(store().lastBySender["b"]).toMatchObject({ id: "2", text: "m2", at: 2 });
    store().removeSender("a");
    expect(store().lastBySender["a"]).toBeUndefined();
    expect(store().lastBySender["b"]).toBeDefined();
  });

  it("clear empties the log, notices, unread and bubbles", () => {
    store().addMessage(message(1));
    store().addNotice("too_long");
    store().clear();
    expect(store()).toMatchObject({ messages: [], notices: [], unread: 0, lastBySender: {} });
  });
});
