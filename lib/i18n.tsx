"use client";

/**
 * The app's screen texts, one file per language in /locales (see locales/README.md).
 * en.json is what the server renders and what a missing key falls back to.
 * The lesson texts of the present edition stay in /content; another language gives its own
 * under lesson.<id>.… and sign.<id>.… in its file (see useLessonText).
 */
import {
  createContext,
  Fragment,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";
import en from "@/locales/en.json";
import { DEFAULT_LANG, LANG_KEY, languages, locales, type Texts } from "@/lib/locales";

export type Key = Exclude<keyof typeof en, `_${string}`>;
type PluralKey = Key extends infer K ? (K extends `${infer Base}.other` ? Base : never) : never;
type Vars = Record<string, string | number>;
type Tags = Record<string, (text: string) => React.ReactNode>;

export { DEFAULT_LANG, languages };

const known = (code: string | null | undefined): code is string =>
  !!code && Object.prototype.hasOwnProperty.call(locales, code);

/** The saved choice; without one, the language of the phone. */
export function detectLang(): string {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (known(saved)) return saved;
  } catch {
    /* storage blocked: use the phone's language */
  }
  const phone = (typeof navigator !== "undefined" ? navigator.language : "")
    .toLowerCase()
    .split("-")[0];
  return known(phone) ? phone : DEFAULT_LANG;
}

function fill(text: string, vars?: Vars): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (all, name) => (name in vars ? String(vars[name]) : all));
}

/** A Tamil word, its reading and its meaning: <term>உயிர்|uyir|the soul</term>. */
function Term({ text }: { text: string }) {
  const [tamil, translit, meaning] = text.split("|");
  return (
    <span className="font-semibold text-forest">
      <span lang="ta" className="font-tamil font-bold">
        {tamil}
      </span>{" "}
      (<span lang="ta-Latn">{translit}</span>): <strong>{meaning}</strong>
    </span>
  );
}

/** Marks every text may use; a component can add its own. */
const COMMON_TAGS: Tags = {
  ta: (text) => (
    <span lang="ta" className="font-tamil font-bold">
      {text}
    </span>
  ),
  term: (text) => <Term text={text} />,
  b: (text) => <b>{text}</b>,
};

export interface I18n {
  lang: string;
  /** True for the language the pictures and /content are made for. */
  isDefault: boolean;
  locale: string;
  setLang: (lang: string) => void;
  t: (key: Key, vars?: Vars) => string;
  /** Singular or plural; {n} is the number. */
  tn: (key: PluralKey, n: number) => string;
  /** A text with marks in it: "… <ta>அ</ta> … <a>a link</a>". */
  rich: (key: Key, vars?: Vars, tags?: Tags) => React.ReactNode;
  /** A text only this language's own file has (lesson texts); undefined = use /content. */
  own: (key: string) => string | undefined;
}

function makeI18n(lang: string, setLang: (lang: string) => void): I18n {
  const texts = locales[lang] ?? {};
  const base = en as Texts;
  const locale = texts._locale ?? base._locale;
  const get = (key: string) => texts[key] ?? base[key];
  const rules = new Intl.PluralRules(locale);
  return {
    lang,
    isDefault: lang === DEFAULT_LANG,
    locale,
    setLang,
    t: (key, vars) => fill(get(key) ?? "", vars),
    tn: (key, n) => fill(get(`${key}.${rules.select(n)}`) ?? get(`${key}.other`) ?? "", { n }),
    rich: (key, vars, tags) => {
      const all = { ...COMMON_TAGS, ...tags };
      const text = fill(get(key) ?? "", vars);
      const parts: React.ReactNode[] = [];
      let last = 0;
      const marks = /<(\w+)>([\s\S]*?)<\/\1>/g;
      for (let m = marks.exec(text); m; m = marks.exec(text)) {
        const render = all[m[1]];
        parts.push(text.slice(last, m.index), render ? render(m[2]) : m[2]);
        last = m.index + m[0].length;
      }
      parts.push(text.slice(last));
      return parts.map((part, i) => <Fragment key={i}>{part}</Fragment>);
    },
    own: (key) => texts[key],
  };
}

const I18nContext = createContext<I18n | null>(null);
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setState] = useState(DEFAULT_LANG); // as the server rendered it

  // Before the first paint: switch to the reader's language, then show the page (langScript hid it).
  useBeforePaint(() => {
    setState(detectLang());
  }, []);
  useBeforePaint(() => {
    if (lang === detectLang()) document.documentElement.classList.remove("lang-wait");
  }, [lang]);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((next: string) => {
    if (!known(next)) return;
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {
      /* private mode: the choice lasts until the app is closed */
    }
    setState(next);
  }, []);
  const value = useMemo(() => makeI18n(lang, setLang), [lang, setLang]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n outside LanguageProvider");
  return ctx;
}
