import { describe, expect, it } from "vitest";
import { createTextFilter } from "./textFilter";

// A tiny fake list. No real offensive word is used in any test.
const filter = createTextFilter({
  words: ["blorp", "boop", "dang ghet", "đuxo", "bad word"],
  substrings: ["zork"],
});

describe("filterText", () => {
  it("returns text with no hit unchanged", () => {
    expect(filter("hello there")).toEqual({ text: "hello there", flagged: false });
  });

  it("handles empty input", () => {
    expect(filter("")).toEqual({ text: "", flagged: false });
  });

  it("masks a whole-word hit with the same length", () => {
    expect(filter("you blorp you")).toEqual({ text: "you ***** you", flagged: true });
  });

  it("is case insensitive", () => {
    expect(filter("BLoRp").text).toBe("*****");
  });

  it("matches at the start and the end", () => {
    expect(filter("blorp is here").text).toBe("***** is here");
    expect(filter("here is blorp").text).toBe("here is *****");
  });

  it("masks two hits", () => {
    expect(filter("blorp and blorp").text).toBe("***** and *****");
  });

  it("does not mask an innocent word that contains a listed word", () => {
    expect(filter("blorpington").flagged).toBe(false);
    expect(filter("ablorp").flagged).toBe(false);
  });

  it("matches substring entries inside words", () => {
    expect(filter("megazorkman")).toEqual({ text: "mega****man", flagged: true });
  });

  it("matches with or without diacritics, including đ", () => {
    expect(filter("đuxo").flagged).toBe(true);
    expect(filter("duxo").flagged).toBe(true);
    expect(filter("ĐUXO").flagged).toBe(true);
    expect(filter("đang ghét").flagged).toBe(true);
  });

  it("matches look-alike digits and symbols", () => {
    expect(filter("bl0rp").flagged).toBe(true);
    expect(filter("b1orp").flagged).toBe(false); // 1 reads as i: "biorp"
    expect(filter("z0rk").flagged).toBe(true);
  });

  it("masks separated letters over their whole original span", () => {
    expect(filter("a b.l.o.r.p c")).toEqual({ text: "a ********* c", flagged: true });
  });

  it("catches a letter stretched to three or more, for words with a double letter", () => {
    expect(filter("booop").flagged).toBe(true);
    expect(filter("boooooop").flagged).toBe(true);
    expect(filter("bop").flagged).toBe(false);
  });

  it("matches multi-word entries across whitespace runs", () => {
    expect(filter("so bad   word!").text).toBe("so **********!");
  });

  it("keeps all other characters unchanged", () => {
    expect(filter("Xin chào, blorp! 🙂").text).toBe("Xin chào, *****! 🙂");
  });

  it("masks decomposed input over the full span", () => {
    const decomposed = "đuxo".normalize("NFD");
    expect(filter(decomposed).text).toBe("*".repeat(decomposed.length));
  });
});
