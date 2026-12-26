"use client";

import Link from "next/link";
import { useState } from "react";
import DonatePanel from "@/components/DonatePanel";
import InstallButton from "@/components/InstallButton";
import LanguageChoice from "@/components/LanguageChoice";
import { FEEDBACK_URL, type Placement } from "@/lib/giving";
import { useI18n } from "@/lib/i18n";

/**
 * Quiet footer line: who offers TamiLearn, a link to learn more, and Donate.
 * Always present, never pops up. The choice of language stands under it.
 */
export default function OfferedBy({ placement }: { placement: Placement }) {
  const { t, rich } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <footer className="mt-10 flex flex-col items-center gap-2 border-t border-cream-deep pt-5 text-center">
      <div className="flex items-center gap-2 font-ui text-sm font-bold text-forest-soft">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/sanmarkkam-life.png" alt="" width={28} height={28} />
        <span>
          {rich("footer.offered", undefined, {
            a: (text) => (
              <a
                href={t("url.org")}
                target="_blank"
                rel="noopener noreferrer"
                className="text-forest underline underline-offset-4"
              >
                {text}
              </a>
            ),
          })}
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 font-ui text-sm font-bold">
        <Link href="/about-app" className="text-forest-soft underline underline-offset-4">
          {t("footer.about")}
        </Link>
        <a
          href={FEEDBACK_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-forest-soft underline underline-offset-4"
        >
          {t("footer.idea")}
        </a>
        <InstallButton />
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-full bg-serpent px-4 py-1.5 text-forest-deep shadow-node active:translate-y-0.5 active:shadow-none"
        >
          {t("footer.donate")}
        </button>
      </div>
      <div className="mt-3">
        <LanguageChoice />
      </div>
      <DonatePanel open={open} placement={placement} onClose={() => setOpen(false)} />
    </footer>
  );
}
