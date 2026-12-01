"use client";

import { useEffect } from "react";
import { captureInstallPrompt } from "@/lib/install";
import { IS_NATIVE_APP } from "@/lib/native";

/**
 * Registers the service worker in production builds only — a SW caching
 * `next dev` assets makes local development maddening.
 */
export default function ServiceWorkerRegister() {
  // Keep the phone's one-time install prompt for the Install button.
  useEffect(() => captureInstallPrompt(), []);

  useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" ||
      IS_NATIVE_APP || // the iPhone app has every file built in

      typeof navigator === "undefined" ||
      !("serviceWorker" in navigator)
    ) {
      return;
    }
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Offline support is progressive enhancement; never surface an error.
    });
  }, []);

  return null;
}
