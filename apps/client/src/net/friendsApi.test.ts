// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FriendItem } from "@church/shared";
import { useFriendStore } from "../stores/friendStore";
import { ApiError } from "./api";
import { changeFriend, refreshFriends } from "./friendsApi";

const item: FriendItem = {
  id: "f1",
  name: "Bob",
  userKey: "k",
  status: "pending",
  incoming: true,
};

describe("friends in the store", () => {
  beforeEach(() => {
    useFriendStore.getState().reset();
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it("asks nothing for a guest, and forgets any old list", async () => {
    useFriendStore.setState({ status: "ready", items: [item] });
    const list = vi.fn();
    await refreshFriends({ signedIn: () => false, list });
    expect(list).not.toHaveBeenCalled();
    expect(useFriendStore.getState()).toMatchObject({ status: "idle", items: [] });
  });

  it("loads the list, and says so when it cannot", async () => {
    await refreshFriends({ signedIn: () => true, list: async () => [item] });
    expect(useFriendStore.getState()).toMatchObject({ status: "ready", items: [item] });
    await refreshFriends({
      signedIn: () => true,
      list: async () => {
        throw new Error("offline");
      },
    });
    expect(useFriendStore.getState()).toMatchObject({ status: "error", items: [] });
  });

  it("lets only the newest answer in", async () => {
    let release: (items: FriendItem[]) => void = () => {};
    const slow = refreshFriends({
      signedIn: () => true,
      list: () => new Promise((resolve) => (release = resolve)),
    });
    await refreshFriends({ signedIn: () => true, list: async () => [] });
    release([item]);
    await slow;
    expect(useFriendStore.getState().items).toEqual([]);
  });

  it("marks a row busy while it changes, then reads the list again", async () => {
    const reload = vi.fn(async () => {});
    const done = changeFriend(
      "f1",
      async () => {
        expect(useFriendStore.getState().busyIds.has("f1")).toBe(true);
      },
      reload,
    );
    await done;
    expect(useFriendStore.getState().busyIds.size).toBe(0);
    expect(reload).toHaveBeenCalledOnce();
  });

  it("shows the server's line when a change is refused", async () => {
    await changeFriend(
      "f1",
      async () => {
        throw new ApiError("RATE_LIMITED", "A friends list is full.", 429);
      },
      async () => {},
    );
    expect(useFriendStore.getState().actionError).toBe("A friends list is full.");
  });
});
