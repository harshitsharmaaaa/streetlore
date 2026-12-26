import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3", "sarvamai"],
  // Ship the bundled demo dataset into serverless function bundles so
  // ensureSeedData() can hydrate a writable DATA_DIR (e.g. /tmp) on cold start.
  outputFileTracingIncludes: {
    "/": ["./seed-data/**/*"],
    "/map": ["./seed-data/**/*"],
    "/search": ["./seed-data/**/*"],
    "/locations/*": ["./seed-data/**/*"],
    "/stories/*": ["./seed-data/**/*"],
    "/interview/*": ["./seed-data/**/*"],
    "/share/*": ["./seed-data/**/*"],
    "/contributors/*": ["./seed-data/**/*"],
    "/capture": ["./seed-data/**/*"],
    "/admin": ["./seed-data/**/*"],
    "/api/*": ["./seed-data/**/*"],
  },
};

export default nextConfig;
