import { describe, expect, it } from "vitest";
import { shouldAskForRating } from "./rating";

const base = { native: true, flavor: "normal" as const, completedCount: 5, alreadyAsked: false };

describe("shouldAskForRating", () => {
  it("asks once, in the app, after 5 completed lessons", () => {
    expect(shouldAskForRating(base)).toBe(true);
  });
  it("never on the web, after a review, before 5 lessons, or twice", () => {
    expect(shouldAskForRating({ ...base, native: false })).toBe(false);
    expect(shouldAskForRating({ ...base, flavor: "review" })).toBe(false);
    expect(shouldAskForRating({ ...base, completedCount: 4 })).toBe(false);
    expect(shouldAskForRating({ ...base, alreadyAsked: true })).toBe(false);
  });
});
