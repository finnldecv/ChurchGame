import { describe, expect, it, vi } from "vitest";
import { INVALID_TOKEN_MESSAGE } from "@church/shared";
import { joinWithIdentity, type JoinIdentity } from "./authJoin";

const refused = () => new Error(INVALID_TOKEN_MESSAGE);

function identity(account: string | null) {
  const guests = ["g.1", "g.2"];
  return {
    accountToken: vi.fn(async () => account),
    guestToken: vi.fn(async () => guests.shift()!),
    dropGuestToken: vi.fn(),
    link: vi.fn(async () => undefined),
  } satisfies JoinIdentity;
}

describe("joinWithIdentity", () => {
  it("joins a guest with the guest token", async () => {
    const who = identity(null);
    const join = vi.fn(async (token: string) => token);
    expect(await joinWithIdentity(join, who)).toBe("g.1");
  });

  it("replaces a refused guest token once", async () => {
    const who = identity(null);
    const join = vi.fn().mockRejectedValueOnce(refused()).mockResolvedValue("room");
    expect(await joinWithIdentity(join, who)).toBe("room");
    expect(who.dropGuestToken).toHaveBeenCalledTimes(1);
    expect(join).toHaveBeenLastCalledWith("g.2");
    expect(who.link).not.toHaveBeenCalled();
  });

  it("joins an account with its session token, never touching the guest token", async () => {
    const who = identity("a.b.c");
    expect(await joinWithIdentity(async (token) => token, who)).toBe("a.b.c");
    expect(who.guestToken).not.toHaveBeenCalled();
  });

  it("links a refused account once and tries again", async () => {
    const who = identity("a.b.c");
    const join = vi.fn().mockRejectedValueOnce(refused()).mockResolvedValue("room");
    expect(await joinWithIdentity(join, who)).toBe("room");
    expect(who.link).toHaveBeenCalledTimes(1);
    expect(who.dropGuestToken).not.toHaveBeenCalled();
    expect(join).toHaveBeenCalledTimes(2);
  });

  it("does not retry any other refusal", async () => {
    const who = identity(null);
    const join = vi.fn().mockRejectedValue(new Error("banned"));
    await expect(joinWithIdentity(join, who)).rejects.toThrow("banned");
    expect(join).toHaveBeenCalledTimes(1);
    expect(who.dropGuestToken).not.toHaveBeenCalled();
  });
});
