/** @type {import('next').NextConfig} */

// `npm run build:ios` sets STATIC_EXPORT=1: a plain-files build (folder `out/`)
// that Capacitor bundles into the iPhone app. The author tools and their
// /api routes are left out of that build (see scripts/build-ios.mjs).
const isStaticExport = process.env.STATIC_EXPORT === "1";

const nextConfig = {
  reactStrictMode: true,
  ...(isStaticExport
    ? { output: "export", images: { unoptimized: true } }
    : {
        // TamiLearn may be shown inside a page on sanmarkkamlife.org (the
        // /tamilearn page embeds it), and nowhere else. Other sites cannot frame it.
        async headers() {
          return [
            {
              source: "/:path*",
              headers: [
                {
                  key: "Content-Security-Policy",
                  value:
                    "frame-ancestors 'self' https://sanmarkkamlife.org https://*.sanmarkkamlife.org",
                },
              ],
            },
          ];
        },
      }),
};

export default nextConfig;
