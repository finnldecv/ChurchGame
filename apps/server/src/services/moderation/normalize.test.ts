import { describe, expect, it } from "vitest";
import { cleanText, normalizeForMatch } from "./normalize";

describe("cleanText", () => {
  it("trims and collapses whitespace runs", () => {
    expect(cleanText("  hello \n\t  world  ")).toBe("hello world");
  });

  it("removes zero-width and control characters", () => {
    expect(cleanText("he​l‍lo\u0007")).toBe("hello");
  });

  it("composes decomposed Vietnamese to NFC", () => {
    const decomposed = "Việt";
    expect(cleanText(decomposed)).toBe("Việt".normalize("NFC"));
  });

  it("returns an empty string for whitespace only", () => {
    expect(cleanText(" ​ \n")).toBe("");
  });
});

describe("normalizeForMatch", () => {
  it("lowercases and strips diacritics, mapping đ to d", () => {
    expect(normalizeForMatch("ĐỨC Việt").text).toBe("duc viet");
  });

  it("gives the same result for composed and decomposed input", () => {
    const composed = "tiếng".normalize("NFC");
    const decomposed = "tiếng".normalize("NFD");
    expect(normalizeForMatch(decomposed).text).toBe(normalizeForMatch(composed).text);
  });

  it("maps look-alike characters", () => {
    expect(normalizeForMatch("b4dw0rd $1 37 @").text).toBe("badword si et a");
  });

  it("drops separators between single letters", () => {
    expect(normalizeForMatch("b.a.d").text).toBe("bad");
    expect(normalizeForMatch("b a d").text).toBe("bad");
    expect(normalizeForMatch("b-a-d").text).toBe("bad");
  });

  it("keeps separators between longer words", () => {
    expect(normalizeForMatch("hi there. you").text).toBe("hi there. you");
  });

  it("collapses a letter repeated three or more times to two", () => {
    expect(normalizeForMatch("baaaad").text).toBe("baad");
    expect(normalizeForMatch("book").text).toBe("book");
  });

  it("collapses whitespace runs", () => {
    expect(normalizeForMatch("a  bc   de").text).toBe("a bc de");
  });

  it("maps every normalized character back to an original span", () => {
    const original = "x b.a.d y";
    const n = normalizeForMatch(original);
    expect(n.text).toBe("x bad y");
    expect(n.spans).toHaveLength(n.text.length);
    const start = n.text.indexOf("bad");
    const from = n.spans[start]![0];
    const to = n.spans[start + 2]![1];
    expect(original.slice(from, to)).toBe("b.a.d");
  });

  it("includes trailing combining marks in the span of a letter", () => {
    const original = "cát";
    const n = normalizeForMatch(original);
    const i = n.text.indexOf("a");
    expect(original.slice(n.spans[i]![0], n.spans[i]![1])).toBe("á");
  });

  it("extends the span over collapsed repeats", () => {
    const original = "xbaaaaad";
    const n = normalizeForMatch(original);
    const start = n.text.indexOf("baad");
    expect(original.slice(n.spans[start]![0], n.spans[start + 3]![1])).toBe("baaaaad");
  });
});
