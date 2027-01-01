import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/api/updates": ["./README.md"],
  },
};

export default nextConfig;
