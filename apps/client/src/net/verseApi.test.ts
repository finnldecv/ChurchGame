import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TodaysVerse } from "@church/shared";
import { useVerseStore } from "../stores/verseStore";
import { ensureTodaysVerse } from "./verseApi";

const verse = (date: string): TodaysVerse => ({
  date,
  language: "en",
  reference: "TEST 0:1",
  text: "Not scripture.",
});
const at = (day: number) => () => Date.UTC(2026, 11, day, 12);

describe("ensureTodaysVerse", () => {
  beforeEach(() => useVerseStore.getState().reset());

  it("fetches once a day and reuses the verse", async () => {
    const fetchVerse = vi.fn(async () => verse("2026-12-18"));
    await ensureTodaysVerse(fetchVerse, at(18));
    await ensureTodaysVerse(fetchVerse, at(18));
    expect(fetchVerse).toHaveBeenCalledTimes(1);
    expect(useVerseStore.getState().verse?.reference).toBe("TEST 0:1");
  });

  it("fetches again the next day", async () => {
    const fetchVerse = vi.fn(async (): Promise<TodaysVerse> => verse("2026-12-18"));
    await ensureTodaysVerse(fetchVerse, at(18));
    fetchVerse.mockResolvedValue(verse("2026-12-19"));
    await ensureTodaysVerse(fetchVerse, at(19));
    expect(fetchVerse).toHaveBeenCalledTimes(2);
    expect(useVerseStore.getState().verse?.date).toBe("2026-12-19");
  });

  it("does not throw on failure, and tries again on the next call", async () => {
    const fetchVerse = vi.fn(async (): Promise<TodaysVerse> => {
      throw new Error("down");
    });
    await ensureTodaysVerse(fetchVerse, at(18));
    expect(useVerseStore.getState().status).toBe("error");
    fetchVerse.mockResolvedValue(verse("2026-12-18"));
    await ensureTodaysVerse(fetchVerse, at(18));
    expect(useVerseStore.getState().status).toBe("ready");
    expect(fetchVerse).toHaveBeenCalledTimes(2);
  });
});
