// webpack's require.context, used by lib/i18n.tsx to find every file in /locales.
declare namespace NodeJS {
  interface Require {
    context(folder: string, deep: boolean, pattern: RegExp): { keys(): string[]; (id: string): unknown };
  }
}
