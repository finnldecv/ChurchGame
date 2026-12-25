import { describe, expect, it, vi } from "vitest";
import {
  ALREADY_HERE_TEXT,
  FRIEND_LEFT_TEXT,
  HALL_FAILED_TEXT,
  HALL_FULL_TEXT,
} from "../settings/friendText";
import { ApiError } from "./api";
import { switchHall } from "./hallSwitch";

function setup(overrides: Partial<Parameters<typeof switchHall<string>>[0]> = {}) {
  const deps = {
    requestHall: vi.fn(async () => ({ roomId: "r2", hall: 2 })),
    currentRoomId: "r1",
    join: vi.fn(async (roomId: string) => `joined ${roomId}`),
    adopt: vi.fn(),
    ...overrides,
  };
  return { deps, run: () => switchHall(deps) };
}

describe("switchHall", () => {
  it("joins the friend's room first, then hands it over", async () => {
    const { deps, run } = setup();
    expect(await run()).toBeNull();
    expect(deps.join).toHaveBeenCalledWith("r2");
    expect(deps.adopt).toHaveBeenCalledWith("joined r2");
  });

  it("does nothing when the friend is in this room", async () => {
    const { deps, run } = setup({ currentRoomId: "r2" });
    expect(await run()).toBe(ALREADY_HERE_TEXT);
    expect(deps.join).not.toHaveBeenCalled();
  });

  it.each([
    ['room "r2" is locked', HALL_FULL_TEXT],
    ["r2 is already full.", HALL_FULL_TEXT],
    ['room "r2" not found', FRIEND_LEFT_TEXT],
    ['room "r2" has been disposed.', FRIEND_LEFT_TEXT],
    ["network down", HALL_FAILED_TEXT],
  ])("stays put when the join fails with %s", async (message, text) => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { deps, run } = setup({
      join: vi.fn(async () => {
        throw new Error(message);
      }),
    });
    expect(await run()).toBe(text);
    expect(deps.adopt).not.toHaveBeenCalled();
  });

  it("says the friend has left when the server no longer gives a hall", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { deps, run } = setup({
      requestHall: vi.fn(async () => {
        throw new ApiError("NOT_FOUND", "gone", 404);
      }),
    });
    expect(await run()).toBe(FRIEND_LEFT_TEXT);
    expect(deps.join).not.toHaveBeenCalled();
  });
});
