import type { NextConfig } from "next";

// Built as a static site for GitHub Pages. PAGES_BASE_PATH is "/settle" in
// the deploy workflow and empty for local development.
const nextConfig: NextConfig = {
  output: "export",
  basePath: process.env.PAGES_BASE_PATH ?? "",
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_BASE_PATH: process.env.PAGES_BASE_PATH ?? "" },
};

export default nextConfig;
