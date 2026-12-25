// @vitest-environment jsdom
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "../../stores/authStore";
import { useBlockListStore } from "../../stores/blockListStore";
import { useHiddenPlayersStore } from "../../stores/hiddenPlayersStore";
import { useRemotePlayersStore } from "../../stores/remotePlayersStore";
import { cleanup, findButton, render } from "../testing/render";
import { PeoplePanel } from "./PeoplePanel";

const sendFriendRequest = vi.hoisted(() => vi.fn());
vi.mock("../../net/blockListSender", () => ({ sendBlockList: vi.fn() }));
vi.mock("../../net/friendSender", () => ({ sendFriendRequest }));

const press = (name: string) =>
  act(() => {
    findButton(name).focus();
    findButton(name).click();
  });

describe("PeoplePanel focus", () => {
  beforeEach(() => {
    localStorage.clear();
    useBlockListStore.setState({ entries: [] });
    useRemotePlayersStore.getState().clear();
    useHiddenPlayersStore.getState().clear();
    useRemotePlayersStore.getState().add({ id: "a", name: "Anna", userKey: "key-a" });
    render(<PeoplePanel onClose={() => {}} />);
  });
  afterEach(cleanup);

  it("moves to Cancel on Block, and back to Block on Cancel", () => {
    press("Block Anna");
    expect(document.activeElement).toBe(findButton("Cancel"));
    press("Cancel");
    expect(document.activeElement).toBe(findButton("Block Anna"));
  });

  it("moves to Unblock after the block is confirmed", () => {
    press("Block Anna");
    press("Block");
    expect(document.activeElement).toBe(findButton("Unblock Anna"));
  });

  it("moves to Close people when an unblocked row leaves until the server answers", () => {
    press("Block Anna");
    press("Block");
    act(() => useHiddenPlayersStore.getState().set(["a"]));
    press("Unblock Anna");
    expect(document.activeElement).toBe(findButton("Close people"));
  });

  it("stays open when a layer on top has already handled Escape", () => {
    const onClose = vi.fn();
    render(<PeoplePanel onClose={onClose} />);
    const handled = new KeyboardEvent("keydown", { key: "Escape", cancelable: true });
    handled.preventDefault();
    act(() => void window.dispatchEvent(handled));
    expect(onClose).not.toHaveBeenCalled();
    act(() => void window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
    expect(onClose).toHaveBeenCalledOnce();
  });
});

describe("PeoplePanel add friend", () => {
  beforeEach(() => {
    localStorage.clear();
    useBlockListStore.setState({ entries: [] });
    useRemotePlayersStore.getState().clear();
    useHiddenPlayersStore.getState().clear();
    useAuthStore.getState().reset();
    useRemotePlayersStore.getState().add({ id: "a", name: "Anna", userKey: "key-a" });
  });
  afterEach(cleanup);

  it("is offered to signed-in players only, and sends the session id", () => {
    render(<PeoplePanel onClose={() => {}} />);
    expect(() => findButton("Add Anna as a friend")).toThrow();
    act(() => useAuthStore.setState({ status: "signedIn" }));
    press("Add Anna as a friend");
    expect(sendFriendRequest).toHaveBeenCalledWith("a");
  });

  it("is not offered for a blocked player", () => {
    useAuthStore.setState({ status: "signedIn" });
    render(<PeoplePanel onClose={() => {}} />);
    press("Block Anna");
    press("Block");
    expect(() => findButton("Add Anna as a friend")).toThrow();
  });
});
