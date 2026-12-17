import { describe, expect, it } from "vitest";
import type { BlockMode } from "@church/shared";
import { peopleRows } from "./peopleRows";

const P = (id: string, name: string, userKey = `key-${id}`) => ({ id, name, userKey });

function rows(
  players: ReturnType<typeof P>[],
  options: { own?: string; hidden?: string[]; modes?: Record<string, BlockMode> } = {},
) {
  return peopleRows({
    players,
    ownUserKey: options.own ?? "own",
    hiddenIds: new Set(options.hidden ?? []),
    modes: new Map(Object.entries(options.modes ?? {})),
  });
}

describe("peopleRows", () => {
  it("lists others sorted by name, with their mode", () => {
    const result = rows([P("1", "Zed"), P("2", "Amy")], { modes: { "key-1": "mute" } });
    expect(result.map((r) => [r.name, r.mode])).toEqual([
      ["Amy", null],
      ["Zed", "mute"],
    ]);
  });

  it("leaves out our own key (a second tab) and players without a key", () => {
    expect(rows([P("1", "Me", "own"), P("2", "Nokey", "")])).toEqual([]);
  });

  it("keeps a player we blocked even though they are hidden", () => {
    const result = rows([P("1", "Bob")], { hidden: ["1"], modes: { "key-1": "block" } });
    expect(result).toHaveLength(1);
  });

  it("leaves out a hidden player we did not block: they blocked us", () => {
    expect(rows([P("1", "Bob"), P("2", "Cy")], { hidden: ["1"] }).map((r) => r.id)).toEqual(["2"]);
    expect(rows([P("1", "Bob")], { hidden: ["1"], modes: { "key-1": "mute" } })).toEqual([]);
  });
});
