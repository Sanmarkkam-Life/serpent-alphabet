"use client";

import { useEffect, useState } from "react";
import { LessonImage } from "@/components/ui";
import GivingCard from "@/components/GivingCard";
import { maybeAskForRating } from "@/lib/rating";
import { loadProgress } from "@/lib/progress";
import type { SnakeLevel } from "@/lib/levels";
import type { TaskXp } from "@/lib/xp";
import type { Lesson } from "@/lib/types";
import { useI18n } from "@/lib/i18n";

/**
 * Full-screen celebration once the mastery queue is empty. Confetti, a proud
 * snake, and the end-of-lesson XP summary. Its single primary button is
 * "Continue"; the runner decides where it leads (the chest screen when one was
 * earned, otherwise home). The treasure chest lives on its own screen now.
 */

export interface LessonSummary {
  /** Base lesson XP (tasks + combo + time), before the streak multipliers. */
  xp: TaskXp;
  /** Highest combo multiplier reached. */
  bestCombo: number;
  /** The level newly reached at lesson end, or null. */
  levelUp: SnakeLevel | null;
  flavor: "normal" | "review" | "testout";
  /** Flawless-streak XP multiplier applied to the lesson total (>= 1.0). */
  flawlessMultiplier: number;
  /** Daily-streak XP multiplier applied to the lesson total (>= 1.0). */
  dailyMultiplier: number;
  /** Flawless streak count at lesson end. */
  flawlessStreak: number;
  /** Daily streak (days) at lesson end. */
  dailyStreak: number;
  /** Final XP after both multipliers (what was actually banked). */
  finalTotal: number;
}

export interface CelebrationProps {
  lesson: Lesson;
  nextLesson: { id: string; glyph: string; phonetic: string } | null;
  summary: LessonSummary;
  /** Advance the completion flow (to the chest screen, or home). */
  onContinue: () => void;
}

/** serpent / sage / wisdom / cream — the whole forest joins the party. */
const CONFETTI_COLORS = [
  "#F5A94B", // serpent
  "#E08E2B", // serpent-deep
  "#8BB080", // sage-400
  "#A8C5A0", // sage-300
  "#C9962E", // wisdom
  "#EDE4CC", // cream-deep
];

interface ConfettiPiece {
  left: string;
  delay: string;
  duration: string;
  color: string;
  size: number;
  rounded: boolean;
}

/** Deterministic spread — no Math.random, so renders are stable.
 *  Every piece finishes (fading to 0) within CONFETTI_LIFETIME_MS. */
const CONFETTI_PIECES: ConfettiPiece[] = Array.from(
  { length: 24 },
  (_, i): ConfettiPiece => ({
    left: `${(i * 37 + 7) % 100}%`,
    delay: `${((i * 5) % 6) * 0.08}s`,
    duration: `${1.8 + (i % 5) * 0.15}s`,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    size: 8 + (i % 3) * 4,
    rounded: i % 2 === 0,
  }),
);

/** The burst is over by ~2.9s; despawn the whole layer at 3s. */
const CONFETTI_LIFETIME_MS = 3000;

const PRIMARY_BUTTON_CLASSES =
  "inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-blob bg-serpent px-6 py-3 font-ui text-lg font-bold text-forest-deep shadow-node transition-all duration-150 hover:bg-serpent-deep active:translate-y-1 active:shadow-none";

function SummaryRow({ label, value }: { label: string; value: number }) {
  const { t } = useI18n();
  if (value <= 0) return null;
  return (
    <div className="flex items-center justify-between font-ui text-sm text-forest">
      <span>{label}</span>
      <span className="font-bold">{t("app.xpPlus", { n: value })}</span>
    </div>
  );
}

/** Trim trailing zeros so 1.50 shows as 1.5 and 1.05 stays 1.05. */
function formatMultiplier(m: number, locale: string): string {
  return m.toLocaleString(locale, { maximumFractionDigits: 2 });
}

/** A streak-multiplier line (shown only when the multiplier is above 1.0). */
function MultiplierRow({ label, multiplier }: { label: string; multiplier: number }) {
  const { locale } = useI18n();
  return (
    <div className="flex items-center justify-between font-ui text-sm text-forest">
      <span>{label}</span>
      <span className="font-bold text-serpent-deep">
        ×{formatMultiplier(multiplier, locale)}
      </span>
    </div>
  );
}

