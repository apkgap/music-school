import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

const nextConfig = (phase: string): NextConfig => {
  const isDevServer = phase === PHASE_DEVELOPMENT_SERVER;
  const config: NextConfig = {
    distDir: isDevServer ? ".next-dev" : ".next",
    images: {
      unoptimized: true,
    },
  };

  const backendUrl = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, "");
  if (!isDevServer && backendUrl) {
    // Keep the browser on the frontend origin so its session cookie is first-party.
    config.env = { NEXT_PUBLIC_API_URL: "" };
    config.rewrites = async () => [
      { source: "/api/:path*", destination: `${backendUrl}/api/:path*` },
      { source: "/uploads/:path*", destination: `${backendUrl}/uploads/:path*` },
    ];
  }

  return config;
};

export default nextConfig;
