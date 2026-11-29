import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow product photo uploads up to ~5 MB through server actions.
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
};

export default nextConfig;
