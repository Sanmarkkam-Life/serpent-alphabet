import type { I18n } from "./i18n";
import type { Compound, Sign } from "./signs";
import type { Lesson } from "./types";

/**
 * The lesson texts in the reader's language. /content holds the present edition; a language file
 * puts its own texts over it (lesson.<id>.…, sign.<id>.…, root.…, sound.…, letter.…). What it
 * leaves out stays as in /content. Glyphs, recordings and drawing paths are the same everywhere.
 */

type Own = Pick<I18n, "own">;

/** The label of a letter's sound, e.g. "Ah!" or "a (breve)". */
export function phoneticOf(lesson: { id: string; phonetic: string }, { own }: Own): string {
  return own(`lesson.${lesson.id}.phonetic`) ?? lesson.phonetic;
}

export function localLesson(lesson: Lesson, i18n: Own): Lesson {
  const own = (field: string) => i18n.own(`lesson.${lesson.id}.${field}`);
  return {
    ...lesson,
    phonetic: phoneticOf(lesson, i18n),
    peculiarities: own("text") ?? lesson.peculiarities,
    vallalar_note: own("note") ?? lesson.vallalar_note,
    vallalar_source: own("source") ?? lesson.vallalar_source,
    snake_name: own("snake") ?? lesson.snake_name,
    snake_name_meaning: own("meaning") ?? lesson.snake_name_meaning,
  };
}

export function signName(sign: { id: string; name: string }, { own }: Own): string {
  return own(`sign.${sign.id}.name`) ?? sign.name;
}

function localCompound(c: Compound, { own }: Own): Compound {
  if (c.root === null) return { ...c, translit: own(`letter.${c.id}`) ?? c.translit };
  const root = own(`root.${c.consonantId}`) ?? c.root;
  // As in lib/signs.ts: a pure consonant is said with a short "i" before it.
  return { ...c, translit: c.sound === "" ? `i${root}` : root + (own(`sound.${c.sound}`) ?? c.sound) };
}

export function localSign(sign: Sign, i18n: Own): Sign {
  const own = (field: string) => i18n.own(`sign.${sign.id}.${field}`);
  return {
    ...sign,
    name: signName(sign, i18n),
    costume: own("costume") ?? sign.costume,
    sound: i18n.own(`sound.${sign.sound}`) ?? sign.sound,
    words: sign.words.map((w, i) => ({
      word: w.word,
      translit: own(`word${i + 1}`) ?? w.translit,
      meaning: own(`word${i + 1}.meaning`) ?? w.meaning,
    })),
    compounds: sign.compounds.map((c) => localCompound(c, i18n)),
  };
}
