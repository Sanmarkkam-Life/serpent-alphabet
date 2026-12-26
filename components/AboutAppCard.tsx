"use client";

import Link from "next/link";
import { useState } from "react";
import DonatePanel from "@/components/DonatePanel";
import VallalarQuote from "@/components/VallalarQuote";
import LanguageChoice from "@/components/LanguageChoice";
import { FEEDBACK_URL, ORG_NAME } from "@/lib/giving";
import { useI18n } from "@/lib/i18n";

/**
 * About TamiLearn: who offers the app, why, and the permanent place to give.
 */
export default function AboutAppCard() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-5 px-5 py-8">
      <div className="animate-pop-in rounded-blob bg-cream-soft p-6 shadow-leaf">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/sanmarkkam-life.png" alt="" width={48} height={48} />
          <div>
            <p className="font-ui text-xs font-extrabold uppercase tracking-widest text-wisdom-deep">
              {t("about.offeredBy")}
            </p>
            <h1 className="font-ui text-2xl font-extrabold text-forest">{ORG_NAME}</h1>
          </div>
        </div>
        <div className="mt-4 space-y-3 font-ui text-base leading-relaxed text-forest">
          <p>{t("about.p1")}</p>
          <p>{t("about.p2")}</p>
          <p className="font-semibold">{t("about.p3")}</p>
        </div>
        <VallalarQuote
          lines={[t("about.quote")]}
          source={t("about.quoteSource")}
        />
        <a
          href={t("url.org")}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-block font-ui text-sm font-bold text-forest underline underline-offset-4"
        >
          {t("about.visit")} →
        </a>
      </div>

      <div className="rounded-blob border-l-4 border-wisdom bg-wisdom-soft p-6 shadow-leaf">
        <h2 className="font-ui text-lg font-extrabold text-wisdom-deep">{t("about.giveTitle")}</h2>
        <p className="mt-2 font-ui text-base leading-relaxed text-forest">
          {t("about.giveText")}
        </p>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-4 inline-flex min-h-[52px] w-full items-center justify-center rounded-blob bg-serpent px-6 py-3 font-ui text-lg font-extrabold text-forest-deep shadow-node transition-all duration-150 hover:bg-serpent-deep active:translate-y-1 active:shadow-none"
        >
          {t("give.donate")}
        </button>
        <p className="mt-2 text-center font-ui text-xs text-forest-soft">
          {t("about.giveNote")}
        </p>
      </div>

      <div className="rounded-blob bg-cream-soft p-6 shadow-leaf">
        <h2 className="font-ui text-lg font-extrabold text-forest">{t("about.ideaTitle")}</h2>
        <p className="mt-2 font-ui text-base leading-relaxed text-forest">
          {t("about.ideaText")}
        </p>
        <a
          href={FEEDBACK_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center rounded-blob border-2 border-forest px-6 py-2.5 font-ui text-base font-extrabold text-forest"
        >
          {t("about.idea")} ↗
        </a>
      </div>

      <div className="rounded-blob bg-cream-soft p-6 text-center shadow-leaf">
        <h2 className="mb-3 font-ui text-lg font-extrabold text-forest">{t("app.language")}</h2>
        <LanguageChoice />
      </div>

      <Link
        href="/"
        className="flex min-h-[48px] items-center justify-center font-ui text-base font-bold text-forest underline underline-offset-4"
      >
        {t("app.back")}
      </Link>

      <DonatePanel open={open} placement="about-app" onClose={() => setOpen(false)} />
    </main>
  );
}
