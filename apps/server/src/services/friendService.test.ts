import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  FRIENDS_MAX,
  FRIEND_PENDING_SENT_MAX,
  FRIEND_REQUEST_LIMIT_WINDOW_SECONDS,
} from "@church/shared";
import { createFriendService } from "./friendService";
import { createMemoryFriendStore } from "./friendStore";
import { createPresenceService } from "./presenceService";
import { deriveUserKey } from "./userKey";

const SECRET = "test-secret-test-secret-test-secret-1234";
const WINDOW_MS = FRIEND_REQUEST_LIMIT_WINDOW_SECONDS * 1000;

function setup() {
  let now = 0;
  const store = createMemoryFriendStore();
  const presence = createPresenceService();
  const service = createFriendService({ store, presence, secret: SECRET, now: () => now });
  const member = (userId: string) => ({ userId, isAccount: true });
  const guest = (userId: string) => ({ userId, isAccount: false });
  /** `from` asks `to`; both are accounts unless said otherwise. */
  const ask = (from: string, to: string, blocked = false) =>
    service.request({ from: member(from), to: member(to), blocked });
  const later = () => {
    now += WINDOW_MS;
  };
  const join = (userId: string, hall = 1) => {
    presence.enter(userId, {
      userId,
      userKey: deriveUserKey(userId, SECRET),
      roomId: `room-${hall}`,
      hall,
    });
    presence.setBlocked(userId, new Set());
  };
  const list = async (userId: string) => (await service.list(userId))!;
  const onlyId = async (userId: string) => (await list(userId))[0]!.id;
  return { store, presence, service, member, guest, ask, later, join, list, onlyId };
}

const ok = { ok: true };
const no = (reason: string) => ({ ok: false, reason });

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("friend requests", () => {
  it("stores one pending row, incoming for the other side only", async () => {
    const { store, ask, list } = setup();
    store.setName("ann", "Ann");
    store.setName("bob", "Bob");
    expect(await ask("bob", "ann")).toEqual(ok);
    expect(store.records).toHaveLength(1);
    expect(store.records[0]).toMatchObject({
      userLowId: "ann",
      userHighId: "bob",
      requestedById: "bob",
      status: "pending",
    });
    expect(await list("ann")).toEqual([
      {
        id: store.records[0]!.id,
        name: "Bob",
        userKey: deriveUserKey("bob", SECRET),
        status: "pending",
        incoming: true,
      },
    ]);
    expect((await list("bob"))[0]).toMatchObject({ name: "Ann", incoming: false });
  });

  it("needs both sides to be accounts, and someone to ask", async () => {
    const { store, service, member, guest } = setup();
    const request = (from: ReturnType<typeof member>, to: ReturnType<typeof member> | null) =>
      service.request({ from, to, blocked: false });
    expect(await request(guest("g"), member("a"))).toEqual(no("not_member"));
    expect(await request(member("a"), guest("g"))).toEqual(no("target_not_member"));
    expect(await request(member("a"), null)).toEqual(no("not_found"));
    expect(await request(member("b"), member("b"))).toEqual(no("self"));
    expect(store.records).toHaveLength(0);
  });

  it("answers ok and stores nothing when there is a block", async () => {
    const { store, ask } = setup();
    expect(await ask("ann", "bob", true)).toEqual(ok);
    expect(store.records).toHaveLength(0);
  });

  it("answers already for a request sent twice, and for a friend", async () => {
    const { ask, service, onlyId } = setup();
    await ask("ann", "bob");
    expect(await ask("ann", "bob")).toEqual(no("already"));
    await service.accept("bob", await onlyId("bob"));
    expect(await ask("bob", "ann")).toEqual(no("already"));
  });

  it("accepts theirs when two people ask each other", async () => {
    const { store, ask } = setup();
    await ask("ann", "bob");
    expect(await ask("bob", "ann")).toEqual(ok);
    expect(store.records).toHaveLength(1);
    expect(store.records[0]!.status).toBe("accepted");
  });

  it("limits requests per sender, over time", async () => {
    const { ask, later } = setup();
    for (const to of ["b", "c", "d"]) expect(await ask("a", to)).toEqual(ok);
    expect(await ask("a", "e")).toEqual(no("rate_limited"));
    expect(await ask("x", "e")).toEqual(ok);
    later();
    expect(await ask("a", "e")).toEqual(ok);
  });

  it(`holds a sender at ${FRIEND_PENDING_SENT_MAX} unanswered requests`, async () => {
    const { store, ask, later } = setup();
    for (let i = 0; i < FRIEND_PENDING_SENT_MAX; i++) {
      later();
      await ask("ann", `p${i}`);
    }
    later();
    expect(await ask("ann", "one-more")).toEqual(no("limit"));
    expect(store.records).toHaveLength(FRIEND_PENDING_SENT_MAX);
  });

  it(`refuses a request from, or to, someone with ${FRIENDS_MAX} friends`, async () => {
    const { store, ask, later } = setup();
    for (let i = 0; i < FRIENDS_MAX; i++) await store.seed("full", `f${i}`, "accepted");
    expect(await ask("full", "new")).toEqual(no("limit"));
    later();
    expect(await ask("new", "full")).toEqual(no("limit"));
  });

  it("answers unavailable without a database, and when it fails", async () => {
    const { store, service, ask } = setup();
    store.offline = true;
    expect(await ask("a", "b")).toEqual(no("unavailable"));
    expect(await service.list("a")).toBeNull();
    store.offline = false;
    store.failAll = true;
    expect(await ask("a", "b")).toEqual(no("unavailable"));
    expect(await service.list("a")).toBeNull();
    expect(await service.accept("a", "x")).toBe("unavailable");
    expect(await service.remove("a", "x")).toBe("unavailable");
    expect(await service.hall("a", "x")).toEqual(no("unavailable"));
  });
});

