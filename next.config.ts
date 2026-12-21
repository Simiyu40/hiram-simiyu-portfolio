import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Development only: allow the dev server to be reached over the loopback
  // IP and the local network address, not just `localhost`. Without this,
  // Next 16 blocks the HMR/dev-resource channel as cross-origin for those
  // hosts and the page never hydrates (client islands stay inert).
  allowedDevOrigins: ["127.0.0.1", "192.168.0.102"],
};

export default nextConfig;
