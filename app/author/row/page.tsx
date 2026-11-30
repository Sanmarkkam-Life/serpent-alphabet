import type { Metadata } from "next";
import Link from "next/link";
import { getAllSigns } from "@/lib/signs";
import RowRecorder, { type Row } from "@/components/RowRecorder";

/** Hidden: record a whole row of letters in one take (/author/row). */

export const metadata: Metadata = {
  title: "Record a row · TamiLearn",
  robots: { index: false, follow: false },
};

export default function RowPage() {
  const signs = getAllSigns();
  const bySignOrder = new Map(signs.filter((s) => s.kind === "sign").map((s) => [s.order, s]));
  const rows: Row[] = [];
  for (const sign of signs) {
    const letter = (c: (typeof sign.compounds)[number]) => ({
      id: c.id,
      glyph: c.glyph,
      translit: c.translit,
      hasAudio: c.audio !== null,
    });
    if (sign.id === "granthasigns") {
      // 60 is too many for one take: one row per sign (5 letters).
      const groups = new Map<string, Row>();
      for (const c of sign.compounds) {
        const order = Number(c.id.replace(/_granthasigns$/, "").replace(/^[a-z]+/, ""));
        const s = bySignOrder.get(order);
        const key = `granthasigns-${order}`;
        if (!groups.has(key)) {
          groups.set(key, { key, title: `Grantha + ${s?.sign ?? ""} (${s?.sound ?? ""})`, file: sign.id, letters: [] });
        }
        groups.get(key)!.letters.push(letter(c));
      }
      rows.push(...Array.from(groups.values()));
    } else {
      rows.push({
        key: sign.id,
        title: `${sign.name} ${sign.kind === "sign" ? `(${sign.sign})` : ""}`.trim(),
        file: sign.id,
        letters: sign.compounds.map(letter),
      });
    }
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 py-6">
      <header className="mb-5">
        <h1 className="font-ui text-2xl font-bold text-forest">Record a whole row</h1>
        <p className="mt-1 font-ui text-sm text-forest-soft">
          One take per row: read the letters in order with about one second of pause between them. The take is cut into one sound per letter. Works best in Chrome.
        </p>
        <Link href="/author/record" className="mt-2 inline-block font-ui text-sm font-bold text-forest underline">
          Or record one letter at a time →
        </Link>
      </header>
      <RowRecorder rows={rows} />
    </main>
  );
}
