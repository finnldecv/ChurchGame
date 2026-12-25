import { afterEach, describe, expect, it, vi } from "vitest";
import { ACCOUNT_LINK_PATH } from "@church/shared";
import { requestAccountLink } from "./accountApi";

const userId = "11111111-1111-4111-8111-111111111111";

function answer(status: number, body: unknown) {
  const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () =>
    Response.json(body, { status }),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => vi.unstubAllGlobals());

describe("requestAccountLink", () => {
  it("sends the session token as bearer and the guest token in the body", async () => {
    const fetch = answer(200, { data: { userId } });
    await requestAccountLink("a.b.c", "guest.token");
    const [url, init] = fetch.mock.calls[0]!;
    expect(url.endsWith(ACCOUNT_LINK_PATH)).toBe(true);
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer a.b.c");
    expect(JSON.parse(init.body as string)).toEqual({ guestToken: "guest.token" });
  });

  it("leaves the guest token out when there is none", async () => {
    const fetch = answer(200, { data: { userId } });
    await requestAccountLink("a.b.c", null);
    expect(JSON.parse(fetch.mock.calls[0]![1].body as string)).toEqual({});
  });

  it("throws the server's code", async () => {
    answer(403, { error: { code: "FORBIDDEN", message: "no" } });
    await expect(requestAccountLink("a.b.c", null)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
