import { describe, expect, it } from "vitest";
import { STREAM_ORDER, createAssetScheduler, streamQueue } from "./assetScheduler";

describe("streamQueue", () => {
  it("puts the nave first, then the garden, then the chapel", () => {
    expect(streamQueue(["area-chapel", "area-garden", "area-nave"])).toEqual([
      "area-nave",
      "area-garden",
      "area-chapel",
    ]);
  });

  it("keeps only the names asked for, areas before props before decor", () => {
    expect(streamQueue(["decor-tree", "prop-pew", "area-nave"])).toEqual([
      "area-nave",
      "prop-pew",
      "decor-tree",
    ]);
  });

  it("appends names it does not know, sorted, after the known ones", () => {
    expect(streamQueue(["zz-extra", "aa-extra", "area-nave"])).toEqual([
      "area-nave",
      "aa-extra",
      "zz-extra",
    ]);
  });

  it("streams the avatar model before everything else: every player is drawn with it", () => {
    expect(streamQueue(["area-nave", "avatar-base", "prop-pew"])[0]).toBe("avatar-base");
  });

  it("never lists the courtyard: it loads with the first screen", () => {
    expect(STREAM_ORDER).not.toContain("area-courtyard");
  });
});

describe("createAssetScheduler", () => {
  function fakeLoader() {
    const log: string[] = [];
    let active = 0;
    let maxActive = 0;
    const load = async (name: string) => {
      log.push(`start ${name}`);
      active++;
      maxActive = Math.max(maxActive, active);
      await Promise.resolve();
      await Promise.resolve();
      active--;
      log.push(`end ${name}`);
      if (name === "bad") throw new Error("decode failed");
    };
    return { load, log, maxActive: () => maxActive };
  }

  it("loads in order and never two at once", async () => {
    const fake = fakeLoader();
    await createAssetScheduler({ queue: ["a", "b", "c"], load: fake.load }).start();
    expect(fake.log).toEqual(["start a", "end a", "start b", "end b", "start c", "end c"]);
    expect(fake.maxActive()).toBe(1);
  });

  it("goes on after a failure and reports it", async () => {
    const fake = fakeLoader();
    const settled: [string, boolean][] = [];
    await createAssetScheduler({
      queue: ["a", "bad", "c"],
      load: fake.load,
      onSettled: (name, ok) => settled.push([name, ok]),
    }).start();
    expect(settled).toEqual([
      ["a", true],
      ["bad", false],
      ["c", true],
    ]);
  });

  it("stops after cancel", async () => {
    const fake = fakeLoader();
    const scheduler = createAssetScheduler({ queue: ["a", "b", "c"], load: fake.load });
    const done = scheduler.start();
    scheduler.cancel();
    await done;
    expect(fake.log).toEqual(["start a", "end a"]);
  });

  it("runs only once if started twice", async () => {
    const fake = fakeLoader();
    const scheduler = createAssetScheduler({ queue: ["a"], load: fake.load });
    await Promise.all([scheduler.start(), scheduler.start()]);
    expect(fake.log).toEqual(["start a", "end a"]);
  });

  it("finishes at once with an empty queue", async () => {
    await expect(
      createAssetScheduler({ queue: [], load: async () => {} }).start(),
    ).resolves.toBeUndefined();
  });
});
