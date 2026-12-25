import { describe, expect, it } from "vitest";
import { BLOCK_LIST_MAX } from "@church/shared";
import { createBlockLists } from "./blockLists";

const key = (n: number) => String(n).padStart(22, "k");

function setup() {
  const lists = createBlockLists();
  lists.join("a", key(1));
  lists.join("b", key(2));
  lists.join("c", key(3));
  return lists;
}

describe("createBlockLists", () => {
  it("delivers to everyone when nothing is set", () => {
    const lists = setup();
    expect(lists.canReceiveChat("a", "b")).toBe(true);
    expect(lists.hiddenFor("a")).toEqual([]);
  });

  it("mute is one way and hides nobody", () => {
    const lists = setup();
    lists.set("a", [{ key: key(2), mode: "mute" }]);
    expect(lists.canReceiveChat("a", "b")).toBe(false);
    expect(lists.canReceiveChat("b", "a")).toBe(true);
    expect(lists.canReceiveChat("c", "b")).toBe(true);
    expect(lists.hiddenFor("a")).toEqual([]);
    expect(lists.hiddenFor("b")).toEqual([]);
  });

  it("block works both ways and hides both, but not a third player", () => {
    const lists = setup();
    lists.set("a", [{ key: key(2), mode: "block" }]);
    expect(lists.canReceiveChat("a", "b")).toBe(false);
    expect(lists.canReceiveChat("b", "a")).toBe(false);
    expect(lists.hiddenFor("a")).toEqual(["b"]);
    expect(lists.hiddenFor("b")).toEqual(["a"]);
    expect(lists.hiddenFor("c")).toEqual([]);
    expect(lists.canReceiveChat("c", "a")).toBe(true);
  });

  it("set replaces the previous list", () => {
    const lists = setup();
    lists.set("a", [{ key: key(2), mode: "block" }]);
    lists.set("a", []);
    expect(lists.canReceiveChat("b", "a")).toBe(true);
    expect(lists.hiddenFor("a")).toEqual([]);
  });

  it("ignores the own key, bad entries and the excess", () => {
    const lists = setup();
    lists.set("a", [
      { key: key(1), mode: "block" },
      { key: "nope", mode: "block" },
    ]);
    expect(lists.hiddenFor("a")).toEqual([]);
    const many = Array.from({ length: BLOCK_LIST_MAX + 5 }, (_, i) => ({
      key: key(1000 + i),
      mode: "mute" as const,
    }));
    lists.set("a", [...many, { key: key(2), mode: "block" }]);
    // The block was past the cut-off, so it is not applied.
    expect(lists.hiddenFor("a")).toEqual([]);
  });

  it("same key in two sessions: both are blocked, and they hear each other", () => {
    const lists = setup();
    lists.join("b2", key(2));
    lists.set("a", [{ key: key(2), mode: "block" }]);
    expect(lists.hiddenFor("a")).toEqual(["b", "b2"]);
    expect(lists.canReceiveChat("b", "b2")).toBe(true);
  });

  it("forget removes the entry and unknown ids are not blocked", () => {
    const lists = setup();
    lists.set("a", [{ key: key(2), mode: "block" }]);
    lists.forget("b");
    expect(lists.hiddenFor("a")).toEqual([]);
    expect(lists.canReceiveChat("a", "b")).toBe(true);
    expect(lists.hiddenFor("zzz")).toEqual([]);
  });
});

describe("blockedKeys", () => {
  it("gives the blocked keys only, not the muted ones", () => {
    const lists = createBlockLists();
    lists.join("a", "key-aaaaaaaaaaaaaaaaaa");
    const blocked = "key-bbbbbbbbbbbbbbbbbb";
    lists.set("a", [
      { key: blocked, mode: "block" },
      { key: "key-cccccccccccccccccc", mode: "mute" },
    ]);
    expect([...lists.blockedKeys("a")]).toEqual([blocked]);
    expect(lists.blockedKeys("nobody").size).toBe(0);
  });
});
