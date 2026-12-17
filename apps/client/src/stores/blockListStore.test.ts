import { beforeEach, describe, expect, it, vi } from "vitest";
import { BLOCK_LIST_MAX, BLOCK_LIST_STORAGE_KEY } from "@church/shared";
import { setBlockListSend } from "../net/blockListSender";
import { useBlockListStore } from "./blockListStore";

const key = (n: number) => String(n).padStart(22, "k");

describe("blockListStore", () => {
  const saved = new Map<string, string>();
  const sent: Array<Array<{ key: string; mode: string }>> = [];

  beforeEach(() => {
    saved.clear();
    sent.length = 0;
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => saved.get(k) ?? null,
      setItem: (k: string, v: string) => void saved.set(k, v),
    });
    setBlockListSend((entries) => sent.push(entries));
    useBlockListStore.setState({ entries: [] });
  });

  const stored = () => JSON.parse(saved.get(BLOCK_LIST_STORAGE_KEY) ?? "null");

  it("setMode saves, then sends only keys and modes", () => {
    expect(useBlockListStore.getState().setMode(key(1), "Bob", "mute")).toBe(true);
    expect(stored().entries[0]).toMatchObject({ key: key(1), name: "Bob", mode: "mute" });
    expect(sent).toEqual([[{ key: key(1), mode: "mute" }]]);
  });

  it("switching the mode keeps one entry and its time", () => {
    const { setMode } = useBlockListStore.getState();
    setMode(key(1), "Bob", "mute");
    const at = useBlockListStore.getState().entries[0]!.at;
    setMode(key(1), "Bob", "block");
    const entries = useBlockListStore.getState().entries;
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ mode: "block", at });
    expect(sent.at(-1)).toEqual([{ key: key(1), mode: "block" }]);
  });

  it("remove deletes the entry and sends the shorter list", () => {
    const { setMode, remove } = useBlockListStore.getState();
    setMode(key(1), "Bob", "block");
    setMode(key(2), "Cy", "mute");
    remove(key(1));
    expect(useBlockListStore.getState().entries.map((e) => e.key)).toEqual([key(2)]);
    expect(sent.at(-1)).toEqual([{ key: key(2), mode: "mute" }]);
    const count = sent.length;
    remove(key(99)); // unknown: nothing changes, nothing is sent
    expect(sent).toHaveLength(count);
  });

  it("refuses a new entry when the list is full", () => {
    const { setMode } = useBlockListStore.getState();
    for (let i = 0; i < BLOCK_LIST_MAX; i += 1) expect(setMode(key(i), `G${i}`, "mute")).toBe(true);
    expect(setMode(key(500), "Late", "mute")).toBe(false);
    expect(setMode(key(0), "G0", "block")).toBe(true); // changing an existing one still works
  });

  it("refreshName updates the saved name only, without sending", () => {
    useBlockListStore.getState().setMode(key(1), "Bob", "mute");
    const count = sent.length;
    useBlockListStore.getState().refreshName(key(1), "Robert");
    expect(useBlockListStore.getState().entries[0]!.name).toBe("Robert");
    expect(stored().entries[0].name).toBe("Robert");
    expect(sent).toHaveLength(count);
    useBlockListStore.getState().refreshName(key(7), "Nobody"); // unknown key: ignored
    expect(useBlockListStore.getState().entries).toHaveLength(1);
  });
});
