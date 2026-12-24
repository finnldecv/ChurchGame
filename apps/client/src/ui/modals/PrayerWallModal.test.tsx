// @vitest-environment jsdom
import type { PrayerRequestItem } from "@church/shared";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePrayerWallStore } from "../../stores/prayerWallStore";
import { cleanup, findButton, render } from "../testing/render";
import { PrayerWallModal } from "./PrayerWallModal";

const item: PrayerRequestItem = {
  id: "one",
  text: "Please pray",
  createdAt: new Date().toISOString(),
  status: "approved",
  mine: true,
  prayedCount: 0,
  prayedByMe: false,
};

vi.mock("../../net/prayerApi", () => ({
  fetchPrayerRequests: vi.fn(() => Promise.resolve({ items: [item], nextCursor: null })),
  postPrayerRequest: vi.fn(),
  prayForRequest: vi.fn(),
  deletePrayerRequest: vi.fn(() => Promise.resolve()),
}));

const press = (name: string) =>
  act(async () => {
    findButton(name).focus();
    findButton(name).click();
  });

describe("PrayerWallModal delete focus", () => {
  beforeEach(async () => {
    usePrayerWallStore.getState().reset();
    render(<PrayerWallModal />);
    await act(async () => usePrayerWallStore.getState().openWall());
  });
  afterEach(cleanup);

  it("moves to Keep it on Delete, and back to Delete on Keep it", async () => {
    await press("Delete");
    expect(document.activeElement).toBe(findButton("Keep it"));
    await press("Keep it");
    expect(document.activeElement).toBe(findButton("Delete"));
  });

  it("moves to the Requests heading after the request is deleted", async () => {
    await press("Delete");
    await press("Yes, delete");
    expect(document.querySelector("li")).toBeNull();
    expect(document.activeElement?.textContent).toBe("Requests");
  });
});
