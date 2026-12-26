// Finds every language file in /locales, so a new language needs only its file. No React here:
// the layout (server) and lib/i18n.tsx (phone) both use it.
export type Texts = Record<string, string>;

export const DEFAULT_LANG = "en";
export const LANG_KEY = "tamilearn_lang_v1";

const files = require.context("../locales", false, /\.json$/);
export const locales: Record<string, Texts> = {};
for (const id of files.keys()) {
  const file = files(id) as Texts & { default?: Texts };
  locales[id.replace(/^.*\/|\.json$/g, "")] = file.default ?? file;
}

export const languages = Object.keys(locales)
  .sort()
  .map((code) => ({ code, name: locales[code]._name }));

/**
 * Runs before React. The pages are built in one language; for a reader of another one
 * the page stays hidden (class lang-wait) until React has the right texts, so nothing flashes in the wrong
 * language. After 3 seconds it shows in any case.
 */
export const langScript = `(function(){try{var k=${JSON.stringify(Object.keys(locales))};var g=function(n){var v=localStorage.getItem(n);return k.indexOf(v)>=0?v:null};var l=null;try{l=g('${LANG_KEY}')}catch(e){}if(!l){var p=(navigator.language||'').toLowerCase().split('-')[0];l=k.indexOf(p)>=0?p:'${DEFAULT_LANG}'}if(l!=='${DEFAULT_LANG}'){var h=document.documentElement;h.lang=l;h.classList.add('lang-wait');setTimeout(function(){h.classList.remove('lang-wait')},3000)}}catch(e){}})();`;
