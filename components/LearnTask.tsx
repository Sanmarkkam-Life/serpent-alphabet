"use client";

import { useState } from "react";
import { Button, LessonImage } from "@/components/ui";
import type { Lesson } from "@/lib/types";
import { useI18n } from "@/lib/i18n";

/**
 * Learn task — the gentle introduction to a letter. Always passes: the
 * learner reads, meets the snake, and taps Continue.
 *
 * The illustration already shows the glyph and its sound, so when it loads we
 * drop the standalone glyph/phonetic block to save vertical space (they stay
 * available to screen readers). If the image is missing or 404s, we restore
 * the glyph and phonetic as visible text so the learner always knows the
 * letter.
 */

export interface TaskComponentProps {
  lesson: Lesson;
  onPass: () => void;
  onFail: () => void;
  isRedeeming: boolean;
}

/**
 * Opens KarunAI on the website. The suggested question is copied first, so
 * the learner only has to paste it (the page cannot be pre-filled).
 */
function AskKarunAI({ glyph }: { glyph: string }) {
  const [copied, setCopied] = useState(false);
  const { t, rich } = useI18n();
  const question = t("learn.question", { glyph });
  return (
    <div className="mt-3 border-t border-wisdom/30 pt-3">
      <a
        href={t("url.karunai")}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => {
          navigator.clipboard?.writeText(question).then(
            () => setCopied(true),
            () => undefined,
          );
        }}
        className="font-ui text-sm font-bold text-forest underline underline-offset-4"
      >
        {rich("learn.ask", { glyph })} →
      </a>
      <p className="mt-1 font-ui text-xs text-forest-soft">
        {copied
          ? t("learn.copied")
          : t("learn.askHint", { question })}
      </p>
    </div>
  );
}

export default function LearnTask({ lesson, onPass }: TaskComponentProps) {
  const { t, rich, isDefault } = useI18n();
  const [imageFailed, setImageFailed] = useState(false);
  const sound = { glyph: lesson.glyph, sound: lesson.phonetic };
  const soundBadge = (
    <span className="inline-block -rotate-2 rounded-full bg-serpent px-6 py-2 font-ui text-2xl font-extrabold text-forest-deep shadow-node">
      {lesson.phonetic}
    </span>
  );

  const paragraphs = lesson.peculiarities
    .split("\n")
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0);

  return (
    <div className="flex flex-1 flex-col gap-6 pt-2">
      {imageFailed ? (
        // Fallback: the illustration is unavailable, so the glyph and its
        // sound must appear as text.
        <div className="flex flex-col items-center gap-4">
          <span className="font-tamil text-8xl font-bold leading-none text-forest">
            {lesson.glyph}
          </span>
          {soundBadge}
        </div>
      ) : (
        <>
          <LessonImage
            src={lesson.image}
            glyph={lesson.glyph}
            alt={t("learn.imageAlt", sound)}
            onError={() => setImageFailed(true)}
          />
          {isDefault ? (
            // The image carries the glyph and its sound visually; keep them
            // for screen readers without taking vertical space.
            <span className="sr-only">{t("learn.letter", sound)}</span>
          ) : (
            // The sound painted in the pictures is for readers of the default
            // language only, so any other language writes its own under them.
            <div className="flex flex-col items-center gap-2 text-center">
              {soundBadge}
              <p className="font-ui text-xs font-semibold text-forest-soft">
                {t("learn.pictureNote")}
              </p>
            </div>
          )}
        </>
      )}

      {lesson.snake_name !== null && (
        <p className="text-center font-ui text-lg font-bold text-forest">
          {rich(
            lesson.snake_name_meaning ? "learn.meetMeaning" : "learn.meet",
            { name: lesson.snake_name, meaning: lesson.snake_name_meaning ?? "" },
            {
              name: (text) => <span className="text-serpent-deep">{text}</span>,
              meaning: (text) => (
                <span className="font-semibold text-wisdom-deep">{text}</span>
              ),
            },
          )}
        </p>
      )}

      <div className="flex flex-col gap-4">
        {paragraphs.map((paragraph, index) => (
          <p
            key={index}
            className="font-ui text-base leading-relaxed text-forest"
          >
            {paragraph}
          </p>
        ))}
      </div>

      {lesson.vallalar_note !== null && (
        <div className="rounded-blob border-l-4 border-wisdom bg-wisdom-soft p-5">
          <h2 className="mb-2 flex items-center gap-2 font-ui text-sm font-extrabold uppercase tracking-wide text-wisdom-deep">
            <span aria-hidden="true">🪔</span>
            {t("app.light")}
          </h2>
          <p className="font-ui text-base font-medium italic leading-relaxed text-forest">
            {lesson.vallalar_note}
          </p>
          {lesson.vallalar_source && (
            <p className="mt-2 font-ui text-xs font-semibold text-wisdom-deep">
              {t("app.source", { source: lesson.vallalar_source })}
            </p>
          )}
          <AskKarunAI glyph={lesson.glyph} />
        </div>
      )}

      <div className="mt-auto pt-2">
        <Button variant="primary" fullWidth onClick={onPass}>
          {t("app.continue")}
        </Button>
      </div>
    </div>
  );
}
