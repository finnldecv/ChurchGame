import { describe, expect, it } from "vitest";
import { httpBaseUrl } from "./api";

describe("httpBaseUrl", () => {
  it("maps ws to http and wss to https", () => {
    expect(httpBaseUrl("ws://localhost:2567")).toBe("http://localhost:2567");
    expect(httpBaseUrl("wss://play.example.com/")).toBe("https://play.example.com");
  });
});
