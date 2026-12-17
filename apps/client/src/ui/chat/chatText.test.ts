import { describe, expect, it } from "vitest";
import { CHAT_REJECTION_REASONS } from "@church/shared";
import { chatLength, noticeText, showCounter, truncateForBubble, unreadLabel } from "./chatText";

describe("truncateForBubble", () => {
  it("leaves short text alone", () => {
    expect(truncateForBubble("hello", 80)).toBe("hello");
    expect(truncateForBubble("a".repeat(80), 80)).toBe("a".repeat(80));
  });

  it("cuts long text to the limit, ellipsis included", () => {
    const result = truncateForBubble("a".repeat(200), 80);
    expect([...result]).toHaveLength(80);
    expect(result.endsWith("…")).toBe(true);
  });

  it("does not split an emoji and drops the space before the ellipsis", () => {
    const emoji = "😀".repeat(100);
    const cut = truncateForBubble(emoji, 10);
    expect([...cut]).toHaveLength(10);
    expect(cut).toBe(`${"😀".repeat(9)}…`);
    expect(truncateForBubble("hello world again", 7)).toBe("hello…");
  });
});

describe("chatLength and showCounter", () => {
  it("counts code points", () => {
    expect(chatLength("a😀b")).toBe(3);
  });
  it("shows the counter from 150", () => {
    expect(showCounter(149)).toBe(false);
    expect(showCounter(150)).toBe(true);
  });
});

describe("unreadLabel", () => {
  it("is empty for none, the number up to 9, then 9+", () => {
    expect(unreadLabel(0)).toBe("");
    expect(unreadLabel(3)).toBe("3");
    expect(unreadLabel(9)).toBe("9");
    expect(unreadLabel(10)).toBe("9+");
  });
});

describe("noticeText", () => {
  it("has the fixed strings", () => {
    expect(noticeText("rate_limited")).toBe("You're sending messages too fast.");
    expect(noticeText("slow_mode", 1200)).toBe("Slow mode is on. Try again in 2 s.");
    expect(noticeText("slow_mode")).toBe("Slow mode is on. Try again in 1 s.");
  });
  it("has text for every reason except empty", () => {
    for (const reason of CHAT_REJECTION_REASONS) {
      expect(noticeText(reason) === "").toBe(reason === "empty");
    }
  });
});
