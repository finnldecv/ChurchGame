import { describe, expect, it } from "vitest";
import {
  ACCOUNT_UNAVAILABLE_MESSAGE,
  BANNED_MESSAGE,
  INVALID_AVATAR_MESSAGE,
  INVALID_TOKEN_MESSAGE,
  NAME_NOT_ALLOWED_MESSAGE,
} from "@church/shared";
import {
  ACCOUNT_BANNED_TEXT,
  ACCOUNT_UNAVAILABLE_TEXT,
  CONNECT_ERROR_MESSAGE,
  INVALID_AVATAR_TEXT,
  NAME_NOT_ALLOWED_TEXT,
  joinErrorMessage,
} from "./joinError";

describe("joinErrorMessage", () => {
  it("shows the fixed friendly line for a refused name", () => {
    expect(joinErrorMessage(new Error(NAME_NOT_ALLOWED_MESSAGE))).toBe(NAME_NOT_ALLOWED_TEXT);
    expect(NAME_NOT_ALLOWED_TEXT).toBe("That name can't be used. Please choose another.");
  });

  it("shows a fixed line for a refused avatar", () => {
    expect(joinErrorMessage(new Error(INVALID_AVATAR_MESSAGE))).toBe(INVALID_AVATAR_TEXT);
  });

  it("shows fixed lines for a ban and for an account that cannot be checked", () => {
    expect(joinErrorMessage(new Error(BANNED_MESSAGE))).toBe(ACCOUNT_BANNED_TEXT);
    expect(joinErrorMessage(new Error(ACCOUNT_UNAVAILABLE_MESSAGE))).toBe(ACCOUNT_UNAVAILABLE_TEXT);
  });

  it("shows the generic line for anything else, without echoing server text", () => {
    expect(joinErrorMessage(new Error(INVALID_TOKEN_MESSAGE))).toBe(CONNECT_ERROR_MESSAGE);
    expect(joinErrorMessage(new Error("boom"))).toBe(CONNECT_ERROR_MESSAGE);
    expect(joinErrorMessage("nope")).toBe(CONNECT_ERROR_MESSAGE);
  });
});
