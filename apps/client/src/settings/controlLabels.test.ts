import { describe, expect, it } from "vitest";
import { controlRows, keyLabel, keysFor } from "./controlLabels";
import { INTERACT_KEY, KEYBOARD_MAP } from "./inputBindings";

describe("keyLabel", () => {
  it("shortens letter, arrow and shift codes", () => {
    expect(keyLabel("KeyW")).toBe("W");
    expect(keyLabel("ArrowUp")).toBe("↑");
    expect(keyLabel("ShiftLeft")).toBe("Shift");
    expect(keyLabel("Digit1")).toBe("1");
  });
});

describe("keysFor", () => {
  it("shows left and right copies of a key once", () => {
    expect(keysFor("run")).toEqual(["Shift"]);
  });

  it("lists both the letter and the arrow", () => {
    expect(keysFor("forward")).toEqual(["W", "↑"]);
  });
});

describe("controlRows", () => {
  const rows = controlRows();

  it("reads the walk keys and the interact key from the bindings", () => {
    const walk = rows.find((row) => row.id === "move");
    expect(walk?.keys).toEqual(["W", "A", "S", "D"]);
    expect(rows.find((row) => row.id === "interact")?.keys).toEqual([INTERACT_KEY.slice(3)]);
  });

  it("covers every action of the keyboard map", () => {
    const text = JSON.stringify(rows);
    for (const entry of KEYBOARD_MAP) {
      expect(text).toContain(keyLabel(entry.keys[0]!));
    }
  });

  it("lists camera, click, zoom and chat", () => {
    for (const id of ["camera", "click", "zoom", "chat", "run"]) {
      expect(rows.some((row) => row.id === id)).toBe(true);
    }
  });

  it("has unique ids", () => {
    expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
  });
});
