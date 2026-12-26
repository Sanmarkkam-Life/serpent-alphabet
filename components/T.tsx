"use client";

import { useI18n, type Key } from "@/lib/i18n";

/** One screen text, for use in server components. */
export default function T({ k }: { k: Key }) {
  const { t } = useI18n();
  return <>{t(k)}</>;
}
