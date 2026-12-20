import type { NextConfig } from "next";

// `npm run build:static` sets this to produce a server-less demo in out/ (see scripts/build-static.sh)
const staticExport = process.env.OLIVE_STATIC_EXPORT === "1";

const nextConfig: NextConfig = {
  ...(staticExport ? { output: "export" as const, images: { unoptimized: true } } : {}),
  // static export does not support Cache Components yet
  cacheComponents: !staticExport,
  devIndicators: false,
  partialPrefetching: !staticExport,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
