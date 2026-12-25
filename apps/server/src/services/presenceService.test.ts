import { describe, expect, it } from "vitest";
import { createPresenceService } from "./presenceService";

function setup() {
  const presence = createPresenceService();
  const enter = (session: string, userId: string, roomId = "r1", hall = 1) =>
    presence.enter(session, { userId, userKey: `key-${userId}`, roomId, hall });
  /** Joined and block list received, as every real client is a moment after joining. */
  const join = (
    session: string,
    userId: string,
    roomId = "r1",
    hall = 1,
    blocked: string[] = [],
  ) => {
    enter(session, userId, roomId, hall);
    presence.setBlocked(session, new Set(blocked));
  };
  return { presence, enter, join };
}

describe("presenceService", () => {
  it("says which hall a present friend is in", () => {
    const { presence, join } = setup();
    join("a", "ann");
    join("b", "bob", "r2", 2);
    expect(presence.hallOf("ann", "bob")).toEqual({ roomId: "r2", hall: 2 });
    expect(presence.hallOf("ann", "cy")).toBeNull();
  });

  it("shows nothing to someone who is not in a hall", () => {
    const { presence, join } = setup();
    join("b", "bob");
    expect(presence.hallOf("ann", "bob")).toBeNull();
  });

  it("waits for both block lists before showing a hall", () => {
    const { presence, enter, join } = setup();
    join("a", "ann");
    enter("b", "bob");
    expect(presence.hallOf("ann", "bob")).toBeNull();
    expect(presence.hallOf("bob", "ann")).toBeNull();
    presence.setBlocked("b", new Set());
    expect(presence.hallOf("ann", "bob")).not.toBeNull();
  });

  it("hides both halls when either side blocks the other", () => {
    const { presence, join } = setup();
    join("a", "ann", "r1", 1, ["key-bob"]);
    join("b", "bob");
    expect(presence.hallOf("ann", "bob")).toBeNull();
    expect(presence.hallOf("bob", "ann")).toBeNull();
    presence.setBlocked("a", new Set());
    expect(presence.hallOf("bob", "ann")).not.toBeNull();
  });

  it("gives the newest hall, and the older one again when that is left", () => {
    const { presence, join } = setup();
    join("a", "ann");
    join("b1", "bob", "r1", 1);
    join("b2", "bob", "r2", 2);
    expect(presence.hallOf("ann", "bob")?.hall).toBe(2);
    presence.leave("b2");
    expect(presence.hallOf("ann", "bob")?.hall).toBe(1);
  });

  it("keeps nothing once everyone has left", () => {
    const { presence, join } = setup();
    join("a", "ann");
    join("b", "bob");
    presence.leave("a");
    presence.leave("b");
    presence.leave("b");
    expect(presence.size()).toBe(0);
  });

  it("ignores a list for a session it does not know", () => {
    const { presence } = setup();
    presence.setBlocked("ghost", new Set(["key-ann"]));
    expect(presence.size()).toBe(0);
  });
});
