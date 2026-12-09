import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

const nextConfig = (phase: string): NextConfig => {
  const isDevServer = phase === PHASE_DEVELOPMENT_SERVER;
  const config: NextConfig = {
    distDir: isDevServer ? ".next-dev" : ".next",
    eslint: {
      ignoreDuringBuilds: true,
    },
    images: {
      unoptimized: true,
    },
  };

  const backendUrl = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, "");
  if (!isDevServer && backendUrl) {
    // Keep cookies first-party and avoid the root Vercel Services API rewrites.
    const proxyPrefix = "/_backend";
    config.env = { NEXT_PUBLIC_API_URL: proxyPrefix };
    config.rewrites = async () => [
      { source: `${proxyPrefix}/api/:path*`, destination: `${backendUrl}/api/:path*` },
      { source: `${proxyPrefix}/uploads/:path*`, destination: `${backendUrl}/uploads/:path*` },
    ];
  }

  return config;
};

export default nextConfig;
