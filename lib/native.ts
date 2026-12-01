/**
 * True inside the App Store build (Capacitor). Set at build time by
 * `npm run build:ios`, so the web app on Vercel is unchanged.
 */
export const IS_NATIVE_APP = process.env.NEXT_PUBLIC_NATIVE_APP === "1";
