import { describe, expect, it } from "vitest";
import { DEFAULT_SERVER_PORT } from "@church/shared";
import { parseNetConfig } from "./config";

describe("parseNetConfig", () => {
  it("uses the default server URL when unset", () => {
    expect(parseNetConfig({}).serverUrl).toBe(`ws://localhost:${DEFAULT_SERVER_PORT}`);
  });

  it("accepts a valid ws/wss URL", () => {
    expect(parseNetConfig({ VITE_SERVER_URL: "wss://example.com" }).serverUrl).toBe(
      "wss://example.com",
    );
  });

  it("rejects an http URL", () => {
    expect(() => parseNetConfig({ VITE_SERVER_URL: "http://localhost:2567" })).toThrow();
  });
});

describe("parseNetConfig accounts", () => {
  it("has no publishable key when unset or empty", () => {
    expect(parseNetConfig({}).clerkPublishableKey).toBeUndefined();
    expect(parseNetConfig({ VITE_CLERK_PUBLISHABLE_KEY: "" }).clerkPublishableKey).toBeUndefined();
  });

  it("takes a publishable key and refuses anything else, such as a secret key", () => {
    const key = "pk_test_abc";
    expect(parseNetConfig({ VITE_CLERK_PUBLISHABLE_KEY: key }).clerkPublishableKey).toBe(key);
    expect(() => parseNetConfig({ VITE_CLERK_PUBLISHABLE_KEY: "sk_test_abc" })).toThrow();
  });
});
