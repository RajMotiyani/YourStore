import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow product photo uploads up to ~5 MB through server actions.
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  // Let a phone on the same Wi-Fi open the dev server (http://192.168.x.x:3000).
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*"],
};

export default nextConfig;
