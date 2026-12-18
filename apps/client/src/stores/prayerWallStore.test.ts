import { beforeEach, describe, expect, it } from "vitest";
import type { PrayerRequestItem } from "@church/shared";
import { usePrayerWallStore } from "./prayerWallStore";

let counter = 0;
function item(over: Partial<PrayerRequestItem> = {}): PrayerRequestItem {
  counter += 1;
  return {
    id: `id-${counter}`,
    text: `request ${counter}`,
    createdAt: new Date(Date.UTC(2026, 11, 18, 12, 0, counter)).toISOString(),
    prayedCount: 0,
    prayedByMe: false,
    mine: false,
    ...over,
  };
}

const store = () => usePrayerWallStore.getState();
const ids = () => store().items.map((i) => i.id);

describe("prayerWallStore", () => {
  beforeEach(() => {
    counter = 0;
    store().reset();
  });

  it("loads a first page, newest first", () => {
    const a = item();
    const b = item();
    const ticket = store().beginLoad();
    expect(store().load).toBe("loading");
    store().finishLoad(ticket, [a, b], "next");
    expect(store().load).toBe("ready");
    expect(ids()).toEqual([b.id, a.id]);
    expect(store().nextCursor).toBe("next");
  });

  it("appends a page without repeating items", () => {
    const [a, b, c] = [item(), item(), item()];
    store().finishLoad(store().beginLoad(), [c, b], "next");
    const more = store().beginMore();
    expect(more).not.toBeNull();
    store().finishMore(more!, [b, a], null);
    expect(ids()).toEqual([c.id, b.id, a.id]);
    expect(store().nextCursor).toBeNull();
    expect(store().loadingMore).toBe(false);
  });

  it("does not start a second 'load more' while one runs, or without a cursor", () => {
    store().finishLoad(store().beginLoad(), [item()], null);
    expect(store().beginMore()).toBeNull();
    store().finishLoad(store().beginLoad(), [item()], "next");
    expect(store().beginMore()).not.toBeNull();
    expect(store().beginMore()).toBeNull();
  });

  it("adds a new post at the top, clears the compose box and ends posting", () => {
    store().finishLoad(store().beginLoad(), [item()], null);
    store().setText("hello");
    expect(store().beginPost()).toBe(true);
    expect(store().beginPost()).toBe(false);
    const posted = item({ mine: true, status: "approved" });
    store().finishPost(posted);
    expect(ids()[0]).toBe(posted.id);
    expect(store().text).toBe("");
    expect(store().posting).toBe(false);
  });

  it("keeps the text and shows the message when a post fails", () => {
    store().setText("keep me");
    store().beginPost();
    store().failPost("nope");
    expect(store().text).toBe("keep me");
    expect(store().postError).toBe("nope");
    expect(store().posting).toBe(false);
    store().setText("keep me!");
    expect(store().postError).toBeNull();
  });

  it("marks an item prayed with the server's count", () => {
    const a = item({ prayedCount: 3 });
    store().finishLoad(store().beginLoad(), [a], null);
    store().markPrayed(a.id, 4);
    expect(store().items[0]).toMatchObject({ prayedByMe: true, prayedCount: 4 });
  });

  it("removes an item after deleting", () => {
    const [a, b] = [item(), item()];
    store().finishLoad(store().beginLoad(), [b, a], null);
    store().remove(a.id);
    expect(ids()).toEqual([b.id]);
  });

  it("tracks busy ids", () => {
    store().setBusy("x", true);
    expect(store().busyIds.has("x")).toBe(true);
    store().setBusy("x", false);
    expect(store().busyIds.has("x")).toBe(false);
  });

  it("shows an error state for a failed load and recovers on a new load", () => {
    store().failLoad(store().beginLoad(), "Could not load");
    expect(store().load).toBe("error");
    expect(store().loadError).toBe("Could not load");
    const a = item();
    store().finishLoad(store().beginLoad(), [a], null);
    expect(store().load).toBe("ready");
    expect(store().loadError).toBeNull();
  });

  it("shows a 'load more' error without losing the list", () => {
    const a = item();
    store().finishLoad(store().beginLoad(), [a], "next");
    const more = store().beginMore()!;
    store().failMore(more, "failed");
    expect(store().moreError).toBe("failed");
    expect(ids()).toEqual([a.id]);
    expect(store().beginMore()).not.toBeNull(); // can try again
  });

  it("ignores the answer of an older load", () => {
    const first = store().beginLoad();
    const second = store().beginLoad();
    store().finishLoad(first, [item()], null);
    expect(store().load).toBe("loading");
    store().finishLoad(second, [], null);
    expect(store().load).toBe("ready");
    expect(store().items).toEqual([]);
  });

  it("ignores a late answer after the wall was closed", () => {
    const ticket = store().beginLoad();
    store().closeWall();
    store().finishLoad(ticket, [item()], null);
    expect(store().items).toEqual([]);
    expect(store().load).toBe("idle");
  });

  it("does not duplicate or drop a post made while a refresh was in flight", () => {
    const old = item();
    store().finishLoad(store().beginLoad(), [old], null);
    const ticket = store().beginLoad(); // Refresh pressed
    const posted = item({ mine: true });
    store().finishPost(posted); // the post lands before the refresh answers
    // The refresh answer was computed before the post: it does not have it.
    store().finishLoad(ticket, [old], null);
    expect(ids()).toEqual([posted.id, old.id]);
    // And when the answer does include it, it still appears once.
    const ticket2 = store().beginLoad();
    store().finishLoad(ticket2, [posted, old], null);
    expect(ids()).toEqual([posted.id, old.id]);
  });

  it("keeps a prayer pressed while a refresh was in flight", () => {
    const a = item({ prayedCount: 1 });
    store().finishLoad(store().beginLoad(), [a], null);
    const ticket = store().beginLoad();
    store().markPrayed(a.id, 2);
    store().finishLoad(ticket, [a], null); // stale: says not prayed, count 1
    expect(store().items[0]).toMatchObject({ prayedByMe: true, prayedCount: 2 });
  });

  it("does not bring back an item deleted while a refresh was in flight", () => {
    const a = item({ mine: true });
    store().finishLoad(store().beginLoad(), [a], null);
    const ticket = store().beginLoad();
    store().remove(a.id);
    store().finishLoad(ticket, [a], null);
    expect(store().items).toEqual([]);
  });

  it("clears everything on close", () => {
    store().openWall();
    store().setText("draft");
    store().finishLoad(store().beginLoad(), [item()], null);
    store().closeWall();
    expect(store()).toMatchObject({ open: false, items: [], text: "", load: "idle" });
  });
});
