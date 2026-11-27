import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  basePath: process.env.NEXT_PUBLIC_BASE_PATH ?? "",
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  output: "standalone",
  // Auto-memoizes components/hooks; the game screen re-renders on every move.
  reactCompiler: true,
};

export default nextConfig;
