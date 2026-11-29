import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { getAllLessons } from "@/lib/lessons";
import { getAllSigns } from "@/lib/signs";
import { compoundAsLesson } from "@/lib/compoundLesson";
import type { ComposeInfo, ComposeMode } from "@/lib/composeTrace";
import AuthorStudio from "@/components/AuthorStudio";

/**
 * Hidden Author Mode — /author is deliberately NOT linked from the main UI.
 * The app author opens it directly to record trace paths and reference
 * audio for lessons.
 */

export const metadata: Metadata = {
  title: "Author Mode · TamiLearn",
  robots: { index: false, follow: false },
};

/** How each sign sits; u and uu change the letter itself, so they can't be built. */
const MODES: Record<string, { mode: ComposeMode; leftMark?: string }> = {
  pulli: { mode: "pulli" },
  aa: { mode: "right" },
  i: { mode: "top" },
  ii: { mode: "top" },
  e: { mode: "left" },
  ee: { mode: "left" },
  ai: { mode: "left" },
  o: { mode: "both", leftMark: "ெ" },
  oo: { mode: "both", leftMark: "ே" },
  au: { mode: "both", leftMark: "ெ" },
};

function buildCompose(): Record<string, ComposeInfo> {
  const out: Record<string, ComposeInfo> = {};
  const lessonById = new Map(getAllLessons().map((l) => [l.id, l]));
  const signs = getAllSigns();
  const grantha = signs.find((s) => s.id === "grantha");
  const signByOrder = new Map(signs.filter((s) => s.kind === "sign").map((s) => [s.order, s]));
  for (const sign of signs) {
    for (const c of sign.compounds) {
      if (sign.kind === "sign") {
        const m = MODES[sign.id];
        const base = lessonById.get(c.consonantId);
        if (!m || !base) continue;
        out[c.id] = { file: sign.id, group: sign.id, glyph: c.glyph, baseGlyph: base.glyph, baseTrace: base.trace_path, ...m };
      } else if (sign.id === "granthasigns") {
        const order = Number(c.id.replace(/_granthasigns$/, "").replace(/^[a-z]+/, ""));
        const s = signByOrder.get(order);
        const m = s ? MODES[s.id] : undefined;
        const base = grantha?.compounds.find((g) => g.consonantId === c.consonantId);
        if (!s || !m || !base) continue;
        out[c.id] = { file: sign.id, group: `granthasigns:${s.id}`, glyph: c.glyph, baseGlyph: base.glyph, baseTrace: base.trace, ...m };
      }
    }
  }
  return out;
}

/** The sign strokes each row was built from (saved by "Copy to all"). */
function readSignSources(): Record<string, { from: string; strokes: [number, number][][] }> {
  const dir = path.join(process.cwd(), "content", "signs");
  const out: Record<string, { from: string; strokes: [number, number][][] }> = {};
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".json"))) {
    const raw = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    Object.assign(out, raw.sign_strokes ?? {});
  }
  return out;
}

export default function AuthorPage() {
  // The 31 letters, then every compound, pulli, Grantha and number form.
  const lessons = [
    ...getAllLessons(),
    ...getAllSigns().flatMap((sign) =>
      sign.compounds.map((c, i) => compoundAsLesson(c, 1000 + sign.order * 100 + i)),
    ),
  ];

  return (
    <main className="mx-auto w-full max-w-md px-4 py-6">
      <header className="mb-5">
        <h1 className="font-ui text-2xl font-bold text-forest">Author Mode</h1>
        <p className="mt-1 font-ui text-sm text-forest-soft">
          Trace and record every letter: the 31 letters first, then all compound, pulli, Grantha and number forms. Pick a letter in the list or the status grid.
        </p>
        <Link
          href="/author/record"
          className="mt-3 inline-flex items-center gap-2 rounded-full bg-serpent px-4 py-2 font-ui text-sm font-extrabold text-forest-deep shadow-node"
        >
          🎙️ Recording studio: all letters on one page →
        </Link>
        <Link
          href="/author/row"
          className="ml-2 mt-3 inline-flex items-center gap-2 rounded-full bg-forest px-4 py-2 font-ui text-sm font-extrabold text-cream shadow-node"
        >
          ⚡ Record a whole row in one take →
        </Link>
      </header>
      <AuthorStudio lessons={lessons} compose={buildCompose()} signSources={readSignSources()} />
    </main>
  );
}
