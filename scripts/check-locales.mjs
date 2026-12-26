// Compares every language file with en.json and /content: missing keys, unknown keys, lost {placeholders} and marks.
import { readdirSync, readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const list = (dir) => readdirSync(new URL(dir, root)).filter((f) => f.endsWith(".json"));
const read = (path) => JSON.parse(readFileSync(new URL(path, root), "utf8"));

const en = read("locales/en.json");

// The lesson texts of the present edition, under the keys a language file may use for its own.
const lessonTexts = {};
for (const f of list("content/lessons/")) {
  const l = read(`content/lessons/${f}`);
  const fields = { phonetic: l.phonetic, text: l.peculiarities, note: l.vallalar_note, source: l.vallalar_source, snake: l.snake_name, meaning: l.snake_name_meaning };
  for (const [name, text] of Object.entries(fields)) if (text) lessonTexts[`lesson.${l.id}.${name}`] = text;
}
for (const f of list("content/signs/")) {
  const s = read(`content/signs/${f}`);
  lessonTexts[`sign.${s.id}.name`] = s.name;
  lessonTexts[`sign.${s.id}.costume`] = s.costume;
  (s.words ?? []).forEach((w, i) => {
    lessonTexts[`sign.${s.id}.word${i + 1}`] = w.translit;
    lessonTexts[`sign.${s.id}.word${i + 1}.meaning`] = w.meaning;
  });
  for (const l of s.letters ?? []) lessonTexts[`letter.${l.id}_${s.id}`] = l.translit;
}
// How the letters are spelled (root.cha, sound.aa): optional, so never reported as missing.
const spelling = (key) => /^(root|sound)\.[a-z0-9]+$/.test(key);
const optional = (key) => spelling(key) || key.startsWith("letter.") || /\.snake$|\.word\d+$/.test(key);

const marks = (s) => (s.match(/\{\w+\}|<\/?\w+>/g) ?? []).sort().join(" ");
let bad = 0;
for (const f of list("locales/").filter((f) => f !== "en.json")) {
  const texts = read(`locales/${f}`);
  const say = (kind, key) => (bad++, console.log(`${f}: ${kind}: ${key}`));
  if (!texts._name || !texts._locale) say("needs", "_name and _locale");
  for (const key of Object.keys(texts)) {
    const plural = key.match(/^(.*)\.(zero|two|few|many)$/);
    const base = en[key] ?? (plural ? en[`${plural[1]}.other`] : undefined);
    if (base === undefined) {
      if (!(key in lessonTexts) && !spelling(key)) say("unknown key", key);
    } else if (base && marks(base) !== marks(texts[key])) say(`marks differ (${marks(base)} / ${marks(texts[key])})`, key);
  }
  const all = [...Object.keys(en), ...Object.keys(lessonTexts).filter((k) => !optional(k))];
  const missing = all.filter((k) => !(k in texts));
  console.log(`${f}: ${Object.keys(texts).length} texts, ${missing.length} missing (shown as in en.json or /content)${missing.length ? ": " + missing.join(", ") : ""}`);
}
process.exit(bad ? 1 : 0);
