import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  transpilePackages: ["three"],
  partialPrefetching: true,
};

export default nextConfig;
