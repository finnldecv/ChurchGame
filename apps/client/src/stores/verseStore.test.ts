import { beforeEach, describe, expect, it } from "vitest";
import type { TodaysVerse } from "@church/shared";
import { useVerseStore } from "./verseStore";

const verse = (date: string): TodaysVerse => ({
  date,
  language: "en",
  reference: "TEST 0:1",
  text: "Not scripture.",
});

const state = () => useVerseStore.getState();

describe("verseStore", () => {
  beforeEach(() => state().reset());

  it("starts a fetch, then holds the verse", () => {
    expect(state().begin("2026-12-18")).toBe(true);
    expect(state().status).toBe("loading");
    state().finish(verse("2026-12-18"));
    expect(state().status).toBe("ready");
    expect(state().verse?.date).toBe("2026-12-18");
  });

  it("does not start a second fetch while one runs", () => {
    expect(state().begin("2026-12-18")).toBe(true);
    expect(state().begin("2026-12-18")).toBe(false);
  });

  it("reuses today's verse", () => {
    state().begin("2026-12-18");
    state().finish(verse("2026-12-18"));
    expect(state().begin("2026-12-18")).toBe(false);
    expect(state().status).toBe("ready");
  });

  it("fetches again when the date changes, hiding the old verse until it arrives", () => {
    state().begin("2026-12-18");
    state().finish(verse("2026-12-18"));
    expect(state().begin("2026-12-19")).toBe(true);
    expect(state().status).toBe("loading");
    state().finish(verse("2026-12-19"));
    expect(state().verse?.date).toBe("2026-12-19");
  });

  it("shows the error when the first fetch fails, and allows a retry", () => {
    state().begin("2026-12-18");
    state().fail("2026-12-18");
    expect(state().status).toBe("error");
    expect(state().verse).toBeNull();
    expect(state().begin("2026-12-18")).toBe(true);
  });

  it("keeps an older verse of today when a refetch fails", () => {
    state().begin("2026-12-18");
    state().finish(verse("2026-12-18"));
    state().fail("2026-12-18");
    expect(state().status).toBe("ready");
    expect(state().verse?.date).toBe("2026-12-18");
  });

  it("does not show yesterday's verse as today's after a failed fetch", () => {
    state().begin("2026-12-18");
    state().finish(verse("2026-12-18"));
    state().begin("2026-12-19");
    state().fail("2026-12-19");
    expect(state().status).toBe("error");
  });

  it("opens and closes the card", () => {
    state().openCard();
    expect(state().open).toBe(true);
    state().closeCard();
    expect(state().open).toBe(false);
  });
});
