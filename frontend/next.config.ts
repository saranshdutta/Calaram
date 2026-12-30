import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  turbopack: {
    // Expand root to the parent so Turbopack can see the sibling backend/ folder
    root: path.join(__dirname, ".."),
    resolveAlias: {
      "@backend": path.join(__dirname, "../backend"),
    },
  },
};

export default nextConfig;