export default function Celebration({
  lesson,
  nextLesson,
  summary,
  onContinue,
}: CelebrationProps) {
  const { t, rich, locale } = useI18n();
  // Confetti is a brief burst: skipped entirely under prefers-reduced-motion,
  // and the whole layer unmounts once every piece has faded out, so nothing
  // ever piles up or lingers on screen.
  const [confettiVisible, setConfettiVisible] = useState(false);

  useEffect(() => {
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduceMotion) return;
    setConfettiVisible(true);
    const timer = window.setTimeout(
      () => setConfettiVisible(false),
      CONFETTI_LIFETIME_MS,
    );
    return () => window.clearTimeout(timer);
  }, []);

  // Phone apps only: a gentle store rating request, once (see lib/rating.ts).
  useEffect(() => {
    void maybeAskForRating(summary.flavor, loadProgress().completed.length);
  }, [summary.flavor]);

  const heading =
    summary.flavor === "testout"
      ? t("done.testout")
      : summary.flavor === "review"
        ? t("done.review")
        : t("done.normal");

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-cream">
      {/* Confetti layer: a short burst, then fully removed. */}
      {confettiVisible && (
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden"
          aria-hidden="true"
        >
          {CONFETTI_PIECES.map((piece, index) => (
            <span
              key={index}
              className="absolute top-0 block animate-confetti-fall opacity-0"
              style={{
                left: piece.left,
                width: `${piece.size}px`,
                height: `${piece.size * 1.4}px`,
                backgroundColor: piece.color,
                borderRadius: piece.rounded ? "9999px" : "2px",
                animationDelay: piece.delay,
                animationDuration: piece.duration,
              }}
            />
          ))}
        </div>
      )}

      <main className="relative mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6 px-6 py-10 text-center">
        <div className="w-full animate-pop-in">
          <LessonImage
            src={lesson.image}
            glyph={lesson.glyph}
            alt={t("done.imageAlt", { glyph: lesson.glyph })}
          />
        </div>

        <div className="flex flex-col items-center gap-2">
          <h1 className="font-ui text-2xl font-extrabold text-forest">
            {heading}
          </h1>
          {/* The snake image above already shows the letter, so no big glyph
              here: it keeps Continue on screen without scrolling. */}
          <p className="text-balance font-ui text-base leading-relaxed text-forest-soft">
            {rich(
              "done.text",
              { sound: lesson.phonetic },
              {
                s: (text) => (
                  <span className="font-extrabold text-serpent-deep">{text}</span>
                ),
              },
            )}
          </p>
        </div>

        {/* End-of-lesson XP summary */}
        <div className="w-full rounded-blob bg-cream-soft p-5 text-left shadow-leaf">
          <span className="font-ui text-lg font-extrabold text-forest">
            {t("done.xp")}
          </span>
          <div className="mt-3 space-y-1.5 border-t border-sage-200 pt-3">
            <SummaryRow label={t("done.base")} value={summary.xp.base} />
            <SummaryRow label={t("done.combo")} value={summary.xp.comboBonus} />
            <SummaryRow label={t("done.time")} value={summary.xp.timeBonus} />
            {summary.flawlessMultiplier > 1 && (
              <MultiplierRow
                label={t("done.flawlessBonus")}
                multiplier={summary.flawlessMultiplier}
              />
            )}
            {summary.dailyMultiplier > 1 && (
              <MultiplierRow label={t("done.dailyBonus")} multiplier={summary.dailyMultiplier} />
            )}
          </div>
          <div className="mt-2 flex items-baseline justify-between border-t border-sage-200 pt-3">
            <span className="font-ui text-lg font-extrabold text-forest">
              {t("done.total")}
            </span>
            <span className="font-ui text-2xl font-extrabold text-serpent-deep">
              +{summary.finalTotal}
            </span>
          </div>
          <div className="mt-3 flex flex-col gap-1.5">
            <div className="flex items-center justify-between font-ui text-xs text-forest-soft">
              <span>{t("done.bestCombo")}</span>
              <span className="font-bold">x{summary.bestCombo.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</span>
            </div>
            {summary.flawlessStreak >= 1 && (
              <div className="flex items-center justify-between font-ui text-xs text-forest-soft">
                <span>{t("done.flawless")}</span>
                <span className="font-bold">⚡ {summary.flawlessStreak}</span>
              </div>
            )}
            {summary.dailyStreak >= 1 && (
              <div className="flex items-center justify-between font-ui text-xs text-forest-soft">
                <span>{t("done.days")}</span>
                <span className="font-bold">🔥 {summary.dailyStreak}</span>
              </div>
            )}
          </div>
          {summary.levelUp !== null && (
            <div className="mt-4 animate-pop-in rounded-2xl bg-wisdom-soft px-4 py-3 text-center">
              <span className="font-ui text-base font-extrabold text-wisdom-deep">
                {summary.levelUp.emoji} {t("done.level", { name: t(summary.levelUp.key) })}
              </span>
            </div>
          )}
        </div>

        {/* Once-only note from Sanmarkkam Life: a welcome, or after a whole
            group of letters, a gentle donation ask. Never blocks Continue. */}
        <GivingCard lessonId={lesson.id} flavor={summary.flavor} />

        <div className="flex w-full flex-col items-center gap-3">
          {nextLesson !== null ? (
            <p className="font-ui text-base font-bold text-forest">
              {rich(
                "done.next",
                { glyph: nextLesson.glyph, sound: nextLesson.phonetic },
                {
                  ta: (text) => (
                    <span lang="ta" className="font-tamil text-xl">
                      {text}
                    </span>
                  ),
                },
              )}
            </p>
          ) : (
            <p className="text-balance font-ui text-base font-bold text-forest">
              {t("done.last")}
            </p>
          )}
          <button
            type="button"
            onClick={onContinue}
            className={PRIMARY_BUTTON_CLASSES}
          >
            {t("app.continue")}
          </button>
        </div>
      </main>
    </div>
  );
}
