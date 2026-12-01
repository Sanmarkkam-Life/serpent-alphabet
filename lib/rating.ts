/**
 * A gentle App Store / Play rating request, in the phone apps only.
 * Asked once, after the 5th lesson the learner has completed, never after a
 * review and never on a screen that already shows a giving card (those
 * appear at lesson 1, all vowels and all consonants, which 5 is not).
 * Apple and Google also limit how often the dialog can appear.
 */
import { IS_NATIVE_APP } from "@/lib/native";

export const RATING_AFTER_LESSONS = 5;
const ASKED_KEY = "tamilearn_rating_asked";

export function shouldAskForRating(input: {
  native: boolean;
  flavor: "normal" | "review" | "testout";
  completedCount: number;
  alreadyAsked: boolean;
}): boolean {
  return (
    input.native &&
    input.flavor === "normal" &&
    !input.alreadyAsked &&
    input.completedCount >= RATING_AFTER_LESSONS
  );
}

/** Shows the store's own rating dialog when the rule says so. Never throws. */
export async function maybeAskForRating(
  flavor: "normal" | "review" | "testout",
  completedCount: number,
): Promise<void> {
  try {
    const alreadyAsked = window.localStorage.getItem(ASKED_KEY) === "1";
    if (!shouldAskForRating({ native: IS_NATIVE_APP, flavor, completedCount, alreadyAsked })) return;
    window.localStorage.setItem(ASKED_KEY, "1");
    const { InAppReview } = await import("@capacitor-community/in-app-review");
    // A short pause, so the dialog follows the celebration instead of covering it.
    window.setTimeout(() => void InAppReview.requestReview().catch(() => {}), 2500);
  } catch {
    // No plugin (web) or storage blocked: no rating request, which is fine.
  }
}
