"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useI18n } from "@/lib/i18n";
import { markTamilIntroViewed } from "@/lib/progress";

/**
 * "The Living Language" — an educational card about Tamil itself, shown
 * before the Soul Letters intro. Opening it counts as viewing it (the Soul
 * Letters intro unlocks), so learners are never trapped if they leave
 * without tapping the button.
 */

export default function AboutTamilCard() {
  const { t, rich } = useI18n();

  useEffect(() => {
    markTamilIntroViewed();
  }, []);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-8">
      <div className="animate-pop-in rounded-blob border-2 border-wisdom bg-wisdom-soft p-6 shadow-leaf">
        <p className="font-ui text-sm font-extrabold uppercase tracking-widest text-wisdom-deep">
          <span aria-hidden="true">📖</span> {t("tamil.label")}
        </p>
        <h1 className="mt-2 font-ui text-2xl font-extrabold text-forest">
          {t("tamil.title")}
        </h1>

        <div className="mt-5 space-y-4 font-ui text-base leading-relaxed text-forest">
          <p>{t("tamil.p1")}</p>
          <p>{t("tamil.p2")}</p>
          <p>{t("tamil.p3")}</p>
          <p>{t("tamil.p4")}</p>
          <div className="rounded-2xl bg-cream-soft p-4">
            <ul className="space-y-1.5 font-semibold text-forest">
              <li>{rich("tamil.vowels")}</li>
              <li>{rich("tamil.consonants")}</li>
              <li>{rich("tamil.compounds")}</li>
              <li>{rich("tamil.special")}</li>
            </ul>
          </div>
          <p>{t("tamil.p5")}</p>
          <p className="font-semibold">{t("tamil.p6")}</p>
        </div>

        <Link
          href="/intro"
          className="mt-7 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-blob bg-serpent px-6 py-3 font-ui text-lg font-bold text-forest-deep shadow-node transition-all duration-150 hover:bg-serpent-deep active:translate-y-1 active:shadow-none"
        >
          {t("app.continue")} <span aria-hidden="true">→</span>
        </Link>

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
