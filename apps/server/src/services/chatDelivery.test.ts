import { describe, expect, it } from "vitest";
import { MESSAGE, type ChatMessage } from "@church/shared";
import { chatRecipients, deliverChat, type ChatRecipient } from "./chatDelivery";

function fakeClient(sessionId: string) {
  const sent: Array<{ type: string; message: unknown }> = [];
  const client: ChatRecipient = {
    sessionId,
    send: (type, message) => sent.push({ type, message }),
  };
  return { client, sent };
}

const payload: ChatMessage = { id: "1", senderId: "a", name: "Ann", text: "hi", at: 1 };

describe("chatDelivery", () => {
  it("returns every client, the sender included, by default", () => {
    const a = fakeClient("a");
    const b = fakeClient("b");
    expect(chatRecipients([a.client, b.client], a.client)).toEqual([a.client, b.client]);
  });

  it("sends one chatMessage to each recipient", () => {
    const a = fakeClient("a");
    const b = fakeClient("b");
    const count = deliverChat([a.client, b.client], a.client, payload);
    expect(count).toBe(2);
    expect(a.sent).toEqual([{ type: MESSAGE.chatMessage, message: payload }]);
    expect(b.sent).toEqual([{ type: MESSAGE.chatMessage, message: payload }]);
  });

  it("skips the clients a filter refuses (the Spec 17 seam)", () => {
    const a = fakeClient("a");
    const b = fakeClient("b");
    const c = fakeClient("c");
    const count = deliverChat(
      [a.client, b.client, c.client],
      a.client,
      payload,
      (recipient) => recipient.sessionId !== "b",
    );
    expect(count).toBe(2);
    expect(b.sent).toEqual([]);
    expect(c.sent).toHaveLength(1);
  });

  it("sends nothing to an empty room", () => {
    const a = fakeClient("a");
    expect(deliverChat([], a.client, payload)).toBe(0);
  });
});
