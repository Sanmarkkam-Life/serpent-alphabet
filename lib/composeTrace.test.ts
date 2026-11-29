import { describe, expect, it } from "vitest";
import { baseInCompound, composeFor, type ComposeInfo } from "./composeTrace";

// Fake font: every character is 0.5 em wide.
const measure = (t: string, size: number) => [...t].length * 0.5 * size;
const W = 300;
const H = 400;
const info = (glyph: string, base: string, mode: ComposeInfo["mode"]): ComposeInfo => ({
  file: "aa",
  group: "aa",
  mode,
  glyph,
  baseGlyph: base,
  baseTrace: [[[0.4, 0.5], [0.6, 0.5]]],
});

describe("composeTrace", () => {
  it("moves the base letter left when a sign sits on its right", () => {
    const [stroke] = baseInCompound(info("ab", "a", "right"), W, H, measure);
    expect(stroke[0][0]).toBeLessThan(0.4);
    expect(stroke[0][1]).toBeCloseTo(0.5);
  });
  it("copies a right-side sign to another consonant at the same offset", () => {
    const from = info("ab", "a", "right");
    const to = info("cb", "c", "right");
    const out = composeFor([[[0.8, 0.3], [0.8, 0.7]]], from, to, W, H, measure);
    expect(out).toHaveLength(2);
    expect(out[1][0][0]).toBeCloseTo(0.8);
  });
  it("puts a left-side sign before the letter", () => {
    const [stroke] = baseInCompound(info("ba", "a", "left"), W, H, measure);
    expect(stroke[0][0]).toBeGreaterThan(0.4);
  });
});
