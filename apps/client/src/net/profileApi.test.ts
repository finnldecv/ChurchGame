import { beforeEach, describe, expect, it, vi } from "vitest";
import { useProfileStore } from "../stores/profileStore";
import { refreshProfile, requestProfile } from "./profileApi";

const profile = {
  displayName: "Ann",
  avatar: null,
  unlockedItems: [],
  isAccount: true,
  streak: 1,
  badges: [],
};

describe("requestProfile", () => {
  it("sends the bearer token and reads the profile", async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ data: profile })));
    vi.stubGlobal("fetch", fetch);
    expect(await requestProfile("a.b.c")).toEqual(profile);
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/profile$/),
      expect.objectContaining({ headers: { authorization: "Bearer a.b.c" } }),
    );
    vi.unstubAllGlobals();
  });
});

describe("refreshProfile", () => {
  beforeEach(() => useProfileStore.getState().reset());

  const request = vi.fn(async () => profile);
  const deps = {
    accountToken: async () => null as string | null,
    guestToken: () => "g.t" as string | null,
    request,
  };
  const state = () => useProfileStore.getState();

  it("asks as the account when there is one, else as the guest", async () => {
    await refreshProfile({ ...deps, accountToken: async () => "a.b.c" });
    expect(request).toHaveBeenLastCalledWith("a.b.c");
    await refreshProfile(deps);
    expect(request).toHaveBeenLastCalledWith("g.t");
    expect(state()).toMatchObject({ status: "ready", profile });
  });

  it("asks nothing for a device that has never played", async () => {
    request.mockClear();
    await refreshProfile({ ...deps, guestToken: () => null });
    expect(request).not.toHaveBeenCalled();
    expect(state().status).toBe("ready");
    expect(state().profile).toEqual({
      displayName: null,
      avatar: null,
      unlockedItems: [],
      isAccount: false,
      streak: 0,
      badges: [],
    });
  });

  it("drops the old profile while loading, and says unavailable on failure", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await refreshProfile(deps);
    const failing = refreshProfile({
      ...deps,
      accountToken: async () => {
        throw new Error("account_unavailable");
      },
    });
    expect(state()).toMatchObject({ status: "loading", profile: undefined });
    await failing;
    expect(state()).toMatchObject({ status: "unavailable", profile: undefined });
    vi.restoreAllMocks();
  });

  it("gives up on an answer that never comes", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await refreshProfile({ ...deps, request: () => new Promise(() => {}), timeoutMs: 10 });
    expect(state().status).toBe("unavailable");
    vi.restoreAllMocks();
  });

  it("ignores an answer that a newer request or a reset overtook", async () => {
    let answer: (value: typeof profile) => void = () => {};
    const slow = refreshProfile({
      ...deps,
      request: () => new Promise((resolve) => (answer = resolve)),
    });
    await vi.waitFor(() => expect(state().status).toBe("loading"));
    state().reset();
    await Promise.resolve();
    answer(profile);
    await slow;
    expect(state()).toMatchObject({ status: "idle", profile: undefined });
  });
});
