import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "../stores/authStore";
import { ApiError } from "./api";
import { createAuthSession, type AuthProvider } from "./authSession";
import { ACCOUNT_BANNED_TEXT, LINK_FAILED_TEXT } from "./joinError";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
    has: (key: string) => data.has(key),
  };
}

const FLAG = "church.account";

function setup({ flag = false, configured = true } = {}) {
  const storage = memoryStorage(flag ? { [FLAG]: "1" } : {});
  const requestLink = vi.fn<(token: string, guestToken: string | null) => Promise<void>>(
    async () => undefined,
  );
  const provider = {
    getToken: vi.fn(async (): Promise<string | null> => "session.token.sig"),
    signOut: vi.fn(async () => undefined),
    mountSignIn: vi.fn(),
    unmountSignIn: vi.fn(),
  } satisfies AuthProvider;
  const session = createAuthSession({
    configured,
    storage,
    requestLink,
    guestToken: () => "guest.token",
    timeoutMs: 100,
  });
  const status = () => useAuthStore.getState().status;
  return { session, storage, requestLink, provider, status };
}

/** The bridge reporting that Clerk loaded, and whether there is a session. */
async function loaded(ctx: ReturnType<typeof setup>, signedIn: boolean) {
  ctx.session.setProvider(ctx.provider);
  await ctx.session.sessionChanged(signedIn);
}

describe("authSession", () => {
  beforeEach(() => useAuthStore.getState().reset());
  afterEach(() => vi.useRealTimers());

  it("is a plain guest with no flag: nothing to load, no account token", async () => {
    const ctx = setup();
    ctx.session.start();
    expect(ctx.status()).toBe("guest");
    expect(useAuthStore.getState().load).toBe(false);
    expect(await ctx.session.freshAccountToken()).toBeNull();
  });

  it("loads Clerk for a remembered session, then links and gives fresh tokens", async () => {
    const ctx = setup({ flag: true });
    ctx.session.start();
    expect(useAuthStore.getState()).toMatchObject({ load: true, status: "loading" });
    const token = ctx.session.freshAccountToken();
    await loaded(ctx, true);
    expect(ctx.status()).toBe("signedIn");
    expect(ctx.requestLink).toHaveBeenCalledWith("session.token.sig", "guest.token");
    expect(await token).toBe("session.token.sig");
    await ctx.session.freshAccountToken();
    // Asked again each time: a session token is short lived and never kept.
    expect(ctx.provider.getToken.mock.calls.length).toBeGreaterThanOrEqual(3);
  });

  it("forgets a remembered session that has ended", async () => {
    const ctx = setup({ flag: true });
    ctx.session.start();
    await loaded(ctx, false);
    expect(ctx.status()).toBe("guest");
    expect(ctx.storage.has(FLAG)).toBe(false);
    expect(await ctx.session.freshAccountToken()).toBeNull();
  });

  it("shows the sign-in form on request, and links once it succeeds", async () => {
    const ctx = setup();
    ctx.session.start();
    ctx.session.startSignIn();
    expect(useAuthStore.getState()).toMatchObject({ load: true, status: "loading" });
    await loaded(ctx, false);
    expect(ctx.status()).toBe("signingIn");
    expect(ctx.storage.has(FLAG)).toBe(true);
    await ctx.session.sessionChanged(true);
    expect(ctx.status()).toBe("signedIn");
    expect(ctx.requestLink).toHaveBeenCalledTimes(1);
  });

  it("goes back to guest from the form, and can open it again", async () => {
    const ctx = setup();
    ctx.session.start();
    ctx.session.startSignIn();
    await loaded(ctx, false);
    ctx.session.cancelSignIn();
    expect(ctx.status()).toBe("guest");
    expect(ctx.storage.has(FLAG)).toBe(false);
    ctx.session.startSignIn();
    expect(ctx.status()).toBe("signingIn");
  });

  it("shows a fixed message for a failed link and for a ban, and can retry", async () => {
    const ctx = setup({ flag: true });
    ctx.session.start();
    ctx.requestLink.mockRejectedValueOnce(new Error("Failed to fetch"));
    await loaded(ctx, true);
    expect(useAuthStore.getState()).toMatchObject({ status: "failed", message: LINK_FAILED_TEXT });
    await expect(ctx.session.freshAccountToken()).rejects.toThrow("account_unavailable");
    ctx.requestLink.mockRejectedValueOnce(new ApiError("FORBIDDEN", "no", 403));
    await ctx.session.retry();
    expect(useAuthStore.getState().message).toBe(ACCOUNT_BANNED_TEXT);
    await ctx.session.retry();
    expect(ctx.status()).toBe("signedIn");
  });

  it("gives up when Clerk never loads, and then offers guest play", async () => {
    vi.useFakeTimers();
    const ctx = setup({ flag: true });
    ctx.session.start();
    const token = expect(ctx.session.freshAccountToken()).rejects.toThrow("account_unavailable");
    await vi.advanceTimersByTimeAsync(101);
    await token;
    expect(ctx.status()).toBe("failed");
    ctx.session.playAsGuest();
    expect(await ctx.session.freshAccountToken()).toBeNull();
    // The session is kept: only this visit plays as a guest.
    expect(ctx.storage.has(FLAG)).toBe(true);
    expect(ctx.status()).toBe("guest");
  });

  it("fails rather than joining as someone else when the session gives no token", async () => {
    const ctx = setup({ flag: true });
    ctx.session.start();
    await loaded(ctx, true);
    ctx.provider.getToken.mockResolvedValue(null);
    await expect(ctx.session.freshAccountToken()).rejects.toThrow("account_unavailable");
  });

  it("signs out: forgets the flag and ends the provider's session", async () => {
    const ctx = setup({ flag: true });
    ctx.session.start();
    await loaded(ctx, true);
    await ctx.session.signOut();
    expect(ctx.storage.has(FLAG)).toBe(false);
    expect(ctx.status()).toBe("guest");
    expect(ctx.provider.signOut).toHaveBeenCalled();
    expect(await ctx.session.freshAccountToken()).toBeNull();
  });

  it("does nothing without a publishable key", async () => {
    const ctx = setup({ flag: true, configured: false });
    ctx.session.start();
    expect(useAuthStore.getState()).toMatchObject({ load: false, status: "guest" });
    expect(await ctx.session.freshAccountToken()).toBeNull();
  });
});
