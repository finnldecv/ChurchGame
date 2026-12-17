import { describe, expect, it } from "vitest";
import { INVALID_TOKEN_MESSAGE, NAME_NOT_ALLOWED_MESSAGE } from "@church/shared";
import { CONNECT_ERROR_MESSAGE, NAME_NOT_ALLOWED_TEXT, joinErrorMessage } from "./joinError";

describe("joinErrorMessage", () => {
  it("shows the fixed friendly line for a refused name", () => {
    expect(joinErrorMessage(new Error(NAME_NOT_ALLOWED_MESSAGE))).toBe(NAME_NOT_ALLOWED_TEXT);
    expect(NAME_NOT_ALLOWED_TEXT).toBe("That name can't be used. Please choose another.");
  });

  it("shows the generic line for anything else, without echoing server text", () => {
    expect(joinErrorMessage(new Error(INVALID_TOKEN_MESSAGE))).toBe(CONNECT_ERROR_MESSAGE);
    expect(joinErrorMessage(new Error("boom"))).toBe(CONNECT_ERROR_MESSAGE);
    expect(joinErrorMessage("nope")).toBe(CONNECT_ERROR_MESSAGE);
  });
});
