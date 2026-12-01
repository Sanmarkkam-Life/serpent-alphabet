"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { IS_NATIVE_APP } from "@/lib/native";

/**
 * In the iPhone app, a page address without a file ending (for example
 * /lesson/a after iOS reloads the app) is answered with the home page.
 * Mounted on the home page only: if the address is not "/", go to the
 * page the address names.
 */
export default function NativeRouteFix() {
  const router = useRouter();
  useEffect(() => {
    if (!IS_NATIVE_APP) return;
    const { pathname, search } = window.location;
    if (pathname !== "/" && pathname !== "/index.html") router.replace(pathname + search);
  }, [router]);
  return null;
}
