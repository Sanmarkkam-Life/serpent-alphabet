import type { Metadata } from "next";
import { getAllLessons } from "@/lib/lessons";
import { getAllSigns } from "@/lib/signs";
import { isConsonantId, isVowelId } from "@/lib/sections";
import RecordStudio, { type StudioLetter } from "@/components/RecordStudio";

/**
 * Hidden recording studio (/author/record): record the teacher's voice for
 * every letter on one page. Not linked from the learner UI.
 */

export const metadata: Metadata = {
  title: "Recording Studio · TamiLearn",
  robots: { index: false, follow: false },
};

export default function RecordPage() {
  const letters: StudioLetter[] = getAllLessons().map((l) => ({
    id: l.id,
    glyph: l.glyph,
    phonetic: l.phonetic,
    audio: l.audio,
    section: isVowelId(l.id) ? "vowel" : isConsonantId(l.id) ? "consonant" : "other",
  }));
  // Compound letters, sign by sign (one sitting of 18 per sign).
  const lessonById = new Map(getAllLessons().map((l) => [l.id, l]));
  for (const sign of getAllSigns()) {
    const vowel = lessonById.get(sign.vowelId);
    for (const c of sign.compounds) {
      const cons = lessonById.get(c.consonantId);
      // Guide: your க then your ஆ, said one after the other (signs only).
      const hint =
        sign.kind === "sign" && vowel && cons
          ? { label: `${cons.glyph} + ${vowel.glyph}`, audios: [cons.audio, vowel.audio] }
          : undefined;
      letters.push({
        hint,
        id: c.id,
        glyph: c.glyph,
        phonetic: c.translit,
        audio: c.audio ?? "",
        section: "sign",
      });
    }
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 py-6">
      <header className="mb-5">
        <h1 className="font-ui text-2xl font-bold text-forest">Recording Studio</h1>
        <p className="mt-1 font-ui text-sm text-forest-soft">
          Your voice for every letter. Record, listen, save.
        </p>
        <a href="/author/row" className="mt-2 inline-block font-ui text-sm font-bold text-forest underline">
          ⚡ Faster: record a whole row of compound letters in one take →
        </a>
      </header>
      <RecordStudio letters={letters} />
    </main>
  );
}