describe("accept and remove", () => {
  it("lets only the person asked accept", async () => {
    const { ask, service, onlyId, list } = setup();
    await ask("ann", "bob");
    const id = await onlyId("bob");
    expect(await service.accept("ann", id)).toBe("not_found");
    expect(await service.accept("cy", id)).toBe("not_found");
    expect(await service.accept("bob", id)).toBe("ok");
    expect((await list("ann"))[0]).toMatchObject({ status: "accepted", incoming: false });
    expect(await service.accept("bob", id)).toBe("not_found");
  });

  it("will not accept past the friend limit", async () => {
    const { store, ask, service, list } = setup();
    await ask("ann", "bob");
    const id = (await list("bob"))[0]!.id;
    for (let i = 0; i < FRIENDS_MAX; i++) await store.seed("bob", `f${i}`, "accepted");
    expect(await service.accept("bob", id)).toBe("limit");
  });

  it("lets either side remove, which covers decline and cancel, and nobody else", async () => {
    const { store, ask, service, onlyId } = setup();
    await ask("ann", "bob");
    const id = await onlyId("bob");
    expect(await service.remove("cy", id)).toBe("not_found");
    expect(await service.remove("bob", id)).toBe("ok");
    expect(store.records).toHaveLength(0);
    expect(await service.remove("bob", id)).toBe("not_found");
    await ask("ann", "bob");
    expect(await service.remove("ann", await onlyId("ann"))).toBe("ok");
    expect(store.records).toHaveLength(0);
  });
});

describe("friend's hall", () => {
  async function friends() {
    const t = setup();
    await t.ask("ann", "bob");
    const id = await t.onlyId("bob");
    t.join("ann");
    t.join("bob", 2);
    return { ...t, id };
  }

  it("is shown only to an accepted friend", async () => {
    const { service, list, id } = await friends();
    expect((await list("ann"))[0]!.hall).toBeUndefined();
    expect(await service.hall("ann", id)).toEqual(no("not_found"));
    await service.accept("bob", id);
    expect((await list("ann"))[0]!.hall).toBe(2);
    expect(await service.hall("ann", id)).toEqual({
      ok: true,
      value: { roomId: "room-2", hall: 2 },
    });
    expect(await service.hall("cy", id)).toEqual(no("not_found"));
  });

  it("is gone when the friend leaves or either blocks", async () => {
    const { service, presence, list, id } = await friends();
    await service.accept("bob", id);
    presence.setBlocked("bob", new Set([deriveUserKey("ann", SECRET)]));
    expect((await list("ann"))[0]!.hall).toBeUndefined();
    expect((await list("bob"))[0]!.hall).toBeUndefined();
    expect(await service.hall("ann", id)).toEqual(no("not_found"));
    presence.setBlocked("bob", new Set());
    presence.leave("bob");
    expect(await service.hall("ann", id)).toEqual(no("not_found"));
  });
});
