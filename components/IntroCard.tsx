"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useI18n } from "@/lib/i18n";
import { markIntroViewed } from "@/lib/progress";
import VallalarQuote from "@/components/VallalarQuote";

/**
 * The Soul Letters intro card. Opening it counts as viewing it (the first
 * lesson unlocks), so learners are never trapped if they leave without
 * tapping the button.
 */

export interface IntroCardProps {
  firstLesson: { id: string; glyph: string } | null;
}

export default function IntroCard({ firstLesson }: IntroCardProps) {
  const { t, rich } = useI18n();

  useEffect(() => {
    markIntroViewed();
  }, []);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-8">
      <div className="animate-pop-in rounded-blob border-2 border-wisdom bg-wisdom-soft p-6 shadow-leaf">
        <p className="font-ui text-sm font-extrabold uppercase tracking-widest text-wisdom-deep">
          <span aria-hidden="true">🪔</span> {t("intro.label")}
        </p>

        <div className="mt-5 space-y-5 font-ui text-lg leading-relaxed text-forest">
          <p>{rich("soul.p1")}</p>
          <p>{rich("soul.p2")}</p>
          <p>{rich("soul.p3")}</p>
          <p className="font-semibold">{t("soul.p4")}</p>
        </div>

        <VallalarQuote
          lines={[t("soul.quote1"), t("soul.quote2")]}
          source={t("soul.source")}
        />

        {firstLesson !== null && (
          <Link
            href={`/lesson/${firstLesson.id}`}
            className="mt-7 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-blob bg-serpent px-6 py-3 font-ui text-lg font-bold text-forest-deep shadow-node transition-all duration-150 hover:bg-serpent-deep active:translate-y-1 active:shadow-none"
          >
            <span>
              {rich("intro.beginWith", { glyph: firstLesson.glyph }, { ta: bigTamil })}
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
