"use client";

import { languages, useI18n } from "@/lib/i18n";

/**
 * The language of the app's screens: one button per file in /locales, each named in its own
 * language. Shown in the home footer and on About.
 */
export default function LanguageChoice() {
  const { t, lang, setLang } = useI18n();
  return (
    <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label={t("app.language")}>
      <span aria-hidden="true" className="text-lg">
        🌐
      </span>
      {languages.map((l) => (
        <button
          key={l.code}
          type="button"
          lang={l.code}
          aria-pressed={lang === l.code}
          onClick={() => setLang(l.code)}
          className={`min-h-[44px] rounded-full border-2 px-4 font-ui text-sm font-bold ${
            lang === l.code ? "border-forest bg-forest text-cream" : "border-sage-300 bg-cream-soft text-forest"
          }`}
        >
          {l.name}
        </button>
      ))}
    </div>
  );
}
