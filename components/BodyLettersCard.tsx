"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useI18n } from "@/lib/i18n";
import { markBodyIntroViewed } from "@/lib/progress";
import VallalarQuote from "@/components/VallalarQuote";

/**
 * "The Body Letters" intro card, shown after the twelve vowels and before the
 * first consonant. Opening it counts as viewing it (the first consonant
 * unlocks), so learners are never trapped if they leave without tapping the
 * button.
 */

export interface BodyLettersCardProps {
  firstConsonant: { id: string; glyph: string } | null;
}

export default function BodyLettersCard({
  firstConsonant,
}: BodyLettersCardProps) {
  const { t, rich } = useI18n();

  useEffect(() => {
    markBodyIntroViewed();
  }, []);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-8">
      <div className="animate-pop-in rounded-blob border-2 border-wisdom bg-wisdom-soft p-6 shadow-leaf">
        <p className="font-ui text-sm font-extrabold uppercase tracking-widest text-wisdom-deep">
          <span aria-hidden="true">🪷</span> {t("intro.label")}
        </p>
        <h1 className="mt-2 font-ui text-2xl font-extrabold text-forest">
          {t("body.title")}
        </h1>

        <div className="mt-5 space-y-4 font-ui text-base leading-relaxed text-forest">
          <p>{rich("body.p1")}</p>
          <p>{rich("body.p2")}</p>
          <p>{rich("body.p3")}</p>
          <p className="font-semibold">{t("body.p4")}</p>
        </div>

        <VallalarQuote
          lines={[t("body.quote1"), t("body.quote2")]}
          source={t("body.source")}
        />

        {firstConsonant !== null && (
          <Link
            href={`/lesson/${firstConsonant.id}`}
            className="mt-7 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-blob bg-serpent px-6 py-3 font-ui text-lg font-bold text-forest-deep shadow-node transition-all duration-150 hover:bg-serpent-deep active:translate-y-1 active:shadow-none"
          >
            <span>
              {rich("intro.beginWith", { glyph: firstConsonant.glyph }, { ta: bigTamil })}
            </span>
            <span aria-hidden="true">→</span>
          </Link>
        )}

        <Link
          href="/"
          className="mt-3 flex min-h-[48px] items-center justify-center font-ui text-base font-bold text-forest underline underline-offset-4"
        >
          {t("app.back")}
        </Link>
      </div>
    </main>
  );
}

function bigTamil(text: string) {
  return (
    <span lang="ta" className="font-tamil text-xl">
      {text}
    </span>
  );
}
