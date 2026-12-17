import { afterEach, describe, expect, it, vi } from "vitest";
import { sendChat, setChatSend } from "./chatSender";

describe("sendChat", () => {
  afterEach(() => setChatSend(undefined));

  it("trims the text and sends it", () => {
    const send = vi.fn();
    setChatSend(send);
    expect(sendChat("  hello  ")).toBe(true);
    expect(send).toHaveBeenCalledExactlyOnceWith("hello");
  });

  it("sends nothing for empty or blank text", () => {
    const send = vi.fn();
    setChatSend(send);
    expect(sendChat("")).toBe(false);
    expect(sendChat("   \n ")).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });

  it("sends nothing when not joined", () => {
    expect(sendChat("hello")).toBe(false);
  });
});
