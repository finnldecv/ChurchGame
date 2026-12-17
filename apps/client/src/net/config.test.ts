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
